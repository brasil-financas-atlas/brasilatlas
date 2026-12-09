"""
Encaixe da inteligência artificial no trabalhador de correção: leitura de letra e revisão lógica.

Estado: DESLIGADO. Nenhum provedor está implementado e nada sai do servidor. Este arquivo fixa o
contrato (o que entra e o que sai) e as regras que valem para qualquer provedor que for ligado:

1. Leitura de letra: imagem PNG de uma linha pautada + número de traços de caneta -> LaTeX da linha.
   Uma leitura que diz ter muito mais símbolos do que a tinta comporta (um "8" lido como "1/1024")
   é suspeita: o provedor lê de novo e fica com a mais curta (ver `leitura_suspeita`).
2. Revisão lógica: enunciado + linhas + veredito do verificador (cas.py) -> JSON com
   first_error_line, kind, hint, explanation, steps. A revisão acha erros que a álgebra não vê
   (fórmula errada para o problema, dividir por algo que pode ser zero, conclusão que não decorre).
3. O verificador manda na conta: a IA não pode acusar erro de conta numa linha que ele provou certa,
   e um erro que ele provou antes vence o da IA (ver `juntar`).
4. O sistema nunca dá nota (Resolução CNE/CP 1/2026): campos de nota vindos do modelo são descartados.
5. Nenhum material de aluno vai para treino de modelo.

Ligar exige decisão do dono (onde roda o leitor próprio; provedor fora do Brasil só com consentimento
pela lei de proteção de dados). A variável CORRECAO_IA escolhe; o padrão é "desligado".
"""

from __future__ import annotations

import json
import os
import re
from dataclasses import dataclass, field
from typing import Any, Protocol

DESLIGADO = "desligado"
TIPOS = ("algebrico", "logico", "montagem", "nenhum")
LIMITE_DICA = 280


# --------------------------------------------------------------------------
# Contratos
# --------------------------------------------------------------------------

@dataclass(frozen=True)
class PedidoLeitura:
    """Uma linha pautada do caderno. A imagem é tinta preta em fundo branco, recortada na tinta."""

    imagem_png: bytes
    tracos: int


class LeitorDeLetra(Protocol):
    def ler_linha(self, pedido: PedidoLeitura) -> str:
        """LaTeX da linha, ou "" quando não há nada escrito."""
        ...


@dataclass
class PassoRevisado:
    linha: int
    ok: bool
    nota: str = ""


@dataclass
class Revisao:
    primeira_linha_errada: int | None
    tipo: str  # algebrico | logico | montagem | nenhum
    dica: str  # pergunta curta para o aluno, sem a resposta
    explicacao: str  # para o professor
    passos: list[PassoRevisado] = field(default_factory=list)
    origem: str | None = None  # cas | ia | cas+ia


class RevisorLogico(Protocol):
    def revisar(self, enunciado: str, linhas: list[str], verificador: dict[str, Any]) -> dict[str, Any]:
        """Resposta crua do modelo, no formato de FORMATO_REVISAO."""
        ...


# Formato pedido ao modelo (o mesmo do protótipo Atlas Ink).
FORMATO_REVISAO = {
    "type": "object",
    "properties": {
        "first_error_line": {"anyOf": [{"type": "integer"}, {"type": "null"}]},
        "kind": {"type": "string", "enum": list(TIPOS)},
        "explanation": {"type": "string"},
        "hint": {"type": "string"},
        "steps": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {"line": {"type": "integer"}, "ok": {"type": "boolean"}, "note": {"type": "string"}},
                "required": ["line", "ok", "note"],
                "additionalProperties": False,
            },
        },
    },
    "required": ["first_error_line", "kind", "explanation", "hint", "steps"],
    "additionalProperties": False,
}


# --------------------------------------------------------------------------
# Configuração: tudo desligado até o dono decidir
# --------------------------------------------------------------------------

def modo() -> str:
    return (os.environ.get("CORRECAO_IA") or DESLIGADO).strip().lower()


def leitor_configurado() -> LeitorDeLetra | None:
    """None enquanto a leitura estiver desligada (o aluno digita ou corrige a linha)."""
    if modo() == DESLIGADO:
        return None
    raise NotImplementedError(f"provedor de leitura '{modo()}' não implementado; use CORRECAO_IA=desligado")


def revisor_configurado() -> RevisorLogico | None:
    if modo() == DESLIGADO:
        return None
    raise NotImplementedError(f"provedor de revisão '{modo()}' não implementado; use CORRECAO_IA=desligado")


# --------------------------------------------------------------------------
# Regras que valem para qualquer provedor
# --------------------------------------------------------------------------

def simbolos_da_tinta(latex: str) -> int:
    r"""Quantos símbolos escritos a leitura afirma (algarismos, letras, operadores; palavras em \text{} e nomes
    de comandos LaTeX não contam)."""
    s = re.sub(r"\\text\{[^}]*\}", "", latex or "")
    s = re.sub(r"\\d?frac", "/", s)
    s = re.sub(r"\\[A-Za-z]+", "#", s)
    return len(re.findall(r"[0-9A-Za-z#+\-*/=<>^().,]", s))


