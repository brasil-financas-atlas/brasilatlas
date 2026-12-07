"""
Verificador simbólico do caderno inteligente (sistema de álgebra computacional).

Recebe as linhas que o aluno escreveu, uma por passo, e diz para cada uma se ela
decorre da anterior. Não adivinha: só marca erro quando consegue provar.

Roda no navegador (Pyodide, dentro de um Web Worker) e também no Python comum,
onde os testes de test_cas.py rodam.

Entrada aceita em cada linha (o aluno digita como numa calculadora, ou vem LaTeX
da leitura da letra):
  2x + 3 = 7          x = (7 - 3)/2        M = 2000(1,1)^2 = 2420
  = 2420  (continua a conta da linha de cima)
  10% de 250  ->  escreva 10% * 250 ou 0,1 * 250
  x = 2 ou x = -3     x = \\pm 3           \\frac{7-3}{2}     \\sqrt{x+2}
Números no formato brasileiro: 1.000,50 é mil e cinquenta centavos; 1,1 é um vírgula um.
"""

from __future__ import annotations

import re
import string
from typing import Any

import sympy as sp
from sympy.parsing.sympy_parser import (
    convert_xor,
    implicit_multiplication,
    parse_expr,
    rationalize,
    standard_transformations,
)

TOLERANCIA_CENTAVOS = sp.Rational(1, 100)  # diferença aceita em respostas com dinheiro
TOLERANCIA_RELATIVA = sp.Rational(1, 10**9)

_TRANSFORMACOES = standard_transformations + (implicit_multiplication, convert_xor, rationalize)
_TRANSFORMACOES_TELA = standard_transformations + (implicit_multiplication, convert_xor)  # mantém 1,1 como decimal

# Toda letra vira variável comum. Sem isto, o SymPy leria E como a constante de Euler,
# S, N, O e Q como funções internas, e I como unidade imaginária.
_LOCAIS: dict[str, Any] = {letra: sp.Symbol(letra) for letra in string.ascii_letters}
_LOCAIS.update(
    {
        "VF": sp.Symbol("VF"),
        "VP": sp.Symbol("VP"),
        "PMT": sp.Symbol("PMT"),
        "sqrt": sp.sqrt,
        "raiz": sp.sqrt,
        "log": sp.log,
        "ln": sp.log,
        "exp": sp.exp,
        "pi": sp.pi,
    }
)


class ErroLeitura(ValueError):
    """A linha não pôde ser entendida (não é erro do aluno na matemática)."""


# --------------------------------------------------------------------------
# Normalização: texto do aluno ou LaTeX -> texto que o SymPy entende
# --------------------------------------------------------------------------

def _trocar_frac(texto: str) -> str:
    """\\frac{a}{b} -> ((a)/(b)), inclusive aninhadas."""
    saida = texto
    while True:
        i = saida.find("\\frac")
        if i < 0:
            return saida
        j = i + len("\\frac")
        partes = []
        for _ in range(2):
            while j < len(saida) and saida[j] == " ":
                j += 1
            if j >= len(saida) or saida[j] != "{":
                raise ErroLeitura("fração incompleta")
            nivel, k = 0, j
            while k < len(saida):
                if saida[k] == "{":
                    nivel += 1
                elif saida[k] == "}":
                    nivel -= 1
                    if nivel == 0:
                        break
                k += 1
            if nivel != 0:
                raise ErroLeitura("chaves sem fechar")
            partes.append(saida[j + 1 : k])
            j = k + 1
        saida = saida[:i] + f"(({partes[0]})/({partes[1]}))" + saida[j:]


def _trocar_numero_br(m: re.Match[str]) -> str:
    n = m.group(0)
    if re.fullmatch(r"\d{1,3}(\.\d{3})+(,\d+)?", n):
        return n.replace(".", "").replace(",", ".")  # 1.000,50 -> 1000.50
    return n.replace(",", ".")  # 1,1 -> 1.1 ; 1.5 continua 1.5


