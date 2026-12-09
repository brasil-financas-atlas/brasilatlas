"""OCR guards: signs that an accused passage is a misreading of the sheet, not the student's error.

Both checks are deterministic and free. They never accuse anything; they only turn "com_erros" into
"verificar" (revisar = "leitura") in review_exam.hybrid_question, step 3b, when OCR_GUARD is on.

  numeric_suspects  a numeric line that does not close as read, but closes with exactly ONE single-digit change
                    in an operand (the student's own arithmetic is right with that digit), or whose result,
                    repaired by one digit, is the value the student carries into a later line.
  symbol_suspects   a symbol used at most once in the whole question while a confusable partner is used >= 3
                    times (sigma once, gamma 14 times: the sigma is probably a gamma).

A real arithmetic error (right operands, wrong result) is NOT "repaired": changing the result alone is only
accepted when the repaired value is what the student uses afterwards.
"""
from __future__ import annotations

import ast
import operator
import re

TOL = 0.003  # relative tolerance of a "closing" calculation (students round to 3-4 digits)

CONFUSABLE_SETS = [{r"\gamma", r"\sigma", r"\delta"}, {r"\nu", "v"}, {r"\rho", "P"}, {r"\alpha", "a"},
                   {r"\tau", "T"}, {r"\omega", "w"}]


# ------------------------------------------------------------------ safe numeric evaluation
def norm(t: str) -> str:
    t = t.replace("{,}", ",").replace("{.}", ".").replace("$", "")
    return t


def _py(latex: str) -> str:
    """LaTeX arithmetic -> a Python expression (numbers, + - * / ^, names); enough for numeric lines."""
    s = norm(latex)
    s = re.sub(r"\\(left|right|,|;|!|quad|displaystyle)", " ", s)
    for _ in range(4):
        s = re.sub(r"\\frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}", r"((\1)/(\2))", s)
    s = re.sub(r"\\sqrt\s*\{([^{}]*)\}", r"((\1)**0.5)", s)
    s = s.replace("\\cdot", "*").replace("\\times", "*").replace("[", "(").replace("]", ")")
    s = re.sub(r"(?<=\d),(?=\d)", ".", s)
    s = re.sub(r"\\([A-Za-z]+)", r"\1", s)                     # \rho -> rho
    s = re.sub(r"([A-Za-z]+)_\{?([A-Za-z0-9]+)\}?", r"\1_\2", s)  # x_{ab} -> x_ab
    s = re.sub(r"\^\s*\{([^{}]*)\}", r"**(\1)", s).replace("^", "**")
    s = s.replace("{", "(").replace("}", ")")
    s = re.sub(r"(?<=[\d)])\s*(?=[A-Za-z(])", "*", s)         # 2R -> 2*R, 3(x) -> 3*(x)
    return s.strip()


_OPS = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul, ast.Div: operator.truediv,
        ast.Pow: operator.pow, ast.USub: operator.neg, ast.UAdd: operator.pos}


def _ev(node, names: dict):
    if isinstance(node, ast.Expression):
        return _ev(node.body, names)
    if isinstance(node, ast.Constant) and isinstance(node.value, (int, float)):
        return float(node.value)
    if isinstance(node, ast.Name):
        if node.id in names:
            return float(names[node.id])
        raise KeyError(node.id)
    if isinstance(node, ast.BinOp) and type(node.op) in _OPS:
        a, b = _ev(node.left, names), _ev(node.right, names)
        if isinstance(node.op, ast.Pow) and abs(b) > 30:
            raise ValueError("expoente grande")
        return _OPS[type(node.op)](a, b)
    if isinstance(node, ast.UnaryOp) and type(node.op) in _OPS:
        return _OPS[type(node.op)](_ev(node.operand, names))
    raise ValueError(type(node).__name__)


def numeric_eval(latex: str, names: dict | None = None):
    """Value of a LaTeX arithmetic expression, or None if it is not purely numeric (given the names)."""
    try:
        v = _ev(ast.parse(_py(latex), mode="eval"), names or {})
        return v if v == v and abs(v) != float("inf") else None
    except Exception:  # noqa: BLE001 - not numeric -> no opinion
        return None


def _close(a: float, b: float) -> bool:
    return abs(a - b) <= TOL * max(abs(b), 1e-12)


def _numbers(s: str):
    return list(re.finditer(r"\d+(?:,\d+)?", s))