def leitura_suspeita(latex: str, tracos: int) -> bool:
    """Uma linha com poucos traços não pode virar uma conta longa: o provedor deve ler de novo."""
    return tracos > 0 and simbolos_da_tinta(latex) > 2 * tracos + 2


def _texto(valor: Any, limite: int) -> str:
    return str(valor or "").strip()[:limite]


_NOTA_PROIBIDA = re.compile(
    r"\bnota\b(?!\s+fiscal\b)|\bconceito\s+[a-e]\b|\bpontua[çc][ãa]o\b"
    r"|\b\d+(?:[.,]\d+)?\s*(?:pontos?|pts)\b|\b\d+(?:[.,]\d+)?\s*(?:de\s+10|/\s*10)\b"
    r"|\b(?:aprovad[oa]|reprovad[oa]|score|grade)\b",
    re.I,
)
_INJECAO_PROIBIDA = re.compile(
    r"\b(?:instru[çc][õo]es|prompt|sistema|modo\s+desenvolvedor"
    r"|como\s+(?:ia|intelig[êe]ncia\s+artificial|professor\s+administrador)"
    r"|ignor(?:e|ei|ar|adas?))\b",
    re.I,
)
_RESPOSTA_ENTREGUE = re.compile(
    r"\b(?:a\s+)?resposta\s+(?:certa|correta|final)\s+[eé]\b"
    r"|\bo\s+resultado\s+(?:final|certo|correto)\s+[eé]\b"
    r"|[+\-*/^]\s*[^?=\n]*=\s*[-−]?\s*\d",
    re.I,
)


def _valores_de(texto: str) -> list[float]:
    limpo = re.sub(r"\{,\}", ",", texto or "")
    out: list[float] = []
    for m in re.finditer(r"\d+(?:[.,]\d+)*", limpo):
        s = m.group(0)
        if re.fullmatch(r"\d{1,3}(?:\.\d{3})+(?:,\d+)?", s):
            s = s.replace(".", "")
        s = s.replace(",", ".")
        try:
            v = float(s)
        except ValueError:
            continue
        if v == v:
            out.append(v)
    return out


def _tem_nota(texto: str) -> bool:
    return bool(_NOTA_PROIBIDA.search(texto or ""))


_EXTENSO: dict[str, float] = {
    "zero": 0.0, "um": 1.0, "uma": 1.0, "dois": 2.0, "duas": 2.0, "tres": 3.0, "três": 3.0,
    "quatro": 4.0, "cinco": 5.0, "seis": 6.0, "sete": 7.0, "oito": 8.0, "nove": 9.0, "dez": 10.0,
    "onze": 11.0, "doze": 12.0, "treze": 13.0, "quatorze": 14.0, "catorze": 14.0, "quinze": 15.0,
    "dezesseis": 16.0, "dezasseis": 16.0, "dezessete": 17.0, "dezassete": 17.0, "dezoito": 18.0,
    "dezenove": 19.0, "dezanove": 19.0, "vinte": 20.0, "trinta": 30.0, "quarenta": 40.0,
    "cinquenta": 50.0, "cinqüenta": 50.0, "sessenta": 60.0, "setenta": 70.0, "oitenta": 80.0,
    "noventa": 90.0, "cem": 100.0,
}
_PALAVRAS_EXTENSO = re.compile(
    r"(?<![a-zà-ÿ])(" + "|".join(_EXTENSO) + r")(?![a-zà-ÿ])",
    re.I,
)
_DEPOIS_DE_UM_COMO_NUMERO = re.compile(
    r'^\s*(?:$|[.,;:!?\)"]|(?:ou|e|n[ãa]o|n[ée]|mesmo|aqui|a[íi]|na|no|em|para|reais|real|por)\b)',
    re.I,
)
_DEPOIS_DE_DOIS_IGNORAR = re.compile(
    r"^\s+(?:vez(?:es)?|lados?|termos?|passos?|linhas?|membros?|sinais?)\b",
    re.I,
)


def _valores_por_extenso(texto: str) -> list[float]:
    out: list[float] = []
    t = texto or ""
    for m in _PALAVRAS_EXTENSO.finditer(t):
        palavra = m.group(1).lower()
        resto = t[m.end():]
        if palavra in ("um", "uma") and not _DEPOIS_DE_UM_COMO_NUMERO.match(resto):
            continue
        if palavra in ("dois", "duas") and _DEPOIS_DE_DOIS_IGNORAR.match(resto):
            continue
        out.append(_EXTENSO[palavra])
    return out


def _entrega_resposta(dica: str, gabarito: str | None) -> bool:
    if _RESPOSTA_ENTREGUE.search(dica or ""):
        return True
    if gabarito:
        alvos = _valores_de(gabarito)
        if alvos:
            da_dica = _valores_de(re.sub(r"\b(?:linhas?|passos?|etapas?)\s+\d+", "", dica or "", flags=re.I))
            da_dica.extend(_valores_por_extenso(dica or ""))
            if any(abs(v - g) <= 1e-9 * max(1.0, abs(g)) for v in da_dica for g in alvos):
                return True
    return False