def normalizar(texto: str) -> str:
    t = str(texto or "").strip()
    t = t.replace("\\left", "").replace("\\right", "")
    t = re.sub(r"\\(cdot|times)", "*", t)
    t = t.replace("×", "*").replace("·", "*").replace("÷", "/").replace("\\div", "/")
    t = t.replace("−", "-").replace("–", "-")
    t = re.sub(r"R\s*\\?\$", "", t)  # R$ 2.000 -> 2.000
    t = t.replace("\\,", " ").replace("\\;", " ").replace("\\ ", " ")
    t = _trocar_frac(t)
    t = re.sub(r"\\sqrt\s*\[([^\]]+)\]\s*\{", r"root_n(\1)(", t)
    t = re.sub(r"\\sqrt\s*\{", "sqrt(", t)
    t = re.sub(r"\\pm|±", "+-", t)
    t = t.replace("\\pi", "pi").replace("\\ln", "ln").replace("\\log", "log")
    t = t.replace("{", "(").replace("}", ")")
    t = t.replace("\\%", "%")
    t = re.sub(r"\d[\d.,]*", _trocar_numero_br, t)
    t = re.sub(r"(\d+(?:\.\d+)?)\s*%", r"(\1/100)", t)
    t = re.sub(r"\^", "**", t)
    t = re.sub(r"\s+", " ", t).strip()
    if "\\" in t:
        raise ErroLeitura("comando LaTeX não reconhecido")
    return t


def _ler_expressao(texto: str, ja_normalizado: bool = False) -> sp.Expr:
    # Normalizar duas vezes estraga números: "1,113" vira "1.113" e, na segunda vez,
    # "1.113" seria lido como mil cento e treze. Quem já normalizou avisa.
    t = texto.strip() if ja_normalizado else normalizar(texto)
    if not t:
        raise ErroLeitura("vazia")
    t = re.sub(r"root_n\(([^)]+)\)\(", r"root_n(\1, ", t)
    try:
        locais = dict(_LOCAIS, root_n=lambda n, x: sp.root(x, n))
        expr = parse_expr(t, local_dict=locais, transformations=_TRANSFORMACOES, evaluate=True)
    except Exception as erro:  # noqa: BLE001 - qualquer falha de leitura vira ErroLeitura
        raise ErroLeitura(str(erro)) from erro
    if not isinstance(expr, sp.Expr):
        raise ErroLeitura("não é uma expressão")
    return expr


# --------------------------------------------------------------------------
# Significado de uma linha
# --------------------------------------------------------------------------

class Linha:
    """O que a linha afirma: uma expressão, uma equação ou um conjunto de soluções."""

    def __init__(self, tipo: str, expr: sp.Expr | None = None, eq: sp.Expr | None = None,
                 variavel: sp.Symbol | None = None, valores: list[sp.Expr] | None = None,
                 lados: tuple[sp.Expr, sp.Expr] | None = None):
        self.tipo = tipo  # "expressao" | "equacao" | "solucoes"
        self.expr = expr
        self.eq = eq  # lado esquerdo menos lado direito
        self.variavel = variavel
        self.valores = valores or []
        self.lados = lados  # (esquerda, direita), para reconhecer erro de sinal ao mudar de lado
        self.texto_normalizado: str | None = None

    def como_equacao(self) -> sp.Expr | None:
        if self.tipo == "equacao":
            return self.eq
        if self.tipo == "solucoes" and len(self.valores) == 1:
            return self.variavel - self.valores[0]
        return None


def _latex(expr: sp.Expr) -> str:
    texto = re.sub(r"(\d)\.(\d)", r"\1{,}\2", sp.latex(expr))
    # O SymPy junta "5000" e "{1,08}^{3}" só com espaço, o que na tela vira "50001,08³": põe o ponto de vezes.
    return re.sub(r"(\d\}?)\s+(\{?\d)", r"\1 \\cdot \2", texto)


