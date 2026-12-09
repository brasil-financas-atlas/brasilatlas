"""Cheap deterministic step checker for a student's derivation (lines of LaTeX from the OCR).

The main reviewer (LLM) reads the whole question once and tends to miss a slip in an intermediate line that
the student later "fixes" or that does not reach the final answer (M = 8 pi rho_c (...) where 4 pi is right,
next line correct again). This module looks only at the equations it can read with certainty and reports
suspicious steps:

  * "salto":     two consecutive equations that should say the same thing do not (same left-hand quantity,
                 or the next equation is the previous one rearranged), also inside one line "A = B = C";
  * "dimensao":  the two sides of an equation have different dimensions (dims.check_equation);
  * "gabarito":  an equation contradicts an official (answer key) equation for the same quantity;
  * "aproximacao": "X = expr \\approx 545" where expr evaluates to something else (more than 2% off).

Precision over recall: anything it can't parse (prose, integrals it can't do, derivatives on the right side,
"...", crossed-out text) is skipped, two equations are compared only when they use exactly the same symbols
(otherwise a substitution happened and nothing is decided), and numbers written with decimals are compared
with a 2% tolerance. It never grades: the flags are facts for the reviewer and a reason to ask the teacher.
"""
from __future__ import annotations

import functools
import random
import re
from dataclasses import dataclass, field
from typing import Dict, List, Optional

import sympy as sp
from sympy.core.function import AppliedUndef
from sympy.parsing.latex import parse_latex

import dims

TOL_APPROX = 0.02     # numbers written with decimals: 2% (rounding, g = 9.8 vs 9.81 ...)
TOL_EXACT = 1e-6
LOOKBACK = 4          # how many earlier equations a quantity is compared with

# ------------------------------------------------------------------ text -> equation pieces
GREEK = {"α": r"\alpha", "β": r"\beta", "γ": r"\gamma", "δ": r"\delta", "ε": r"\varepsilon", "θ": r"\theta",
         "λ": r"\lambda", "μ": r"\mu", "ν": r"\nu", "π": r"\pi", "ρ": r"\rho", "σ": r"\sigma", "τ": r"\tau",
         "φ": r"\phi", "ω": r"\omega", "Ω": r"\Omega", "Δ": r"\Delta", "Φ": r"\Phi", "Γ": r"\Gamma",
         "−": "-", "·": r"\cdot ", "×": r"\cdot ", "²": "^2", "³": "^3", "≈": r"\approx ", "⇒": r"\Rightarrow ",
         "→": r"\rightarrow ", "∴": r"\therefore ", "≠": r"\neq ", "≤": r"\le ", "≥": r"\ge ", "∫": r"\int "}
UNITS = re.compile(r"^\s*(N|kg|g|m|s|K|J|W|Pa|mol|h|km|cm|mm|min|m/s|m/s\^?\{?2\}?|m\^?\{?[23]\}?|kg/m\^?\{?3\}?|"
                   r"N/s|Pa\s*m\^?\{?3\}?/\s*K\s*mol|J/\(?K\s*mol\)?|rad|Hz|eV)\s*$")
SEPARATORS = re.compile(r"\\Rightarrow|\\Longrightarrow|\\implies|\\therefore|\\because|\\rightarrow|"
                        r"\\longrightarrow|\\to(?![A-Za-z])|\\iff|\\Leftrightarrow|\\quad|\\qquad|\\\\|=>|;|,\s+|//|"
                        r"(?<=\s)e(?=\s+[^\s^])")   # Portuguese "e" (and) between two equations
SKIP = re.compile(r"\\dots|\\ldots|\.\.\.|riscad|ileg|\?|\\neq|\\ne(?![A-Za-z])|<|>|\\le(?![A-Za-z])|"
                  r"\\ge(?![A-Za-z])|\\leq|\\geq|\\sim|\\propto|\\pm|\\mp|\\partial|\\sum|\\lim|\\vec|\\hat|"
                  r"\\oint|\\iint|\||!|\\approx\s*\\approx|\\equiv|\\cong|"
                  r"\\frac\{\s*d\s*\}|\\frac\{\s*d\s*\^")      # derivative operators d/dx (...)
