"""Equivalence in the limit: is the student's final answer the official one plus corrections that the
problem's approximations neglect?

Example (SOIF Q3 A1): the key gives R = 3 rho_b d / (rho_at - rho_ar) (it neglects the shell's own buoyancy);
the student wrote R = 3 d (rho_b - rho_at) / (rho_at - rho_ar), which is more exact and tends to the official
answer when rho_at << rho_b. That is not an error to accuse, it is something for the teacher to check.

The test, for a scaling of one symbol x (x -> eps*x "x small" or x -> x/eps "x large", eps -> 0+):
  1. the official answer is *pure leading order* in that scaling: O(eps) / O == eps^p exactly (it contains no
     term that the limit would drop). This is what stops a real error in the official structure from being
     "explained": (rho_at + rho_ar) vs (rho_at - rho_ar) would need rho_ar -> 0, which also changes O.
  2. the student's answer agrees at leading order: S(eps) / O(eps) -> 1.
  3. S and O are not identical (identical answers are a plain CAS match).
A factor (2 S) or an overall sign (-S) never passes 2, in any scaling.

Limits come from two places:
  - the key's text ("d \\ll R", "v \\ll c", "theta_0 \\ll 1", "$\\mu$ ... desprezível"): hints_from_text();
  - a generic search (each symbol of the official answer made large or small) that only accepts a limit
    between symbols of the same physical dimension (from the rubric's table; without a table, symbols of the
    same family: rho_b / rho_at / rho_ar). A generic limit is marked "inferido" in the explanation.

Limitation: an error *in the correction term itself* (3d(rho_b + rho_at)/... instead of 3d(rho_b - rho_at)/...)
also tends to the official answer, so it passes too. That is why the outcome is only ever "verificar" with the
relative difference shown to the teacher, never "sem_erros". This module never grades.
"""
from __future__ import annotations

import re
import sys
from pathlib import Path
from typing import Dict, Iterable, List, Optional, Tuple

import sympy as sp

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
import dims  # noqa: E402

EPS = sp.Symbol("_eps", positive=True)
MAX_SYMBOLS = 10      # beyond this the generic search is not worth the time
Hint = Tuple[str, Optional[str]]  # (small, big): "d \ll R" -> ("d", "R"); "mu desprezível" -> ("\mu", None)


# ------------------------------------------------------------------ hints from the key text
_MATH = re.compile(r"\$\$(.+?)\$\$|\$(.+?)\$|\\\((.+?)\\\)", re.S)
_LL = re.compile(r"\\ll\b|<<|≪")
_GG = re.compile(r"\\gg\b|>>|≫")
_SIDE_CUT = re.compile(r"[,;:]|\\quad|\\text|\\,|\\;|=|\\approx|<|>")


def _side(s: str, last: bool) -> str:
    parts = [p.strip() for p in _SIDE_CUT.split(s) if p.strip()]
    if not parts:
        return ""
    return (parts[-1] if last else parts[0]).strip(" .")


def hints_from_text(text: str) -> List[Hint]:
    """Small quantities stated in the key (Portuguese LaTeX): '$d \\ll R$' -> ('d', 'R'), '$v \\gg u$' ->
    ('u', 'v'), '$\\theta_0 \\ll 1$' -> ('\\theta_0', '1'), '$\\mu$ é desprezível' / 'despreze $m$' ->
    (symbol, None). 'não desprezível' is not a hint. Order kept, duplicates removed."""
    out: List[Hint] = []
    if not text:
        return out
    maths = [(m.start(), m.end(), next(g for g in m.groups() if g is not None)) for m in _MATH.finditer(text)]
    for _a, _b, body in maths:
        for rx, swap in ((_LL, False), (_GG, True)):
            pieces = rx.split(body)
            for left, right in zip(pieces, pieces[1:]):  # a \ll b \ll c -> (a, b), (b, c)
                lo, hi = _side(left, last=True), _side(right, last=False)
                if lo and hi:
                    out.append((hi, lo) if swap else (lo, hi))
    # "desprez...": the math right after "despreze/desprezando/desprezar", or right before "desprezível"
    for m in re.finditer(r"desprez\w*", text, re.I):
        word = m.group(0).lower()
        before = text[max(0, m.start() - 40):m.start()].lower()
        if re.search(r"\bn[ãa]o\s+(é\s+|s[ãa]o\s+|seja\s+|for\s+)?$", before):
            continue  # "mas não desprezível"
        sentence_end = re.search(r"[.!?\n]", text[m.end():])
        stop = m.end() + (sentence_end.start() if sentence_end else len(text))
        if word.startswith(("desprezí", "desprezi", "desprezad")):  # "$X$ (é|pode ser) desprezível/desprezado"
            prev = [t for t in maths if t[1] <= m.start() and m.start() - t[1] <= 60
                    and not re.search(r"[.!?\n]", text[t[1]:m.start()])]
            if prev:
                body = prev[-1][2]
                if not (_LL.search(body) or _GG.search(body)):
                    out.append((_side(body, last=True), None))
                continue
        nxt = [t for t in maths if m.end() <= t[0] < min(stop, m.end() + 80)]  # "despreze $X$"
        if nxt and not (_LL.search(nxt[0][2]) or _GG.search(nxt[0][2])):
            out.append((_side(nxt[0][2], last=False), None))
    seen, uniq = set(), []
    for h in out:
        if h[0] and h not in seen:
            seen.add(h)
            uniq.append(h)
    return uniq