def _iguais(a: sp.Expr, b: sp.Expr) -> tuple[bool | None, bool]:
    """(são iguais?, só por arredondamento?). None quando não dá para decidir."""
    dif = sp.simplify(a - b)
    if dif == 0:
        return True, False
    if not dif.free_symbols:
        try:
            v = abs(complex(sp.N(dif, 30)))
            ref = max(abs(complex(sp.N(a, 30))), abs(complex(sp.N(b, 30))), 1e-30)
        except (TypeError, ValueError):
            return None, False
        if v <= float(TOLERANCIA_RELATIVA) * ref:
            return True, False
        if v <= float(TOLERANCIA_CENTAVOS) / 2 + 1e-12:
            return True, True
        return False, False
    # Com variáveis: testa alguns valores antes de desistir.
    simbolos = sorted(dif.free_symbols, key=str)
    try:
        for tentativa in (sp.Rational(3, 7), sp.Rational(-5, 3), sp.Rational(11, 2)):
            v = complex(sp.N(dif.subs({s: tentativa + k for k, s in enumerate(simbolos)}), 30))
            if abs(v) > 1e-9:
                return False, False
    except (TypeError, ValueError, ZeroDivisionError):
        return None, False
    return None, False


def _significado(texto: str, anterior: Linha | None) -> tuple[Linha, list[str]]:
    """Lê a linha. Devolve o significado e notas (erros de conta dentro da própria linha)."""
    bruto = str(texto).strip()
    continuacao = bruto.startswith("=")
    if continuacao:
        bruto = bruto[1:]

    t = normalizar(bruto)
    t = re.sub(r"\\pm|±", "+-", t)
    alternativas = re.split(r"\s+(?:ou|or)\s+|;|\\lor", t)
    if len(alternativas) > 1 or "+-" in t:
        return _ler_solucoes(alternativas)

    partes = [p for p in re.split(r"(?<![<>!=])=(?!=)", t)]
    if any(not p.strip() for p in partes):
        raise ErroLeitura("lado vazio")
    exprs = [_ler_expressao(p, ja_normalizado=True) for p in partes]
    notas: list[str] = []

    variavel_continuada = None
    if continuacao:
        if anterior is not None and anterior.tipo == "expressao":
            exprs = [anterior.expr, *exprs]
        elif anterior is not None and anterior.tipo == "solucoes" and len(anterior.valores) == 1:
            # "M = 2000(1,1)^2" e depois "= 2000 * 1,21": continua o valor de M.
            variavel_continuada = anterior.variavel
            exprs = [anterior.valores[0], *exprs]
        else:
            raise ErroLeitura("linha começa com = sem conta acima")

    # Corrente a = b = c: cada igualdade do meio precisa valer.
    for k in range(1, len(exprs) - 1):
        ok, _ = _iguais(exprs[k], exprs[k + 1])
        if ok is False:
            notas.append(f"conta_interna:{k}:" + _tipo_erro_numerico(exprs[k], exprs[k + 1]))

    if len(exprs) == 1:
        return Linha("expressao", expr=exprs[0]), notas

    esquerda, direita = exprs[0], exprs[-1]
    livres = (esquerda - direita).free_symbols
    if continuacao:
        # "= 2420": o passo da linha de cima para esta é julgado como um passo comum.
        if variavel_continuada is not None:
            return Linha("solucoes", variavel=variavel_continuada, valores=[direita]), notas
        return Linha("expressao", expr=direita), notas
    if not livres:
        # Afirmação numérica "2000 * 1,21 = 2420": precisa ser verdadeira.
        if len(exprs) == 2 and _iguais(esquerda, direita)[0] is False:
            notas.append("conta_interna:0:" + _tipo_erro_numerico(esquerda, direita))
        return Linha("expressao", expr=direita), notas

    # Equação de verdade. "x = 5" com o número sozinho vira conjunto de soluções.
    if isinstance(esquerda, sp.Symbol) and not direita.free_symbols:
        return Linha("solucoes", variavel=esquerda, valores=[direita]), notas
    if isinstance(direita, sp.Symbol) and not esquerda.free_symbols:
        return Linha("solucoes", variavel=direita, valores=[esquerda]), notas
    variavel = sorted(livres, key=str)[0] if len(livres) == 1 else None
    return Linha("equacao", eq=esquerda - direita, variavel=variavel, lados=(esquerda, direita)), notas