STOP = {"em", "de", "do", "da", "no", "na", "se", "ou", "um", "os", "as", "ao", "pra", "que", "com", "por",
        "mas", "sem", "dos", "das", "nos", "nas", "uma", "ele", "seu", "sua", "foi", "ter", "pro", "via", "and"}
MATH_WORDS = {"sin", "cos", "tan", "cot", "sec", "csc", "exp", "log", "ln", "sqrt", "sinh", "cosh", "tanh",
              "arcsin", "arccos", "arctan"}
WORD = re.compile(r"(?<![\\A-Za-zÀ-ÿ_^{])([A-Za-zÀ-ÿ]+)(?![A-Za-zÀ-ÿ])")


def _is_prose(w: str) -> bool:
    if w.lower() in MATH_WORDS:
        return False
    return bool(re.search(r"[À-ÿ]", w)) or len(w) >= 4 or w.lower() in STOP


def _strip_braced(s: str, cmd: str) -> str:
    """\\boxed{X} -> X (balanced braces)."""
    while True:
        i = s.find(cmd + "{")
        if i < 0:
            return s
        j, depth = i + len(cmd), 0
        for k in range(j, len(s)):
            depth += {"{": 1, "}": -1}.get(s[k], 0)
            if depth == 0:
                break
        else:
            return s
        s = s[:i] + s[j + 1:k] + s[k + 1:]


GREEK_NAMES = ("alpha|beta|gamma|delta|epsilon|varepsilon|theta|vartheta|lambda|mu|nu|xi|pi|rho|sigma|tau|phi|"
               "varphi|chi|psi|omega|Omega|Delta|Phi|Gamma")


def _ambiguous_power(s: str) -> bool:
    """\\ln(x)^k: power of the log or log of the power? Students write both; don't decide."""
    for m in re.finditer(r"\\(?:ln|log|sin|cos|tan|exp)\s*\(", s):
        depth = 0
        for k in range(m.end() - 1, len(s)):
            depth += {"(": 1, ")": -1}.get(s[k], 0)
            if depth == 0:
                if s[k + 1:].lstrip().startswith("^"):
                    return True
                break
    return False


def _clean(s: str) -> str:
    for a, b in GREEK.items():
        s = s.replace(a, b)
    s = re.sub(r"\\(left|right|big|Big|bigg|Bigg|displaystyle|,|;|!|:)(?![A-Za-z])", " ", s)
    s = re.sub(r"\\(left|right|big|Big|bigg|Bigg|displaystyle)", " ", s)
    s = _strip_braced(s, "\\boxed")
    s = re.sub(r"\\(?:sen|operatorname\{sen\})(?![A-Za-z])|(?<![\\A-Za-z])sen(?![A-Za-z])", r"\\sin ", s)
    s = re.sub(r"\\(?:tg)(?![A-Za-z])|(?<![\\A-Za-z])tg(?![A-Za-z])", r"\\tan ", s)
    s = re.sub(r"(?<![\\A-Za-z])(sin|cos|tan|ln|exp)(?![A-Za-z])", r"\\\1 ", s)
    s = re.sub(r"\\ddot\{?(\\?[A-Za-z]+)\}?", r"\1_{ddot}", s)
    s = re.sub(r"\\dot\{?(\\?[A-Za-z]+)\}?", r"\1_{dot}", s)
    # \cos\theta \cdot t would be read cos(theta*t): give a bare one-symbol argument its own parentheses
    s = re.sub(r"(\\(?:sin|cos|tan|cot|sec|csc|ln|log)\s*(?:\^\{?\d\}?)?)\s*"
               r"((?:\\(?:" + GREEK_NAMES + r")(?![A-Za-z])|(?<![\\A-Za-z])[A-Za-z](?![A-Za-z]))"
               r"(?:_\{[^{}]*\}|_[A-Za-z0-9])?'?)", r"\1(\2)", s)
    s = re.sub(r"\(\d\)\s*$", "", s.strip())                  # equation tag "(1)"
    s = re.sub(r"\s*\.\s*$", "", s)                           # final period
    s = s.replace("{,}", ".")
    s = re.sub(r"(\d),(\d)", r"\1.\2", s)                    # decimal comma
    return s