# ------------------------------------------------------------------ helpers
def _parse(s: str) -> Optional[sp.Basic]:
    try:
        return parse_final(s)
    except Exception:  # noqa: BLE001
        return None


def _positive(*exprs: sp.Basic):
    """Physical magnitudes: positive symbols make sqrt/abs/limits behave. Returns exprs and name -> symbol."""
    names = sorted({x.name for e in exprs for x in e.free_symbols})
    pos = {n: sp.Symbol(n, positive=True) for n in names}
    out = [e.xreplace({x: pos[x.name] for x in e.free_symbols}) for e in exprs]
    return out, pos


def _family(name: str) -> str:
    return name.split("_")[0].lower()


def _same_kind(a: sp.Symbol, b: sp.Symbol, table: Optional[Dict[str, dict]]) -> bool:
    if table:
        da, db = table.get(dims.sym_key(a.name)), table.get(dims.sym_key(b.name))
        if da is not None and db is not None:
            return {k: v for k, v in da.items() if v} == {k: v for k, v in db.items() if v}
        return False  # unknown dimensions: don't invent a comparison
    return a != b and _family(a.name) == _family(b.name)


def _identical(a: sp.Basic, b: sp.Basic) -> bool:
    try:
        sys.path.insert(0, str(ROOT / "tools"))
        from review_exam import _same  # lazy: review_exam may import this module
        return _same(a, b)
    except ImportError:
        try:
            return sp.simplify(a - b) == 0
        except Exception:  # noqa: BLE001
            return False


def _scaled(e: sp.Basic, x: sp.Symbol, how: str) -> sp.Basic:
    return e.subs(x, EPS * x if how == "small" else x / EPS)


def _leading_ok(S: sp.Basic, O: sp.Basic, x: sp.Symbol, how: str) -> bool:
    """O is pure leading order under the scaling, and S/O -> 1."""
    try:
        Oe = _scaled(O, x, how)
        q = sp.simplify(sp.powsimp(Oe / O, force=True))
        if not q.free_symbols <= {EPS} or q.has(sp.nan, sp.zoo):
            return False
        r = sp.simplify(_scaled(S, x, how) / Oe)
        if r == 1:
            return False  # the scaling doesn't separate them (they are equal)
        lim = sp.limit(r, EPS, 0, "+")
        return lim == 1
    except Exception:  # noqa: BLE001
        return False


def _tex(e) -> str:
    """LaTeX for the teacher; the parser names rho_{at} 'rho_a*t', shown back as rho_{at}."""
    if not isinstance(e, sp.Basic):
        return str(e)
    return sp.latex(e.xreplace({x: sp.Symbol(re.sub(r"[*()]", "", x.name)) for x in e.free_symbols}))


def _relative(S: sp.Basic, O: sp.Basic) -> str:
    try:
        rel = sp.factor(sp.simplify(S / O - 1))  # shown as 1 + correction: "1 - rho_at/rho_b"
        if rel == 0:
            return "1"
        return "1 - " + _tex(-rel) if rel.could_extract_minus_sign() else "1 + " + _tex(rel)
    except Exception:  # noqa: BLE001
        return ""


# sympy's LaTeX parser reads a lone "d" before "\cdot"/"(" as a differential: "3 d (x-y)" -> 3*dcdot*(x-y).
# A thickness d is common in physics (SOIF Q3): hide it behind a placeholder while parsing.
_LONE_D = re.compile(r"(?<![A-Za-z\\])d(?![A-Za-z_{\\^'])")
_D_HOLD = "D_{987}"


def parse_final(latex: str) -> Optional[sp.Basic]:
    """Right-hand side of a final answer, read like review_exam._parse_eq (same symbol names), but with a
    lone "d" kept as the symbol d."""
    sys.path.insert(0, str(ROOT / "tools"))
    from review_exam import _parse_eq  # lazy: review_exam may import this module
    _, rhs = _parse_eq(_LONE_D.sub(_D_HOLD, latex))
    if rhs is None:
        return None
    return rhs.xreplace({x: sp.Symbol("d") for x in rhs.free_symbols if x.name == dims.sym_key(_D_HOLD)})