def _ler_solucoes(alternativas: list[str]) -> tuple[Linha, list[str]]:
    variavel = None
    valores: list[sp.Expr] = []
    for alt in alternativas:
        if "=" not in alt:
            raise ErroLeitura("solução sem =")
        esq, dir_ = alt.split("=", 1)
        simbolo = _ler_expressao(esq, ja_normalizado=True)
        if not isinstance(simbolo, sp.Symbol) or (variavel is not None and simbolo != variavel):
            raise ErroLeitura("soluções de variáveis diferentes")
        variavel = simbolo
        if "+-" in dir_:
            base = dir_.replace("+-", "+", 1)
            menos = dir_.replace("+-", "-", 1)
            valores += [_ler_expressao(base, ja_normalizado=True), _ler_expressao(menos, ja_normalizado=True)]
        else:
            valores.append(_ler_expressao(dir_, ja_normalizado=True))
    return Linha("solucoes", variavel=variavel, valores=valores), []


# --------------------------------------------------------------------------
# Comparação entre linhas
# --------------------------------------------------------------------------

def _conjunto(linha: Linha, variavel: sp.Symbol) -> sp.Set | None:
    if linha.tipo == "solucoes":
        if linha.variavel != variavel:
            return None
        return sp.FiniteSet(*linha.valores)
    if linha.tipo == "equacao" and linha.variavel == variavel:
        try:
            conj = sp.solveset(linha.eq, variavel, domain=sp.S.Reals)
        except Exception:  # noqa: BLE001
            return None
        if isinstance(conj, sp.ConditionSet):
            return None
        return conj
    return None


def _contido(a: sp.Set, b: sp.Set) -> bool | None:
    """a está contido em b? Conjuntos finitos comparados com tolerância de centavos."""
    if isinstance(a, sp.FiniteSet) and isinstance(b, sp.FiniteSet):
        for x in a:
            if not any(_iguais(x, y)[0] for y in b):
                return False
        return True
    try:
        r = a.is_subset(b)
    except Exception:  # noqa: BLE001
        return None
    return r


def _tipo_erro_numerico(certo: sp.Expr, obtido: sp.Expr) -> str:
    try:
        c = complex(sp.N(certo, 30))
        o = complex(sp.N(obtido, 30))
    except (TypeError, ValueError):
        return "algebra"
    if c.imag or o.imag:
        return "algebra"
    c, o = c.real, o.real
    if c != 0 and abs(o + c) <= 1e-9 * abs(c):
        return "sinal"
    if c != 0 and o != 0:
        razao = o / c
        for fator, tipo in ((100, "porcentagem"), (0.01, "porcentagem"), (10, "virgula"),
                            (0.1, "virgula"), (1000, "virgula"), (0.001, "virgula")):
            if abs(razao - fator) <= 1e-9 * fator:
                return tipo
        if abs(o - c) / abs(c) < 0.01:
            return "arredondamento"
    return "conta"


def _mudou_de_lado_sem_trocar_sinal(anterior: Linha, atual: Linha) -> bool:
    """Passar um termo para o outro lado sem trocar o sinal muda a equação em 2 vezes o termo."""
    if anterior.lados is None:
        return False
    e1, e2 = anterior.eq, atual.como_equacao()
    if e1 is None or e2 is None:
        return False
    termos = [*sp.Add.make_args(sp.expand(anterior.lados[0])), *sp.Add.make_args(sp.expand(anterior.lados[1]))]
    # A linha nova pode estar multiplicada por uma constante (ex.: já dividiu pelo coeficiente).
    for t in termos:
        for sinal in (2, -2):
            try:
                errada = e1 + sinal * t
                razao = sp.simplify(e2 / errada) if errada != 0 else None
            except Exception:  # noqa: BLE001
                continue
            if razao is not None and razao != 0 and not razao.free_symbols:
                return True
    return False