def _units(s: str) -> tuple[str, bool]:
    """Drop unit-only \\text{} blocks (530 \\text{ N}); other \\text{} becomes a separator."""
    found = False

    def rep(m):
        nonlocal found
        if UNITS.match(m.group(1)):
            found = True
            return " "
        return " ; "
    s = re.sub(r"\\(?:text|mathrm|textrm|mbox)\{([^{}]*)\}(\^\{?\d\}?)?", rep, s)
    m = re.search(r"(\d)\s*(kg|m/s\^?2?|N|Pa|J|W|K|s|m)\s*$", s)   # bare unit after the last number
    if m:
        s, found = s[:m.start() + 1], True
    return s, found


def pieces(line: str) -> List[tuple[str, bool]]:
    """One line of the transcript -> candidate equation strings (with a 'units were dropped' flag)."""
    line = line.replace("$$", "$")
    segs = line.split("$")[1::2] if line.count("$") >= 2 else [line]
    out = []
    for seg in segs:
        seg, had_units = _units(_clean(seg))
        for part in SEPARATORS.split(seg):
            # prose words cut the piece: "como x = x_0 \sin t" -> "x = x_0 \sin t"
            chunks, last = [], 0
            for m in WORD.finditer(part):
                if _is_prose(m.group(1)):
                    chunks.append(part[last:m.start()])
                    last = m.end()
            chunks.append(part[last:])
            for c in chunks:
                c = c.strip(" :.,")
                if "=" in c and not SKIP.search(c) and not _ambiguous_power(c):
                    out.append((c, had_units))
    return out


# ------------------------------------------------------------------ LaTeX -> sympy
_PH = "Upsilon"   # placeholder symbol for evaluated [F]_a^b brackets


def _balanced_back(s: str, close: int, open_ch: str, close_ch: str) -> int:
    depth = 0
    for k in range(close, -1, -1):
        depth += {close_ch: 1, open_ch: -1}.get(s[k], 0)
        if depth == 0:
            return k
    return -1


def _limit(s: str, i: int) -> tuple[str, int]:
    """read '0' or '{R}' or 'R' starting at s[i] -> (text, next index)."""
    if i < len(s) and s[i] == "{":
        depth = 0
        for k in range(i, len(s)):
            depth += {"{": 1, "}": -1}.get(s[k], 0)
            if depth == 0:
                return s[i + 1:k], k + 1
        raise ValueError("limite")
    m = re.match(r"\\[A-Za-z]+|[A-Za-z0-9]", s[i:])
    if not m:
        raise ValueError("limite")
    return m.group(0), i + m.end()


def _brackets(s: str, subs: dict) -> str:
    """[F(r)]_0^R -> placeholder symbol worth F(R) - F(0)."""
    while True:
        m = re.search(r"\]\s*_", s)
        if not m:
            return s
        close = m.start()
        open_ = _balanced_back(s, close, "[", "]")
        if open_ < 0:
            raise ValueError("colchete")
        lo, k = _limit(s, m.end())
        if k >= len(s) or s[k] != "^":
            raise ValueError("colchete sem limite superior")
        hi, k = _limit(s, k + 1)
        body = _expr(s[open_ + 1:close], {})
        lo_e, hi_e = _expr(lo, {}), _expr(hi, {})
        var = None
        if hi_e.is_Symbol:
            cand = [x for x in body.free_symbols if x.name.lower() == hi_e.name.lower() and x != hi_e]
            var = cand[0] if len(cand) == 1 else None
        if var is None and lo_e.is_number and hi_e.is_number and len(body.free_symbols) == 1:
            var = next(iter(body.free_symbols))
        if var is None:
            raise ValueError("variável do colchete")
        name = f"{_PH}_{{{len(subs)}}}"
        subs[dims.sym_key(name)] = body.subs(var, hi_e) - body.subs(var, lo_e)
        s = s[:open_] + f" {chr(92)}{name} " + s[k:]


