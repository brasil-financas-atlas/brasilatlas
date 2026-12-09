"""Dimensional analysis of student equations (free, deterministic).

An equation whose two sides have different physical dimensions is either a real physics error or, very
often, an OCR misread (P read as rho, gamma as sigma, a dropped /nu^3 ...). Either way it is worth a
targeted re-read before accusing the student.

Dimensions are dicts of base exponents: M (mass), L (length), T (time), K (temperature), Q (amount/other).
Symbols without known dimensions make the check return None ("can't decide"), never a false alarm.
"""
from __future__ import annotations

import re
import warnings
from fractions import Fraction
from typing import Dict, Optional

import sympy as sp
from sympy.core.function import AppliedUndef
from sympy.parsing.latex import parse_latex
from sympy.utilities.exceptions import SymPyDeprecationWarning

# the LaTeX parser builds Add(Tuple, ...) for some student lines; the warning floods the logs and says nothing
warnings.filterwarnings("ignore", category=SymPyDeprecationWarning)

Dim = Dict[str, Fraction]
BASES = ("M", "L", "T", "K", "Q")


def dim(**kw) -> Dim:
    return {k: Fraction(v) for k, v in kw.items() if v}


DIMLESS: Dim = {}


def _mul(a: Dim, b: Dim, sign: int = 1) -> Dim:
    out = dict(a)
    for k, v in b.items():
        out[k] = out.get(k, Fraction(0)) + sign * v
        if out[k] == 0:
            del out[k]
    return out


def _pow(a: Dim, p: Fraction) -> Dim:
    return {k: v * p for k, v in a.items() if v * p != 0}


def fmt(d: Optional[Dim]) -> str:
    if d is None:
        return "?"
    if not d:
        return "adimensional"
    return " ".join(f"{k}^{v}" if v != 1 else k for k, v in sorted(d.items()))


def sym_key(name: str) -> str:
    """Normalize a symbol name: rho_{c} -> rho_c, \\rho_c -> rho_c, P_{s} -> P_s."""
    name = name.replace("\\", "").replace("{", "").replace("}", "").replace(" ", "")
    return name


class Unknown(Exception):
    pass


CONST_DIMLESS = {"pi", "e"}


FUNCS = {"sin", "cos", "tan", "cot", "sec", "csc", "sen", "tg", "ln", "log", "exp", "sqrt", "sinh", "cosh",
         "tanh", "arcsin", "arccos", "arctan", "frac", "left", "right"}


def _explicit_products(s: str) -> str:
    """'\\rho_0 (a_0/a)^2' -> '\\rho_0 \\cdot (a_0/a)^2'. The parser reads 'symbol(' as a function call (and
    then puts the exponent on the whole call). Keep the call form only for one plain variable: a(t), T(\\theta)."""
    out, i = [], 0
    while i < len(s):
        c = s[i]
        if c == "(" and out:
            prev = "".join(out).rstrip()
            m = re.search(r"(\\?[A-Za-z]+)(_\{?[\w\\]+\}?)?'?$|[}')\]\d]$", prev)
            fname = re.search(r"\\([A-Za-z]+)$", prev)
            depth, j = 0, i
            while j < len(s):
                depth += {"(": 1, ")": -1}.get(s[j], 0)
                if depth == 0:
                    break
                j += 1
            inner = s[i + 1:j].strip()
            single = re.fullmatch(r"\\?[A-Za-z]+(_\{?\w+\}?)?'?", inner) is not None
            if m and not single and not (fname and fname.group(1) in FUNCS):
                out.append(" \\cdot ")
        out.append(c)
        i += 1
    return "".join(out)


def parse_tex(s: str) -> sp.Basic:
    """ANTLR LaTeX parser (knows \\pi, greek letters, \\cos...), falling back to the lark one."""
    # differentials d\Omega' -> one symbol (inside \frac{d...}{...} the parser would read a derivative)
    s = re.sub(r"(?<![A-Za-z\\])d\\([A-Za-z]+)(')?", lambda m: f"D_{{{m.group(1)}{'prime' if m.group(2) else ''}}}", s)
    s = re.sub(r"(\\[A-Za-z]+|[A-Za-z])'", r"\1_{prime}", s)   # theta' -> theta_prime (primes unsupported)
    # a lone "d" (a thickness, a distance) before "(" or "\cdot" is read by the parser as a differential
    s = re.sub(r"(?<![A-Za-z\\])d(?![A-Za-z_{\\^'])", "D_{987}", s)
    s = _explicit_products(s)
    try:
        e = parse_latex(s)
    except Exception:  # noqa: BLE001
        e = parse_latex(s, backend="lark")
        if not isinstance(e, sp.Basic):
            raise ValueError("ambiguous parse")
    return e.xreplace({x: sp.Symbol("d") for x in e.free_symbols if x.name in ("D_{987}", "D_987")})