def _usa_o_resultado(valor: sp.Expr, atual: Linha) -> bool:
    """A linha nova contém, como número, o resultado da linha de cima?"""
    if valor.free_symbols or atual.texto_normalizado is None:
        return False
    for pedaco in re.findall(r"\d+(?:\.\d+)?", atual.texto_normalizado):
        if _iguais(sp.Rational(pedaco), valor)[0]:
            return True
    return False


def _comparar(anterior: Linha, atual: Linha) -> dict[str, Any]:
    """Veredito de um passo: ok, erro, aviso ou indeciso, com o tipo."""
    if anterior.tipo == "expressao" and atual.tipo == "expressao":
        ok, arred = _iguais(anterior.expr, atual.expr)
        if ok:
            return {"estado": "ok", "nota": "arredondamento" if arred else None}
        if ok is False and _usa_o_resultado(anterior.expr, atual):
            # "= 225" e depois "225 * 0,95": conta nova que parte do resultado de cima.
            return {"estado": "inicio", "nota": "nova_conta"}
        if ok is False:
            return {"estado": "erro", "tipo": _tipo_erro_numerico(anterior.expr, atual.expr)
                    if not (anterior.expr.free_symbols or atual.expr.free_symbols) else "algebra"}
        return {"estado": "indeciso"}

    variaveis = {l.variavel for l in (anterior, atual) if l.tipo in ("equacao", "solucoes")}
    if len(variaveis) == 1 and None not in variaveis and anterior.tipo != "expressao" and atual.tipo != "expressao":
        v = variaveis.pop()
        a, b = _conjunto(anterior, v), _conjunto(atual, v)
        if a is None or b is None:
            return {"estado": "indeciso"}
        b_em_a, a_em_b = _contido(b, a), _contido(a, b)
        if b_em_a and a_em_b:
            return {"estado": "ok"}
        if a_em_b and b_em_a is False:
            return {"estado": "aviso", "tipo": "ganhou_solucoes"}
        if b_em_a and a_em_b is False:
            return {"estado": "erro", "tipo": "perdeu_solucoes"}
        if b_em_a is None or a_em_b is None:
            return {"estado": "indeciso"}
        tipo = "algebra"
        if _mudou_de_lado_sem_trocar_sinal(anterior, atual):
            tipo = "sinal"
        elif isinstance(a, sp.FiniteSet) and isinstance(b, sp.FiniteSet) and len(a) == len(b) == 1:
            tipo = _tipo_erro_numerico(next(iter(a)), next(iter(b)))
            if tipo == "conta" and anterior.tipo == "equacao":
                tipo = "algebra"
        return {"estado": "erro", "tipo": tipo}

    if anterior.tipo == "equacao" and atual.tipo == "equacao" and anterior.variavel is None:
        # Equação com várias letras: equivalente se uma for múltiplo constante da outra.
        try:
            razao = sp.simplify(anterior.eq / atual.eq)
        except Exception:  # noqa: BLE001
            return {"estado": "indeciso"}
        if razao != 0 and not razao.free_symbols:
            return {"estado": "ok"}
        if _mesmas_letras_equivalentes(anterior.eq, atual.eq):
            return {"estado": "ok"}
        if (atual.eq.free_symbols < anterior.eq.free_symbols):
            return {"estado": "indeciso", "nota": "substituicao"}
        return {"estado": "indeciso"}

    if atual.tipo != "expressao" and anterior.tipo == "equacao" and anterior.variavel is None:
        return {"estado": "indeciso", "nota": "substituicao"}
    return {"estado": "indeciso"}


def _so_descartou_raizes_falsas(original: Linha | None, anterior: Linha, atual: Linha) -> bool:
    """Tirar uma raiz que não serve na equação original é certo (ex.: depois de elevar ao quadrado)."""
    if original is None or original is anterior or original.variavel is None:
        return False
    v = original.variavel
    a, b, o = _conjunto(anterior, v), _conjunto(atual, v), _conjunto(original, v)
    if not all(isinstance(c, sp.FiniteSet) for c in (a, b, o)):
        return False
    retiradas = [x for x in a if not any(_iguais(x, y)[0] for y in b)]
    return bool(retiradas) and not any(_iguais(x, y)[0] for x in retiradas for y in o)