def _differentials(s: str, subs: dict) -> str:
    """d(\\cos\\theta) -> one symbol (else d(...) reads as a function call, or d times ...)."""
    out, i = [], 0
    while True:
        m = re.compile(r"(?<![A-Za-z\\])d\(").search(s, i)
        if not m:
            out.append(s[i:])
            return "".join(out)
        depth, k = 0, m.end() - 1
        for k in range(m.end() - 1, len(s)):
            depth += {"(": 1, ")": -1}.get(s[k], 0)
            if depth == 0:
                break
        else:
            raise ValueError("parênteses")
        name = f"{_PH}_{{{len(subs)}}}"
        subs[dims.sym_key(name)] = sp.Symbol("d(" + re.sub(r"\s+", "", s[m.end():k]) + ")")
        out.append(s[i:m.start()] + f" {chr(92)}{name} ")
        i = k + 1


@functools.lru_cache(maxsize=4096)
def _parse(s: str):
    s = re.sub(r"\\int_([^{\s])\^", r"\\int_{\1}^", s)
    s = re.sub(r"(\\int_\{[^{}]*\}\^)([^{\s\\])", r"\1{\2}", s)
    s = re.sub(r"(?<![A-Za-z\\])d\\([A-Za-z]+)(')?", lambda m: f"D_{{{m.group(1)}{'prime' if m.group(2) else ''}}}", s)
    s = re.sub(r"(\\[A-Za-z]+|[A-Za-z])'", r"\1_{prime}", s)
    s = s.replace("\\cdot", "*").replace("\\times", "*")
    s = dims._explicit_products(s)
    s = re.sub(r"(\\int_\{[^{}]*\}\^\{[^{}]*\})\s*\\cdot", r"\1", s)
    try:
        return parse_latex(s, strict=True)
    except Exception:  # noqa: BLE001 - lark is stricter about leftovers; an ambiguous tree is refused
        e = parse_latex(s, backend="lark")
        if not isinstance(e, sp.Basic):
            raise ValueError("ambiguous")
        return e


def _expr(s: str, subs: dict) -> sp.Basic:
    s = s.strip()
    if not s:
        raise ValueError("vazio")
    s = _differentials(_brackets(s, subs), subs)
    e = _parse(s)
    if isinstance(e, sp.Equality) or isinstance(e, sp.core.relational.Relational):
        raise ValueError("relação")
    # definite integrals of polynomials only (rho(r) inside an integral is a function, not a constant)
    for it in sorted(e.atoms(sp.Integral), key=lambda x: len(str(x))):
        if len(it.limits) != 1 or len(it.limits[0]) != 3 or it.atoms(AppliedUndef, sp.Derivative):
            raise ValueError("integral")
        var = it.limits[0][0]
        if not it.function.is_polynomial(var):
            raise ValueError("integral não polinomial")
        e = e.xreplace({it: it.doit()})
    if e.atoms(sp.Integral, sp.Limit, sp.Sum):
        raise ValueError("integral")
    # d/dr P stays a quantity (dP/dr on the left side is common); named consistently from line to line
    e = e.replace(lambda x: isinstance(x, sp.Derivative), lambda x: sp.Symbol("d" + dims.sym_key(str(x))))
    # a(t), M(r): a quantity written as a function of one variable; nu'(1+...) is a product
    e = e.replace(lambda x: isinstance(x, AppliedUndef),
                  lambda x: sp.Symbol(type(x).__name__) if len(x.args) == 1 and x.args[0].is_Symbol
                  else sp.Symbol(type(x).__name__) * sp.Mul(*x.args))
    e = e.xreplace({x: sp.Symbol(dims.sym_key(x.name)) for x in e.free_symbols})
    e = e.xreplace({x: subs[x.name] for x in e.free_symbols if x.name in subs})
    e = e.replace(lambda x: x.is_Pow and x.base == sp.Symbol("e"), lambda x: sp.exp(x.exp))
    e = e.xreplace({sp.Symbol("pi"): sp.pi})
    if e.has(sp.zoo, sp.nan, sp.oo):
        raise ValueError("infinito")
    return e


def _key(s: str) -> str:
    return re.sub(r"\s+|\{|\}", "", s)


# ------------------------------------------------------------------ comparisons
def _has_float(*es) -> bool:
    return any(e.atoms(sp.Float) for e in es)


def _probe_values(syms, seed):
    rng = random.Random(seed)
    return {s: sp.Rational(rng.randint(11, 89), 100) for s in syms}