def dims_of(expr: sp.Basic, table: Dict[str, Dim]) -> Dim:
    if expr.is_Number or expr in (sp.pi, sp.E) or expr.is_NumberSymbol:
        return DIMLESS
    if expr.is_Symbol:
        k = sym_key(expr.name)
        if k in CONST_DIMLESS:
            return DIMLESS
        if k in table:
            return table[k]
        raise Unknown(k)
    if expr.is_Add:
        ds = [dims_of(a, table) for a in expr.args]
        if any(d != ds[0] for d in ds[1:]):
            raise ValueError(f"soma de termos com dimensões diferentes: {', '.join(fmt(d) for d in ds)}")
        return ds[0]
    if expr.is_Mul:
        out: Dim = {}
        for a in expr.args:
            out = _mul(out, dims_of(a, table))
        return out
    if expr.is_Pow:
        base, ex = expr.args
        if ex.free_symbols:
            if dims_of(ex, table):
                raise ValueError("expoente com dimensão")
            if dims_of(base, table):
                raise Unknown("potência simbólica de grandeza com dimensão")
            return DIMLESS
        return _pow(dims_of(base, table), Fraction(str(sp.nsimplify(ex))))
    if isinstance(expr, AppliedUndef):
        k = sym_key(type(expr).__name__)
        if k not in table:
            raise Unknown(k)
        if len(expr.args) == 1 and expr.args[0].is_Symbol:
            return table[k]  # a(t), T(theta), M(r): a quantity written as a function of one variable
        out = table[k]       # rho_0 (a_0/a)^..., nu'(1+...): the parser's "call" is really a product
        for a in expr.args:
            out = _mul(out, dims_of(a, table))
        return out
    if isinstance(expr, sp.Function) or isinstance(expr, sp.exp):
        for a in expr.args:
            if dims_of(a, table):
                raise ValueError(f"{type(expr).__name__} de argumento com dimensão")
        return DIMLESS
    raise Unknown(type(expr).__name__)


def _prep(latex: str) -> str:
    s = latex.strip().strip("$")
    s = re.sub(r"\\(left|right|displaystyle|,|;|!|quad)", " ", s)
    s = re.sub(r"\\boxed\{(.*)\}", r"\1", s)
    s = s.replace("\\cdot", "*").replace("\\times", "*")
    s = re.sub(r"\\Rightarrow|\\implies|\\therefore|\\to", "", s)
    return s.strip()


def check_equation(latex: str, table: Dict[str, Dim]) -> Optional[dict]:
    """None = can't decide; {"ok": bool, "lhs": .., "rhs": .., "why": ..} otherwise."""
    s = _prep(latex)
    if s.count("=") != 1 or re.search(r"\\int|\\sum|\\oint|\\frac\{d|\\partial|\\text|\\dot|\\ddot", s):
        return None  # integrals, derivatives, text: out of scope for the cheap check
    lhs_s, rhs_s = s.split("=")
    try:
        lhs, rhs = parse_tex(lhs_s), parse_tex(rhs_s)
        dl = dims_of(lhs, table)
        dr = dims_of(rhs, table)
    except Unknown:
        return None
    except ValueError as e:
        return {"ok": False, "lhs": "?", "rhs": "?", "why": str(e)}
    except Exception:  # noqa: BLE001 - parser failures mean "can't decide"
        return None
    if dl == dr:
        return {"ok": True, "lhs": fmt(dl), "rhs": fmt(dr), "why": ""}
    return {"ok": False, "lhs": fmt(dl), "rhs": fmt(dr),
            "why": f"lado esquerdo {fmt(dl)} ≠ lado direito {fmt(dr)}"}


def table_from_rubric(variables: list) -> Dict[str, Dim]:
    """rubric variables: [{"latex": "P_c", "dims": {"M": 1, "L": -1, "T": -2}}, ...]"""
    t: Dict[str, Dim] = {}
    for v in variables or []:
        try:
            d = {k: Fraction(str(x)) for k, x in (v.get("dims") or {}).items() if k in BASES and x}
        except (ValueError, TypeError):
            continue
        for name in (v.get("latex"), v.get("symbol")):
            if name:
                try:  # key it exactly as the parser will name it (rho_{c} -> rho_c, \theta' -> theta_prime)
                    e = parse_tex(_prep(name))
                    if e.is_Symbol:
                        t[sym_key(e.name)] = d
                        continue
                except Exception:  # noqa: BLE001
                    pass
                t[sym_key(_prep(name))] = d
    return t