def _mesmas_letras_equivalentes(eq1: sp.Expr, eq2: sp.Expr) -> bool | None:
    """Duas equações com várias letras dizem o mesmo? Isola uma letra nas duas e compara."""
    for s in sorted(eq1.free_symbols & eq2.free_symbols, key=str):
        try:
            sol1, sol2 = sp.solve(eq1, s), sp.solve(eq2, s)
        except Exception:  # noqa: BLE001
            continue
        if not sol1 or not sol2 or len(sol1) != len(sol2):
            continue
        if all(any(sp.simplify(x - y) == 0 for y in sol2) for x in sol1):
            return True
    return None


# --------------------------------------------------------------------------
# Resposta final
# --------------------------------------------------------------------------

def _numeros_do_gabarito(texto: str) -> list[sp.Expr]:
    valores = []
    for pedaco in re.findall(r"-?\s*\d[\d.,]*\s*%?", str(texto or "")):
        try:
            valores.append(_ler_expressao(pedaco.replace(" ", "").rstrip(".,")))
        except ErroLeitura:
            continue
    return valores


def _valor_final(linha: Linha) -> sp.Expr | None:
    if linha.tipo == "expressao" and not linha.expr.free_symbols:
        return linha.expr
    if linha.tipo == "solucoes" and len(linha.valores) == 1 and not linha.valores[0].free_symbols:
        return linha.valores[0]
    return None


def _valores_finais(linha: Linha) -> list[sp.Expr]:
    if linha.tipo == "solucoes" and len(linha.valores) > 1 and not any(v.free_symbols for v in linha.valores):
        return list(linha.valores)
    return []


_CONTA_FECHADA = re.compile(r"=\s*-?\s*[\d.,]+\s*%?\s*$")


def _conta_fechada(texto: str | None) -> bool:
    """A linha é uma conta inteira com o resultado escrito: "5000 * 1,24 = 6200" (e não "= 6200")."""
    t = str(texto or "").strip()
    return bool(t) and not t.startswith("=") and bool(_CONTA_FECHADA.search(t))