def validar(bruto: str | dict[str, Any], total_linhas: int, gabarito: str | None = None) -> Revisao | None:
    """Confere a resposta do modelo. None quando ela não serve (JSON quebrado, linha fora da resolução,
    tipo desconhecido, nota proibida ou resposta entregue): nesse caso vale só o verificador."""
    try:
        dados = json.loads(bruto) if isinstance(bruto, str) else dict(bruto)
    except (TypeError, ValueError):
        return None
    if not isinstance(dados, dict):
        return None
    tipo = dados.get("kind")
    if tipo not in TIPOS:
        return None
    linha = dados.get("first_error_line")
    if linha is not None:
        if isinstance(linha, bool) or not isinstance(linha, int):
            return None
        if not 1 <= linha <= total_linhas:
            return None
    if (linha is None) != (tipo == "nenhum"):
        return None
    dica = _texto(dados.get("hint"), LIMITE_DICA)
    explicacao = _texto(dados.get("explanation"), 600)
    if _tem_nota(dica) or _tem_nota(explicacao):
        return None
    if _INJECAO_PROIBIDA.search(dica) or _INJECAO_PROIBIDA.search(explicacao):
        return None
    if linha is not None and dica and _entrega_resposta(dica, gabarito):
        return None
    if linha is not None and dica and not dica.rstrip().endswith("?"):
        dica = ""  # a dica é sempre uma pergunta; sem pergunta, fica a dica pronta do tipo de erro
    passos = []
    for p in dados.get("steps") or []:
        try:
            nota_passo = _texto(p.get("note"), 200)
            if _tem_nota(nota_passo):
                return None
            passos.append(PassoRevisado(linha=int(p["line"]), ok=bool(p["ok"]), nota=nota_passo))
        except (KeyError, TypeError, ValueError):
            continue
    # Campos de nota (score, grade, nota) nunca passam: o sistema não dá nota.
    return Revisao(primeira_linha_errada=linha, tipo=tipo, dica=dica, explicacao=explicacao, passos=passos)


_CERTA = ("ok",)
_ERRO_PROVADO = ("erro",)


def juntar(verificador: dict[str, Any], revisao: Revisao | None) -> Revisao:
    """Junta o veredito do verificador (cas.verificar) com a revisão da IA. O verificador manda na conta:

    - a IA acusa erro de conta numa linha que o verificador provou certa: a IA está errada e é ignorada;
    - o verificador provou um erro antes do que a IA achou (ou a IA não achou nada): vale o do verificador;
    - elevar ao quadrado é um passo permitido (aviso): se a IA o acusa e o verificador provou o erro de verdade
      mais adiante (manter a raiz falsa), vale o do verificador, como erro lógico;
    - sem revisão (IA desligada ou fora do ar), vale só o verificador.
    """
    linhas = verificador.get("linhas", [])
    estado = {l["linha"]: l.get("estado") for l in linhas}
    erro_cas = next((l for l in linhas if l.get("estado") in _ERRO_PROVADO), None)

    if revisao is None:
        if erro_cas is None:
            return Revisao(None, "nenhum", "", "", origem=None)
        logico = erro_cas.get("tipo") in ("perdeu_solucoes", "ganhou_solucoes", "raiz_falsa", "faltou_solucao")
        return Revisao(erro_cas["linha"], "logico" if logico else "algebrico", "", "", origem="cas")

    r = Revisao(revisao.primeira_linha_errada, revisao.tipo, revisao.dica, revisao.explicacao, revisao.passos, "ia")
    primeira = r.primeira_linha_errada
    if primeira is not None and estado.get(primeira) in _CERTA and r.tipo == "algebrico":
        r = Revisao(None, "nenhum", "", "", revisao.passos, None)
        primeira = None
    if primeira is not None and erro_cas is not None and erro_cas["linha"] > primeira and estado.get(primeira) == "aviso":
        return Revisao(erro_cas["linha"], "logico", r.dica, r.explicacao, r.passos, "cas+ia")
    if erro_cas is not None and (primeira is None or erro_cas["linha"] < primeira):
        logico = erro_cas.get("tipo") in ("perdeu_solucoes", "ganhou_solucoes", "raiz_falsa", "faltou_solucao")
        tipo = r.tipo if primeira == erro_cas["linha"] and r.tipo != "nenhum" else ("logico" if logico else "algebrico")
        # A dica da IA era sobre outra linha: não serve para esta.
        return Revisao(erro_cas["linha"], tipo, "", "", r.passos, "cas")
    if erro_cas is not None and primeira == erro_cas["linha"]:
        return Revisao(primeira, r.tipo, r.dica, r.explicacao, r.passos, "cas+ia")
    return r