def equivalent(a: sp.Basic, b: sp.Basic, tol: Optional[float] = None) -> Optional[bool]:
    """True / False / None (can't decide). Numeric probes at random points; 2% if decimals were written."""
    if tol is None:
        tol = TOL_APPROX if _has_float(a, b) else TOL_EXACT
    syms = sorted(a.free_symbols | b.free_symbols, key=str)
    agree = 0
    for k in range(8 if syms else 1):
        sub = _probe_values(syms, k)
        try:
            va, vb = complex(sp.N(a.subs(sub))), complex(sp.N(b.subs(sub)))
        except (TypeError, ValueError, ZeroDivisionError, OverflowError):
            continue
        if not all(map(lambda z: abs(z) < 1e300, (va, vb))) or va != va or vb != vb:
            continue
        scale = max(abs(va), abs(vb))
        if abs(va - vb) > tol * max(scale, 1.0 if tol == TOL_EXACT else 1e-300):
            return False
        agree += 1
    return agree >= (3 if syms else 1) or None


def _const_ratio(a: sp.Basic, b: sp.Basic):
    """a / b if it is a nonzero number (2 L = ... vs L = ...), else None."""
    try:
        r = sp.cancel(a / b)
    except Exception:  # noqa: BLE001
        return None
    return r if r.is_number and r != 0 and r.is_finite else None


def _linear_solution(f: sp.Basic, x: sp.Symbol):
    try:
        num = sp.expand(sp.together(f).as_numer_denom()[0])
        p = sp.Poly(num, x)
    except Exception:  # noqa: BLE001
        return None
    if p.degree() != 1:
        return None
    c1, c0 = p.all_coeffs()
    if c1 == 0:
        return None
    return -c0 / c1


def _relate_core(l1, r1, l2, r2, same_key: bool) -> Optional[bool]:
    f1, f2 = l1 - r1, l2 - r2
    if same_key:
        return equivalent(r1, r2)
    k = _const_ratio(l1, l2)
    if k is not None:
        return equivalent(r1, k * r2)
    if not f1.free_symbols:
        return None
    for x in sorted(f1.free_symbols, key=str):
        s1, s2 = _linear_solution(f1, x), _linear_solution(f2, x)
        if s1 is not None and s2 is not None:
            return equivalent(s1, s2)
    return True if equivalent(f1, f2) or (_const_ratio(f1, f2) is not None) else None


def relate(l1, r1, l2, r2, same_key: bool) -> Optional[bool]:
    """Do 'l1 = r1' (earlier) and 'l2 = r2' (later) say the same thing? None = can't decide.

    Decided only when both use the same symbols, or when the later one dropped exactly one symbol (divided
    out, like h in h nu = ... -> nu = ...) and keeps at least 3. A dropped symbol that makes the two agree
    when set to 0 or 1 is a special case the student chose (w = 0, friction neglected): not decided."""
    s1, s2 = (l1 - r1).free_symbols, (l2 - r2).free_symbols
    if s1 == s2:
        return _relate_core(l1, r1, l2, r2, same_key)
    if not (s2 < s1 and len(s1 - s2) == 1 and len(s2) >= 3):
        return None
    x = next(iter(s1 - s2))
    # divided out of both sides, as a factor: not a renamed angle (tan theta' -> tan theta) nor a differential
    # replaced by its value (d(1 + beta cos) -> -beta sin d theta)
    if x not in l1.free_symbols or x not in r1.free_symbols:
        return None
    if any(x in fn.free_symbols for fn in (l1 - r1).atoms(sp.Function)):
        return None
    r = _relate_core(l1, r1, l2, r2, same_key)
    if r is False:
        for val in (0, 1):
            if _relate_core(l1.subs(x, val), r1.subs(x, val), l2, r2, same_key):
                return None
    return r


def _with_defs(l, r, defs: dict):
    for _ in range(2):
        l, r = l.xreplace(defs), r.xreplace(defs)
    return l, r


# ------------------------------------------------------------------ equations
@dataclass
class Eq:
    line: int
    text: str
    lhs_tex: str
    lhs: sp.Basic
    key: str
    vals: list                     # [(tex, expr)] parsed right-hand sides, in order ("A = B = C")
    approx: Optional[sp.Basic] = None
    units: bool = False
    official: Optional[bool] = None   # True agrees with the key, False contradicts it, None not comparable
    off_txt: str = ""
    flagged: bool = False
    extra: dict = field(default_factory=dict)