def verificar(linhas: list[str], gabarito: str | None = None) -> dict[str, Any]:
    """
    Confere a resolução passo a passo.

    Devolve:
      linhas: uma entrada por linha, com estado (ok, erro, aviso, indeciso, inicio,
              ilegivel, vazia), tipo do erro, nota e o LaTeX para mostrar na tela;
      primeiro_erro: número da primeira linha com erro provado (contando de 1) ou None;
      final: confere | nao_confere | raiz_falsa | faltou_solucao | sem_valor | sem_gabarito.
    """
    resultado: list[dict[str, Any]] = []
    significados: list[Linha | None] = []
    anterior: Linha | None = None
    texto_anterior: str | None = None
    original: Linha | None = None

    for numero, texto in enumerate(linhas, start=1):
        item: dict[str, Any] = {"linha": numero, "estado": "inicio", "tipo": None, "nota": None, "latex": None}
        if not str(texto or "").strip():
            item["estado"] = "vazia"
            resultado.append(item)
            significados.append(None)
            continue
        try:
            atual, notas = _significado(texto, anterior)
            if not str(texto).strip().startswith("="):
                atual.texto_normalizado = normalizar(texto)
        except ErroLeitura as erro:
            item.update(estado="ilegivel", nota=str(erro))
            resultado.append(item)
            significados.append(None)
            anterior = None  # a próxima linha não é comparada com algo que não entendemos
            continue

        item["latex"] = _latex_da_linha(texto, atual)
        internas = [n for n in notas if n.startswith("conta_interna")]
        if internas:
            item.update(estado="erro", tipo=internas[0].split(":")[2], nota="conta_interna")
        elif anterior is not None:
            veredito = _comparar(anterior, atual)
            if veredito.get("tipo") == "perdeu_solucoes" and _so_descartou_raizes_falsas(original, anterior, atual):
                veredito = {"estado": "ok", "nota": "descartou_raiz_falsa"}
            if (
                veredito.get("estado") == "erro"
                and veredito.get("tipo") == "conta"
                and _conta_fechada(texto_anterior)
                and _conta_fechada(texto)
            ):
                # Duas contas completas, cada uma certa por dentro: é uma conta nova, não um passo
                # da de cima (ex.: calcular os juros compostos e depois os simples, para comparar).
                veredito = {"estado": "inicio", "nota": "nova_conta"}
            item.update(veredito)
        if original is None and atual.tipo in ("equacao", "solucoes") and atual.variavel is not None:
            original = atual
        resultado.append(item)
        significados.append(atual)
        anterior = atual
        texto_anterior = texto

    # Resposta final contra a equação ORIGINAL (pega raiz falsa e solução esquecida).
    ultima = next((s for s in reversed(significados) if s is not None), None)
    final = "sem_valor"
    if ultima is not None and original is not None and ultima is not original and ultima.tipo == "solucoes":
        a, b = _conjunto(original, ultima.variavel), _conjunto(ultima, ultima.variavel)
        if a is not None and b is not None:
            if _contido(b, a) is False:
                final = "raiz_falsa"
            elif _contido(a, b) is False:
                final = "faltou_solucao"
    if final in ("raiz_falsa", "faltou_solucao"):
        indice = max(i for i, s in enumerate(significados) if s is ultima)
        if not any(r["estado"] == "erro" for r in resultado):
            resultado[indice].update(estado="erro" if final == "raiz_falsa" else "aviso", tipo=final)
    elif ultima is not None:
        valor = _valor_final(ultima)
        varios = _valores_finais(ultima)
        if valor is None and varios and gabarito:
            # Mais de uma solução ("x = 2 ou x = 3"): o conjunto precisa ser o do gabarito.
            candidatos = _numeros_do_gabarito(gabarito)
            casa = all(any(_iguais(v, c)[0] for c in candidatos) for v in varios)
            cobre = all(any(_iguais(v, c)[0] for v in varios) for c in candidatos)
            final = "confere" if casa and cobre else "nao_confere"
        elif valor is None:
            final = "sem_valor"
        elif not gabarito:
            final = "sem_gabarito"
        else:
            candidatos = _numeros_do_gabarito(gabarito)
            final = "confere" if any(_iguais(valor, c)[0] for c in candidatos) else "nao_confere"

    primeiro = next((r["linha"] for r in resultado if r["estado"] == "erro"), None)
    return {
        "linhas": resultado,
        "primeiro_erro": primeiro,
        "tipo_erro": next((r["tipo"] for r in resultado if r["estado"] == "erro"), None),
        "final": final,
    }


def _latex_da_linha(texto: str, linha: Linha) -> str | None:
    try:
        bruto = str(texto).strip()
        prefixo = "= " if bruto.startswith("=") else ""
        if prefixo:
            bruto = bruto[1:]
        t = re.sub(r"\\pm|±", "+-", normalizar(bruto))
        if linha.tipo == "solucoes" and (re.search(r"\s(?:ou|or)\s|;", t) or "+-" in t):
            v = sp.latex(linha.variavel)
            return " \\text{ ou } ".join(f"{v} = {_latex(x)}" for x in linha.valores)
        partes = re.split(r"(?<![<>!=])=(?!=)", t)
        locais = dict(_LOCAIS, root_n=lambda n, x: sp.root(x, n))
        latex = []
        for p in partes:
            p = re.sub(r"root_n\(([^)]+)\)\(", r"root_n(\1, ", p)
            e = parse_expr(p, local_dict=locais, transformations=_TRANSFORMACOES_TELA, evaluate=False)
            latex.append(_latex(e))
        return prefixo + " = ".join(latex)
    except Exception:  # noqa: BLE001 - LaTeX é só para mostrar; sem ele a tela mostra o texto
        return None