def _one_digit_variants(s: str):
    """Every string obtained by changing exactly one digit of s."""
    for m in _numbers(s):
        num = m.group(0)
        for i, ch in enumerate(num):
            if not ch.isdigit():
                continue
            for d in "0123456789":
                if d != ch:
                    yield f"{num} -> {num[:i] + d + num[i + 1:]}", s[:m.start()] + num[:i] + d + num[i + 1:] + s[m.end():]


# ------------------------------------------------------------------ known values
_DECL = re.compile(r"^\s*\\?([A-Za-z]+(?:_\{?[A-Za-z0-9]+\}?)?)\s*(?:=|\\approx)\s*(-?\d+(?:[,.]\d+)?)"
                   r"(?:\s*(?:\\cdot|\\times)\s*10\s*\^\s*\{?\s*(-?\d+)\s*\}?)?\s*(?:\\,|\\text\{[^}]*\}|[A-Za-z/ ^{}\-0-9]*)?$")


def known_values(lines: list) -> dict:
    """Constants the student declared on a line of their own: 'R = 8,314', 'g = 9,8', 'P = 1,01 \\cdot 10^5'."""
    out = {}
    for ln in lines or []:
        for part in re.split(r"\s*(?:;|\\quad|,\s+(?=[A-Za-z\\]))\s*", norm(ln)):
            m = _DECL.match(part.strip())
            if m:
                name = _py(m.group(1)).replace("*", "")
                v = float(m.group(2).replace(",", "."))
                if m.group(3):
                    v *= 10 ** int(m.group(3))
                out.setdefault(name, v)
    return out


# ------------------------------------------------------------------ the guards
def numeric_suspects(lines: list, known: dict | None = None) -> list:
    """[{"linha", "troca"}] for lines whose arithmetic closes with exactly one single-digit change."""
    names = {**known_values(lines), **(known or {})}
    later_numbers = [{m.group(0) for m in _numbers(norm(ln))} for ln in lines or []]
    out = []
    for idx, ln in enumerate(lines or []):
        s = norm(ln)
        parts = re.split(r"(?<![<>!])=(?!=)", s)
        if len(parts) < 2:
            continue
        for lhs, rhs in zip(parts[:-1], parts[1:]):
            rv, lv = numeric_eval(rhs, names), numeric_eval(lhs, names)
            if rv is None or lv is None or _close(lv, rv) or not _numbers(lhs + rhs):
                continue
            # (a) an operand misread: one digit of the left side makes the student's own result right
            fixes = [(t, new) for t, new in _one_digit_variants(lhs)
                     if (w := numeric_eval(new, names)) is not None and _close(w, rv)]
            if len(fixes) == 1:
                out.append({"linha": ln, "troca": fixes[0][0]})
                continue
            # (b) the result misread: only if the repaired result is what the student uses later
            fixes = [(t, new) for t, new in _one_digit_variants(rhs)
                     if (w := numeric_eval(new, names)) is not None and _close(lv, w)]
            used_later = set().union(*later_numbers[idx + 1:]) if idx + 1 < len(later_numbers) else set()
            fixes = [f for f in fixes if f[0].split(" -> ")[1] in used_later]
            if len(fixes) == 1:
                out.append({"linha": ln, "troca": fixes[0][0]})
    return out


def _count(sym: str, text: str) -> int:
    if sym.startswith("\\"):
        return len(re.findall(re.escape(sym) + r"(?![A-Za-z])", text))
    return len(re.findall(r"(?<![A-Za-z\\])" + re.escape(sym) + r"(?![A-Za-z])", text))


def symbol_suspects(line: str, question_text: str, min_partner: int = 3) -> list:
    """Symbols of `line` used <= 1 time in the whole question while a confusable partner is used >= min_partner."""
    out = []
    for group in CONFUSABLE_SETS:
        for sym in group:
            if _count(sym, line) == 0 or _count(sym, question_text) > 1:
                continue
            for partner in group - {sym}:
                n = _count(partner, question_text)
                if n >= min_partner:
                    out.append({"simbolo": sym, "provavel": partner, "vezes_parceiro": n})
    return out


def describe(sus: list) -> str:
    parts = []
    for s in sus:
        if "troca" in s:
            parts.append(f"a conta fecha lendo {s['troca']}")
        else:
            parts.append(f"{s['simbolo']} aparece uma vez e {s['provavel']} {s['vezes_parceiro']} vezes")
    return "; ".join(parts)