def parse_equation(text: str, line: int = -1, units: bool = False) -> Optional[Eq]:
    main, *approx = re.split(r"\\approx|\\simeq|\\cong", text)
    parts = [p.strip() for p in main.split("=")]
    if len(parts) < 2 or not all(parts):
        return None
    subs: dict = {}
    try:
        lhs = _expr(parts[0], subs)
    except Exception:  # noqa: BLE001
        return None
    vals = []
    for p in parts[1:]:
        try:
            vals.append((p, _expr(p, subs)))
        except Exception:  # noqa: BLE001
            vals.append((p, None))        # breaks the chain here, keeps the rest
    if not any(v is not None for _, v in vals):
        return None
    ap = None
    if len(approx) == 1:
        try:
            ap = _expr(approx[0], {})
            ap = ap if ap.is_number else None
        except Exception:  # noqa: BLE001
            ap = None
    return Eq(line, text, parts[0], lhs, _key(parts[0]), vals, ap, units)


def _first(e: Eq):
    return next(v for _, v in e.vals if v is not None)


def _last(e: Eq):
    return next(v for _, v in reversed(e.vals) if v is not None)


def official_from_item(item: dict) -> List[str]:
    """Official equations of a rubric item: final answers + equations found in the solution text."""
    out = list(item.get("final_answers") or [])
    sol = item.get("solution") or ""
    out += [t for t, _ in pieces(sol)]
    return out


def _official_eqs(official: List[str]) -> List[Eq]:
    eqs = []
    for o in official or []:
        for t, units in pieces(o):
            e = parse_equation(t, -1, units)
            if e is not None:
                eqs.append(e)
    return eqs


def _short(s: str, n: int = 90) -> str:
    s = " ".join(s.split())
    return s if len(s) <= n else s[:n - 1] + "…"


def table_from_variables(variables: Optional[list]) -> Dict[str, dict]:
    """dims.table_from_rubric, also for entries that list several symbols ("I_\nu, I'_{\nu'}")."""
    expanded = []
    for v in variables or []:
        names = [n.strip() for n in re.split(r",\s*", str(v.get("latex") or "")) if n.strip()]
        expanded += [{**v, "latex": n, "symbol": None} for n in names] if len(names) > 1 else [v]
    return dims.table_from_rubric(expanded)


