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
  10% de 250 = 25     250 * 0,9 = 225      preço final = R$ 213,75   Resposta: 213,75
  x = 2 ou x = -3     x = \\pm 3           \\frac{7-3}{2}     \\sqrt{x+2}
  \\int x^2 dx = \\frac{x^3}{3} + C          \\ln|1+x|           x = 2 \\text{ ou } x = 3
Números no formato brasileiro: 1.000,50 é mil e cinquenta centavos; 1,1 é um vírgula um.

Integrais são conferidas derivando: duas primitivas são iguais (a menos da constante)
exatamente quando têm a mesma derivada. O "dx" pode faltar, como o aluno costuma escrever.
"""

from __future__ import annotations

import math
import re
import string
from typing import Any

import sympy as sp
from sympy.parsing.sympy_parser import (
    convert_xor,
    split_symbols_custom,
    implicit_multiplication,
    parse_expr,
    rationalize,
    standard_transformations,
)

TOLERANCIA_CENTAVOS = sp.Rational(1, 100)  # diferença aceita em respostas com dinheiro
TOLERANCIA_RELATIVA = sp.Rational(1, 10**9)

_NOME_SUBSCRITO_RE = re.compile(r"^[A-Za-z]_(?:[A-Za-z0-9]+|oo)$")


def _separar_letras(nome: str) -> bool:
    """"2ab" é 2 vezes a vezes b: toda letra é uma variável. Nomes conhecidos (VF, sqrt, ln...) ficam inteiros."""
    return (
        nome not in _LOCAIS
        and nome != "root_n"
        and not nome.startswith("_ARRED")
        and not nome.startswith("_U_")
        and not _NOME_SUBSCRITO_RE.fullmatch(nome)
    )


_SEPARAR = split_symbols_custom(_separar_letras)
_TRANSFORMACOES = standard_transformations + (_SEPARAR, implicit_multiplication, convert_xor, rationalize)
_TRANSFORMACOES_TELA = standard_transformations + (_SEPARAR, implicit_multiplication, convert_xor)  # mantém 1,1 como decimal

# Símbolos internos para unidades físicas (nunca tratados como incógnitas algébricas).
_U_M = sp.Symbol("_U_m", positive=True)
_U_S = sp.Symbol("_U_s", positive=True)
_U_G = sp.Symbol("_U_g", positive=True)
_U_A = sp.Symbol("_U_A", positive=True)
_U_DEG = sp.Symbol("_U_deg", positive=True)
_U_MES = sp.Symbol("_U_mes", positive=True)

_UNIDADE_SIMBOLOS: dict[str, sp.Symbol] = {
    nome: sp.Symbol(nome, positive=True)
    for nome in (
        "_U_km", "_U_hm", "_U_dam", "_U_m", "_U_dm", "_U_cm", "_U_mm", "_U_ha",
        "_U_L", "_U_mL",
        "_U_kg", "_U_g", "_U_mg",
        "_U_s", "_U_min", "_U_h", "_U_dia",
        "_U_mes", "_U_ano",
        "_U_deg",
        "_U_N", "_U_kN",
        "_U_Pa", "_U_kPa", "_U_MPa",
        "_U_J", "_U_kJ", "_U_MJ", "_U_Wh", "_U_kWh",
        "_U_W", "_U_kW", "_U_MW",
        "_U_A", "_U_mA",
        "_U_V", "_U_kV", "_U_mV",
        "_U_ohm", "_U_kohm",
        "_U_Hz",
    )
}

_U_SI_N = sp.Integer(1000) * _U_G * _U_M / (_U_S ** 2)
_U_SI_PA = _U_SI_N / (_U_M ** 2)
_U_SI_J = _U_SI_N * _U_M
_U_SI_W = _U_SI_J / _U_S
_U_SI_V = _U_SI_W / _U_A
_U_SI_OHM = _U_SI_V / _U_A

_SI_UNIDADE: dict[sp.Symbol, sp.Expr] = {
    _UNIDADE_SIMBOLOS["_U_km"]: sp.Integer(1000) * _U_M,
    _UNIDADE_SIMBOLOS["_U_hm"]: sp.Integer(100) * _U_M,
    _UNIDADE_SIMBOLOS["_U_dam"]: sp.Integer(10) * _U_M,
    _UNIDADE_SIMBOLOS["_U_m"]: _U_M,
    _UNIDADE_SIMBOLOS["_U_dm"]: sp.Rational(1, 10) * _U_M,
    _UNIDADE_SIMBOLOS["_U_cm"]: sp.Rational(1, 100) * _U_M,
    _UNIDADE_SIMBOLOS["_U_mm"]: sp.Rational(1, 1000) * _U_M,
    _UNIDADE_SIMBOLOS["_U_ha"]: sp.Integer(10000) * (_U_M ** 2),
    _UNIDADE_SIMBOLOS["_U_L"]: sp.Rational(1, 1000) * (_U_M ** 3),
    _UNIDADE_SIMBOLOS["_U_mL"]: sp.Rational(1, 1000000) * (_U_M ** 3),
    _UNIDADE_SIMBOLOS["_U_kg"]: sp.Integer(1000) * _U_G,
    _UNIDADE_SIMBOLOS["_U_g"]: _U_G,
    _UNIDADE_SIMBOLOS["_U_mg"]: sp.Rational(1, 1000) * _U_G,
    _UNIDADE_SIMBOLOS["_U_s"]: _U_S,
    _UNIDADE_SIMBOLOS["_U_min"]: sp.Integer(60) * _U_S,
    _UNIDADE_SIMBOLOS["_U_h"]: sp.Integer(3600) * _U_S,
    _UNIDADE_SIMBOLOS["_U_dia"]: sp.Integer(86400) * _U_S,
    _UNIDADE_SIMBOLOS["_U_mes"]: _U_MES,
    _UNIDADE_SIMBOLOS["_U_ano"]: sp.Integer(12) * _U_MES,
    _UNIDADE_SIMBOLOS["_U_deg"]: _U_DEG,
    _UNIDADE_SIMBOLOS["_U_N"]: _U_SI_N,
    _UNIDADE_SIMBOLOS["_U_kN"]: sp.Integer(1000) * _U_SI_N,
    _UNIDADE_SIMBOLOS["_U_Pa"]: _U_SI_PA,
    _UNIDADE_SIMBOLOS["_U_kPa"]: sp.Integer(1000) * _U_SI_PA,
    _UNIDADE_SIMBOLOS["_U_MPa"]: sp.Integer(1000000) * _U_SI_PA,
    _UNIDADE_SIMBOLOS["_U_J"]: _U_SI_J,
    _UNIDADE_SIMBOLOS["_U_kJ"]: sp.Integer(1000) * _U_SI_J,
    _UNIDADE_SIMBOLOS["_U_MJ"]: sp.Integer(1000000) * _U_SI_J,
    _UNIDADE_SIMBOLOS["_U_Wh"]: sp.Integer(3600) * _U_SI_J,
    _UNIDADE_SIMBOLOS["_U_kWh"]: sp.Integer(3600000) * _U_SI_J,
    _UNIDADE_SIMBOLOS["_U_W"]: _U_SI_W,
    _UNIDADE_SIMBOLOS["_U_kW"]: sp.Integer(1000) * _U_SI_W,
    _UNIDADE_SIMBOLOS["_U_MW"]: sp.Integer(1000000) * _U_SI_W,
    _UNIDADE_SIMBOLOS["_U_A"]: _U_A,
    _UNIDADE_SIMBOLOS["_U_mA"]: sp.Rational(1, 1000) * _U_A,
    _UNIDADE_SIMBOLOS["_U_V"]: _U_SI_V,
    _UNIDADE_SIMBOLOS["_U_kV"]: sp.Integer(1000) * _U_SI_V,
    _UNIDADE_SIMBOLOS["_U_mV"]: sp.Rational(1, 1000) * _U_SI_V,
    _UNIDADE_SIMBOLOS["_U_ohm"]: _U_SI_OHM,
    _UNIDADE_SIMBOLOS["_U_kohm"]: sp.Integer(1000) * _U_SI_OHM,
    _UNIDADE_SIMBOLOS["_U_Hz"]: sp.Integer(1) / _U_S,
}

_LATEX_UNIDADES: dict[sp.Symbol, str] = {
    _UNIDADE_SIMBOLOS["_U_km"]: r"\text{km}",
    _UNIDADE_SIMBOLOS["_U_hm"]: r"\text{hm}",
    _UNIDADE_SIMBOLOS["_U_dam"]: r"\text{dam}",
    _UNIDADE_SIMBOLOS["_U_m"]: r"\text{m}",
    _UNIDADE_SIMBOLOS["_U_dm"]: r"\text{dm}",
    _UNIDADE_SIMBOLOS["_U_cm"]: r"\text{cm}",
    _UNIDADE_SIMBOLOS["_U_mm"]: r"\text{mm}",
    _UNIDADE_SIMBOLOS["_U_ha"]: r"\text{ha}",
    _UNIDADE_SIMBOLOS["_U_L"]: r"\text{L}",
    _UNIDADE_SIMBOLOS["_U_mL"]: r"\text{mL}",
    _UNIDADE_SIMBOLOS["_U_kg"]: r"\text{kg}",
    _UNIDADE_SIMBOLOS["_U_g"]: r"\text{g}",
    _UNIDADE_SIMBOLOS["_U_mg"]: r"\text{mg}",
    _UNIDADE_SIMBOLOS["_U_s"]: r"\text{s}",
    _UNIDADE_SIMBOLOS["_U_min"]: r"\text{min}",
    _UNIDADE_SIMBOLOS["_U_h"]: r"\text{h}",
    _UNIDADE_SIMBOLOS["_U_dia"]: r"\text{dias}",
    _UNIDADE_SIMBOLOS["_U_mes"]: r"\text{meses}",
    _UNIDADE_SIMBOLOS["_U_ano"]: r"\text{anos}",
    _UNIDADE_SIMBOLOS["_U_deg"]: r"^\circ",
    _UNIDADE_SIMBOLOS["_U_N"]: r"\text{N}",
    _UNIDADE_SIMBOLOS["_U_kN"]: r"\text{kN}",
    _UNIDADE_SIMBOLOS["_U_Pa"]: r"\text{Pa}",
    _UNIDADE_SIMBOLOS["_U_kPa"]: r"\text{kPa}",
    _UNIDADE_SIMBOLOS["_U_MPa"]: r"\text{MPa}",
    _UNIDADE_SIMBOLOS["_U_J"]: r"\text{J}",
    _UNIDADE_SIMBOLOS["_U_kJ"]: r"\text{kJ}",
    _UNIDADE_SIMBOLOS["_U_MJ"]: r"\text{MJ}",
    _UNIDADE_SIMBOLOS["_U_Wh"]: r"\text{Wh}",
    _UNIDADE_SIMBOLOS["_U_kWh"]: r"\text{kWh}",
    _UNIDADE_SIMBOLOS["_U_W"]: r"\text{W}",
    _UNIDADE_SIMBOLOS["_U_kW"]: r"\text{kW}",
    _UNIDADE_SIMBOLOS["_U_MW"]: r"\text{MW}",
    _UNIDADE_SIMBOLOS["_U_A"]: r"\text{A}",
    _UNIDADE_SIMBOLOS["_U_mA"]: r"\text{mA}",
    _UNIDADE_SIMBOLOS["_U_V"]: r"\text{V}",
    _UNIDADE_SIMBOLOS["_U_kV"]: r"\text{kV}",
    _UNIDADE_SIMBOLOS["_U_mV"]: r"\text{mV}",
    _UNIDADE_SIMBOLOS["_U_ohm"]: r"\Omega",
    _UNIDADE_SIMBOLOS["_U_kohm"]: r"\text{k}\Omega",
    _UNIDADE_SIMBOLOS["_U_Hz"]: r"\text{Hz}",
    sp.Symbol("Δ"): r"\Delta",
}


def _fator_unidade_si(e: sp.Expr) -> sp.Expr | None:
    """Extrai o fator de dimensões SI de uma expressão já convertida via _para_si (sem variáveis livres)."""
    if not _simbolos_unidade(e):
        return sp.Integer(1)
    if isinstance(e, sp.Symbol):
        return e if e.name.startswith("_U_") else None
    if isinstance(e, sp.Mul):
        prod = sp.Integer(1)
        for arg in e.args:
            f = _fator_unidade_si(arg)
            if f is None:
                return None
            prod *= f
        return prod
    if isinstance(e, sp.Pow):
        if _simbolos_unidade(e.exp) or _variaveis_livres(e.exp):
            return None
        base_f = _fator_unidade_si(e.base)
        return None if base_f is None else base_f ** e.exp
    if isinstance(e, sp.Add):
        dims: set[sp.Expr] = set()
        for arg in e.args:
            if arg == 0:
                continue
            f = _fator_unidade_si(arg)
            if f is None:
                return None
            dims.add(sp.simplify(f))
        return next(iter(dims)) if len(dims) == 1 else None
    if e.func in (sp.sin, sp.cos, sp.tan):
        return sp.Integer(1)
    return None


def _tem_soma_unidades_incompativeis_si(e: sp.Expr) -> bool:
    if not _simbolos_unidade(e):
        return False
    if isinstance(e, sp.Add):
        dims_nao_triviais: set[sp.Expr] = set()
        for arg in e.args:
            if _tem_soma_unidades_incompativeis_si(arg):
                return True
            if arg == 0 or _variaveis_livres(arg):
                continue
            f = _fator_unidade_si(arg)
            if f is not None and f != sp.Integer(1):
                dims_nao_triviais.add(sp.simplify(f))
        if len(dims_nao_triviais) >= 2:
            return True
        return False
    return any(_tem_soma_unidades_incompativeis_si(arg) for arg in e.args)


def _tem_unidades_incompativeis(e: sp.Expr) -> bool:
    """Verdadeiro se `e` soma ou subtrai grandezas com dimensões físicas incompatíveis (ex.: 5 m + 3 s)."""
    if not _tem_unidade(e):
        return False
    try:
        return _tem_soma_unidades_incompativeis_si(_para_si(e))
    except Exception:  # noqa: BLE001
        return False


def _simbolos_unidade(e: sp.Expr) -> set[sp.Symbol]:
    return {s for s in e.free_symbols if s.name.startswith("_U_")}


def _variaveis_livres(e: sp.Expr) -> set[sp.Symbol]:
    return {s for s in e.free_symbols if not s.name.startswith("_U_")}


def _tem_unidade(e: sp.Expr) -> bool:
    return bool(_simbolos_unidade(e))


def _para_si(e: sp.Expr) -> sp.Expr:
    return e.xreplace(_SI_UNIDADE)


def _sem_unidades(e: sp.Expr) -> sp.Expr:
    us = _simbolos_unidade(e)
    return e.xreplace({s: sp.Integer(1) for s in us}) if us else e


def _trig_com_grau(fn: Any) -> Any:
    def _env(arg: sp.Expr) -> sp.Expr:
        if isinstance(arg, sp.Basic) and arg.has(_UNIDADE_SIMBOLOS["_U_deg"]):
            arg = arg.xreplace({_UNIDADE_SIMBOLOS["_U_deg"]: sp.pi / 180})
        return fn(arg)

    return _env


# Toda letra vira variável comum. Sem isto, o SymPy leria E como a constante de Euler,
# S, N, O e Q como funções internas, e I como unidade imaginária.
_LOCAIS: dict[str, Any] = {letra: sp.Symbol(letra) for letra in string.ascii_letters}
_LOCAIS.update(_UNIDADE_SIMBOLOS)
_LOCAIS.update(
    {
        "VF": sp.Symbol("VF"),
        "VP": sp.Symbol("VP"),
        "PMT": sp.Symbol("PMT"),
        "Δ": sp.Symbol("Δ"),
        "Delta": sp.Symbol("Δ"),
        "sqrt": sp.sqrt,
        "raiz": sp.sqrt,
        "log": lambda x, base=10: sp.log(x, base),
        "ln": sp.log,
        "exp": sp.exp,
        "pi": sp.pi,
        "oo": sp.oo,
        "sin": _trig_com_grau(sp.sin),
        "sen": _trig_com_grau(sp.sin),
        "cos": _trig_com_grau(sp.cos),
        "tan": _trig_com_grau(sp.tan),
        "tg": _trig_com_grau(sp.tan),
        "_comb": sp.binomial,
        "_arranjo": sp.ff,
        "Abs": sp.Abs,
        "Integral": sp.Integral,
    }
)

# Constantes de integração: podem aparecer depois de uma integral sem serem "letras novas".
_CONSTANTES = {"C", "K", "c", "k"}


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
            if j < len(saida) and saida[j].isalnum():
                partes.append(saida[j])  # \frac12: cada parte é um caractere só, como no LaTeX
                j += 1
                continue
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


_NUM_TOKEN_RE = re.compile(r"\d(?:[\d.,]*\d)?")
_MILHAR_UNICO_RE = re.compile(r"[1-9]\d{0,2}\.\d{3}")
_MILHAR_SEGURO_RE = re.compile(r"[1-9]\d{0,2}(?:\.\d{3}){2,}(?:,\d+)?|[1-9]\d{0,2}(?:\.\d{3})+,\d+")
_MILHAR_ZERO_FIM_RE = re.compile(r"[1-9]\d{0,2}\.\d{2}0")
_TEM_RS_RE = re.compile(r"R\s*\\?\$")


_COMB_CALL_RE = re.compile(r"(?<![A-Za-zÀ-ÿ])([CA])\s*\(\s*([^(),=]+?)\s*,\s*([^(),=]+?)\s*\)")
_COMB_SUB_RE = re.compile(r"(?<![A-Za-zÀ-ÿ])([CA])_\{\s*([^,{}]+?)\s*,\s*([^,{}]+?)\s*\}")


def _eh_par_combinatoria(a: str, b: str) -> bool:
    a, b = a.strip(), b.strip()
    if a.isdigit() and b.isdigit():
        return int(a) >= int(b)
    return bool(re.search(r"[A-Za-z]", a) or re.search(r"[A-Za-z]", b))


def _trocar_combinatoria(texto: str) -> str:
    saida = re.sub(
        r"\\binom\s*\{\s*([^{}=]+?)\s*\}\s*\{\s*([^{}=]+?)\s*\}",
        r"_comb((\1), (\2))",
        texto,
    )

    def _sub(m: re.Match[str]) -> str:
        nome, a, b = m.group(1), m.group(2).strip(), m.group(3).strip()
        if not _eh_par_combinatoria(a, b):
            return m.group(0)
        fn = "_comb" if nome == "C" else "_arranjo"
        return f"{fn}(({a}), ({b}))"

    saida = _COMB_SUB_RE.sub(_sub, saida)
    return _COMB_CALL_RE.sub(_sub, saida)


def _analisar_formato_numeros(texto: str) -> tuple[bool, bool, bool, bool]:
    """Devolve (tem_virgula_dec, tem_ponto_dec_claro, tem_milhar_unico, tem_milhar_ambiguo).
    Ignora valores inteiros precedidos por R$ (que são sempre milhar)."""
    t = _trocar_combinatoria(str(texto or "").replace("{,}", ","))
    t_sem_rs = re.sub(r"R\s*\\?\$\s*[1-9]\d{0,2}(?:\.\d{3})+(?![\d.,])", "", t)
    tem_virgula_dec = False
    tem_ponto_dec_claro = False
    tem_milhar_unico = False
    tem_milhar_ambiguo = False
    for m in _NUM_TOKEN_RE.finditer(t_sem_rs):
        n = m.group(0)
        if "," in n:
            tem_virgula_dec = True
            continue
        if "." not in n:
            continue
        if _MILHAR_SEGURO_RE.fullmatch(n):
            continue
        if _MILHAR_UNICO_RE.fullmatch(n):
            tem_milhar_unico = True
            if not _MILHAR_ZERO_FIM_RE.fullmatch(n):
                tem_milhar_ambiguo = True
        else:
            tem_ponto_dec_claro = True
    return tem_virgula_dec, tem_ponto_dec_claro, tem_milhar_unico, tem_milhar_ambiguo


def _enunciado_formato_br(enunciado: str | None) -> bool | None:
    if not enunciado:
        return None
    t = str(enunciado).replace("{,}", ",")
    tem_rs = bool(_TEM_RS_RE.search(t))
    tem_virg, tem_ponto_claro, tem_milhar_u, tem_milhar_amb = _analisar_formato_numeros(t)
    tem_milhar_seguro = any(_MILHAR_SEGURO_RE.fullmatch(m.group(0)) for m in _NUM_TOKEN_RE.finditer(t))
    if tem_ponto_claro and not tem_virg and not tem_rs:
        return False
    if tem_rs or tem_virg or tem_milhar_seguro or (tem_milhar_u and not tem_milhar_amb):
        return True
    return None


def _trocar_numero_br(m: re.Match[str], *, milhar_ponto: bool = False) -> str:
    n = m.group(0)
    if _MILHAR_SEGURO_RE.fullmatch(n):
        return n.replace(".", "").replace(",", ".")  # 1.000.000 -> 1000000 ; 1.250,50 -> 1250.50
    if milhar_ponto and _MILHAR_UNICO_RE.fullmatch(n):
        return n.replace(".", "")  # 5.000 -> 5000 ; 2.400 -> 2400 ; 1.025 -> 1025 (quando formato BR)
    return n.replace(",", ".")  # 1,1 -> 1.1 ; 0.125 e 1.025 ficam decimais


_FUNCOES = r"(?:ln|log|sqrt|exp|sin|sen|cos|tan|tg)"


def _trocar_modulos(texto: str) -> str:
    """|x| -> Abs(x). \\ln|1+x| -> ln(Abs(1+x)): o argumento da função é só o que está entre as barras."""
    saida: list[str] = []
    fechos: list[str] = []
    for ch in texto:
        if ch != "|":
            saida.append(ch)
            continue
        antes = "".join(saida).rstrip()
        abre = not fechos or not antes or antes[-1] in "(+-*/=,^" or re.search(_FUNCOES + "$", antes)
        if abre:
            depois_de_funcao = bool(antes) and re.search(_FUNCOES + "$", antes) is not None
            saida.append("(Abs(" if depois_de_funcao else "Abs(")
            fechos.append("))" if depois_de_funcao else ")")
        else:
            saida.append(fechos.pop())
    if fechos:
        raise ErroLeitura("barra de módulo sem fechar")
    return "".join(saida)


_DIFERENCIAL = re.compile(r"(?<![A-Za-z\\])d\s*([A-Za-z])(?![A-Za-z(])")


def _var_da_integral(corpo: str) -> str:
    letras = set(re.findall(r"(?<![A-Za-z\\])[A-Za-z](?![A-Za-z])", corpo))
    for v in ("x", "t", "u", "y", "z", "s", "r"):
        if v in letras:
            return v
    resto = sorted(letras - set("ABCDK"))
    return resto[0] if resto else "x"


def _pular_limites(s: str, i: int) -> int:
    """Posição depois dos limites _a**b (ou _(a)**(b)) que podem vir depois de \\int."""
    while True:
        while i < len(s) and s[i] == " ":
            i += 1
        if s.startswith("_", i):
            i += 1
        elif s.startswith("**", i):
            i += 2
        else:
            return i
        i = _fim_do_grupo(s, i)


def _fim_do_grupo(s: str, i: int) -> int:
    while i < len(s) and s[i] == " ":
        i += 1
    if i < len(s) and s[i] == "(":
        nivel = 0
        while i < len(s):
            nivel += {"(": 1, ")": -1}.get(s[i], 0)
            i += 1
            if nivel == 0:
                return i
        raise ErroLeitura("parênteses sem fechar")
    if s.startswith("oo", i):
        return i + 2
    return min(i + 1, len(s))  # como no LaTeX: sem chaves, o limite é um caractere só


def _por_diferenciais(t: str) -> str:
    """Põe o "dx" que o aluno deixou de escrever. "\\int A/(1-x) + B/(1+x)" é a integral da soma toda;
    "1/2 \\int f + 1/2 \\int g" são duas integrais: cada uma vai até o termo da próxima \\int, ou até o
    fim do seu lado do igual."""
    if "\\int" not in t or _DIFERENCIAL.search(t):
        return t
    lados, nivel, ultimo = [], 0, 0
    for i, ch in enumerate(t):
        nivel += {"(": 1, ")": -1}.get(ch, 0)
        if ch == "=" and nivel == 0:
            lados.append(t[ultimo:i])
            ultimo = i + 1
    lados.append(t[ultimo:])
    saida = []
    for lado in lados:
        inicios = [m.start() for m in re.finditer(r"\\int", lado)]
        if not inicios:
            saida.append(lado)
            continue
        pedacos, pos = [], 0
        for k, st in enumerate(inicios):
            corpo_ini = _pular_limites(lado, st + 4)
            proximo = inicios[k + 1] if k + 1 < len(inicios) else len(lado)
            fim = proximo
            if k + 1 < len(inicios):  # o termo da próxima integral começa no último + ou - antes dela
                nivel = 0
                for j in range(corpo_ini, proximo):
                    nivel += {"(": 1, ")": -1}.get(lado[j], 0)
                    if nivel == 0 and lado[j] in "+-":
                        fim = j
            corpo = lado[corpo_ini:fim].strip()
            pedacos.append(lado[pos:corpo_ini] + f" ({corpo}) d{_var_da_integral(corpo)} ")
            pos = fim
        pedacos.append(lado[pos:])
        saida.append("".join(pedacos))
    return "=".join(saida)


def _trocar_integrais(t: str) -> str:
    """\\int_a**b f dx -> Integral((f), (x, a, b)); \\int f dx -> Integral((f), x)."""
    t = _por_diferenciais(t)
    while True:
        i = t.find("\\int")
        if i < 0:
            return t
        j = i + 4
        limites: list[str] = []
        while True:
            while j < len(t) and t[j] == " ":
                j += 1
            if t.startswith("_", j) or t.startswith("**", j):
                j += 1 if t[j] == "_" else 2
                fim = _fim_do_grupo(t, j)
                limites.append(t[j:fim].strip())
                j = fim
            else:
                break
        if len(limites) not in (0, 2):
            raise ErroLeitura("limites da integral incompletos")
        nivel, k, achou = 0, j, None
        while k < len(t):
            nivel += {"(": 1, ")": -1}.get(t[k], 0)
            if nivel == 0:
                m = _DIFERENCIAL.match(t, k)
                if m and (k == j or not (t[k - 1].isalpha() or t[k - 1] == "\\")):
                    achou = m
                    break
            k += 1
        if achou is None:
            raise ErroLeitura("integral sem dx")
        corpo, v = t[j : achou.start()].strip(), achou.group(1)
        if not corpo:
            raise ErroLeitura("integral vazia")
        alvo = f"({v}, {limites[0]}, {limites[1]})" if limites else v
        t = t[:i] + f"Integral(({corpo}), {alvo})" + t[achou.end() :]


# Rótulo em palavras antes da conta: "Resposta: 213,75", "R: 213,75", "preço final = R$ 213,75".
# A primeira palavra do rótulo tem 3 letras ou mais, para não engolir uma variável como "x = 5".
_ROTULO = re.compile(
    r"^\s*(?:(?:resposta|resp\.?)\s*[:=]|r\s*:|[A-Za-zÀ-ÿ]{3,}(?:\s+[A-Za-zÀ-ÿ]{2,})*\s*[:=])\s*(?=\S)", re.I)
_FUNCOES_ROTULO = {"sen", "sin", "cos", "tan", "tg", "log", "exp", "sqrt", "pmt", "vp", "vf", "delta"}


_ROTULO_DOIS_PONTOS = re.compile(r"^[^:=]*?[A-Za-zÀ-ÿ]{3,}[^:=]*:\s*(?=\S)")  # "10% do preço: 10% de 250 = 25"
_CONECTIVO = re.compile(r"^\s*(?:logo|ent[aã]o|portanto|assim|da[ií])\s*[,;:]?\s+(?=\S)", re.I)


def _sem_rotulo(t: str) -> str:
    mc = _CONECTIVO.match(t)
    if mc:
        resto_c = t[mc.end():]
        if re.search(r"[\d=≈]", resto_c):
            t = resto_c
    m = _ROTULO.match(t) or _ROTULO_DOIS_PONTOS.match(t)
    if not m:
        return t
    if any(p.lower() in _FUNCOES_ROTULO for p in re.findall(r"[A-Za-zÀ-ÿ]+", m.group(0))):
        return t
    resto = t[m.end():]
    return resto if re.search(r"\d", resto) else t


def _trocar_dois_pontos_divisao(t: str) -> str:
    """Converte ':' escolar em divisão ('100 : 4 = 25' -> '100/4 = 25'), sem mexer em 'x=1: 1=2A'."""
    if ":" not in t:
        return t

    def _sub(m: re.Match[str]) -> str:
        esq, dir_ = t[: m.start()], t[m.end() :]
        if "=" in esq and "=" in dir_ and re.search(r"[A-Za-z]", dir_):
            return m.group(0)
        return "/"

    return re.sub(r"(?<=[\d)%A-Za-z])\s*:\s*(?=[\d(A-Za-z+-])", _sub, t)


_PCT_CALC_RE = re.compile(
    r"(^|[=(,]|=>)\s*"
    r"((?:\([^()%]*\)|\d+(?:\.\d+)?|[A-Za-z](?![A-Za-z(])))"
    r"((?:\s*[+-]\s*\d+(?:\.\d+)?\s*%(?!\s*(?:\*|/|\^|\*\*|\(|[A-Za-z])))+)"
)


def _trocar_porcentagem_calculadora(t: str) -> str:
    """'250 - 10%' -> '(250 * (1 - (10/100)))', como na calculadora; encadeia '250 - 10% - 5%'.
    Não altera '1 + 10%', '12% - 4%', '250 - 10% * 250' nem '1 + 8% * 3'."""

    def _sub(m: re.Match[str]) -> str:
        pref, base, cadeia = m.group(1), m.group(2), m.group(3)
        if base == "1":
            return m.group(0)
        expr = base
        for passo in re.finditer(r"([+-])\s*(\d+(?:\.\d+)?)\s*%", cadeia):
            expr = f"({expr} * (1 {passo.group(1)} ({passo.group(2)}/100)))"
        esp = " " if pref in ("=", "=>", ",") else ""
        return f"{pref}{esp}{expr}"

    return _PCT_CALC_RE.sub(_sub, t)


_LOG_SEM_PAR_RE = re.compile(
    r"\b(log|ln)\s+"
    r"((?:\d+(?:\.\d+)?(?:[A-Za-z](?![A-Za-z(]))?|pi(?![A-Za-z(])|[A-Za-z](?![A-Za-z(]))"
    r"(?:\s*\*\*\s*(?:\([^)]+\)|[+-]?\d+(?:\.\d+)?|[A-Za-z](?![A-Za-z(])))?)"
)
_TRIG_SEM_PAR_RE = re.compile(
    r"\b(sen|sin|cos|tan|tg)\s+"
    r"((?:\d+(?:\.\d+)?(?:\s*\*\s*_U_deg)?|pi(?:\s*/\s*\d+)?|[A-Za-z](?![A-Za-z(])))"
)
_SUBSCRITO_DIG_MAP = str.maketrans("₀₁₂₃₄₅₆₇₈₉", "0123456789")


def _ler_grupo_par(s: str, i: int) -> tuple[str, int] | None:
    if i >= len(s) or s[i] != "(":
        return None
    nivel, k = 0, i
    while k < len(s):
        if s[k] == "(":
            nivel += 1
        elif s[k] == ")":
            nivel -= 1
            if nivel == 0:
                return s[i + 1 : k], k + 1
        k += 1
    raise ErroLeitura("parênteses sem fechar")


_LOG_BASE_INI_RE = re.compile(r"\blog_")
_LOG_ARG_SIMPLES_RE = re.compile(
    r"((?:\d+(?:\.\d+)?(?:[A-Za-z](?![A-Za-z(]))?|pi(?![A-Za-z(])|[A-Za-z](?![A-Za-z(]))"
    r"(?:\s*\*\*\s*(?:\([^)]+\)|[+-]?\d+(?:\.\d+)?|[A-Za-z](?![A-Za-z(])))?)"
)


def _trocar_log_base(t: str) -> str:
    """Converte log_2(8), log_(1/2)(8), log_2 8 em log((arg), (base))."""
    if "log_" not in t:
        return t
    saida: list[str] = []
    pos = 0
    while True:
        m = _LOG_BASE_INI_RE.search(t, pos)
        if not m:
            saida.append(t[pos:])
            return "".join(saida)
        saida.append(t[pos : m.start()])
        j = m.end()
        if j < len(t) and t[j] == "(":
            grp = _ler_grupo_par(t, j)
            assert grp is not None
            base_s, j = grp
        else:
            mb = re.match(r"(\d+(?:\.\d+)?|[A-Za-z](?![A-Za-z0-9_]))", t[j:])
            if not mb:
                saida.append(t[m.start() : j])
                pos = j
                continue
            base_s = mb.group(1)
            j += mb.end()
        while j < len(t) and t[j] == " ":
            j += 1
        if j < len(t) and t[j] == "(":
            grp_a = _ler_grupo_par(t, j)
            assert grp_a is not None
            arg_s, j = grp_a
        else:
            ma = _LOG_ARG_SIMPLES_RE.match(t, j)
            if not ma:
                raise ErroLeitura("logaritmo sem argumento")
            arg_s = ma.group(1)
            j = ma.end()
        arg_s = _trocar_log_base(arg_s)
        base_s = _trocar_log_base(base_s)
        saida.append(f"log(({arg_s}), ({base_s}))")
        pos = j


_DESIGUALDADE_RE = re.compile(r"\\(?:leq?|geq?|neq)(?![A-Za-z])|[≤≥≠]")
_VAR_UNIDADE_CAND = frozenset({"m", "g", "h", "s", "l", "L", "N", "J", "W", "V", "A"})

_UNIDADE_PALAVRA_MAP: dict[str, str | None] = {
    "km": "_U_km",
    "hm": "_U_hm",
    "dam": "_U_dam",
    "dm": "_U_dm",
    "cm": "_U_cm",
    "mm": "_U_mm",
    "ha": "_U_ha",
    "kg": "_U_kg",
    "mg": "_U_mg",
    "ml": "_U_mL",
    "min": "_U_min",
    "seg": "_U_s",
    "hs": "_U_h",
    "reais": None,
    "real": None,
    "dias": "_U_dia",
    "dia": "_U_dia",
    "horas": "_U_h",
    "hora": "_U_h",
    "minutos": "_U_min",
    "minuto": "_U_min",
    "segundos": "_U_s",
    "segundo": "_U_s",
    "metros": "_U_m",
    "metro": "_U_m",
    "centimetros": "_U_cm",
    "centímetro": "_U_cm",
    "centímetros": "_U_cm",
    "centimetro": "_U_cm",
    "quilometros": "_U_km",
    "quilômetro": "_U_km",
    "quilômetros": "_U_km",
    "quilometro": "_U_km",
    "litros": "_U_L",
    "litro": "_U_L",
    "quilos": "_U_kg",
    "quilo": "_U_kg",
    "gramas": "_U_g",
    "grama": "_U_g",
    "anos": "_U_ano",
    "ano": "_U_ano",
    "meses": "_U_mes",
    "mês": "_U_mes",
    "mes": "_U_mes",
    "graus": "_U_deg",
    "grau": "_U_deg",
    "ohms": "_U_ohm",
    "ohm": "_U_ohm",
    "newtons": "_U_N",
    "newton": "_U_N",
    "pascals": "_U_Pa",
    "pascal": "_U_Pa",
    "joules": "_U_J",
    "joule": "_U_J",
    "watts": "_U_W",
    "watt": "_U_W",
    "volts": "_U_V",
    "volt": "_U_V",
    "amperes": "_U_A",
    "ampere": "_U_A",
}

_UNIDADE_SI_CS_MAP: dict[str, str] = {
    "Pa": "_U_Pa",
    "kPa": "_U_kPa",
    "MPa": "_U_MPa",
    "kN": "_U_kN",
    "kJ": "_U_kJ",
    "MJ": "_U_MJ",
    "Wh": "_U_Wh",
    "kWh": "_U_kWh",
    "kW": "_U_kW",
    "MW": "_U_MW",
    "kV": "_U_kV",
    "mV": "_U_mV",
    "mA": "_U_mA",
    "Hz": "_U_Hz",
    "Ω": "_U_ohm",
    "kΩ": "_U_kohm",
}

_UNID_COMP_MAP: dict[str, str] = {
    "km": "_U_km", "hm": "_U_hm", "dam": "_U_dam", "m": "_U_m", "dm": "_U_dm", "cm": "_U_cm", "mm": "_U_mm",
    "kg": "_U_kg", "g": "_U_g", "mg": "_U_mg",
    "L": "_U_L", "l": "_U_L", "mL": "_U_mL", "ml": "_U_mL",
    "s": "_U_s", "min": "_U_min", "seg": "_U_s", "h": "_U_h", "hs": "_U_h", "dia": "_U_dia",
    "N": "_U_N", "kN": "_U_kN", "J": "_U_J", "kJ": "_U_kJ", "W": "_U_W", "kW": "_U_kW",
    "V": "_U_V", "A": "_U_A",
}
_ANTES_UNID = r"(?:(?<=[\d)])|(?<![A-Za-zÀ-ÿ]pi)(?<=pi))"
_UNIDADE_COMPOSTA_RAW_RE = re.compile(
    rf"{_ANTES_UNID}\s*"
    r"(km|hm|dam|dm|cm|mm|kg|mg|m[lL]|kN|kJ|kW|m|g|[lL]|N|J|W|V)"
    r"(\s*(?:[²³]|\^\s*[23]|\*\*\s*[23]))?"
    r"\s*/\s*"
    r"(km|hm|dam|dm|cm|mm|min|seg|hs|dia|m[lL]|m|h|s|[lL]|A)"
    r"(\s*(?:[²³]|\^\s*[23]|\*\*\s*[23]))?"
    r"(?![A-Za-zÀ-ÿ\d(])"
)
_UNIDADE_COMPOSTA_RE = re.compile(
    rf"{_ANTES_UNID}\s*"
    r"(km|hm|dam|dm|cm|mm|kg|mg|m[lL]|kN|kJ|kW|m|g|[lL]|N|J|W|V)"
    r"(\s*\*\*\s*[23])?"
    r"\s*/\s*"
    r"(km|hm|dam|dm|cm|mm|min|seg|hs|dia|m[lL]|m|h|s|[lL]|A)"
    r"(\s*\*\*\s*[23])?"
    r"(?![A-Za-zÀ-ÿ\d(])"
)
_UNID_TERMO_RE = r"(?:\(?_U_[A-Za-z0-9]+(?:\s*\*\*\s*[23])?(?:\s*/\s*_U_[A-Za-z0-9]+(?:\s*\*\*\s*[23])?)?\)?)"
_DIV_QUANTIDADE_RE = re.compile(
    rf"({_UNID_TERMO_RE}\)?|(?<![A-Za-z0-9_])[A-Za-z](?![A-Za-z0-9_]))\s*/\s*(\d+(?:\.\d+)?\s*\*\s*{_UNID_TERMO_RE})"
)
_UNIDADE_GRAU_RE = re.compile(rf"{_ANTES_UNID}\s*[°º](?![A-Za-zÀ-ÿ(])")
_UNIDADE_OHM_RE = re.compile(rf"{_ANTES_UNID}\s*(k?Ω)(?![A-Za-zÀ-ÿ(])")
_UNIDADE_SI_CS_RE = re.compile(
    rf"{_ANTES_UNID}\s+(kPa|MPa|Pa|kWh|Wh|kN|kJ|MJ|kW|MW|kV|mV|mA|Hz)(?![A-Za-zÀ-ÿ(])"
)
_UNIDADE_MULTI_EXP_RE = re.compile(
    rf"{_ANTES_UNID}\s*(km|hm|dam|dm|cm|mm)\s*(\*\*\s*[23])(?![A-Za-zÀ-ÿ\d(])"
)
_UNIDADE_MULTI_RE = re.compile(
    rf"{_ANTES_UNID}\s+(km|hm|dam|dm|cm|mm|ha|kg|mg|m[lL]|min|seg|hs|"
    r"reais|real|dias?|horas?|minutos?|segundos?|metros?|"
    r"cent[ií]metros?|quil[oô]metros?|litros?|quilos?|gramas?|anos?|m[eê]s(?:es)?|graus?|"
    r"ohms?|newtons?|pascals?|joules?|watts?|volts?|amperes?)"
    r"(\s*\*\*\s*[23])?(?![A-Za-zÀ-ÿ(])",
    re.I,
)
_UNIDADE_1LETRA_RE = re.compile(
    rf"{_ANTES_UNID}\s+(m(?:\s*\*\*\s*[23])?|g|h|s|[lL]|N|J|W|V|A)(?=(?:\s|$|[=+\-*/,;)]|\s+x\s))(?![A-Za-zÀ-ÿ(])"
)


def _vars_proibidas_linha(texto: str) -> set[str]:
    """Detecta letras de 1 caractere usadas como variáveis algébricas na linha (ex.: '2m', 'h = 10').
    Ignora letras que aparecem dentro de unidades compostas (km/h, m/s, m/s², g/cm³)."""
    t = _UNIDADE_COMPOSTA_RAW_RE.sub(" ", str(texto or ""))
    proib: set[str] = set()
    for m in re.finditer(r"(?:^|[=+\-*/(,;])\s*([mghslLNJWVA])(?![A-Za-zÀ-ÿ])", t):
        proib.add(m.group(1))
    for m in re.finditer(r"\d([mghslLNJWVA])(?![A-Za-zÀ-ÿ])", t):
        proib.add(m.group(1))
    return proib


def _vars_proibidas_resolucao(linhas: list[str]) -> set[str]:
    proib: set[str] = set()
    for l in linhas:
        proib |= _vars_proibidas_linha(str(l or ""))
    return proib


def _trocar_unidades(t: str, vars_proibidas: set[str] | None = None) -> str:
    proib = set(vars_proibidas or ()) | _vars_proibidas_linha(t)

    def _eh_proib(letra: str) -> bool:
        return letra in proib or (letra == "l" and "L" in proib) or (letra == "L" and "l" in proib)

    def _sub_comp(m: re.Match[str]) -> str:
        num, exp_num, den, exp_den = m.group(1), (m.group(2) or "").replace(" ", ""), m.group(3), (m.group(4) or "").replace(" ", "")
        if len(num) == 1 and _eh_proib(num):
            return m.group(0)
        if len(num) == 1 and len(den) == 1 and _eh_proib(den):
            return m.group(0)
        sym_num = _UNID_COMP_MAP[num]
        sym_den = _UNID_COMP_MAP[den]
        return f" * ({sym_num}{exp_num}/{sym_den}{exp_den})"

    t = _UNIDADE_COMPOSTA_RE.sub(_sub_comp, t)
    t = _UNIDADE_GRAU_RE.sub(" * _U_deg", t)
    t = _UNIDADE_OHM_RE.sub(lambda m: f" * {_UNIDADE_SI_CS_MAP[m.group(1)]}", t)
    t = _UNIDADE_SI_CS_RE.sub(lambda m: f" * {_UNIDADE_SI_CS_MAP[m.group(1)]}", t)

    def _sub_multi_exp(m: re.Match[str]) -> str:
        u = m.group(1).lower()
        exp = m.group(2).replace(" ", "")
        sym = _UNIDADE_PALAVRA_MAP[u]
        return f" * ({sym}{exp})"

    t = _UNIDADE_MULTI_EXP_RE.sub(_sub_multi_exp, t)

    def _sub_multi(m: re.Match[str]) -> str:
        raw = m.group(1)
        exp = (m.group(2) or "").replace(" ", "")
        if raw in ("mL", "ml"):
            sym: str | None = "_U_mL"
        else:
            sym = _UNIDADE_PALAVRA_MAP.get(raw.lower())
        if sym is None:
            return ""
        return f" * ({sym}{exp})" if exp else f" * {sym}"

    t = _UNIDADE_MULTI_RE.sub(_sub_multi, t)

    def _sub_1letra(m: re.Match[str]) -> str:
        raw = m.group(1).replace(" ", "")
        letra = raw[0]
        if _eh_proib(letra):
            return m.group(0)
        if raw.startswith("m**"):
            return f" * (_U_m{raw[1:]})"
        mapa = {
            "m": "_U_m", "g": "_U_g", "h": "_U_h", "s": "_U_s", "l": "_U_L", "L": "_U_L",
            "N": "_U_N", "J": "_U_J", "W": "_U_W", "V": "_U_V", "A": "_U_A",
        }
        return f" * {mapa[letra]}"

    t = _UNIDADE_1LETRA_RE.sub(_sub_1letra, t)
    while True:
        novo = _DIV_QUANTIDADE_RE.sub(r"\1 / (\2)", t)
        if novo == t:
            break
        t = novo
    return t


_X_VEZES_RE = re.compile(r"(\d|\)|%|_U_[A-Za-z0-9]+|(?<![A-Za-zÀ-ÿ])pi)\s+[xX]\s+(?=[\d(]|pi(?![A-Za-zÀ-ÿ]))")


_SUPERSCRITO_MAP = str.maketrans("⁰¹²³⁴⁵⁶⁷⁸⁹⁻", "0123456789-")
_SUPERSCRITO_RE = re.compile(r"[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+")


def _trocar_superscritos(t: str) -> str:
    def _sub(m: re.Match[str]) -> str:
        exp = m.group(0).translate(_SUPERSCRITO_MAP)
        return f"^{exp}" if len(exp) == 1 and exp.isdigit() else f"^({exp})"

    return _SUPERSCRITO_RE.sub(_sub, t)


def normalizar(
    texto: str,
    *,
    milhar_ponto: bool | None = None,
    vars_proibidas: set[str] | None = None,
) -> str:
    t = str(texto or "").strip()
    if milhar_ponto is None:
        tem_virg, tem_ponto_claro, tem_milhar_u, tem_milhar_amb = _analisar_formato_numeros(t)
        if tem_ponto_claro and not tem_virg:
            milhar_ponto = False
        elif tem_virg or _TEM_RS_RE.search(t) or (tem_milhar_u and not tem_milhar_amb):
            milhar_ponto = True
        else:
            milhar_ponto = False
    t = re.sub(r"\\text\s*\{\s*(ou|or)\s*\}", " ou ", t)
    t = re.sub(r"\\text\s*\{\s*(e|and)\s*\}", " e ", t)
    t = re.sub(r"\\(vee|lor)(?![A-Za-z])", " ou ", t)
    t = re.sub(r"^(\\Rightarrow|\\implies|⇒|=>)\s*", "", t)  # "=> x = 2" no começo da linha
    t = re.sub(r"\\Rightarrow|\\implies|⇒", " => ", t)
    if _DESIGUALDADE_RE.search(t):
        raise ErroLeitura("desigualdade")
    t = re.sub(r"\\(displaystyle|quad|qquad|!)(?![A-Za-z])", " ", t)
    t = re.sub(r"\\approx(?![A-Za-z])", "=", t)
    t = t.replace("≈", "=")
    t = re.sub(r"\^\s*\{?\s*\\circ\s*\}?", "°", t)
    t = t.replace("{,}", ",").replace("\\mathrm{d}", "d").replace("\\infty", "oo").replace("∞", "oo")
    t = re.sub(r"\blog([₀₁₂₃₄₅₆₇₈₉]+)", lambda m: "log_" + m.group(1).translate(_SUBSCRITO_DIG_MAP), t)
    t = re.sub(r"(?<![A-Za-z])([A-Za-z])_\{\s*([A-Za-z0-9]+|oo)\s*\}", r"\1_\2", t)
    t = _trocar_combinatoria(t)
    t = _trocar_superscritos(t).replace("√(", "sqrt(")
    t = t.replace("\\left", "").replace("\\right", "")
    t = re.sub(r"\\(cdot|times)", "*", t)
    t = t.replace("×", "*").replace("·", "*").replace("÷", "/").replace("\\div", "/")
    t = t.replace("−", "-").replace("–", "-")
    # Linhas de Bhaskara (x', x'', x′, x″, x^\prime, x^{\prime\prime}): só antes de '=' (não altera f'(x)).
    t = t.replace("″", "''").replace("′", "'").replace("’", "'")
    t = re.sub(
        r"([A-Za-z])\s*\^?\s*\{?\s*\\prime(?:\s*\\prime)?\s*\}?(?=\s*=)",
        lambda m: m.group(1) + ("''" if m.group(0).count("\\prime") == 2 else "'"),
        t,
    )
    t = re.sub(r"R\s*\\?\$\s*([1-9]\d{0,2}(?:\.\d{3})+)(?![\d.,])", lambda m: m.group(1).replace(".", ""), t)
    t = re.sub(r"R\s*\\?\$", "", t)  # R$ 2.000 -> 2000 ; R$ 2.000,50 -> 2.000,50
    t = re.sub(r"\\text\s*\{\s*(de|do|da|sobre)\s*\}", r" \1 ", t)  # leitura de letra: 10\% \text{de} 250
    t = _sem_rotulo(t)
    t = _trocar_dois_pontos_divisao(t)
    t = t.replace("$", " ")  # $...$ em volta da conta, como a leitura de letra pode devolver
    t = t.replace("\\,", " ").replace("\\;", " ").replace("\\ ", " ")
    t = _trocar_frac(t)
    t = re.sub(r"\\sqrt\s*\[([^\]]+)\]\s*\{", r"root_n(\1)(", t)
    t = re.sub(r"\\sqrt\s*\{", "sqrt(", t)
    t = re.sub(r"\\pm|±", "+-", t)
    t = t.replace("\\pi", "pi").replace("π", "pi").replace("\\Omega", "Ω")
    t = re.sub(r"\\(ln|log|exp|sin|sen|cos|tan|tg)(?![A-Za-z])", r" \1", t)
    t = t.replace("{", "(").replace("}", ")")
    t = t.replace("\\%", "%")
    # "10% de 250" ou "10% de x" (ou do, da, sobre): a porcentagem de um valor é uma multiplicação
    t = re.sub(r"%\s*(?:de|do|da|sobre)\s+(?=[\d(.,A-Za-z])", "% * ", t, flags=re.I)
    # "3/4 de 80" ou "\frac{3}{4} de 80": fração de um valor é uma multiplicação
    t = re.sub(
        r"((?:\(\([^)]+\)/\([^)]+\)\)|\d+(?:,\d+)?\s*/\s*\d+(?:,\d+)?))\s+(?:de|do|da)\s+(?=[\d(.,(A-Za-z])",
        r"(\1) * ",
        t,
        flags=re.I,
    )
    t = re.sub(r"\d(?:[\d.,]*\d)?", lambda m: _trocar_numero_br(m, milhar_ponto=bool(milhar_ponto)), t)
    t = re.sub(r"√\s*(\d+(?:\.\d+)?|[A-Za-z](?![A-Za-z(]))", r"sqrt(\1)", t)
    if "%" in t:
        t = _trocar_porcentagem_calculadora(t)
    t = re.sub(r"(\d+(?:\.\d+)?)\s*%", r"(\1/100)", t)
    t = re.sub(r"\^", "**", t)
    t = re.sub(r"\s+", " ", t).strip()
    t = _trocar_unidades(t, vars_proibidas=vars_proibidas)
    t = _X_VEZES_RE.sub(r"\1 * ", t)
    t = re.sub(r"\s+", " ", t).strip()
    if "|" in t:
        t = _trocar_modulos(t)
    t = _trocar_log_base(t)
    t = _LOG_SEM_PAR_RE.sub(r"\1(\2)", t)
    t = _TRIG_SEM_PAR_RE.sub(r"\1(\2)", t)
    if "\\int" in t:
        t = _trocar_integrais(t)
    if "\\" in t:
        raise ErroLeitura("comando LaTeX não reconhecido")
    return t


def _tem_numero_gigante(t: str) -> bool:
    if re.search(r"\d{31,}", t):
        return True
    for m in re.finditer(r"\*\*\s*\(?\s*[-+]?\s*(\d+)", t):
        if int(m.group(1)) > 1000:
            return True
    for m in re.finditer(r"(?:\(\s*)?(\d+)(?:\s*\))?\s*!", t):
        if int(m.group(1)) > 200:
            return True
    return False


def _ler_expressao(texto: str, ja_normalizado: bool = False) -> sp.Expr:
    # Normalizar duas vezes estraga números: "1,113" vira "1.113" e, na segunda vez,
    # "1.113" seria lido como mil cento e treze. Quem já normalizou avisa.
    t = texto.strip() if ja_normalizado else normalizar(texto)
    if not t:
        raise ErroLeitura("vazia")
    if _tem_numero_gigante(t):
        raise OverflowError("número grande demais")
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
        self.identidade: bool | None = False  # linha com integral conferida sozinha (None: não deu)
        self.lados_integral: list[sp.Expr] = []
        self.conta_fechada = False  # só números dos dois lados: "2 * 4 = 8"
        self.conta_interna_indecisa = False
        self.casas: int | None = None
        self.casas_valores: list[int | None] = []
        self.eh_taxa = False
        self.indice_raiz: int | None = None  # x1, x_2 -> 1, 2 (uma das raízes da equação)
        self.primeira_implicacao: Linha | None = None  # "2x + 3 = 11 => 2x = 8": passo de entrada
        self.implicacao_ok = False
        self.expr_texto_norm: str | None = None
        self.primeiro_texto_norm: str | None = None
        self.primeiro_expr: sp.Expr | None = None
        self.exato_interno: sp.Expr | None = None

    def como_equacao(self) -> sp.Expr | None:
        if self.tipo == "equacao":
            return self.eq
        if self.tipo == "solucoes" and len(self.valores) == 1:
            return self.variavel - self.valores[0]
        return None


def _latex(expr: sp.Expr) -> str:
    # order="none": a tela mostra os termos na ordem em que o aluno escreveu (o padrão do SymPy reordena).
    texto = re.sub(r"(\d)\.(\d)", r"\1{,}\2", sp.latex(expr, symbol_names=_LATEX_UNIDADES, order="none"))
    texto = texto.replace("_{oo}", r"_{\infty}")
    # O SymPy junta "5000" e "{1,08}^{3}" só com espaço, o que na tela vira "50001,08³": põe o ponto de vezes.
    return re.sub(r"(\d\}?)\s+(\{?\d)", r"\1 \\cdot \2", texto)


class _LogBaseTela(sp.Function):
    @classmethod
    def eval(cls, x: sp.Expr, base: sp.Expr) -> None:
        return None

    def _latex(self, printer: Any) -> str:
        return rf"\log_{{{printer._print(self.args[1])}}}\left({printer._print(self.args[0])}\right)"


def _log_tela(x: sp.Expr, base: sp.Expr | None = None, **_kw: Any) -> sp.Expr:
    if base is None:
        return sp.log(x, evaluate=False)
    return _LogBaseTela(x, base)


def _locais_tela() -> dict[str, Any]:
    return dict(
        _LOCAIS,
        log=_log_tela,
        root_n=lambda n, x, **_kw: sp.root(x, n),
        sin=sp.sin,
        sen=sp.sin,
        cos=sp.cos,
        tan=sp.tan,
        tg=sp.tan,
        _comb=sp.Function("C"),
        _arranjo=sp.Function("A"),
    )


def _tem_integral(e: Any) -> bool:
    return isinstance(e, sp.Basic) and e.has(sp.Integral)


def _letras(e: sp.Expr) -> set[str]:
    """Letras da expressão, inclusive a variável de uma integral (que o SymPy não conta como livre)."""
    nomes = {s.name for s in _variaveis_livres(e)}
    for integral in e.atoms(sp.Integral):
        nomes |= {v.name for v in integral.variables}
    return nomes


def _letras_novas(antes: sp.Expr, depois: sp.Expr) -> set[str]:
    """Letras que só aparecem na linha nova, como o A e o B das frações parciais. O passo é um modelo
    até elas serem calculadas, então ainda não dá para conferir. A constante C pode surgir depois de uma integral."""
    novas = _letras(depois) - _letras(antes)
    if _tem_integral(antes):
        novas -= _CONSTANTES
    return novas


_AMOSTRAS = (sp.Rational(3, 7), sp.Rational(11, 5), sp.Rational(7, 2), sp.Rational(17, 3), sp.Rational(5, 9),
             sp.Rational(13, 4))


def _iguais_por_amostras(a: sp.Expr, b: sp.Expr) -> bool | None:
    """Iguais como funções? Simplifica e, se não der, compara em vários pontos (|x| e sinais incluídos)."""
    try:
        if sp.simplify(a - b) == 0:
            return True
    except Exception:  # noqa: BLE001
        pass
    simbolos = sorted(a.free_symbols | b.free_symbols, key=str)
    concordam = 0
    for n, base in enumerate(_AMOSTRAS):
        ponto = {s: base + sp.Rational(k, 3) + n for k, s in enumerate(simbolos)}
        try:
            va, vb = complex(sp.N(a.subs(ponto), 30)), complex(sp.N(b.subs(ponto), 30))
        except (TypeError, ValueError, ZeroDivisionError):
            continue
        if any(v != v or abs(v) == float("inf") for v in (va, vb)):
            continue
        if abs(va - vb) > 1e-9 * max(1.0, abs(va), abs(vb)):
            return False
        concordam += 1
    return True if concordam >= 3 else None


def _iguais_com_integral(a: sp.Expr, b: sp.Expr) -> tuple[bool | None, bool]:
    integrais = a.atoms(sp.Integral) | b.atoms(sp.Integral)
    if all(len(lim) == 1 for integral in integrais for lim in integral.limits):
        # Indefinidas: iguais a menos de uma constante exatamente quando as derivadas são iguais.
        variaveis = {v for integral in integrais for v in integral.variables}
        if len(variaveis) != 1:
            return None, False
        reais = {s: sp.Symbol(s.name, real=True) for s in (a.free_symbols | b.free_symbols | variaveis)}
        v = reais[next(iter(variaveis))]
        try:
            da, db = sp.diff(a.xreplace(reais), v), sp.diff(b.xreplace(reais), v)
        except Exception:  # noqa: BLE001
            return None, False
        if _tem_integral(da) or _tem_integral(db):
            return None, False
        return _iguais_por_amostras(da, db), False
    try:  # definidas: calcula
        da, db = a.doit(), b.doit()
    except Exception:  # noqa: BLE001
        return None, False
    if _tem_integral(da) or _tem_integral(db):
        return None, False
    return _iguais(da, db)


_LITERAL_PCT_NORM = re.compile(r"^[+-]?\s*\(\s*(\d+(?:\.\d+)?)\s*/\s*100\s*\)$")
_LITERAL_NUM_NORM = re.compile(r"^[+-]?\s*(\d+(?:\.\d+)?)$")
_LITERAL_NUM_UNID_NORM = re.compile(
    rf"^[+-]?\s*(\d+(?:\.\d+)?)\s*\*\s*{_UNID_TERMO_RE}$"
)
_SO_PCT_SOMA_NORM = re.compile(
    r"^[+-]?\s*\(\s*\d+(?:\.\d+)?\s*/\s*100\s*\)(?:\s*[+-]\s*\(\s*\d+(?:\.\d+)?\s*/\s*100\s*\))+$"
)


def _info_literal_norm(texto_norm: str) -> tuple[int | None, bool]:
    """Extrai (casas_decimais, eh_taxa) de uma parte já normalizada.
    Para taxa inteira (ex.: '8%' -> '(8/100)'), devolve casas=0 (sem tolerância de arredondamento).
    Só marca expressão composta como taxa quando ela é soma/diferença pura de porcentagens (ex.: 12% - 4%),
    nunca quando envolve dinheiro/principal como 1000 * (1 + 1%)^24."""
    t = texto_norm.strip()
    m_pct = _LITERAL_PCT_NORM.fullmatch(t)
    if m_pct:
        num = m_pct.group(1)
        casas = len(num.split(".", 1)[1]) + 2 if "." in num else 0
        return casas, True
    m_num = _LITERAL_NUM_NORM.fullmatch(t) or _LITERAL_NUM_UNID_NORM.fullmatch(t)
    if m_num:
        num = m_num.group(1)
        return (len(num.split(".", 1)[1]) if "." in num else 0), False
    return None, bool(_SO_PCT_SOMA_NORM.fullmatch(t))


def _arredondamento_decimal_ok(exato: float, escrito: float, casas: int) -> bool:
    """Aceita arredondamento (<= meia unidade da última casa) ou truncamento em direção a zero
    (< 1 unidade da última casa). Nunca aceita arredondar 0 para não-zero ou vice-versa."""
    if casas < 1 or exato == 0.0 or escrito == 0.0 or exato * escrito < 0.0:
        return False
    unidade = 10.0 ** (-casas)
    dif = exato - escrito
    if abs(dif) <= 0.5 * unidade + 1e-12:
        return True
    delta = dif if exato > 0 else -dif
    return 0.0 <= delta < unidade - 1e-12


def _unidade_monomio(e: sp.Expr) -> sp.Expr | None:
    """Se `e` é um produto `numero * (fator de unidades)` sem soma de unidades diferentes, devolve o fator de unidades."""
    if _variaveis_livres(e):
        return None
    us = _simbolos_unidade(e)
    if not us:
        return None
    if isinstance(e, sp.Add):
        return None
    val_num = _sem_unidades(e)
    if val_num == 0:
        return None
    fator = sp.simplify(e / val_num)
    if not _variaveis_livres(fator) and _simbolos_unidade(fator):
        return fator
    return None


def _iguais(
    a: sp.Expr,
    b: sp.Expr,
    *,
    casas_b: int | None = None,
    eh_taxa: bool = False,
) -> tuple[bool | None, bool]:
    """(são iguais?, só por arredondamento?). None quando não dá para decidir."""
    if _tem_integral(a) or _tem_integral(b):
        return _iguais_com_integral(a, b)
    if _tem_unidades_incompativeis(a) or _tem_unidades_incompativeis(b):
        return False, False
    ua, ub = _simbolos_unidade(a), _simbolos_unidade(b)
    if ua or ub:
        if ua and ub:
            sa, sb = _para_si(a), _para_si(b)
            try:
                if sp.simplify(sa - sb) == 0:
                    return True, False
            except Exception:  # noqa: BLE001
                return None, False
            if not _variaveis_livres(sa) and not _variaveis_livres(sb):
                mon_b = _unidade_monomio(b)
                if mon_b is not None:
                    escala_si = _para_si(mon_b)
                    try:
                        na = sp.simplify(sa / escala_si)
                        nb = sp.simplify(sb / escala_si)
                    except Exception:  # noqa: BLE001
                        return None, False
                    if _simbolos_unidade(na) or _simbolos_unidade(nb):
                        return False, False  # dimensões físicas incompatíveis (ex.: cm² vs cm)
                    return _iguais(na, nb, casas_b=casas_b, eh_taxa=eh_taxa)
                if sb != 0:
                    try:
                        razao = sp.simplify(sa / sb)
                    except Exception:  # noqa: BLE001
                        return None, False
                    if _simbolos_unidade(razao):
                        return False, False
                return _iguais(_sem_unidades(sa), _sem_unidades(sb), casas_b=casas_b, eh_taxa=eh_taxa)
            return False, False
        # Apenas um lado tem unidade (ex.: "A = 8 x 5" -> "A = 40 cm²"): compara os números quando a unidade é simples.
        if not _variaveis_livres(a) and not _variaveis_livres(b):
            lado_u = a if ua else b
            if _unidade_monomio(lado_u) is not None:
                return _iguais(_sem_unidades(a), _sem_unidades(b), casas_b=casas_b, eh_taxa=eh_taxa)
        return None, False
    dif = sp.simplify(a - b)
    if dif == 0:
        return True, False
    if not dif.free_symbols:
        try:
            v = abs(complex(sp.N(dif, 30)))
            if a.free_symbols or b.free_symbols:
                if math.isnan(v) or math.isinf(v):
                    return None, False
                return (True, False) if v <= float(TOLERANCIA_RELATIVA) else (False, False)
            ca, cb = complex(sp.N(a, 30)), complex(sp.N(b, 30))
            ref = max(abs(ca), abs(cb), 1e-30)
        except (TypeError, ValueError, OverflowError):
            return None, False
        if math.isnan(v) or math.isinf(v) or math.isnan(ref) or math.isinf(ref):
            return None, False
        if v <= float(TOLERANCIA_RELATIVA) * ref:
            return True, False
        if eh_taxa or min(abs(ca), abs(cb)) < 1.0:
            if not ca.imag and not cb.imag and casas_b is not None:
                if _arredondamento_decimal_ok(ca.real, cb.real, casas_b):
                    return True, True
            return False, False
        if v <= float(TOLERANCIA_CENTAVOS) / 2 + 1e-12:
            return True, True
        if a.has(sp.pi) and not b.has(sp.pi):
            for pi_aprox in (
                sp.Rational(314, 100),
                sp.Rational(31416, 10000),
                sp.Rational(314159, 100000),
            ):
                ok_pi, _ = _iguais(a.subs(sp.pi, pi_aprox), b, casas_b=casas_b, eh_taxa=eh_taxa)
                if ok_pi is True:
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


_VAR_SUBSCRITO = re.compile(r"^\s*([A-Za-z])(?:_\(?([1-9])\)?|([1-9])|('{1,3}))\s*$")


def _ler_var_subscrito(texto: str) -> tuple[sp.Symbol, int] | None:
    m = _VAR_SUBSCRITO.fullmatch(texto)
    if not m:
        return None
    if m.group(4):
        return sp.Symbol(m.group(1)), len(m.group(4))
    return sp.Symbol(m.group(1)), int(m.group(2) or m.group(3))


def _ler_var_de_solucao(texto: str) -> sp.Symbol | None:
    sub = _ler_var_subscrito(texto)
    if sub is not None:
        return sub[0]
    try:
        s = _ler_expressao(texto, ja_normalizado=True)
    except ErroLeitura:
        return None
    return s if isinstance(s, sp.Symbol) else None


def _dividir_solucoes(t: str) -> list[str] | None:
    alternativas = re.split(r"\s+(?:ou|or)\s+|;", t)
    if len(alternativas) > 1 or "+-" in t:
        return alternativas
    candidatas = re.split(r"\s+e\s+|,", t)
    if len(candidatas) > 1 and all("=" in p for p in candidatas):
        vars_ = [_ler_var_de_solucao(p.split("=", 1)[0]) for p in candidatas]
        if all(v is not None for v in vars_) and len(set(vars_)) == 1:
            return candidatas
    return None


def _significado(
    texto: str,
    *,
    milhar_ponto: bool | None = None,
    vars_proibidas: set[str] | None = None,
) -> tuple[Linha, list[str]]:
    """Lê uma linha que não começa com "=". Devolve o significado e notas (erros de conta dentro da
    própria linha)."""
    t = normalizar(str(texto).strip(), milhar_ponto=milhar_ponto, vars_proibidas=vars_proibidas)
    if "=>" in t:
        passos_txt = [p.strip() for p in t.split("=>")]
        if any(not p for p in passos_txt):
            raise ErroLeitura("seta incompleta")
        notas_all: list[str] = []
        passos: list[Linha] = []
        for p in passos_txt:
            sub_l, sub_n = _significado_norm(p)
            sub_l.texto_normalizado = p
            passos.append(sub_l)
            notas_all.extend(sub_n)
        tudo_ok = not notas_all
        for k in range(len(passos) - 1):
            v = _comparar(passos[k], passos[k + 1])
            if v.get("estado") == "erro":
                notas_all.append(f"conta_interna:{k}:{v.get('tipo') or 'algebra'}")
                tudo_ok = False
            elif v.get("estado") != "ok":
                tudo_ok = False
        linha = passos[-1]
        linha.primeira_implicacao = passos[0]
        linha.implicacao_ok = tudo_ok
        return linha, notas_all
    return _significado_norm(t)


def _significado_norm(t: str) -> tuple[Linha, list[str]]:
    t = re.sub(r"\\pm|±", "+-", t)
    alternativas = _dividir_solucoes(t)
    if alternativas is not None:
        return _ler_solucoes(alternativas)

    partes = [p for p in re.split(r"(?<![<>!=])=(?!=)", t)]
    if any(not p.strip() for p in partes):
        raise ErroLeitura("lado vazio")
    sub0 = _ler_var_subscrito(partes[0]) if len(partes) >= 2 else None
    if sub0 is not None:
        exprs = [sub0[0], *[_ler_expressao(p, ja_normalizado=True) for p in partes[1:]]]
    else:
        exprs = [_ler_expressao(p, ja_normalizado=True) for p in partes]
    notas: list[str] = []
    for k, e in enumerate(exprs):
        if _tem_unidades_incompativeis(e):
            notas.append(f"conta_interna:{k}:conta:unidades_incompativeis")

    if len(exprs) > 1 and any(_tem_integral(e) for e in exprs):
        # "\int f dx = F + C" ou "\int f = \int g": a linha é uma identidade, conferida sozinha.
        provado: bool | None = True
        for k in range(len(exprs) - 1):
            ok, _ = _iguais(exprs[k], exprs[k + 1])
            if ok is False:
                notas.append(f"conta_interna:{k}:algebra")
            if ok is None and provado:
                provado = None
        linha = Linha("expressao", expr=exprs[-1])
        linha.identidade = provado
        linha.lados_integral = exprs
        return linha, notas

    # Corrente a = b = c: cada igualdade do meio precisa valer (e a primeira também, se for só números).
    infos = [_info_literal_norm(p) for p in partes]
    inicio_corrente = (
        0
        if len(exprs) >= 2 and not (_variaveis_livres(exprs[0]) or _variaveis_livres(exprs[1]))
        else 1
    )
    exato_interno: sp.Expr | None = None
    algum_indeciso = False
    for k in range(inicio_corrente, len(exprs) - 1):
        ok, arred = _iguais(
            exprs[k],
            exprs[k + 1],
            casas_b=infos[k + 1][0],
            eh_taxa=infos[k][1] or infos[k + 1][1],
        )
        arred_interm = False
        if ok is False and _arredondamento_intermediario_ok(
            exprs[k], exprs[k + 1], partes[k + 1].strip(), partes[k].strip()
        ):
            ok, arred, arred_interm = True, True, True
        if ok is False and exato_interno is not None:
            ok_ex, _ = _iguais(
                exato_interno,
                exprs[k + 1],
                casas_b=infos[k + 1][0],
                eh_taxa=infos[k][1] or infos[k + 1][1],
            )
            if ok_ex is True:
                ok, arred = True, True
        if ok and (arred_interm or (arred and infos[k + 1][0] is None)) and exato_interno is None:
            exato_interno = exprs[k]
        if ok is None:
            algum_indeciso = True
        if ok is False:
            notas.append(
                f"conta_interna:{k}:"
                + _tipo_erro_numerico(
                    exprs[k], exprs[k + 1], tem_pct=_tem_pct_norm(partes[k]) or _tem_pct_norm(partes[k + 1])
                )
            )

    if len(exprs) == 1:
        linha = Linha("expressao", expr=exprs[0])
        linha.casas, linha.eh_taxa = infos[0]
        linha.expr_texto_norm = partes[0].strip()
        linha.primeiro_texto_norm = partes[0].strip()
        linha.primeiro_expr = exprs[0]
        return linha, notas

    esquerda, direita = exprs[0], exprs[-1]
    livres = set().union(*(_variaveis_livres(e) for e in exprs))
    if not livres:
        # Afirmação numérica "2000 * 1,21 = 2420": já conferida na corrente acima.
        linha = Linha("expressao", expr=direita)
        linha.conta_fechada = not algum_indeciso
        linha.conta_interna_indecisa = algum_indeciso
        linha.casas, linha.eh_taxa = infos[-1]
        linha.expr_texto_norm = partes[-1].strip()
        linha.primeiro_texto_norm = partes[0].strip()
        linha.primeiro_expr = exprs[0]
        linha.exato_interno = exato_interno
        return linha, notas

    # Equação de verdade. "x = 5" com o número sozinho vira conjunto de soluções.
    if isinstance(esquerda, sp.Symbol) and not esquerda.name.startswith("_U_") and not _variaveis_livres(direita):
        linha = Linha("solucoes", variavel=esquerda, valores=[direita])
        linha.casas, linha.eh_taxa = infos[-1]
        linha.casas_valores = [linha.casas]
        linha.expr_texto_norm = partes[-1].strip()
        linha.primeiro_texto_norm = partes[1].strip()
        linha.primeiro_expr = exprs[1]
        linha.exato_interno = exato_interno
        if sub0 is not None:
            linha.indice_raiz = sub0[1]
        return linha, notas
    if isinstance(direita, sp.Symbol) and not direita.name.startswith("_U_") and not _variaveis_livres(esquerda):
        linha = Linha("solucoes", variavel=direita, valores=[esquerda])
        linha.casas, linha.eh_taxa = infos[0]
        linha.casas_valores = [linha.casas]
        linha.expr_texto_norm = partes[0].strip()
        linha.primeiro_texto_norm = partes[0].strip()
        linha.primeiro_expr = exprs[0]
        linha.exato_interno = exato_interno
        return linha, notas
    variavel = sorted(livres, key=str)[0] if len(livres) == 1 else None
    linha = Linha("equacao", eq=esquerda - direita, variavel=variavel, lados=(esquerda, direita))
    linha.eh_taxa = any(t for _, t in infos)
    return linha, notas


def _ler_solucoes(alternativas: list[str]) -> tuple[Linha, list[str]]:
    variavel = None
    valores: list[sp.Expr] = []
    casas_valores: list[int | None] = []
    eh_taxa = False
    for alt in alternativas:
        if "=" not in alt:
            raise ErroLeitura("solução sem =")
        esq, dir_ = alt.split("=", 1)
        simbolo = _ler_var_de_solucao(esq)
        if simbolo is None or (variavel is not None and simbolo != variavel):
            raise ErroLeitura("soluções de variáveis diferentes")
        variavel = simbolo
        if "+-" in dir_:
            base = dir_.replace("+-", "+", 1)
            menos = dir_.replace("+-", "-", 1)
            valores += [_ler_expressao(base, ja_normalizado=True), _ler_expressao(menos, ja_normalizado=True)]
            casas_valores += [None, None]
        else:
            valores.append(_ler_expressao(dir_, ja_normalizado=True))
            casas_v, taxa_v = _info_literal_norm(dir_)
            casas_valores.append(casas_v)
            eh_taxa = eh_taxa or taxa_v
    notas_sol: list[str] = []
    for k, v in enumerate(valores):
        if _tem_unidades_incompativeis(v):
            notas_sol.append(f"conta_interna:{k}:conta:unidades_incompativeis")
    linha = Linha("solucoes", variavel=variavel, valores=valores)
    linha.casas_valores = casas_valores
    linha.casas = casas_valores[0] if len(casas_valores) == 1 else None
    linha.eh_taxa = eh_taxa
    return linha, notas_sol


# --------------------------------------------------------------------------
# Comparação entre linhas
# --------------------------------------------------------------------------

def _resolver_real_transcendente(eq: sp.Expr, variavel: sp.Symbol) -> sp.Set | None:
    """Fallback para equações logarítmicas e exponenciais quando solveset devolve ConditionSet.
    Valida explicitamente o domínio real de cada log(arg) (arg > 0) e verifica eq(r) == 0."""
    tem_log = eq.has(sp.log)
    tem_exp = eq.has(sp.exp) or any(
        isinstance(p, sp.Pow) and p.exp.has(variavel) for p in eq.atoms(sp.Pow)
    )
    if not (tem_log or tem_exp):
        return None
    candidatos: list[sp.Expr] = []
    try:
        eq_comb = sp.logcombine(eq, force=True) if tem_log else eq
        sols = sp.solve(eq_comb, variavel)
        if isinstance(sols, list):
            candidatos.extend(sols)
    except Exception:  # noqa: BLE001
        return None
    if not candidatos:
        return None
    logs_orig = list(eq.atoms(sp.log))
    validas: list[sp.Expr] = []
    for r in candidatos:
        if r.free_symbols:
            return None
        try:
            rc = complex(sp.N(r, 30))
        except (TypeError, ValueError, OverflowError):
            continue
        if not (math.isfinite(rc.real) and math.isfinite(rc.imag)) or abs(rc.imag) > 1e-10:
            continue
        r_real = sp.re(r) if r.has(sp.I) else r
        # Domínio real de todo logaritmo na equação original: argumento estritamente positivo.
        dom_ok = True
        for lg in logs_orig:
            arg = lg.args[0]
            if not arg.has(variavel):
                continue
            try:
                ac = complex(sp.N(arg.subs(variavel, r_real), 30))
            except (TypeError, ValueError, OverflowError):
                dom_ok = False
                break
            if not math.isfinite(ac.real) or abs(ac.imag) > 1e-10 or ac.real <= 1e-12:
                dom_ok = False
                break
        if not dom_ok:
            continue
        try:
            res = eq.subs(variavel, r_real)
            vc = complex(sp.N(res, 30))
        except (TypeError, ValueError, OverflowError):
            continue
        if math.isfinite(vc.real) and math.isfinite(vc.imag) and abs(vc) <= 1e-9:
            validas.append(sp.simplify(r_real))
    return sp.FiniteSet(*validas) if validas else None


def _conjunto(linha: Linha, variavel: sp.Symbol) -> sp.Set | None:
    if linha.tipo == "solucoes":
        if linha.variavel != variavel:
            return None
        return sp.FiniteSet(*linha.valores)
    if linha.tipo == "equacao" and linha.variavel == variavel:
        try:
            conj = sp.solveset(linha.eq, variavel, domain=sp.S.Reals)
        except Exception:  # noqa: BLE001
            conj = None
        if conj is None or isinstance(conj, sp.ConditionSet):
            return _resolver_real_transcendente(linha.eq, variavel)
        return conj
    return None


def _contido(
    a: sp.Set,
    b: sp.Set,
    *,
    casas_a: dict[sp.Expr, int | None] | None = None,
    casas_b: dict[sp.Expr, int | None] | None = None,
    eh_taxa: bool = False,
) -> bool | None:
    """a está contido em b? Conjuntos finitos comparados com tolerância apropriada."""
    if isinstance(a, sp.FiniteSet) and isinstance(b, sp.FiniteSet):
        for x in a:
            if casas_a is not None:
                if not any(_iguais(y, x, casas_b=casas_a.get(x), eh_taxa=eh_taxa)[0] for y in b):
                    return False
            else:
                cb = casas_b or {}
                if not any(_iguais(x, y, casas_b=cb.get(y), eh_taxa=eh_taxa)[0] for y in b):
                    return False
        return True
    try:
        r = a.is_subset(b)
    except Exception:  # noqa: BLE001
        return None
    return r


_PCT_NORM_RE = re.compile(r"\(\s*\d+(?:\.\d+)?\s*/\s*100\s*\)")


def _tem_pct_norm(texto: str | None) -> bool:
    return bool(texto and _PCT_NORM_RE.search(texto))


def _tipo_erro_numerico(certo: sp.Expr, obtido: sp.Expr, *, tem_pct: bool = False) -> str:
    tem_unidade = _tem_unidade(certo) or _tem_unidade(obtido)
    if tem_unidade:
        if _tem_unidade(certo) and _tem_unidade(obtido):
            sc, so = _para_si(certo), _para_si(obtido)
            if so != 0 and _simbolos_unidade(sp.simplify(sc / so)):
                return "conta"
            certo, obtido = _sem_unidades(sc), _sem_unidades(so)
        else:
            certo, obtido = _sem_unidades(certo), _sem_unidades(obtido)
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
        fatores: tuple[tuple[float, str], ...] = (
            (10, "virgula"),
            (0.1, "virgula"),
            (1000, "virgula"),
            (0.001, "virgula"),
        )
        if not tem_unidade or tem_pct:
            fatores = ((100, "porcentagem"), (0.01, "porcentagem")) + fatores
        for fator, tipo in fatores:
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
    if _variaveis_livres(valor) or atual.texto_normalizado is None:
        return False
    val_num = _sem_unidades(valor)
    t = atual.texto_normalizado
    for m in re.finditer(r"(-?)\s*(\d+(?:\.\d+)?)", t):
        sinal, num = m.group(1), m.group(2)
        casas_p = len(num.split(".", 1)[1]) if "." in num else 0
        antes = t[: m.start()].rstrip()
        eh_subtracao = bool(sinal and antes and (antes[-1].isalnum() or antes[-1] == ")"))
        candidatos = [num] if not sinal else ([num, "-" + num] if eh_subtracao else ["-" + num])
        for cand in candidatos:
            if _iguais(val_num, sp.Rational(cand), casas_b=casas_p)[0]:
                return True
    return False


def _casa_primeira_unidade(valor_ant: sp.Expr, atual: Linha, *, eh_taxa: bool = False) -> bool:
    """Quando a linha anterior é sem unidade (ex.: 'E = (10 x 20²) ÷ 2') e a atual põe a unidade
    e já converte na mesma linha ('E = 2.000 J = 2 kJ'), compara com a primeira parte com unidade."""
    if _tem_unidade(valor_ant) or atual.primeiro_expr is None or not _tem_unidade(atual.primeiro_expr):
        return False
    return _iguais(valor_ant, atual.primeiro_expr, eh_taxa=eh_taxa)[0] is True


def _comparar(anterior: Linha, atual: Linha) -> dict[str, Any]:
    """Veredito de um passo: ok, erro, aviso ou indeciso, com o tipo."""
    if anterior.tipo == "expressao" and atual.tipo == "expressao":
        novas = _letras_novas(anterior.expr, atual.expr)
        if novas:
            return {"estado": "indeciso", "motivo": _MOTIVO_LETRAS_NOVAS.format(", ".join(sorted(novas)))}
        ok, arred = _iguais(
            anterior.expr,
            atual.expr,
            casas_b=atual.casas,
            eh_taxa=anterior.eh_taxa or atual.eh_taxa,
        )
        if ok:
            return {"estado": "ok", "nota": "arredondamento" if arred else None}
        if ok is False and _casa_primeira_unidade(
            anterior.expr, atual, eh_taxa=anterior.eh_taxa or atual.eh_taxa
        ):
            return {"estado": "ok"}
        if ok is False and _arredondamento_intermediario_ok(
            anterior.expr,
            atual.primeiro_expr if atual.primeiro_expr is not None else atual.expr,
            atual.primeiro_texto_norm or atual.expr_texto_norm or "",
            anterior.expr_texto_norm or "",
        ):
            return {"estado": "ok", "nota": "arredondamento"}
        if ok is False and _usa_o_resultado(anterior.expr, atual):
            # "= 225" e depois "225 * 0,95": conta nova que parte do resultado de cima.
            return {"estado": "inicio", "nota": "nova_conta"}
        if ok is False:
            tem_pct = (
                anterior.eh_taxa
                or atual.eh_taxa
                or _tem_pct_norm(anterior.texto_normalizado)
                or _tem_pct_norm(atual.texto_normalizado)
            )
            return {"estado": "erro", "tipo": _tipo_erro_numerico(anterior.expr, atual.expr, tem_pct=tem_pct)
                    if not (_variaveis_livres(anterior.expr) or _variaveis_livres(atual.expr)) else "algebra"}
        return {"estado": "indeciso"}

    if (
        anterior.tipo == "solucoes"
        and len(anterior.valores) == 1
        and not _variaveis_livres(anterior.valores[0])
        and atual.tipo == "expressao"
        and not _variaveis_livres(atual.expr)
        and not _tem_integral(atual.expr)
    ):
        # "x = 25" -> "Logo, R$ 25,00" ou "p = 16,5" -> "Logo, 16,5 kg"
        val_ant = anterior.valores[0]
        ok, arred = _iguais(
            val_ant,
            atual.expr,
            casas_b=atual.casas,
            eh_taxa=anterior.eh_taxa or atual.eh_taxa,
        )
        if ok:
            return {"estado": "ok", "nota": "arredondamento" if arred else None}
        if ok is False and _casa_primeira_unidade(
            val_ant, atual, eh_taxa=anterior.eh_taxa or atual.eh_taxa
        ):
            return {"estado": "ok"}
        if ok is False and _arredondamento_intermediario_ok(
            val_ant,
            atual.primeiro_expr if atual.primeiro_expr is not None else atual.expr,
            atual.primeiro_texto_norm or atual.expr_texto_norm or "",
            anterior.expr_texto_norm or "",
        ):
            return {"estado": "ok", "nota": "arredondamento"}
        if ok is False and _usa_o_resultado(val_ant, atual):
            return {"estado": "inicio", "nota": "nova_conta"}
        if ok is False:
            tem_pct = (
                anterior.eh_taxa
                or atual.eh_taxa
                or _tem_pct_norm(anterior.texto_normalizado)
                or _tem_pct_norm(atual.texto_normalizado)
            )
            return {"estado": "erro", "tipo": _tipo_erro_numerico(val_ant, atual.expr, tem_pct=tem_pct)}
        return {"estado": "indeciso"}

    variaveis = {l.variavel for l in (anterior, atual) if l.tipo in ("equacao", "solucoes")}
    if len(variaveis) == 1 and None not in variaveis and anterior.tipo != "expressao" and atual.tipo != "expressao":
        v = variaveis.pop()
        a, b = _conjunto(anterior, v), _conjunto(atual, v)
        if a is None or b is None:
            return {"estado": "indeciso"}
        mapa_casas_b = dict(zip(atual.valores, atual.casas_valores)) if atual.tipo == "solucoes" else {}
        eh_taxa = anterior.eh_taxa or atual.eh_taxa
        b_em_a = _contido(b, a, casas_a=mapa_casas_b, eh_taxa=eh_taxa)
        a_em_b = _contido(a, b, casas_b=mapa_casas_b, eh_taxa=eh_taxa)
        if b_em_a and a_em_b:
            if isinstance(a, sp.FiniteSet) and isinstance(b, sp.FiniteSet) and len(a) == len(b) == 1:
                val_b = next(iter(b))
                if _iguais(next(iter(a)), val_b, casas_b=mapa_casas_b.get(val_b), eh_taxa=eh_taxa)[1]:
                    return {"estado": "ok", "nota": "arredondamento"}
            return {"estado": "ok"}
        if a_em_b and b_em_a is False:
            return {"estado": "aviso", "tipo": "ganhou_solucoes"}
        if b_em_a and a_em_b is False:
            return {"estado": "erro", "tipo": "perdeu_solucoes"}
        if b_em_a is None or a_em_b is None:
            return {"estado": "indeciso"}
        if (
            isinstance(a, sp.FiniteSet)
            and isinstance(b, sp.FiniteSet)
            and len(a) == len(b) == 1
            and atual.tipo == "solucoes"
        ):
            if _casa_primeira_unidade(next(iter(a)), atual, eh_taxa=eh_taxa):
                return {"estado": "ok"}
            alvo_arred = atual.primeiro_expr if atual.primeiro_expr is not None else next(iter(b))
            if _arredondamento_intermediario_ok(
                next(iter(a)),
                alvo_arred,
                atual.primeiro_texto_norm or atual.expr_texto_norm or "",
                anterior.expr_texto_norm or "",
            ):
                return {"estado": "ok", "nota": "arredondamento"}
        if (
            isinstance(a, sp.FiniteSet)
            and isinstance(b, sp.FiniteSet)
            and len(a) == len(b) == 1
            and anterior.tipo == "equacao"
            and atual.tipo == "equacao"
            and _equacao_arredondou_transcendente(anterior, atual)
        ):
            return {"estado": "ok", "nota": "arredondamento"}
        tipo = "algebra"
        if _mudou_de_lado_sem_trocar_sinal(anterior, atual):
            tipo = "sinal"
        elif isinstance(a, sp.FiniteSet) and isinstance(b, sp.FiniteSet) and len(a) == len(b) == 1:
            tem_pct = eh_taxa or _tem_pct_norm(anterior.texto_normalizado) or _tem_pct_norm(atual.texto_normalizado)
            tipo = _tipo_erro_numerico(next(iter(a)), next(iter(b)), tem_pct=tem_pct)
            if tipo == "conta" and anterior.tipo == "equacao":
                tipo = "algebra"
        return {"estado": "erro", "tipo": tipo}

    if (
        anterior.tipo == "expressao"
        and anterior.conta_fechada
        and anterior.expr is not None
        and not _variaveis_livres(anterior.expr)
        and atual.tipo in ("solucoes", "equacao")
        and _usa_o_resultado(anterior.expr, atual)
    ):
        # "30 min = 0,5 h" -> "v = 45 km ÷ 0,5 h" ou "1,5 kg = 1.500 g" -> "300/18 = 1.500/x"
        return {"estado": "inicio", "nota": "nova_conta"}

    if (
        len(variaveis) == 2
        and None not in variaveis
        and atual.tipo == "solucoes"
        and len(atual.valores) == 1
        and not _variaveis_livres(atual.valores[0])
    ):
        # "J = 5000 * 5% * 2" -> "M = 5000 + 500": nova conta com outra variável.
        return {"estado": "inicio", "nota": "nova_conta"}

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


def _eh_numero_negativo(e: sp.Expr) -> bool:
    if _variaveis_livres(e):
        return False
    try:
        v = complex(sp.N(_sem_unidades(e), 30))
    except (TypeError, ValueError, OverflowError):
        return False
    return abs(v.imag) <= 1e-12 and v.real < -1e-12


def _eh_numero_positivo(e: sp.Expr) -> bool:
    if _variaveis_livres(e):
        return False
    try:
        v = complex(sp.N(_sem_unidades(e), 30))
    except (TypeError, ValueError, OverflowError):
        return False
    return abs(v.imag) <= 1e-12 and v.real > 1e-12


def _so_descartou_negativas_conj(a: sp.Set | None, b: sp.Set | None) -> bool:
    """Em problemas com grandeza física positiva (ex.: Pitágoras com cm/m), descartar apenas
    raízes estritamente negativas mantendo todas as positivas é válido."""
    if not isinstance(a, sp.FiniteSet) or not isinstance(b, sp.FiniteSet) or not b:
        return False
    if not all(_eh_numero_positivo(y) for y in b):
        return False
    retiradas = [x for x in a if not any(_iguais(x, y)[0] for y in b)]
    return bool(retiradas) and all(_eh_numero_negativo(x) for x in retiradas)


def _so_descartou_negativas(anterior: Linha, atual: Linha) -> bool:
    v = atual.variavel or anterior.variavel
    if v is None or anterior.variavel != v or atual.variavel != v:
        return False
    return _so_descartou_negativas_conj(_conjunto(anterior, v), _conjunto(atual, v))


def _prefixo_continuacao(texto_limpo: str) -> str | None:
    """Se a linha começa com '=', '≈' ou '\\approx' (mas não '=>'), devolve o prefixo."""
    if texto_limpo.startswith("=") and not texto_limpo.startswith("=>"):
        return "="
    if texto_limpo.startswith("≈"):
        return "≈"
    if re.match(r"^\\approx(?![A-Za-z])", texto_limpo):
        return r"\approx"
    return None


def _tem_unidade_fisica_positiva(norm: str) -> bool:
    return bool(re.search(r"_U_(?!deg\b)", norm))


def _resolucao_eh_grandeza_positiva(
    linhas: list[str], gabarito: str | None, vars_proibidas: set[str]
) -> bool:
    if gabarito:
        modo_g, _, _ = _analisar_gabarito(gabarito)
        if modo_g == "solucoes":
            return False
        try:
            if _tem_unidade_fisica_positiva(normalizar(gabarito)):
                return True
        except ErroLeitura:
            pass
    for l in linhas:
        txt = str(l or "").strip()
        if not txt:
            continue
        pref = _prefixo_continuacao(txt)
        if pref is not None:
            txt = txt[len(pref):]
        try:
            if _tem_unidade_fisica_positiva(normalizar(txt, vars_proibidas=vars_proibidas)):
                return True
        except ErroLeitura:
            continue
    return False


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

_FRAC_LATEX_GAB = re.compile(r"\\frac\s*\{\s*(-?\s*\d[\d.,]*)\s*\}\s*\{\s*(-?\s*\d[\d.,]*)\s*\}")
_FRAC_CURTA_GAB = re.compile(r"\\frac\s*(\d)\s*(\d)")
_NUM_OU_FRAC_GAB = re.compile(r"-?\s*\d[\d.,]*\s*/\s*-?\s*\d[\d.,]*|-?\s*\d[\d.,]*\s*%?")
_RS_ANTES_GAB = re.compile(r"R\s*\\?\$\s*$")
_UNIDADE_DEPOIS_GAB = re.compile(
    r"^\s*(?:km/h[²2]?|m/s[²2]?|g/cm[³3]|kg/m[³3]|cm[²³23]?|mm[²³23]?|dm[²³23]?|km[²³23]?|m[²³23]|"
    r"kg|mg|m[lL]|[lL]|g|m|h|min|s|rad|Hz|kPa|MPa|Pa|kWh|Wh|kN|kJ|MJ|kW|MW|kV|mV|mA|k?Ω|ohms?|[NJWVA]|°|º|"
    r"reais|real|anos?|m[eê]s(?:es)?|dias?|horas?|minutos?|segundos?|"
    r"metros?|litros?|quilos?|gramas?|graus?)(?![A-Za-zÀ-ÿ])"
)
_LISTA_OU_GAB = re.compile(
    r"^\s*(?:-?\s*\d[\d.,]*\s*/\s*-?\s*\d[\d.,]*|-?\s*\d[\d.,]*\s*%?)"
    r"(?:\s+(?:ou|or)\s+(?:-?\s*\d[\d.,]*\s*/\s*-?\s*\d[\d.,]*|-?\s*\d[\d.,]*\s*%?))+\s*$",
    re.I,
)


def _extrair_candidatos_gabarito(texto: str) -> tuple[str, list[tuple[int, int, sp.Expr, int | None, bool, str]]]:
    t = str(texto or "")
    t = _FRAC_LATEX_GAB.sub(r"\1/\2", t)
    t = _FRAC_CURTA_GAB.sub(r"\1/\2", t)
    valores: list[tuple[int, int, sp.Expr, int | None, bool, str]] = []
    for m in _NUM_OU_FRAC_GAB.finditer(t):
        bruto = m.group(0).replace(" ", "").rstrip(".,")
        if _RS_ANTES_GAB.search(t[: m.start()]):
            bruto = "R$ " + bruto
        try:
            norm = normalizar(bruto)
            expr = _ler_expressao(norm, ja_normalizado=True)
            if expr.has(sp.zoo, sp.oo, sp.nan):
                continue
            casas, eh_taxa = _info_literal_norm(norm)
            valores.append((m.start(), m.end(), expr, casas, eh_taxa, bruto))
        except ErroLeitura:
            continue
    return t, valores


def _candidatos_do_gabarito(texto: str) -> list[tuple[sp.Expr, int | None, bool]]:
    _, itens = _extrair_candidatos_gabarito(texto)
    return [(e, c, tx) for _, _, e, c, tx, _ in itens]


def _ler_par_solucoes_linha(
    texto: str,
    *,
    milhar_ponto: bool | None = None,
    vars_proibidas: set[str] | None = None,
) -> dict[sp.Symbol, tuple[sp.Expr, int | None, bool]] | None:
    """Lê linha de resumo com várias variáveis (ex.: 'Logo, x = 6 e y = 4', 'x = 2, y = 3')."""
    t = str(texto or "").strip()
    if not t or t.count("=") < 2:
        return None
    if _DESIGUALDADE_RE.search(t) or re.search(r"[<>]", t.replace("=>", " ")):
        return None
    t = _sem_rotulo(t)
    t = re.sub(r"\\text\s*\{\s*(e|and)\s*\}", " e ", t)
    partes = [p.strip() for p in re.split(r"\s+e\s+|,|;", t) if p.strip()]
    if len(partes) < 2 or not all("=" in p for p in partes):
        return None
    mapa: dict[sp.Symbol, tuple[sp.Expr, int | None, bool]] = {}
    for p in partes:
        try:
            l_p, notas_p = _significado(p, milhar_ponto=milhar_ponto, vars_proibidas=vars_proibidas)
        except ErroLeitura:
            return None
        if notas_p or l_p.tipo != "solucoes" or len(l_p.valores) != 1 or l_p.variavel is None:
            return None
        val = l_p.valores[0]
        if _variaveis_livres(val) or val.has(sp.zoo, sp.oo, sp.nan):
            return None
        if l_p.variavel in mapa:
            return None
        mapa[l_p.variavel] = (val, l_p.casas, l_p.eh_taxa)
    return mapa if len(mapa) >= 2 else None


def _gabarito_sistema(texto: str) -> dict[sp.Symbol, tuple[sp.Expr, int | None, bool]] | None:
    """Lê gabaritos de sistema com várias variáveis (ex.: 'x = 6 e y = 4', 'x = 2, y = 3')."""
    return _ler_par_solucoes_linha(texto)


def _analisar_gabarito(texto: str) -> tuple[str, list[tuple[sp.Expr, int | None, bool]], str | None]:
    """Classifica o gabarito em ('solucoes' | 'unico' | 'indeciso', candidatos, texto_valor).
    - Várias soluções ('x = 2 ou x = 3', 'x = ±3'): exige todas.
    - Texto com vários números ('R$ 220,00 em 2 parcelas'): usa o valor com R$ (se único)
      ou o primeiro valor com unidade; se não der para saber, 'indeciso'."""
    bruto = str(texto or "").strip()
    if not bruto:
        return "indeciso", [], None
    if _DESIGUALDADE_RE.search(bruto) or re.search(r"[<>]", bruto.replace("=>", " ")):
        return "indeciso", [], None
    if re.search(r"\b(?:ou|or)\b|;|\\pm|±", bruto, re.I) or bruto.count("=") >= 2:
        try:
            l_gab, _ = _significado(bruto)
            if (
                l_gab.tipo == "solucoes"
                and len(l_gab.valores) > 1
                and not any(_variaveis_livres(v) for v in l_gab.valores)
            ):
                casas_g = (
                    l_gab.casas_valores
                    if len(l_gab.casas_valores) == len(l_gab.valores)
                    else [None] * len(l_gab.valores)
                )
                return "solucoes", [(v, c, l_gab.eh_taxa) for v, c in zip(l_gab.valores, casas_g)], None
        except ErroLeitura:
            pass

    if not re.search(r"\b(?:ou|or)\b|;", bruto, re.I) and bruto.count("=") <= 1:
        try:
            l_gab, notas_g = _significado(bruto)
            if not notas_g:
                if (
                    l_gab.tipo == "expressao"
                    and l_gab.expr is not None
                    and not _variaveis_livres(l_gab.expr)
                    and not l_gab.expr.has(sp.zoo, sp.oo, sp.nan)
                ):
                    return "unico", [(l_gab.expr, l_gab.casas, l_gab.eh_taxa)], bruto
                if (
                    l_gab.tipo == "solucoes"
                    and len(l_gab.valores) == 1
                    and not _variaveis_livres(l_gab.valores[0])
                    and not l_gab.valores[0].has(sp.zoo, sp.oo, sp.nan)
                ):
                    return "unico", [(l_gab.valores[0], l_gab.casas, l_gab.eh_taxa)], bruto
        except ErroLeitura:
            pass

    t, itens = _extrair_candidatos_gabarito(bruto)
    if not itens:
        return "indeciso", [], None
    if len(itens) == 1:
        _, _, e, c, tx, txt = itens[0]
        return "unico", [(e, c, tx)], txt
    if _LISTA_OU_GAB.fullmatch(t):
        return "solucoes", [(e, c, tx) for _, _, e, c, tx, _ in itens], None

    com_rs = [item for item in itens if _RS_ANTES_GAB.search(t[: item[0]])]
    if len(com_rs) == 1:
        _, _, e, c, tx, txt = com_rs[0]
        return "unico", [(e, c, tx)], txt
    if len(com_rs) > 1:
        return "indeciso", [], None

    for _, fim, e, c, tx, txt in itens:
        if tx or _UNIDADE_DEPOIS_GAB.match(t[fim:]):
            return "unico", [(e, c, tx)], txt

    return "indeciso", [], None


def _numeros_do_gabarito(texto: str) -> list[sp.Expr]:
    return [v for v, _, _ in _candidatos_do_gabarito(texto)]


def _confere_com_candidato(
    valor: sp.Expr,
    casas_aluno: int | None,
    taxa_aluno: bool,
    cand: tuple[sp.Expr, int | None, bool],
    *,
    eh_moeda: bool = False,
) -> bool | None:
    c, casas_gab, taxa_gab = cand
    eh_taxa = taxa_aluno or taxa_gab
    ok, _ = _iguais(valor, c, casas_b=casas_gab, eh_taxa=eh_taxa)
    if ok is True:
        return True
    if (
        ok is False
        and eh_moeda
        and not eh_taxa
        and not _tem_unidade(valor)
        and not _tem_unidade(c)
        and not _variaveis_livres(valor)
        and not _variaveis_livres(c)
    ):
        try:
            va, vc = complex(sp.N(valor, 30)), complex(sp.N(c, 30))
            if (
                not va.imag
                and not vc.imag
                and vc.real != 0.0
                and va.real * vc.real > 0.0
                and abs(va.real - vc.real) <= float(TOLERANCIA_CENTAVOS) + 1e-12
            ):
                return True
        except (TypeError, ValueError, OverflowError):
            pass
    if ok is False and casas_gab is None and casas_aluno is not None and casas_aluno >= 1:
        ok2, _ = _iguais(c, valor, casas_b=casas_aluno, eh_taxa=eh_taxa)
        if ok2 is True:
            return True
    return ok


def _valor_final(linha: Linha) -> sp.Expr | None:
    if linha.tipo == "expressao" and not _variaveis_livres(linha.expr):
        return linha.expr
    if linha.tipo == "solucoes" and len(linha.valores) == 1 and not _variaveis_livres(linha.valores[0]):
        return linha.valores[0]
    return None


def _valores_finais(linha: Linha) -> list[sp.Expr]:
    if linha.tipo == "solucoes" and len(linha.valores) > 1 and not any(_variaveis_livres(v) for v in linha.valores):
        return list(linha.valores)
    return []


_CONTA_FECHADA = re.compile(r"=\s*-?\s*[\d.,]+\s*%?\s*$")


def _conta_fechada(texto: str | None) -> bool:
    """A linha é uma conta inteira com o resultado escrito: "5000 * 1,24 = 6200" (e não "= 6200")."""
    t = str(texto or "").strip()
    return bool(t) and not t.startswith("=") and bool(_CONTA_FECHADA.search(t))


def _motivo_ilegivel(texto: str) -> str:
    """Por que a linha não foi lida, em palavras para o aluno (nunca o texto de erro do leitor)."""
    t = str(texto or "")
    t_sem_seta = t.replace("=>", " ")
    for chaves, oque in (((r"\lim",), "limites"), ((r"\sum", r"\prod"), "somatórios"),
                         ((r"\frac{d", r"\partial", "'(", r"\prime"), "derivadas"),
                         ((r"\vec", r"\overrightarrow", r"\hat"), "vetores")):
        if any(k in t_sem_seta for k in chaves):
            return f"O caderno ainda não confere {oque}. Esta linha fica sem conferência."
    if _DESIGUALDADE_RE.search(t_sem_seta) or "<" in t_sem_seta or ">" in t_sem_seta:
        return "O caderno ainda não confere desigualdades. Esta linha fica sem conferência."
    if r"\int" in t:
        return "Não consegui ler esta integral. Confira os parênteses e o dx."
    if ":" in t or r"\text" in t:
        return "Esta linha mistura texto com a conta. Deixe só a conta na linha."
    if t.strip().startswith("="):
        return "A linha começa com = mas não há conta acima para continuar."
    return "Não entendi esta linha. Confira parênteses e sinais."


_MOTIVO_LETRAS_NOVAS = "Aparecem letras novas ({}): a conferência acontece quando você calcular quanto elas valem."
_MOTIVO_CONTINUA = "Não deu para saber qual conta esta linha continua."


_DEC_INTERMED_RE = re.compile(r"\(\s*(\d+\.(\d{2,}))\s*/\s*100\s*\)|(?<!\d)(\d+\.(\d{4,}))(?!\d)")
_DEC_INTERMED_TRANS_RE = re.compile(r"\(\s*(\d+\.(\d{2,}))\s*/\s*100\s*\)|(?<!\d)(\d+\.(\d{2,}))(?!\d)")


def _tem_transcendente_ou_irracional(e: sp.Expr) -> bool:
    if e.has(sp.log, sp.exp, sp.sin, sp.cos, sp.tan, sp.pi):
        return True
    for p in e.atoms(sp.Pow):
        if isinstance(p.exp, sp.Rational) and p.exp.q > 1:
            return True
    return False


def _equacao_arredondou_transcendente(anterior: Linha, atual: Linha) -> bool:
    """Confere substituição de tabela trigonométrica/logarítmica em equação (ex.: sen 37° = h/20 -> 0,60 = h/20)."""
    if (
        anterior.lados is None
        or atual.lados is None
        or anterior.eq is None
        or not _tem_transcendente_ou_irracional(anterior.eq)
        or not atual.texto_normalizado
    ):
        return False
    partes_at = [p.strip() for p in re.split(r"(?<![<>!=])=(?!=)", atual.texto_normalizado)]
    if len(partes_at) != 2:
        return False
    l1, r1 = anterior.lados
    l2, r2 = atual.lados
    c_l2, tx_l2 = _info_literal_norm(partes_at[0])
    c_r2, tx_r2 = _info_literal_norm(partes_at[1])
    for (a1, b1, a2, b2, cas_a2, tx_a2) in (
        (l1, r1, l2, r2, c_l2, tx_l2),
        (r1, l1, r2, l2, c_r2, tx_r2),
        (l1, r1, r2, l2, c_r2, tx_r2),
        (r1, l1, l2, r2, c_l2, tx_l2),
    ):
        if (
            not _variaveis_livres(a1)
            and not _variaveis_livres(a2)
            and _tem_transcendente_ou_irracional(a1)
            and cas_a2 is not None
            and cas_a2 >= 2
            and _iguais(b1, b2)[0] is True
            and _iguais(a1, a2, casas_b=cas_a2, eh_taxa=tx_a2)[0] is True
        ):
            return True
    return False


def _arredondamento_intermediario_ok(
    base: sp.Expr,
    primeiro: sp.Expr,
    texto_norm: str,
    base_texto_norm: str = "",
) -> bool:
    """Aceita arredondamento (diferença <= meia unidade da última casa) ou truncamento em direção
    a zero (< 1 unidade da última casa) de subvalores com 4+ casas decimais (ou 2+ casas em % ou
    quando `base` contém função transcendente/irracional como log, sen, cos, tg, raiz).
    Substitui os literais recém-arredondados por símbolos na expressão do aluno e prova, por
    avaliação de caixa válida e bisseção construtiva, que existe um valor verdadeiro dentro da
    faixa de arredondamento/truncamento que produz exatamente `base`."""
    if not texto_norm or base.free_symbols or primeiro.free_symbols or _tem_integral(base) or _tem_integral(primeiro):
        return False
    try:
        cb = complex(sp.N(base, 30))
        cp = complex(sp.N(primeiro, 30))
    except (TypeError, ValueError, OverflowError):
        return False
    if cb.imag or cp.imag:
        return False
    vb, vp = cb.real, cp.real
    if not (math.isfinite(vb) and math.isfinite(vp)):
        return False

    padrao_dec = _DEC_INTERMED_TRANS_RE if _tem_transcendente_ou_irracional(base) else _DEC_INTERMED_RE
    ocorrencias: list[tuple[int, int, float, int]] = []
    for m in padrao_dec.finditer(texto_norm):
        if m.group(1) is not None:
            num_str, frac_str = m.group(1), m.group(2)
            ini, fim = m.start(1), m.end(1)
        else:
            num_str, frac_str = m.group(3), m.group(4)
            ini, fim = m.start(3), m.end(3)
        val = float(num_str)
        if val == 0.0 or not math.isfinite(val):
            continue
        if base_texto_norm and re.search(rf"(?<!\d){re.escape(num_str)}(?!\d)", base_texto_norm):
            continue
        ocorrencias.append((ini, fim, val, len(frac_str)))

    if not ocorrencias or len(ocorrencias) > 4:
        return False

    pedacos: list[str] = []
    pos = 0
    syms: list[sp.Symbol] = []
    limites: list[tuple[float, float]] = []
    centros: list[float] = []
    for idx, (ini, fim, w, casas) in enumerate(ocorrencias):
        nome = f"_ARRED{idx}"
        sym = sp.Symbol(nome)
        syms.append(sym)
        u = 10.0 ** (-casas)
        lo = w - 0.5 * u * (1.0 + 1e-6)
        hi = w + u * (1.0 - 1e-6)
        limites.append((lo, hi))
        centros.append(w)
        pedacos.append(texto_norm[pos:ini])
        pedacos.append(f"({nome})")
        pos = fim
    pedacos.append(texto_norm[pos:])
    t_param = "".join(pedacos)

    try:
        locais = dict(_LOCAIS, root_n=lambda n, x: sp.root(x, n))
        for s in syms:
            locais[s.name] = s
        expr_param = parse_expr(t_param, local_dict=locais, transformations=_TRANSFORMACOES, evaluate=True)
        if not isinstance(expr_param, sp.Expr) or (expr_param.free_symbols - set(syms)):
            return False
        fn = sp.lambdify(syms, expr_param, modules="math")
    except Exception:  # noqa: BLE001
        return False

    def _eval(ponto: tuple[float, ...]) -> float | None:
        try:
            v = fn(*ponto)
            if isinstance(v, complex):
                if abs(v.imag) > 1e-12:
                    return None
                v = v.real
            vf = float(v)
            return vf if math.isfinite(vf) else None
        except Exception:  # noqa: BLE001
            return None

    v_centro = _eval(tuple(centros))
    if v_centro is None:
        return False

    k = len(syms)
    v_min = float("inf")
    v_max = float("-inf")
    c_min: tuple[float, ...] | None = None
    c_max: tuple[float, ...] | None = None
    for mask in range(1 << k):
        canto = tuple(limites[i][1] if (mask >> i) & 1 else limites[i][0] for i in range(k))
        vc = _eval(canto)
        if vc is None:
            return False
        if vc < v_min:
            v_min, c_min = vc, canto
        if vc > v_max:
            v_max, c_max = vc, canto

    if c_min is None or c_max is None:
        return False
    tol_box = 1e-12 * max(1.0, abs(v_min), abs(v_max))
    if not (v_min - tol_box <= v_centro <= v_max + tol_box):
        return False
    if not (v_min <= vb <= v_max):
        return False

    if v_max == v_min:
        return abs(v_centro - vb) <= 1e-9 * max(1.0, abs(vb))
    t_lo, t_hi = 0.0, 1.0
    for _ in range(52):
        t_mid = 0.5 * (t_lo + t_hi)
        pt = tuple(c_min[i] + t_mid * (c_max[i] - c_min[i]) for i in range(k))
        vm = _eval(pt)
        if vm is None:
            return False
        if vm < vb:
            t_lo = t_mid
        else:
            t_hi = t_mid
    t_star = 0.5 * (t_lo + t_hi)
    pt_star = tuple(c_min[i] + t_star * (c_max[i] - c_min[i]) for i in range(k))
    v_star = _eval(pt_star)
    if v_star is None:
        return False
    return abs(v_star - vb) <= 1e-7 * max(1.0, abs(vb))


def _passo_continuado(
    base: sp.Expr,
    primeiro: sp.Expr,
    texto_norm: str = "",
    *,
    base_texto_norm: str = "",
    casas_b: int | None = None,
    eh_taxa: bool = False,
) -> dict[str, Any]:
    novas = _letras_novas(base, primeiro)
    if novas:
        return {"estado": "indeciso", "motivo": _MOTIVO_LETRAS_NOVAS.format(", ".join(sorted(novas)))}
    try:
        ok, arred = _iguais(base, primeiro, casas_b=casas_b, eh_taxa=eh_taxa)
    except Exception:  # noqa: BLE001 - uma falha do SymPy numa linha nunca derruba a conferência
        return {"estado": "indeciso"}
    if ok:
        return {"estado": "ok", "nota": "arredondamento" if arred else None}
    if ok is False and texto_norm and _arredondamento_intermediario_ok(base, primeiro, texto_norm, base_texto_norm):
        return {"estado": "ok", "nota": "arredondamento"}
    if ok is False:
        numerico = not (
            _variaveis_livres(base) or _variaveis_livres(primeiro) or _tem_integral(base) or _tem_integral(primeiro)
        )
        tem_pct = eh_taxa or _tem_pct_norm(base_texto_norm) or _tem_pct_norm(texto_norm)
        return {"estado": "erro", "tipo": _tipo_erro_numerico(base, primeiro, tem_pct=tem_pct) if numerico else "algebra"}
    return {"estado": "indeciso"}


def _continuacao(texto: str, base: Linha | None, cadeia: list[tuple[int, sp.Expr]],
                 conhecidos: dict[sp.Symbol, sp.Expr], *, milhar_ponto: bool | None = None,
                 vars_proibidas: set[str] | None = None) -> tuple[Linha, list[str], dict[str, Any]]:
    """Linha que começa com "=": continua uma expressão anterior. Quase sempre a da linha de cima, mas nem
    sempre: nas frações parciais, as contas ao lado (1 = A(1+x) + B(1-x), A = 1/2, B = 1/2) ficam entre
    "= \\int A/(1-x) + B/(1+x)" e "= 1/2 \\int 1/(1-x) + ...". Tenta as expressões recentes, com os
    resultados ao lado já substituídos."""
    bruto_cont = str(texto).strip()
    pref_cont = _prefixo_continuacao(bruto_cont)
    t = normalizar(bruto_cont[len(pref_cont) if pref_cont else 1:], milhar_ponto=milhar_ponto, vars_proibidas=vars_proibidas)
    partes = re.split(r"(?<![<>!=])=(?!=)", t)
    if any(not p.strip() for p in partes):
        raise ErroLeitura("lado vazio")
    exprs = [_ler_expressao(p, ja_normalizado=True) for p in partes]
    infos = [_info_literal_norm(p) for p in partes]
    notas = []
    for k, e in enumerate(exprs):
        if _tem_unidades_incompativeis(e):
            notas.append(f"conta_interna:{k}:conta:unidades_incompativeis")
    exato_interno: sp.Expr | None = None
    for k in range(len(exprs) - 1):  # "= a = b": cada igualdade precisa valer
        ok, arred = _iguais(
            exprs[k],
            exprs[k + 1],
            casas_b=infos[k + 1][0],
            eh_taxa=infos[k][1] or infos[k + 1][1],
        )
        arred_interm = False
        if ok is False and _arredondamento_intermediario_ok(
            exprs[k], exprs[k + 1], partes[k + 1].strip(), partes[k].strip()
        ):
            ok, arred, arred_interm = True, True, True
        if ok is False and exato_interno is not None:
            ok_ex, _ = _iguais(
                exato_interno,
                exprs[k + 1],
                casas_b=infos[k + 1][0],
                eh_taxa=infos[k][1] or infos[k + 1][1],
            )
            if ok_ex is True:
                ok, arred = True, True
        if ok and (arred_interm or (arred and infos[k + 1][0] is None)) and exato_interno is None:
            exato_interno = exprs[k]
        if ok is False:
            notas.append(
                f"conta_interna:{k + 1}:"
                + _tipo_erro_numerico(
                    exprs[k], exprs[k + 1], tem_pct=_tem_pct_norm(partes[k]) or _tem_pct_norm(partes[k + 1])
                )
            )

    valor_base = None
    base_texto_norm = ""
    if base is not None:
        valor_base = base.expr if base.tipo == "expressao" else base.valores[0]
        base_texto_norm = base.expr_texto_norm or ""
    if valor_base is None and not cadeia:
        raise ErroLeitura("linha começa com = sem conta acima")
    if base is not None and base.tipo == "solucoes":
        linha = Linha("solucoes", variavel=base.variavel, valores=[exprs[-1]])
        linha.casas, linha.eh_taxa = infos[-1]
        linha.casas_valores = [linha.casas]
    else:
        linha = Linha("expressao", expr=exprs[-1])
        linha.casas, linha.eh_taxa = infos[-1]
    linha.expr_texto_norm = partes[-1].strip()
    linha.primeiro_texto_norm = partes[0].strip()
    linha.primeiro_expr = exprs[0]
    linha.exato_interno = exato_interno

    primeiro = exprs[0]
    primeiro_txt = partes[0].strip()
    casas_primeiro, taxa_primeiro = infos[0]
    taxa_base = base.eh_taxa if base is not None else False
    veredito: dict[str, Any] | None = None
    if valor_base is not None:
        veredito = _passo_continuado(
            valor_base,
            primeiro,
            primeiro_txt,
            base_texto_norm=base_texto_norm,
            casas_b=casas_primeiro,
            eh_taxa=taxa_base or taxa_primeiro,
        )
        if veredito["estado"] == "ok":
            return linha, notas, veredito
    for numero, valor in reversed(cadeia[-8:]):
        troca = {s: v for s, v in conhecidos.items() if s in valor.free_symbols and s not in primeiro.free_symbols}
        candidato = valor.xreplace(troca) if troca else valor
        if valor_base is not None and candidato == valor_base:
            continue
        tentativa = _passo_continuado(candidato, primeiro, primeiro_txt, casas_b=casas_primeiro, eh_taxa=taxa_primeiro)
        if tentativa["estado"] == "ok":
            return linha, notas, {**tentativa, "nota": tentativa.get("nota") or "continua_linha", "continua": numero}
    if veredito is None:
        veredito = {"estado": "indeciso", "motivo": _MOTIVO_CONTINUA}
    return linha, notas, veredito


_FUNCOES_DO_ENUNCIADO = {"sin", "cos", "tan", "sen", "tg", "log", "ln", "exp", "sqrt"}
_TOKEN_MATEMATICO = re.compile(r"[0-9A-Za-z+\-*/^().,{}\[\]\\_=·−×⁰¹²³⁴⁵⁶⁷⁸⁹⁻√]+")
_PALAVRAS_QUE_LIGAM = {"de", "da", "do", "of"}  # "raiz quadrada de (x + 2) = x": a conta começa em palavras


def _parece_conta(token: str) -> bool:
    if not _TOKEN_MATEMATICO.fullmatch(token):
        return False
    if token.isalpha() and len(token) > 1 and token.lower() not in _FUNCOES_DO_ENUNCIADO:
        return False  # uma palavra ("Resolva", "em"); "\sqrt{x}" e "2x" passam
    return True


def equacao_do_enunciado(texto: str | None) -> str | None:
    """A equação escrita no enunciado ("Resolva 2x + 3 = 11." -> "2x + 3 = 11"), ou None quando não há
    nenhuma ou há mais de uma (um sistema, ou dados como "v = 20 m/s e t = 3 s": nada para copiar)."""
    texto = (texto or "").replace("$", " ")
    if texto.count("=") != 1:
        return None
    tokens = texto.split()
    i = next(k for k, tok in enumerate(tokens) if "=" in tok)
    a = i
    while a > 0 and _parece_conta(tokens[a - 1]):
        a -= 1
    if a > 0 and tokens[a - 1].lower() in _PALAVRAS_QUE_LIGAM:
        return None
    b = i
    while b + 1 < len(tokens) and _parece_conta(tokens[b + 1].rstrip(".,;:?!")):
        b += 1
        if tokens[b] != tokens[b].rstrip(".,;:?!"):
            break  # a frase termina aqui
    eq = " ".join(tokens[a : b + 1]).rstrip(".,;:?!")
    esquerda, _, direita = eq.partition("=")
    return eq if esquerda.strip() and direita.strip() and _parece_conta(tokens[i].rstrip(".,;:?!")) else None


def _conferir_com_enunciado(enunciado: str | None, linha1: Linha) -> dict[str, Any] | None:
    """Linha 1 contra a equação do enunciado, quando as duas são equações nas mesmas letras: uma cópia errada
    ("2x+3=17" para "2x+3=11") vira o primeiro erro, em vez de uma resolução limpa da equação errada."""
    eq = equacao_do_enunciado(enunciado)
    if not eq or linha1.tipo != "equacao":
        return None
    try:
        dada, _ = _significado(eq, milhar_ponto=_enunciado_formato_br(enunciado))
    except ErroLeitura:
        return None
    if dada.tipo != "equacao" or dada.eq.free_symbols != linha1.eq.free_symbols:
        return None
    try:
        v = _comparar(dada, linha1)
    except Exception:  # noqa: BLE001
        return None
    if v.get("estado") == "erro":
        return {"estado": "erro", "tipo": "algebra", "nota": "enunciado",
                "motivo": f"Não é a mesma equação do enunciado ({eq}). Confira se copiou certo."}
    if v.get("estado") == "ok":
        return {"nota": "confere_enunciado"}
    return None


def _resolver_sistema_2x2(l1: Linha, l2: Linha) -> tuple[set[sp.Symbol], dict[sp.Symbol, sp.Expr]] | None:
    """Se l1 e l2 formam um sistema linear 2x2 com solução única, devolve (variáveis, {u: u0, v: v0})."""
    if l1.tipo != "equacao" or l2.tipo != "equacao" or l1.eq is None or l2.eq is None:
        return None
    if _tem_unidade(l1.eq) or _tem_unidade(l2.eq):
        return None
    vars1, vars2 = _variaveis_livres(l1.eq), _variaveis_livres(l2.eq)
    if len(vars1) != 2 or vars1 != vars2:
        return None
    if _mudou_de_lado_sem_trocar_sinal(l1, l2):
        return None
    u, v = sorted(vars1, key=str)
    try:
        p1 = sp.Poly(sp.expand(l1.eq), u, v)
        p2 = sp.Poly(sp.expand(l2.eq), u, v)
        if p1.total_degree() != 1 or p2.total_degree() != 1:
            return None
        sol = sp.linsolve([l1.eq, l2.eq], [u, v])
    except Exception:  # noqa: BLE001
        return None
    if not isinstance(sol, sp.FiniteSet) or len(sol) != 1:
        return None
    tupla = next(iter(sol))
    if len(tupla) != 2 or any(val.free_symbols for val in tupla):
        return None
    return vars1, {u: tupla[0], v: tupla[1]}


def _coefs_quadratica(linha: Linha) -> tuple[sp.Symbol, sp.Expr, sp.Expr, sp.Expr] | None:
    """Se `linha` é equação polinomial do 2º grau numa variável sem unidades, devolve (v, a, b, c)."""
    if (
        linha.tipo != "equacao"
        or linha.variavel is None
        or linha.eq is None
        or _tem_unidade(linha.eq)
    ):
        return None
    v = linha.variavel
    try:
        poly = sp.Poly(sp.expand(linha.eq), v)
    except Exception:  # noqa: BLE001
        return None
    if poly.degree() != 2:
        return None
    a, b, c = poly.all_coeffs()
    if any(_variaveis_livres(k) for k in (a, b, c)):
        return None
    return v, a, b, c


def _verificar_auxiliar_quadratica(anterior: Linha, atual: Linha) -> dict[str, Any] | None:
    """Confere Δ (discriminante) e S/P (soma e produto) logo após uma equação do 2º grau."""
    if (
        atual.tipo != "solucoes"
        or len(atual.valores) != 1
        or atual.variavel is None
        or _variaveis_livres(atual.valores[0])
        or _tem_unidade(atual.valores[0])
    ):
        return None
    coefs = _coefs_quadratica(anterior)
    if coefs is None:
        return None
    v, a, b, c = coefs
    nome = atual.variavel.name
    val = atual.valores[0]
    if nome == v.name:
        return None
    if nome == "Δ":
        disc = sp.simplify(b**2 - 4 * a * c)
        if _iguais(disc, val, casas_b=atual.casas, eh_taxa=atual.eh_taxa)[0] is True:
            return {"estado": "ok", "nota": "conta_ao_lado"}
        try:
            g = sp.gcd([a, b, c])
            if g != 0 and g != 1:
                disc_prim = sp.simplify(disc / (g**2))
                if _iguais(disc_prim, val, casas_b=atual.casas, eh_taxa=atual.eh_taxa)[0] is True:
                    return {"estado": "ok", "nota": "conta_ao_lado"}
        except Exception:  # noqa: BLE001
            pass
        tipo = "conta"
        if (
            _iguais(b**2 + 4 * a * c, val)[0] is True
            or _iguais(-(b**2) - 4 * a * c, val)[0] is True
            or _iguais(-disc, val)[0] is True
        ):
            tipo = "sinal"
        else:
            tipo = _tipo_erro_numerico(disc, val)
        return {"estado": "erro", "tipo": tipo}
    if nome in ("S", "P") and b != 0 and c != 0 and v.name not in ("S", "P"):
        esperado = sp.simplify(-b / a) if nome == "S" else sp.simplify(c / a)
        ok, arred = _iguais(esperado, val, casas_b=atual.casas, eh_taxa=atual.eh_taxa)
        if ok is True:
            return {"estado": "ok", "nota": "arredondamento" if arred else "conta_ao_lado"}
        if ok is False:
            return {"estado": "erro", "tipo": _tipo_erro_numerico(esperado, val)}
    return None


def _detectar_substituicao(anterior: Linha, atual: Linha) -> tuple[sp.Symbol, sp.Expr, sp.Symbol] | None:
    """Detecta substituição de variável como 'y = x²' após uma equação em x (ex.: equação biquadrada)."""
    if (
        anterior.tipo != "equacao"
        or anterior.variavel is None
        or anterior.eq is None
        or _tem_unidade(anterior.eq)
        or atual.tipo != "equacao"
        or atual.lados is None
        or _tem_unidade(atual.eq)
    ):
        return None
    u = anterior.variavel
    esq, dir_ = atual.lados
    if (
        isinstance(esq, sp.Symbol)
        and not esq.name.startswith("_U_")
        and esq != u
        and _variaveis_livres(dir_) == {u}
    ):
        return esq, dir_, u
    if (
        isinstance(dir_, sp.Symbol)
        and not dir_.name.startswith("_U_")
        and dir_ != u
        and _variaveis_livres(esq) == {u}
    ):
        return dir_, esq, u
    return None


def _desfazer_substituicao(
    linha: Linha, v_sub: sp.Symbol, expr_sub: sp.Expr, u: sp.Symbol
) -> Linha | None:
    """Reescreve uma equação ou conjunto de soluções na variável auxiliar v_sub de volta para u."""
    if linha.variavel != v_sub:
        return linha
    if linha.tipo == "equacao" and linha.eq is not None:
        return Linha("equacao", eq=linha.eq.xreplace({v_sub: expr_sub}), variavel=u)
    if linha.tipo == "solucoes" and linha.valores:
        prod = sp.Integer(1)
        for val in linha.valores:
            prod *= expr_sub - val
        return Linha("equacao", eq=prod, variavel=u)
    return None


_FUNC_LINHA_RE = re.compile(r"^\s*([fghpqFGHPQ])\s*\(\s*([^()=]+?)\s*\)\s*=(?!=)(.+)$")


def _latex_parte_norm(parte_norm: str) -> str:
    locais = _locais_tela()
    p = re.sub(r"root_n\(([^)]+)\)\(", r"root_n(\1, ", parte_norm)
    e = parse_expr(p, local_dict=locais, transformations=_TRANSFORMACOES_TELA, evaluate=False)
    return _latex(e)


def _coefs_funcao_quadratica(param: sp.Symbol, expr: sp.Expr) -> tuple[sp.Symbol, sp.Expr, sp.Expr, sp.Expr] | None:
    """Se `expr` é polinômio do 2º grau em `param` com coeficientes numéricos, devolve (param, a, b, c)."""
    if _tem_unidade(expr) or (_variaveis_livres(expr) - {param}):
        return None
    try:
        poly = sp.Poly(sp.expand(expr), param)
    except Exception:  # noqa: BLE001
        return None
    if poly.degree() != 2:
        return None
    a, b, c = poly.all_coeffs()
    if any(_variaveis_livres(k) for k in (a, b, c)):
        return None
    return param, a, b, c


def _verificar_auxiliar_funcao_quadratica(
    quad_funcao: tuple[sp.Symbol, sp.Expr, sp.Expr, sp.Expr],
    atual: Linha,
) -> dict[str, Any] | None:
    """Confere Δ, x_v e y_v logo após a definição de uma função quadrática f(x) = ax² + bx + c."""
    if (
        atual.tipo != "solucoes"
        or len(atual.valores) != 1
        or atual.variavel is None
        or _variaveis_livres(atual.valores[0])
        or _tem_unidade(atual.valores[0])
    ):
        return None
    _, a, b, c = quad_funcao
    nome = atual.variavel.name
    val = atual.valores[0]
    disc = sp.simplify(b**2 - 4 * a * c)
    if nome == "Δ":
        ok, arred = _iguais(disc, val, casas_b=atual.casas, eh_taxa=atual.eh_taxa)
        if ok is True:
            return {"estado": "ok", "nota": "arredondamento" if arred else "conta_ao_lado"}
        if ok is False:
            if (
                _iguais(b**2 + 4 * a * c, val)[0] is True
                or _iguais(-(b**2) - 4 * a * c, val)[0] is True
                or _iguais(-disc, val)[0] is True
            ):
                return {"estado": "erro", "tipo": "sinal"}
            return {"estado": "erro", "tipo": _tipo_erro_numerico(disc, val)}
        return None
    if nome in ("x_v", "xv", "x_V"):
        esperado = sp.simplify(-b / (2 * a))
        ok, arred = _iguais(esperado, val, casas_b=atual.casas, eh_taxa=atual.eh_taxa)
        if ok is True:
            return {"estado": "ok", "nota": "arredondamento" if arred else "conta_ao_lado"}
        if ok is False:
            return {"estado": "erro", "tipo": _tipo_erro_numerico(esperado, val)}
        return None
    if nome in ("y_v", "yv", "y_V"):
        esperado = sp.simplify(-disc / (4 * a))
        ok, arred = _iguais(esperado, val, casas_b=atual.casas, eh_taxa=atual.eh_taxa)
        if ok is True:
            return {"estado": "ok", "nota": "arredondamento" if arred else "conta_ao_lado"}
        if ok is False:
            return {"estado": "erro", "tipo": _tipo_erro_numerico(esperado, val)}
        return None
    return None


def _tentar_linha_funcao(
    texto: str,
    funcoes: dict[str, tuple[sp.Symbol, sp.Expr]],
    *,
    milhar_ponto: bool | None = None,
    vars_proibidas: set[str] | None = None,
) -> dict[str, Any] | None:
    """Reconhece definição de função ('f(x) = 2x + 5'), equação ('f(x) = 0') ou avaliação ('f(3) = 11')."""
    t_sem_con = str(texto or "").strip()
    mc = _CONECTIVO.match(t_sem_con)
    if mc:
        t_sem_con = t_sem_con[mc.end():]
    m = _FUNC_LINHA_RE.match(t_sem_con)
    if not m:
        return None
    nome, arg_raw, rhs_raw = m.group(1), m.group(2).strip(), m.group(3).strip()
    if not rhs_raw:
        return None
    if _DESIGUALDADE_RE.search(t_sem_con) or "=>" in t_sem_con:
        return None
    if nome not in funcoes:
        if (
            len(arg_raw) == 1
            and arg_raw.isalpha()
            and arg_raw != nome
            and "=" not in rhs_raw
        ):
            try:
                rhs_norm = normalizar(rhs_raw, milhar_ponto=milhar_ponto, vars_proibidas=vars_proibidas)
                rhs_expr = _ler_expressao(rhs_norm, ja_normalizado=True)
            except ErroLeitura:
                return None
            if sp.Symbol(nome) in _variaveis_livres(rhs_expr) or _tem_unidades_incompativeis(rhs_expr):
                return None
            try:
                ltx = f"{nome}({arg_raw}) = {_latex_parte_norm(rhs_norm)}"
            except Exception:  # noqa: BLE001
                ltx = None
            return {
                "modo": "def",
                "nome": nome,
                "param": sp.Symbol(arg_raw),
                "expr": rhs_expr,
                "latex": ltx,
            }
        return None

    param_sym, rhs_def = funcoes[nome]
    if arg_raw == param_sym.name and "=" not in rhs_raw:
        # "f(x) = 0" ou "f(x) = 13": substitui f(x) pela lei da função.
        try:
            rhs_norm = normalizar(rhs_raw, milhar_ponto=milhar_ponto, vars_proibidas=vars_proibidas)
            rhs_expr = _ler_expressao(rhs_norm, ja_normalizado=True)
        except ErroLeitura:
            return None
        eq_linha = Linha("equacao", eq=rhs_def - rhs_expr, variavel=param_sym, lados=(rhs_def, rhs_expr))
        eq_linha.texto_normalizado = f"({rhs_def}) = {rhs_norm}"
        try:
            ltx = f"{nome}({arg_raw}) = {_latex_parte_norm(rhs_norm)}"
        except Exception:  # noqa: BLE001
            ltx = None
        return {"modo": "eq", "linha": eq_linha, "latex": ltx}

    # Avaliação f(3) = 2·3 + 5 ou f(-2) = 6 + 4 = 10
    try:
        arg_norm = normalizar(arg_raw, milhar_ponto=milhar_ponto, vars_proibidas=vars_proibidas)
        arg_expr = _ler_expressao(arg_norm, ja_normalizado=True)
        rhs_norm = normalizar(rhs_raw, milhar_ponto=milhar_ponto, vars_proibidas=vars_proibidas)
        partes = [p.strip() for p in re.split(r"(?<![<>!=])=(?!=)", rhs_norm)]
        if any(not p for p in partes):
            return None
        exprs = [_ler_expressao(p, ja_normalizado=True) for p in partes]
    except ErroLeitura:
        return None
    infos = [_info_literal_norm(p) for p in partes]
    esperado = rhs_def.subs(param_sym, arg_expr)
    veredito: dict[str, Any] = {"estado": "ok", "tipo": None, "nota": None, "motivo": None}
    if any(_tem_unidades_incompativeis(e) for e in exprs) or _tem_unidades_incompativeis(arg_expr):
        veredito = {
            "estado": "erro",
            "tipo": "conta",
            "nota": "unidades_incompativeis",
            "motivo": "Não é possível somar ou subtrair grandezas com unidades incompatíveis.",
        }
    else:
        for k in range(len(exprs) - 1):
            ok_i, _ = _iguais(
                exprs[k],
                exprs[k + 1],
                casas_b=infos[k + 1][0],
                eh_taxa=infos[k][1] or infos[k + 1][1],
            )
            if ok_i is False:
                veredito = {
                    "estado": "erro",
                    "tipo": _tipo_erro_numerico(
                        exprs[k], exprs[k + 1], tem_pct=_tem_pct_norm(partes[k]) or _tem_pct_norm(partes[k + 1])
                    ),
                    "nota": "conta_interna",
                    "motivo": None,
                }
                break
            if ok_i is None:
                veredito = {"estado": "indeciso", "tipo": None, "nota": None, "motivo": None}
        if veredito["estado"] == "ok":
            ok_f, arred_f = _iguais(esperado, exprs[0], casas_b=infos[0][0], eh_taxa=infos[0][1])
            if ok_f is True:
                veredito = {"estado": "ok", "tipo": None, "nota": "arredondamento" if arred_f else None, "motivo": None}
            elif ok_f is False:
                tipo_f = (
                    _tipo_erro_numerico(esperado, exprs[0], tem_pct=_tem_pct_norm(partes[0]))
                    if not (_variaveis_livres(esperado) or _variaveis_livres(exprs[0]))
                    else "algebra"
                )
                veredito = {"estado": "erro", "tipo": tipo_f, "nota": None, "motivo": None}
            else:
                veredito = {"estado": "indeciso", "tipo": None, "nota": None, "motivo": None}
    linha_ev = Linha("expressao", expr=exprs[-1])
    linha_ev.casas, linha_ev.eh_taxa = infos[-1]
    linha_ev.expr_texto_norm = partes[-1]
    linha_ev.primeiro_texto_norm = partes[0]
    linha_ev.primeiro_expr = exprs[0]
    linha_ev.texto_normalizado = rhs_norm
    try:
        ltx = f"{nome}({_latex_parte_norm(arg_norm)}) = " + " = ".join(_latex_parte_norm(p) for p in partes)
    except Exception:  # noqa: BLE001
        ltx = None
    return {"modo": "eval", "linha": linha_ev, "veredito": veredito, "latex": ltx}


def verificar(linhas: list[str], gabarito: str | None = None, enunciado: str | None = None) -> dict[str, Any]:
    """
    Confere a resolução passo a passo.

    Devolve:
      linhas: uma entrada por linha, com estado (ok, erro, aviso, indeciso, inicio,
              ilegivel, vazia), tipo do erro, nota, motivo (frase para o aluno quando a
              linha não pôde ser conferida) e o LaTeX para mostrar na tela;
      primeiro_erro: número da primeira linha com erro provado (contando de 1) ou None;
      final: confere | nao_confere | raiz_falsa | faltou_solucao | sem_valor | sem_gabarito | indeciso.

    Com o enunciado, a linha 1 é conferida contra a equação escrita nele.
    """
    resultado: list[dict[str, Any]] = []
    significados: list[Linha | None] = []
    anterior: Linha | None = None
    texto_anterior: str | None = None
    original: Linha | None = None
    cadeia: list[tuple[int, sp.Expr]] = []  # expressões que uma linha "= ..." pode continuar
    conhecidos: dict[sp.Symbol, sp.Expr] = {}  # resultados ao lado, como A = 1/2
    conhecidos_info: dict[sp.Symbol, tuple[sp.Expr, int | None, bool]] = {}
    raizes_acumuladas: dict[sp.Symbol, dict[int, tuple[sp.Expr, int | None, bool]]] = {}
    algum_ilegivel = False
    exato_ref: sp.Expr | None = None  # valor exato antes de arredondamento intermediário aceito na cadeia atual
    exato_var: sp.Symbol | None = None
    houve_ganhou_solucoes = False
    sistema_vars: set[sp.Symbol] | None = None
    sistema_sol: dict[sp.Symbol, sp.Expr] | None = None
    sistema_eqs: list[Linha] = []
    substituicao: tuple[sp.Symbol, sp.Expr, sp.Symbol] | None = None
    funcoes: dict[str, tuple[sp.Symbol, sp.Expr]] = {}
    anterior_funcao: tuple[str, sp.Symbol, sp.Expr] | None = None
    quad_funcao: tuple[sp.Symbol, sp.Expr, sp.Expr, sp.Expr] | None = None
    gab_sistema = _gabarito_sistema(gabarito) if gabarito else None
    linhas_nao_vazias = sum(1 for l in linhas if str(l or "").strip())
    vars_proibidas = _vars_proibidas_resolucao(linhas)
    grandeza_positiva = _resolucao_eh_grandeza_positiva(linhas, gabarito, vars_proibidas)
    enunc_br = _enunciado_formato_br(enunciado)
    res_tem_virg = any(
        _analisar_formato_numeros(str(l or ""))[0] or bool(_TEM_RS_RE.search(str(l or "")))
        for l in linhas
    )
    res_tem_ponto_claro = any(_analisar_formato_numeros(str(l or ""))[1] for l in linhas)

    for numero, texto in enumerate(linhas, start=1):
        item: dict[str, Any] = {"linha": numero, "estado": "inicio", "tipo": None, "nota": None, "motivo": None,
                                "latex": None}
        if not str(texto or "").strip():
            item["estado"] = "vazia"
            resultado.append(item)
            significados.append(None)
            continue
        texto_limpo = str(texto).strip()
        continuacao = _prefixo_continuacao(texto_limpo) is not None
        tem_virg_l, tem_ponto_l, tem_milhar_u_l, tem_milhar_amb_l = _analisar_formato_numeros(texto_limpo)
        linha_rs = bool(_TEM_RS_RE.search(texto_limpo))
        ponto_ambiguo = False
        if tem_ponto_l and not tem_virg_l:
            milhar_ponto_linha = False
        elif tem_virg_l or linha_rs:
            milhar_ponto_linha = True
        elif not tem_milhar_u_l:
            milhar_ponto_linha = False
        elif res_tem_virg and not res_tem_ponto_claro:
            milhar_ponto_linha = True
        elif enunc_br is not None:
            milhar_ponto_linha = enunc_br
        elif not tem_milhar_amb_l:
            milhar_ponto_linha = True
        else:
            milhar_ponto_linha = False
            ponto_ambiguo = True
        veredito_continuacao: dict[str, Any] | None = None
        if not continuacao:
            par_sol = _ler_par_solucoes_linha(
                texto, milhar_ponto=milhar_ponto_linha, vars_proibidas=vars_proibidas
            )
            if par_sol is not None:
                item["latex"] = r" \text{ e } ".join(
                    f"{sp.latex(v)} = {_latex(val)}" for v, (val, _, _) in par_sol.items()
                )
                if sistema_sol is not None and set(par_sol) <= set(sistema_sol):
                    todos_ok = all(_iguais(sistema_sol[v], val, casas_b=cas, eh_taxa=tx)[0] is True
                                   for v, (val, cas, tx) in par_sol.items())
                    algum_err = any(_iguais(sistema_sol[v], val, casas_b=cas, eh_taxa=tx)[0] is False
                                    for v, (val, cas, tx) in par_sol.items())
                    if todos_ok:
                        item.update(estado="ok", nota="sistema")
                    elif algum_err:
                        item.update(estado="erro", tipo="algebra", nota="sistema")
                    else:
                        item.update(estado="indeciso")
                elif conhecidos and any(v in conhecidos for v in par_sol):
                    presentes = [v for v in par_sol if v in conhecidos]
                    algum_err = any(_iguais(conhecidos[v], par_sol[v][0], casas_b=par_sol[v][1], eh_taxa=par_sol[v][2])[0] is False
                                    for v in presentes)
                    todos_ok = len(presentes) == len(par_sol) and all(
                        _iguais(conhecidos[v], par_sol[v][0], casas_b=par_sol[v][1], eh_taxa=par_sol[v][2])[0] is True
                        for v in presentes
                    )
                    if algum_err:
                        item.update(estado="erro", tipo="algebra")
                    elif todos_ok:
                        item.update(estado="ok")
                    else:
                        item.update(estado="indeciso")
                if item["estado"] != "erro":
                    for v, (val, cas, tx) in par_sol.items():
                        conhecidos[v] = val
                        conhecidos_info[v] = (val, cas, tx)
                v0, (val0, cas0, tx0) = next(iter(par_sol.items()))
                l_resumo = Linha("solucoes", variavel=v0, valores=[val0])
                l_resumo.casas, l_resumo.eh_taxa = cas0, tx0
                resultado.append(item)
                significados.append(l_resumo)
                anterior = l_resumo
                texto_anterior = texto
                continue
            func_info = _tentar_linha_funcao(
                texto, funcoes, milhar_ponto=milhar_ponto_linha, vars_proibidas=vars_proibidas
            )
            if func_info is not None:
                item["latex"] = func_info["latex"]
                if func_info["modo"] == "def":
                    funcoes[func_info["nome"]] = (func_info["param"], func_info["expr"])
                    anterior_funcao = (func_info["nome"], func_info["param"], func_info["expr"])
                    quad_funcao = _coefs_funcao_quadratica(func_info["param"], func_info["expr"])
                    resultado.append(item)
                    significados.append(None)
                    anterior = None
                    texto_anterior = texto
                    continue
                if func_info["modo"] == "eq":
                    l_eq_f: Linha = func_info["linha"]
                    if original is None and sistema_sol is None:
                        original = l_eq_f
                    resultado.append(item)
                    significados.append(l_eq_f)
                    anterior = l_eq_f
                    anterior_funcao = None
                    texto_anterior = texto
                    continue
                if func_info["modo"] == "eval":
                    l_ev: Linha = func_info["linha"]
                    item.update(func_info["veredito"])
                    if l_ev.expr is not None:
                        cadeia.append((numero, l_ev.expr))
                    resultado.append(item)
                    significados.append(l_ev)
                    anterior = l_ev
                    anterior_funcao = None
                    texto_anterior = texto
                    continue
        try:
            if continuacao:
                base = anterior if anterior is not None and _pode_ser_continuada(anterior, cadeia) else None
                atual, notas, veredito_continuacao = _continuacao(
                    texto, base, cadeia, conhecidos, milhar_ponto=milhar_ponto_linha, vars_proibidas=vars_proibidas
                )
            else:
                atual, notas = _significado(texto, milhar_ponto=milhar_ponto_linha, vars_proibidas=vars_proibidas)
                atual.texto_normalizado = normalizar(
                    texto, milhar_ponto=milhar_ponto_linha, vars_proibidas=vars_proibidas
                )
        except ErroLeitura:
            item.update(estado="ilegivel", motivo=_motivo_ilegivel(texto))
            resultado.append(item)
            significados.append(None)
            anterior = None  # a próxima linha não é comparada com algo que não entendemos
            exato_ref = None
            exato_var = None
            algum_ilegivel = True
            continue
        except Exception:  # noqa: BLE001 - uma falha do SymPy numa linha nunca derruba a conferência
            item.update(estado="indeciso", motivo="Não deu para conferir esta linha.")
            resultado.append(item)
            significados.append(None)
            anterior = None
            exato_ref = None
            exato_var = None
            continue

        item["latex"] = _latex_da_linha(
            texto, atual, milhar_ponto=milhar_ponto_linha, vars_proibidas=vars_proibidas
        )
        internas = [n for n in notas if n.startswith("conta_interna")]
        lateral = atual.conta_fechada and anterior is not None and anterior.tipo in ("equacao", "solucoes")
        raiz_parcial = atual.indice_raiz is not None and atual.tipo == "solucoes" and len(atual.valores) == 1
        aux_quadratica = False
        def_substituicao = False
        houve_excecao_comparar = False
        if internas:
            partes_in = internas[0].split(":")
            if len(partes_in) >= 4 and partes_in[3] == "unidades_incompativeis":
                item.update(
                    estado="erro",
                    tipo=partes_in[2],
                    nota="unidades_incompativeis",
                    motivo="Não é possível somar ou subtrair grandezas com unidades incompatíveis.",
                )
            else:
                item.update(estado="erro", tipo=partes_in[2], nota="conta_interna")
        elif atual.conta_interna_indecisa:
            item.update(estado="indeciso")
        elif atual.lados_integral:
            if atual.identidade:
                item.update(estado="ok", nota="integral")
            else:
                item.update(estado="indeciso", motivo="Não deu para conferir esta integral.")
        elif veredito_continuacao is not None:
            item.update(veredito_continuacao)
        elif lateral:
            # "2 * 4 = 8" no meio de uma equação: conta ao lado, conferida sozinha e certa.
            item.update(estado="ok", nota="conta_ao_lado")
        elif raiz_parcial and anterior is not None:
            if (
                anterior.tipo in ("equacao", "solucoes")
                and anterior.variavel == atual.variavel
                and anterior.indice_raiz is None
            ):
                a_conj = _conjunto(anterior, atual.variavel)
                b_conj = _conjunto(atual, atual.variavel)
                if a_conj is None or b_conj is None:
                    item.update(estado="indeciso")
                else:
                    mapa_c = {atual.valores[0]: atual.casas}
                    eh_tx = anterior.eh_taxa or atual.eh_taxa
                    pertence = _contido(b_conj, a_conj, casas_a=mapa_c, eh_taxa=eh_tx)
                    if pertence is True:
                        item.update(estado="ok")
                    elif pertence is False:
                        item.update(estado="erro", tipo="algebra")
                    else:
                        item.update(estado="indeciso")
            elif anterior.indice_raiz is not None and anterior.variavel == atual.variavel:
                item.update(estado="ok")
            else:
                try:
                    item.update(_comparar(anterior, atual))
                except Exception:  # noqa: BLE001
                    item.update(estado="indeciso")
        elif anterior is not None:
            alvo = atual.primeira_implicacao or atual
            sub_det = (
                _detectar_substituicao(anterior, atual)
                if atual.primeira_implicacao is None and sistema_sol is None
                else None
            )
            ver_quad = (
                _verificar_auxiliar_quadratica(anterior, atual)
                if sub_det is None and atual.primeira_implicacao is None
                else None
            )
            ver_qfunc = (
                _verificar_auxiliar_funcao_quadratica(quad_funcao, atual)
                if quad_funcao is not None
                and sub_det is None
                and ver_quad is None
                and atual.primeira_implicacao is None
                and (anterior.variavel != atual.variavel or anterior.tipo != "solucoes")
                else None
            )
            if sub_det is not None:
                substituicao = sub_det
                def_substituicao = True
                veredito = {"estado": "ok", "nota": "substituicao"}
            elif ver_quad is not None:
                aux_quadratica = True
                veredito = ver_quad
            elif ver_qfunc is not None:
                veredito = ver_qfunc
            else:
                ant_cmp, alvo_cmp = anterior, alvo
                usou_sub = False
                if (
                    substituicao is not None
                    and anterior.variavel is not None
                    and alvo.variavel is not None
                    and {anterior.variavel, alvo.variavel} == {substituicao[0], substituicao[2]}
                ):
                    v_sub, expr_sub, u_sub = substituicao
                    c1 = _desfazer_substituicao(anterior, v_sub, expr_sub, u_sub)
                    c2 = _desfazer_substituicao(alvo, v_sub, expr_sub, u_sub)
                    if c1 is not None and c2 is not None:
                        ant_cmp, alvo_cmp = c1, c2
                        usou_sub = True
                try:
                    veredito = _comparar(ant_cmp, alvo_cmp)
                    if (
                        usou_sub
                        and veredito.get("estado") == "ok"
                        and ant_cmp.tipo == "equacao"
                        and alvo_cmp.tipo == "equacao"
                        and ant_cmp.eq is not None
                        and alvo_cmp.eq is not None
                        and _conjunto(ant_cmp, ant_cmp.variavel) is sp.S.EmptySet
                    ):
                        razao_sub = sp.simplify(ant_cmp.eq / alvo_cmp.eq)
                        if razao_sub == 0 or razao_sub.free_symbols:
                            veredito = {"estado": "erro", "tipo": "algebra"}
                except Exception:  # noqa: BLE001
                    houve_excecao_comparar = True
                    veredito = {"estado": "indeciso"}
            if (
                veredito.get("nota") == "substituicao"
                and anterior.tipo == "equacao"
                and anterior.eq is not None
                and conhecidos
            ):
                alvo_syms = (
                    {alvo.variavel}
                    if alvo.variavel is not None
                    else (_variaveis_livres(alvo.eq) if alvo.eq is not None else set())
                )
                troca = {
                    s: v
                    for s, v in conhecidos.items()
                    if s in _variaveis_livres(anterior.eq) and s not in alvo_syms
                }
                if troca:
                    eq_sub = anterior.eq.xreplace(troca)
                    livres_sub = _variaveis_livres(eq_sub)
                    var_sub = sorted(livres_sub, key=str)[0] if len(livres_sub) == 1 else None
                    if var_sub is not None:
                        ant_sub = Linha("equacao", eq=eq_sub, variavel=var_sub)
                        ant_sub.eh_taxa = anterior.eh_taxa
                        try:
                            veredito = _comparar(ant_sub, alvo)
                        except Exception:  # noqa: BLE001
                            pass
            if veredito.get("tipo") == "perdeu_solucoes" and _so_descartou_raizes_falsas(original, anterior, alvo):
                veredito = {"estado": "ok", "nota": "descartou_raiz_falsa"}
            elif (
                veredito.get("tipo") == "perdeu_solucoes"
                and grandeza_positiva
                and _so_descartou_negativas(anterior, alvo)
            ):
                veredito = {"estado": "ok", "nota": "grandeza_positiva"}
            if (
                veredito.get("estado") == "erro"
                and exato_ref is not None
                and (
                    (alvo.tipo == "expressao" and exato_var is None)
                    or (alvo.tipo == "solucoes" and len(alvo.valores) == 1 and alvo.variavel == exato_var)
                )
            ):
                val_alvo = _valor_final(alvo)
                if val_alvo is not None:
                    eh_tx_ex = (anterior.eh_taxa if anterior is not None else False) or alvo.eh_taxa
                    ok_ex, _ = _iguais(exato_ref, val_alvo, casas_b=alvo.casas, eh_taxa=eh_tx_ex)
                    if ok_ex is True:
                        veredito = {"estado": "ok", "nota": "arredondamento"}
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
        elif anterior_funcao is not None:
            _, param_f, rhs_f = anterior_funcao
            ver_qf0 = (
                _verificar_auxiliar_funcao_quadratica(quad_funcao, atual)
                if quad_funcao is not None and atual.primeira_implicacao is None
                else None
            )
            if ver_qf0 is not None:
                item.update(ver_qf0)
            elif atual.tipo == "equacao" and atual.variavel == param_f and atual.lados is not None:
                esq_f, dir_f = atual.lados
                casa_f = (
                    (_iguais(esq_f, rhs_f)[0] is True and not _variaveis_livres(dir_f))
                    or (_iguais(dir_f, rhs_f)[0] is True and not _variaveis_livres(esq_f))
                )
                if casa_f:
                    item.update(estado="inicio")
                else:
                    item.update(estado="indeciso")
            anterior_funcao = None
        elif quad_funcao is not None and atual.primeira_implicacao is None:
            ver_qf1 = _verificar_auxiliar_funcao_quadratica(quad_funcao, atual)
            if ver_qf1 is not None:
                item.update(ver_qf1)

        # Sistema linear 2x2: reconhece as duas primeiras equações e valida passos seguintes contra a solução do sistema.
        sigs_validos = [s for s in significados if s is not None]
        if (
            sistema_sol is None
            and not houve_excecao_comparar
            and len(sigs_validos) == 1
            and item["estado"] == "indeciso"
            and (linhas_nao_vazias >= 3 or (gab_sistema is not None and len(gab_sistema) == 2))
        ):
            sist = _resolver_sistema_2x2(sigs_validos[0], atual)
            if sist is not None:
                sistema_vars, sistema_sol = sist
                sistema_eqs = [sigs_validos[0], atual]
                item.update(estado="inicio", tipo=None, nota="sistema", motivo=None)
        elif (
            sistema_sol is not None
            and sistema_vars is not None
            and not internas
            and item["estado"] in ("indeciso", "inicio")
        ):
            eq_at = atual.como_equacao()
            if eq_at is not None:
                lv_at = _variaveis_livres(eq_at)
                if lv_at and lv_at <= sistema_vars:
                    try:
                        res_sist = sp.simplify(eq_at.xreplace(sistema_sol))
                        eh_tautologia = sp.simplify(eq_at) == 0
                        eh_linear = sp.Poly(sp.expand(eq_at), *sorted(sistema_vars, key=str)).total_degree() == 1
                    except Exception:  # noqa: BLE001
                        res_sist, eh_tautologia, eh_linear = None, True, False
                    if res_sist == 0 and not eh_tautologia and eh_linear:
                        item.update(estado="ok", tipo=None, nota="sistema", motivo=None)
                    elif res_sist is not None and res_sist != 0:
                        tipo_s = (
                            "sinal"
                            if any(_mudou_de_lado_sem_trocar_sinal(eq_s, atual) for eq_s in sistema_eqs)
                            else "algebra"
                        )
                        item.update(estado="erro", tipo=tipo_s, nota="sistema", motivo=None)

        if item["estado"] == "inicio" and atual.conta_fechada:
            # "250 * 0,9 = 225" abrindo uma conta: certa por dentro (uma conta errada já virou conta_interna).
            item.update(estado="ok", nota=item.get("nota") or "conta_certa")
        elif item["estado"] == "inicio" and atual.implicacao_ok:
            item.update(estado="ok")

        if item.get("tipo") == "ganhou_solucoes":
            houve_ganhou_solucoes = True

        # Propaga o valor exato de antes do arredondamento intermediário (4+ casas) ao longo da mesma conta.
        if not lateral:
            if item["estado"] in ("erro", "indeciso") or item.get("nota") in ("nova_conta", "conta_certa"):
                if atual.exato_interno is not None and item["estado"] != "erro":
                    exato_ref = atual.exato_interno
                    exato_var = atual.variavel if atual.tipo == "solucoes" else None
                else:
                    exato_ref = None
                    exato_var = None
            elif item["estado"] == "inicio":
                if atual.exato_interno is not None:
                    exato_ref = atual.exato_interno
                    exato_var = atual.variavel if atual.tipo == "solucoes" else None
                else:
                    exato_ref = None
                    exato_var = None
            elif item["estado"] == "ok":
                if item.get("nota") == "arredondamento" and atual.casas is None and exato_ref is None and anterior is not None:
                    val_ant = _valor_final(anterior)
                    if val_ant is None and anterior.tipo == "equacao" and anterior.variavel is not None:
                        c_ant = _conjunto(anterior, anterior.variavel)
                        if isinstance(c_ant, sp.FiniteSet) and len(c_ant) == 1:
                            val_ant = next(iter(c_ant))
                    if val_ant is not None:
                        exato_ref = val_ant
                        exato_var = atual.variavel if atual.tipo in ("solucoes", "equacao") else None
                elif atual.exato_interno is not None and exato_ref is None:
                    exato_ref = atual.exato_interno
                    exato_var = atual.variavel if atual.tipo == "solucoes" else None
                elif exato_ref is not None and exato_var is not None and atual.tipo == "solucoes" and atual.variavel != exato_var:
                    exato_ref = None
                    exato_var = None

        if ponto_ambiguo:
            erro_como_milhar = False
            if item["estado"] == "erro":
                try:
                    if continuacao:
                        base_m = anterior if anterior is not None and _pode_ser_continuada(anterior, cadeia) else None
                        _, notas_m, ver_m = _continuacao(
                            texto, base_m, cadeia, conhecidos, milhar_ponto=True, vars_proibidas=vars_proibidas
                        )
                        erro_como_milhar = any(n.startswith("conta_interna") for n in notas_m) or ver_m.get("estado") == "erro"
                    else:
                        atual_m, notas_m = _significado(texto, milhar_ponto=True, vars_proibidas=vars_proibidas)
                        atual_m.texto_normalizado = normalizar(
                            texto, milhar_ponto=True, vars_proibidas=vars_proibidas
                        )
                        if any(n.startswith("conta_interna") for n in notas_m):
                            erro_como_milhar = True
                        elif anterior is not None:
                            ver_m = _comparar(anterior, atual_m.primeira_implicacao or atual_m)
                            erro_como_milhar = ver_m.get("estado") == "erro"
                except Exception:  # noqa: BLE001
                    erro_como_milhar = False
            if not (item["estado"] == "erro" and erro_como_milhar):
                item.update(
                    estado="indeciso",
                    tipo=None,
                    nota=None,
                    motivo="O ponto em um número com três dígitos pode ser milhar ou decimal. Use vírgula para decimais ou escreva o milhar sem ponto.",
                )
                resultado.append(item)
                significados.append(None)
                anterior = None
                exato_ref = None
                exato_var = None
                continue

        ao_lado = _resultado_ao_lado(atual, cadeia)
        if ao_lado or (
            atual.tipo == "solucoes"
            and len(atual.valores) == 1
            and not _variaveis_livres(atual.valores[0])
            and atual.variavel is not None
            and item["estado"] != "erro"
        ):
            conhecidos[atual.variavel] = atual.valores[0]
            conhecidos_info[atual.variavel] = (atual.valores[0], atual.casas, atual.eh_taxa)
        base_orig = atual.primeira_implicacao or atual
        if (
            original is None
            and sistema_sol is None
            and base_orig.tipo == "equacao"
            and base_orig.variavel is not None
            and not ao_lado
        ):
            original = base_orig
        if atual.tipo == "expressao":
            cadeia.extend((numero, e) for e in (atual.lados_integral or [atual.expr]))
        elif atual.tipo == "solucoes" and len(atual.valores) == 1 and not _variaveis_livres(atual.valores[0]):
            cadeia.append((numero, atual.valores[0]))
        if raiz_parcial and atual.variavel is not None and atual.indice_raiz is not None:
            raizes_acumuladas.setdefault(atual.variavel, {})[atual.indice_raiz] = (
                atual.valores[0],
                atual.casas,
                atual.eh_taxa,
            )
        resultado.append(item)
        significados.append(atual)
        manter_anterior = (
            lateral
            or aux_quadratica
            or def_substituicao
            or (
                raiz_parcial
                and anterior is not None
                and anterior.indice_raiz is None
                and anterior.variavel == atual.variavel
            )
        )
        if not manter_anterior:
            anterior = atual
            texto_anterior = texto

    # Linha 1 contra a equação do enunciado.
    primeira = next((i for i, s in enumerate(significados) if s is not None), None)
    if (
        primeira is not None
        and resultado[primeira]["estado"] != "erro"
        and not (
            str(linhas[primeira]).strip().startswith("=")
            and not str(linhas[primeira]).strip().startswith("=>")
        )
    ):
        alvo_enunc = significados[primeira].primeira_implicacao or significados[primeira]  # type: ignore[union-attr]
        conferida = _conferir_com_enunciado(enunciado, alvo_enunc)  # type: ignore[arg-type]
        if conferida:
            resultado[primeira].update(conferida)

    # Resposta final contra a equação ORIGINAL (pega raiz falsa e solução esquecida). Com uma linha que não deu
    # para ler, parte da resolução ficou fora da conferência: nada de veredito sobre o fim.
    ultima_nao_vazia = next((r for r in reversed(resultado) if r["estado"] != "vazia"), None)
    ultima = (
        None
        if (ultima_nao_vazia is not None and ultima_nao_vazia["estado"] in ("ilegivel", "indeciso"))
        else next((s for s in reversed(significados) if s is not None), None)
    )
    ultima_ref = ultima
    if (
        ultima is not None
        and ultima.indice_raiz is not None
        and ultima.variavel is not None
        and ultima.variavel in raizes_acumuladas
    ):
        acum = raizes_acumuladas[ultima.variavel]
        itens_acum = [acum[k] for k in sorted(acum)]
        combinada = Linha("solucoes", variavel=ultima.variavel, valores=[v for v, _, _ in itens_acum])
        combinada.casas_valores = [c for _, c, _ in itens_acum]
        combinada.casas = combinada.casas_valores[0] if len(combinada.casas_valores) == 1 else None
        combinada.eh_taxa = any(tx for _, _, tx in itens_acum)
        ultima = combinada
    final = "sem_valor"
    if gab_sistema is not None and not algum_ilegivel:
        if ultima is not None and not any(r["estado"] == "erro" for r in resultado):
            achados = {v: conhecidos_info[v] for v in gab_sistema if v in conhecidos_info}
            if len(achados) == len(gab_sistema):
                bate = all(
                    _confere_com_candidato(val_a, cas_a, tx_a, gab_sistema[v]) is True
                    for v, (val_a, cas_a, tx_a) in achados.items()
                )
                final = "confere" if bate else "nao_confere"
            elif achados:
                algum_bate = any(
                    _confere_com_candidato(val_a, cas_a, tx_a, gab_sistema[v]) is True
                    for v, (val_a, cas_a, tx_a) in achados.items()
                )
                final = "faltou_solucao" if algum_bate else "nao_confere"
            else:
                final = "sem_valor"
        elif any(r["estado"] == "erro" for r in resultado):
            final = "nao_confere"
    elif (ultima is not None and original is not None and ultima_ref is not original and ultima.tipo == "solucoes"
            and not algum_ilegivel):
        a, b = _conjunto(original, ultima.variavel), _conjunto(ultima, ultima.variavel)
        if a is not None and b is not None:
            mapa_casas_u = dict(zip(ultima.valores, ultima.casas_valores))
            eh_taxa_ou = original.eh_taxa or ultima.eh_taxa
            arred_explica_orig = (
                exato_ref is not None
                and not houve_ganhou_solucoes
                and not any(r["estado"] == "erro" for r in resultado)
                and isinstance(a, sp.FiniteSet)
                and isinstance(b, sp.FiniteSet)
                and len(a) == 1
                and len(b) == 1
                and _iguais(next(iter(a)), exato_ref)[0] is True
            )
            if not arred_explica_orig:
                if _contido(b, a, casas_a=mapa_casas_u, eh_taxa=eh_taxa_ou) is False:
                    final = "raiz_falsa"
                elif _contido(a, b, casas_b=mapa_casas_u, eh_taxa=eh_taxa_ou) is False:
                    if not (grandeza_positiva and _so_descartou_negativas_conj(a, b)):
                        final = "faltou_solucao"
    if final in ("raiz_falsa", "faltou_solucao"):
        if ultima_ref is not None and gab_sistema is None:
            indice = max(i for i, s in enumerate(significados) if s is ultima_ref)
            if not any(r["estado"] == "erro" for r in resultado):
                resultado[indice].update(estado="erro" if final == "raiz_falsa" else "aviso", tipo=final)
    elif gab_sistema is None and ultima is not None:
        valor = _valor_final(ultima)
        varios = _valores_finais(ultima)
        if valor is None and varios and gabarito:
            # Mais de uma solução ("x = 2 ou x = 3"): o conjunto precisa ser o do gabarito.
            modo_gab, candidatos, _ = _analisar_gabarito(gabarito)
            if modo_gab == "indeciso" or not candidatos:
                final = "indeciso"
            else:
                casas_v = ultima.casas_valores if len(ultima.casas_valores) == len(varios) else [None] * len(varios)
                casa = all(
                    any(_confere_com_candidato(v, cv, ultima.eh_taxa, c) is True for c in candidatos)
                    for v, cv in zip(varios, casas_v)
                )
                cobre = all(
                    any(_confere_com_candidato(v, cv, ultima.eh_taxa, c) is True for v, cv in zip(varios, casas_v))
                    for c in candidatos
                )
                final = "confere" if casa and cobre else "nao_confere"
        elif valor is None:
            if (
                gabarito
                and ultima.tipo == "expressao"
                and ultima.expr is not None
                and _variaveis_livres(ultima.expr)
                and not _tem_integral(ultima.expr)
                and not _DESIGUALDADE_RE.search(str(gabarito))
                and not re.search(r"[<>]", str(gabarito).replace("=>", " "))
                and not re.search(r"\b(?:ou|or)\b|;|=", str(gabarito), re.I)
            ):
                try:
                    l_gab_alg, notas_gab_alg = _significado(str(gabarito), vars_proibidas=vars_proibidas)
                except ErroLeitura:
                    l_gab_alg, notas_gab_alg = None, ["erro"]
                if (
                    l_gab_alg is not None
                    and not notas_gab_alg
                    and l_gab_alg.tipo == "expressao"
                    and l_gab_alg.expr is not None
                    and _variaveis_livres(l_gab_alg.expr)
                    and not l_gab_alg.expr.has(sp.zoo, sp.oo, sp.nan)
                ):
                    ok_alg, _ = _iguais(ultima.expr, l_gab_alg.expr)
                    if ok_alg is True:
                        final = "confere"
                    elif ok_alg is False:
                        final = "nao_confere"
                    else:
                        final = "indeciso"
                else:
                    final = "sem_valor"
            else:
                final = "sem_valor"
        elif not gabarito:
            final = "sem_gabarito"
        else:
            modo_gab, candidatos, texto_gab = _analisar_gabarito(gabarito)
            if modo_gab == "indeciso" or not candidatos:
                final = "indeciso"
            elif modo_gab == "solucoes":
                resultados = [_confere_com_candidato(valor, ultima.casas, ultima.eh_taxa, c) for c in candidatos]
                final = "faltou_solucao" if any(r is True for r in resultados) else "nao_confere"
            else:
                eh_moeda_gab = bool(_TEM_RS_RE.search(texto_gab or str(gabarito or "")))
                res_unico = _confere_com_candidato(
                    valor, ultima.casas, ultima.eh_taxa, candidatos[0], eh_moeda=eh_moeda_gab
                )
                mudou_por_arred_interm = False
                if (
                    res_unico is False
                    and exato_ref is not None
                    and not any(r["estado"] == "erro" for r in resultado)
                    and not algum_ilegivel
                ):
                    res_exato = _confere_com_candidato(
                        exato_ref, None, ultima.eh_taxa, candidatos[0], eh_moeda=eh_moeda_gab
                    )
                    if res_exato is True:
                        res_unico = True
                        mudou_por_arred_interm = True
                if res_unico is True:
                    final = "confere"
                    if mudou_por_arred_interm and ultima_ref is not None:
                        indice = max(i for i, s in enumerate(significados) if s is ultima_ref)
                        valor_fmt = texto_gab or str(gabarito).strip()
                        resultado[indice].update(
                            estado="aviso",
                            tipo=None,
                            motivo=(
                                "Certo pelo caminho que você fez. "
                                f"Com mais casas no meio da conta, o valor exato é {valor_fmt}."
                            ),
                        )
                elif res_unico is None:
                    final = "sem_valor"
                else:
                    final = "nao_confere"

    primeiro = next((r["linha"] for r in resultado if r["estado"] == "erro"), None)
    if primeiro is not None and final == "confere":
        final = "sem_valor"
    return {
        "linhas": resultado,
        "primeiro_erro": primeiro,
        "tipo_erro": next((r["tipo"] for r in resultado if r["estado"] == "erro"), None),
        "final": final,
    }


def _resultado_ao_lado(linha: Linha, cadeia: list[tuple[int, sp.Expr]]) -> bool:
    """"A = 1/2" depois de uma conta que tem A: é um resultado ao lado, não o próximo valor da conta."""
    if linha.tipo != "solucoes" or len(linha.valores) != 1 or _variaveis_livres(linha.valores[0]):
        return False
    return any(linha.variavel in _variaveis_livres(valor) for _, valor in cadeia)


def _pode_ser_continuada(linha: Linha, cadeia: list[tuple[int, sp.Expr]]) -> bool:
    if linha.tipo == "expressao":
        return True
    return linha.tipo == "solucoes" and len(linha.valores) == 1 and not _resultado_ao_lado(linha, cadeia)


def _latex_da_linha(
    texto: str,
    linha: Linha,
    *,
    milhar_ponto: bool | None = None,
    vars_proibidas: set[str] | None = None,
) -> str | None:
    try:
        bruto = str(texto).strip()
        pref_c = _prefixo_continuacao(bruto)
        prefixo = ("\\approx " if pref_c in ("≈", r"\approx") else "= ") if pref_c is not None else ""
        if pref_c is not None:
            bruto = bruto[len(pref_c):]
        t = re.sub(
            r"\\pm|±",
            "+-",
            normalizar(bruto, milhar_ponto=milhar_ponto, vars_proibidas=vars_proibidas),
        )
        if "=>" in t:
            locais = _locais_tela()
            passos_latex = []
            for passo in t.split("=>"):
                partes_p = re.split(r"(?<![<>!=])=(?!=)", passo)
                lados_p = []
                for p in partes_p:
                    p = re.sub(r"root_n\(([^)]+)\)\(", r"root_n(\1, ", p)
                    e = parse_expr(p, local_dict=locais, transformations=_TRANSFORMACOES_TELA, evaluate=False)
                    lados_p.append(_latex(e))
                passos_latex.append(" = ".join(lados_p))
            return prefixo + r" \Rightarrow ".join(passos_latex)
        if linha.tipo == "solucoes" and len(linha.valores) > 1:
            v = sp.latex(linha.variavel)
            return " \\text{ ou } ".join(f"{v} = {_latex(x)}" for x in linha.valores)
        if linha.indice_raiz is not None and linha.tipo == "solucoes" and len(linha.valores) == 1:
            return f"{sp.latex(linha.variavel)}_{{{linha.indice_raiz}}} = {_latex(linha.valores[0])}"
        partes = re.split(r"(?<![<>!=])=(?!=)", t)
        locais = _locais_tela()
        latex = []
        for p in partes:
            p = re.sub(r"root_n\(([^)]+)\)\(", r"root_n(\1, ", p)
            e = parse_expr(p, local_dict=locais, transformations=_TRANSFORMACOES_TELA, evaluate=False)
            latex.append(_latex(e))
        return prefixo + " = ".join(latex)
    except Exception:  # noqa: BLE001 - LaTeX é só para mostrar; sem ele a tela mostra o texto
        return None