# ------------------------------------------------------------------ main API
def limit_equivalent(student: sp.Basic, official: sp.Basic, hints: Iterable[Hint] = (),
                     table: Optional[Dict[str, dict]] = None, generic: bool = True) -> Optional[dict]:
    """Is `student` (sympy) equivalent to `official` in a limit the problem allows?

    hints: (small, big) LaTeX pairs, e.g. from hints_from_text(key_text); big may be None ("small -> 0").
    table: symbol dimensions (dims.table_from_rubric); used by the generic search to compare only
           quantities of the same dimension. Without it, symbols of the same family (rho_*) are compared.
    generic: also try making each symbol of the official answer large or small.

    Returns {"result": "limit_equivalent", "limit": "...", "source": "enunciado"|"inferido",
             "factor": "S/O in LaTeX", "why": "..."} or None."""
    if student is None or official is None:
        return None
    (S, O), pos = _positive(student, official)
    if S == O or _identical(S, O):
        return None
    if len(S.free_symbols | O.free_symbols) > MAX_SYMBOLS:
        return None
    factor = _relative(S, O)

    def found(limit: str, source: str) -> dict:
        how = "pelo enunciado" if source == "enunciado" else "inferido pelo CAS, o enunciado não o diz explicitamente"
        return {"result": "limit_equivalent", "limit": limit, "source": source, "factor": factor,
                "why": (f"a resposta do aluno tende à do gabarito no limite ${limit}$ ({how}): "
                        f"razão aluno/gabarito $= {factor}$. O aluno pode não ter feito a aproximação do "
                        f"gabarito (resposta mais exata); confira se o termo a mais está correto")}

    # 1. limits stated in the key
    for small, big in hints or ():
        e_small = _parse(small) if small else None
        e_big = _parse(big) if big and big.strip() != "1" else None
        if e_small is None:
            continue
        e_small = e_small.xreplace({x: pos.get(x.name, x) for x in e_small.free_symbols})
        if e_big is not None:
            e_big = e_big.xreplace({x: pos.get(x.name, x) for x in e_big.free_symbols})
        tries = []
        if e_small.is_Symbol:
            tries.append((e_small, "small"))
        else:
            tries += [(x, "small") for x in sorted(e_small.free_symbols, key=str)]
        if e_big is not None and e_big.is_Symbol:
            tries.append((e_big, "large"))
        label = f"{_tex(e_small)} \\ll {_tex(e_big) if e_big is not None else (big or '1')}" if big else \
            f"{_tex(e_small)} \\to 0"
        for x, how in tries:
            if x in (S.free_symbols | O.free_symbols) and _leading_ok(S, O, x, how):
                return found(label, "enunciado")

    if not generic:
        return None
    # 2. generic: a symbol of the official answer large/small relative to same-kind symbols of the student's
    try:
        diff_syms = sp.numer(sp.together(S - O)).free_symbols
    except Exception:  # noqa: BLE001
        diff_syms = S.free_symbols
    for x in sorted(O.free_symbols & S.free_symbols, key=str):
        partners = sorted((y for y in S.free_symbols if y != x and _same_kind(x, y, table)), key=str)
        if not partners:
            continue
        for how in ("large", "small"):
            if not _leading_ok(S, O, x, how):
                continue
            if how == "large":
                dropped = [y for y in partners if y in diff_syms] or partners
                limit = ", ".join(f"{_tex(y)}/{_tex(x)} \\to 0" for y in dropped)
            else:
                limit = ", ".join(f"{_tex(x)}/{_tex(y)} \\to 0" for y in partners)
            return found(limit, "inferido")
    return None


def check_answers(student_latex: str, official_latex: str, key_text: str = "",
                  table: Optional[Dict[str, dict]] = None, generic: bool = True) -> Optional[dict]:
    """LaTeX front end: parses both final answers like compare_finals does (right-hand sides) and reads the
    limit hints from the key text."""
    try:
        s, o = parse_final(student_latex), parse_final(official_latex)
    except Exception:  # noqa: BLE001
        return None
    return limit_equivalent(s, o, hints_from_text(key_text), table=table, generic=generic)


def upgrade_mismatches(cmp_: list, key_text: str = "", table: Optional[Dict[str, dict]] = None) -> list:
    """For compare_finals() output: turn each "mismatch" that is equivalent in a limit into
    "limit_equivalent" (with "limit" and "why"). Mutates and returns the list."""
    hints = hints_from_text(key_text)
    for c in cmp_:
        if c.get("result") != "mismatch" or not c.get("student"):
            continue
        try:
            s, o = parse_final(c["student"]), parse_final(c["official"])
        except Exception:  # noqa: BLE001
            continue
        r = limit_equivalent(s, o, hints, table=table)
        if r:
            c.update(result="limit_equivalent", limit=r["limit"], why=r["why"])
    return cmp_