def check_steps(lines: List[str], variables: Optional[list] = None, official: Optional[List[str]] = None,
                table: Optional[Dict[str, dict]] = None, check_dims: bool = False) -> List[dict]:
    """Suspicious steps of one item: [{"line": i (0-based), "kind": ..., "reason": ..., "ref_line": j|None,
    "latex": the equation}], sorted by line. Empty list = nothing suspicious that the checker can see."""
    table = table if table is not None else table_from_variables(variables)
    offs = _official_eqs(official or [])
    flags: List[dict] = []

    def flag(line, kind, reason, ref=None, latex=""):
        flags.append({"line": line, "kind": kind, "reason": reason, "ref_line": ref, "latex": latex})

    eqs: List[Eq] = []
    for i, ln in enumerate(lines):
        for text, units in pieces(ln or ""):
            e = parse_equation(text, i, units)
            if e is None:
                continue
            # (c) official equations for the same quantity
            comparable, agree = [], False
            for o in offs:
                if o.key != e.key:
                    continue
                for _, v in e.vals:
                    if v is None or v.free_symbols != _last(o).free_symbols:
                        continue
                    r = equivalent(v, _last(o))
                    if r is not None:
                        comparable.append(o)
                        agree |= r
            if comparable:
                e.official, e.off_txt = agree, comparable[0].text
            eqs.append(e)

    for n, e in enumerate(eqs):
        # (a) inside one line: A = B = C
        known = [(t, v) for t, v in e.vals if v is not None]
        for (t1, v1), (t2, v2) in zip(known, known[1:]):
            if v1.free_symbols == v2.free_symbols and equivalent(v1, v2) is False:
                e.flagged = True
                flag(e.line, "salto", f"na mesma linha, ${_short(t1)}$ não é igual a ${_short(t2)}$", None, e.text)
        # (a) against the last equations: some must agree, or the step came from nowhere the checker can see.
        #     Agreeing with any of them clears the line (it returns to the right track after a slip).
        defs = {}
        for c in eqs[:n]:
            if c.lhs.is_Symbol and c.lhs not in _last(c).free_symbols:
                defs[c.lhs] = _last(c)
        verdicts = []
        for c in reversed(eqs[max(0, n - LOOKBACK):n]):
            same = c.key == e.key
            r = relate(c.lhs, _last(c), e.lhs, _first(e), same)
            if r is None:
                d = {k: v for k, v in defs.items() if k not in (c.lhs, e.lhs)}
                if d:
                    r = relate(*_with_defs(c.lhs, _last(c), d), *_with_defs(e.lhs, _first(e), d), same)
            if r is not None:
                verdicts.append((c, r))
            if r:
                break
        bad = [c for c, r in verdicts if r is False]
        if bad and not any(r for _, r in verdicts):
            c = bad[0]
            if not (c.official is False and e.official is not False):  # else c is the error (already flagged)
                e.flagged = True
                where = "na mesma linha" if c.line == e.line else f"da linha {c.line + 1}"
                note = (" Esta linha confere com o gabarito: o erro deve estar antes."
                        if e.official is True else "")
                flag(e.line, "salto", f"${_short(e.text)}$ não decorre de ${_short(c.text)}$ ({where}): "
                     f"as duas equações não são equivalentes.{note}", c.line, e.text)
        # (c)
        if e.official is False:
            flag(e.line, "gabarito", f"${_short(e.text)}$ contradiz o gabarito (${_short(e.off_txt)}$)",
                 None, e.text)
        # (b) dimensions (not with numbers substituted: SI units are implicit there)
        if check_dims and table and not e.units:
            for t, v in e.vals:
                if v is None or _has_float(e.lhs, v) or not v.free_symbols or not e.lhs.free_symbols:
                    continue
                chk = dims.check_equation(f"{e.lhs_tex} = {t}", table)
                if chk and not chk["ok"]:
                    flag(e.line, "dimensao", f"${_short(e.lhs_tex)} = {_short(t)}$: {chk['why']}", None, e.text)
                    break
        # approximations: X = expr \approx 545
        if e.approx is not None:
            v = _last(e)
            if v.is_number and equivalent(v, e.approx, TOL_APPROX) is False:
                ratio = abs(complex(sp.N(v / e.approx))) if e.approx != 0 else 0
                if not ratio or abs(sp.log(ratio, 10) - round(sp.log(ratio, 10))) > 0.01:  # 10^k: units
                    flag(e.line, "aproximacao", f"${_short(e.text)}$: a expressão vale {sp.N(v, 4)}, "
                         f"não {sp.N(e.approx, 4)}", None, e.text)

    # one entry per (line, kind), in line order
    seen, out = set(), []
    for f in sorted(flags, key=lambda f: (f["line"], f["kind"])):
        k = (f["line"], f["kind"])
        if k not in seen:
            seen.add(k)
            out.append(f)
    return out


# ------------------------------------------------------------------ helpers for the reviewer
def first_suspect(flags: List[dict]) -> Optional[int]:
    return min((f["line"] for f in flags), default=None)


def facts_for_llm(flags: List[dict], lines: List[str]) -> str:
    """Portuguese bullet list to append to the student's text (facts, not verdicts)."""
    if not flags:
        return ""
    out = ["Verificador de passos (CAS, determinístico; pode ser erro do aluno ou de leitura do OCR):"]
    for f in flags:
        out.append(f"- linha {f['line'] + 1} ({f['kind']}): {f['reason']}")
    return "\n".join(out)


def guard(status: str, flags: List[dict]) -> tuple[str, Optional[str]]:
    """'sem_erros' with a flagged step becomes 'verificar' (never 'com_erros': it may be an OCR misread)."""
    if status == "sem_erros" and flags:
        f = flags[0]
        return "verificar", (f"verificador de passos: linha {f['line'] + 1} ({f['kind']}): {f['reason']}. "
                             "Confira na folha antes de aceitar 'sem erros'")
    return status, None
