"""Cascade exam reviewer: cheap deterministic checks first, the big model only where they can't decide.

  .venv\\Scripts\\python tools\\review_exam.py --key KEY.pdf --student SCAN.pdf --out amostras\\quiz2_cascata \\
      --q 1:4-5:11-12 --q 4:13-18:6-10 --q 5:18-23:1-5 [--suggest-scores]

Per exam (once, cached, shared by every student):
  0. transcribe the answer key; extract a rubric per item: what it asks, final answers (LaTeX), and the
     physical dimensions of every symbol.
Per student:
  1. transcribe pages (vision model, cached) and split the work into items (one fast call per question).
  2. dimensional analysis of every equation (free). An inconsistent equation is usually an OCR misread
     (P read as rho...): re-read just that line from the page image with a closed question.
  3. CAS compares the student's final answers with the rubric (free, ms), also after substituting earlier
     results (correct-but-not-in-requested-form).
  4. only items the CAS can't settle (and proof items) go to the model: a fast pass with the item's context
     only; if the fast pass accuses an error, a confirmation pass with long reasoning and the page images.
  5. guard: a calculation item whose final answer the CAS confirmed is never marked wrong, only "verificar".

It never assigns a grade. --suggest-scores adds a per-item score SUGGESTION for the teacher (pre-correction
without academic effect, Resolução CNE/CP nº 1/2026, art. 40 §4).
"""
from __future__ import annotations

import argparse
import difflib
import json
import random
import re
import sys
import threading
import time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import httpx
import pymupdf
import sympy as sp

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(Path(__file__).resolve().parent))
import dims  # noqa: E402
import limits  # noqa: E402
import steps  # noqa: E402
import grade_exam as ge  # noqa: E402
import llm  # noqa: E402
import config  # noqa: E402
import ocr_guards  # noqa: E402

# ------------------------------------------------------------------ cost meter
STATS = {"calls": {}, "prompt_tokens": 0, "completion_tokens": 0, "seconds": 0.0}
# partial results while a review runs (the app shows them): PREVIEW(q, stage, items), stage = "cas" (seconds,
# CAS only), "rapida" (quick answer, before the long review) or "final" (the question is done)
PREVIEW = None


def _preview(q, stage: str, items: list):
    if PREVIEW:
        try:
            PREVIEW(q, stage, items)
        except Exception as e:  # noqa: BLE001 - showing a preview must never break the review
            ge.LOG(f"  Q{q}: prévia não mostrada ({e})")
# counters of the switchable guards (not reset by run_review: avaliar.py resets them per repetition)
COUNTERS = {"ocr_guard_fired": 0, "second_reader_calls": 0, "second_reader_errors": 0, "output_capped": 0,
            "truncated": 0, "salvaged": 0, "verify_calls": 0, "verify_rejected": 0,
            "fast_accepted": 0, "fast_escalated": 0, "fast_fallback": 0}


def truncated(resp: dict) -> bool:
    """The model ran out of output tokens (usually still reasoning) before finishing the answer."""
    hit = (resp.get("choices") or [{}])[0].get("finish_reason") == "length"
    if hit:
        COUNTERS["truncated"] += 1
    return hit


_STATS_LOCK = threading.Lock()


def call(kind: str, msgs, max_tokens: int, think: bool, json_mode: bool = False, temperature: float = 0.1):
    t = time.time()
    resp = llm._post(msgs, max_tokens, think=think, temperature=temperature, json_mode=json_mode)
    u = resp.get("usage", {})
    with _STATS_LOCK:  # questions and ballots run on threads
        STATS["seconds"] += time.time() - t
        STATS["calls"][kind] = STATS["calls"].get(kind, 0) + 1
        STATS["prompt_tokens"] += u.get("prompt_tokens", 0)
        STATS["completion_tokens"] += u.get("completion_tokens", 0)
    return resp


# ------------------------------------------------------------------ prompts
RUBRIC_SYSTEM = (
    "Você prepara a rubrica de revisão de uma questão de olimpíada de física/astronomia a partir do enunciado "
    "e da solução oficial. Seja fiel ao gabarito. Responda só com JSON."
)
RUBRIC_FORMAT = (
    '{"question": <n>, '
    '"variables": [{"latex": "P_c", "meaning": "pressão central", "dims": {"M": 1, "L": -1, "T": -2}}], '
    '"items": [{"item": "a", "points": <n>, "type": "calculo" | "demonstracao" | "discursivo", '
    '"asks": "o que o item pede, em 1 frase (incluindo em função de quais variáveis)", '
    '"final_answers": ["lhs = rhs em LaTeX simples, sem \\\\boxed"], '
    '"solution": "resumo da solução oficial do item com as equações principais em LaTeX"}]}'
)
RUBRIC_RULES = (
    "Regras: (1) em variables liste TODOS os símbolos que aparecem nas respostas e nas equações principais, "
    "inclusive constantes (G, c, h, k_B, sigma...) e grandezas com linha (nu', theta'), com as dimensões como "
    "expoentes de M (massa), L (comprimento), T (tempo), K (temperatura); grandezas adimensionais (ângulos, "
    "beta, gamma, a(t) fator de escala) usam {}. (2) type = demonstracao quando o item pede para provar/mostrar "
    "uma expressão dada no enunciado; discursivo quando a resposta é texto. (3) final_answers no formato "
    "'X = expressão', uma por grandeza pedida. (4) As páginas podem conter o fim de outra questão: use SÓ "
    "o conteúdo da questão pedida (símbolos, itens e respostas)."
)

SPLIT_SYSTEM = (
    "Você organiza a transcrição da resolução manuscrita de um aluno por item da questão. Copie as linhas "
    "exatamente como estão, sem corrigir nada. Responda só com JSON."
)
SPLIT_FORMAT = (
    '{"items": [{"item": "a", "done": true, "pages": [<números das páginas do aluno onde está o item>], '
    '"lines": ["cada equação ou frase do aluno, na ordem, em LaTeX"], '
    '"final_answers": ["respostas finais do aluno (destacadas/em caixa ou a última conclusão), no formato X = expressão"]}]}'
)

REREAD_PROMPT = (
    "Nesta página manuscrita, encontre a linha parecida com:\n{line}\n\nEssa leitura tem um problema de "
    "dimensões ({why}), o que costuma indicar um símbolo mal lido. Releia SÓ essa linha com muita atenção a "
    "símbolos parecidos: P/ρ/p, γ/σ/r/δ/y, a/α/ϑ, ν/v/υ, θ/0, expoentes, índices e frações. "
    "Responda só com a linha em LaTeX, sem $."
)

ITEM_SYSTEM = ge.GRADE_SYSTEM
ITEM_FORMAT = (
    '{"status": "sem_erros" | "com_erros" | "incompleto" | "verificar", '
    '"first_error": "trecho do aluno onde está o primeiro erro, ou vazio", '
    '"error_type": "algebrico" | "logico" | "conceitual" | "montagem" | "nenhum", '
    '"explanation": "1-3 frases para o professor", "hint": "pergunta socrática para o aluno", '
    '"other_issues": "outros problemas, ou vazio"}'
)
FAST_RULE = (
    " Só use com_erros se conseguir citar um passo concreto em que a física ou a matemática do aluno está "
    "errada. Notação diferente, outra origem de coordenadas, outro caminho ou passos omitidos mas corretos NÃO "
    "são erro. Se o CAS confirmou a resposta final (match), presuma que o item está certo, a menos que haja um "
    "passo explicitamente errado."
)
CONFIRM_RULE = (
    " Uma revisão rápida anterior apontou um erro neste item (abaixo). Confirme ou refute olhando também as "
    "imagens das páginas do aluno: se o erro não existir na imagem (foi leitura errada) ou se o caminho do "
    "aluno for válido por outra via (outra origem de coordenadas, outra notação), não o aponte."
)


# ------------------------------------------------------------------ CAS helpers
def _flat(e):
    """a(t), nu'(1+...) -> a*t, nu'*(1+...): the LaTeX parser can't tell function application from
    multiplication, so both sides are read the same way and equivalence is unaffected."""
    from sympy.core.function import AppliedUndef
    e = e.replace(lambda x: isinstance(x, AppliedUndef),
                  lambda x: sp.Symbol(type(x).__name__) * sp.Mul(*x.args))
    # one spelling per symbol: rho_{0} and rho_0 are the same quantity
    return e.xreplace({s: sp.Symbol(dims.sym_key(s.name)) for s in e.free_symbols})


def _parse_eq(s: str):
    s = re.split(r"\\approx|\\simeq|≈", s)[0]  # "F = (...) g - Mg \approx 545 N": compare the expression
    s = dims._prep(s)
    if s.count("=") < 1:
        return None, _flat(dims.parse_tex(s))
    lhs, rhs = s.split("=")[-2:]
    return _flat(dims.parse_tex(lhs.strip())), _flat(dims.parse_tex(rhs.strip()))


def _same(a: sp.Basic, b: sp.Basic) -> bool:
    try:
        if sp.simplify(a - b) == 0:
            return True
    except Exception:  # noqa: BLE001
        pass
    syms = sorted(a.free_symbols | b.free_symbols, key=str)
    rng = random.Random(1)
    agree = 0
    for _ in range(8):
        sub = {s: sp.Rational(rng.randint(11, 89), 100) for s in syms}  # 0.11..0.89 keeps beta < 1 etc.
        try:
            va, vb = complex(sp.N(a.subs(sub))), complex(sp.N(b.subs(sub)))
        except (TypeError, ValueError, ZeroDivisionError):
            continue
        if abs(va - vb) > 1e-6 * max(1.0, abs(va), abs(vb)):
            return False
        agree += 1
    return agree >= 4


def _shifted(sr: sp.Basic, orr: sp.Basic):
    """Is the student's expression the official one with another origin / axis direction (x -> c +- x)?
    Returns a readable description of the change, or None."""
    c = sp.Symbol("_c")
    # only position coordinates: shifting any other symbol (rho_b -> rho_b - rho_at) would "explain" real errors
    coords = [v for v in sr.free_symbols & orr.free_symbols if re.fullmatch(r"[xyzsrh]", dims.sym_key(v.name))]
    for v in sorted(coords, key=str):
        for sgn in (1, -1):
            try:
                d = sp.expand(sr - orr.subs(v, c + sgn * v))
                if not d.has(c):
                    continue
                sol = sp.solve(sp.Poly(d, v).coeffs(), c, dict=True)
            except Exception:  # noqa: BLE001
                continue
            for s in sol:
                c0 = sp.simplify(s.get(c, sp.nan))
                if c0.has(sp.nan) or v in c0.free_symbols or (sgn == 1 and c0 == 0):
                    continue
                if not _same(sr, orr.subs(v, c0 + sgn * v)):  # solve() can drop constant coefficients
                    continue
                new = sp.simplify(c0 + sgn * v)
                return f"{v} \\to {sp.latex(new)}"
    return None


def _key(e) -> str:
    return dims.sym_key(str(e)) if e is not None else ""


_UNIT_WORDS = re.compile(r"(\s*/?\s*[A-Za-zµΩÅ]+(\^\{?-?\d+\}?)?)+\s*$")


def numeric_value(s: str):
    """The number a student's final line ends with, units and "≈" aside: "\\theta = 2\\arccos(0.7) \\approx 91.1^\\circ"
    -> 91.1, "y \\approx 0.647\\,\\text{mm}" -> 0.647, "1.488 \\times 10^{-4}" -> 0.0001488. None if not a plain number."""
    part = re.split(r"\\approx|\\simeq|≈|=", s)[-1]
    part = part.replace("\\times", "\\cdot").replace("{,}", ".")
    part = re.sub(r"\\(text|mathrm|operatorname)\s*\{[^{}]*\}", " ", part)
    part = re.sub(r"\^\s*\{?\\circ\}?|°|\\%|%|\\[,;:! ]|~", " ", part)
    part = _UNIT_WORDS.sub("", part).strip()
    if not part or re.search(r"[A-Za-z]", part.replace("\\cdot", "")):
        return None
    try:
        v = dims.parse_tex(dims._prep(part))
        return float(v) if v.is_number else None
    except Exception:  # noqa: BLE001
        return None


def compare_finals(student: list, official: list, subs: dict) -> list:
    """For each official final answer: match / other_form / mismatch / missing / unknown.
    An official answer that is a plain number matches a student value within 1% (rounding, units, "≈")."""
    out = []
    parsed_s = []
    for s in student:
        try:
            parsed_s.append((s, *_parse_eq(s)))
        except Exception:  # noqa: BLE001
            parsed_s.append((s, None, None))
    for o in official:
        try:
            ol, orr = _parse_eq(o)
        except Exception:  # noqa: BLE001
            out.append({"official": o, "result": "unknown", "why": "gabarito não interpretável pelo CAS"})
            continue
        cands = [p for p in parsed_s if p[1] is not None and _key(p[1]) == _key(ol)]
        if not cands:  # t vs T, V_f vs v_f
            cands = [p for p in parsed_s if p[1] is not None and _key(p[1]).lower() == _key(ol).lower()]
        if not cands and len(official) == 1 and len(parsed_s) == 1 and parsed_s[0][2] is not None:
            cands = parsed_s  # single answer each: pair them even if the left side was written differently
        if not cands:
            out.append({"official": o, "result": "missing" if parsed_s else "unknown",
                        "why": "o aluno não apresenta esta resposta final"})
            continue
        s_txt, _, sr = cands[-1]
        try:
            if _same(sr, orr):
                out.append({"official": o, "student": s_txt, "result": "match"})
                continue
            if orr.is_number and (v := numeric_value(s_txt)) is not None:
                ref = float(orr)
                if abs(v - ref) <= 0.01 * max(abs(ref), 1e-12):
                    out.append({"official": o, "student": s_txt, "result": "match",
                                "why": "valor numérico confere (arredondamento ou unidade escrita)"})
                    continue
            sr2, or2 = sr, orr
            for _ in range(2):
                sr2, or2 = sr2.subs(subs), or2.subs(subs)
            if _same(sr2, or2):
                out.append({"official": o, "student": s_txt, "result": "other_form",
                            "why": "equivalente ao gabarito, mas não na forma pedida"})
            elif (shift := _shifted(sr, orr)):
                out.append({"official": o, "student": s_txt, "result": "shifted",
                            "why": f"equivalente ao gabarito com outra origem/sentido do eixo (${shift}$)"})
            else:
                out.append({"official": o, "student": s_txt, "result": "mismatch"})
        except Exception as e:  # noqa: BLE001
            out.append({"official": o, "student": s_txt, "result": "unknown", "why": f"CAS: {type(e).__name__}"})
    return out


def substitutions(rubric: dict) -> dict:
    subs = {}
    for it in rubric.get("items", []):
        for fa in it.get("final_answers", []):
            try:
                l, r = _parse_eq(fa)
                if l is not None and l.is_Symbol:
                    subs[l] = r
            except Exception:  # noqa: BLE001
                pass
    return subs


# ------------------------------------------------------------------ model steps
def build_rubric(q: int, key_text: str, cache: dict) -> dict:
    ck = f"rubric:{q}"
    if ck not in cache:
        msgs = [{"role": "system", "content": RUBRIC_SYSTEM},
                {"role": "user", "content": f"Questão {q}:\n\n{key_text}\n\n{RUBRIC_RULES}\n\nFormato JSON:\n{RUBRIC_FORMAT}"}]
        try:
            resp = call("rubrica (1x por prova)", msgs, 12000, think=True, temperature=0.2)
            data = llm._json(llm._content(resp))
        except httpx.TimeoutException:  # slow GPU: don't lose the exam, use the quick constrained pass
            data = None
        if not data or not data.get("items"):
            # long reasoning sometimes ends without valid JSON: retry once, grammar-constrained
            resp = call("rubrica (1x por prova)", msgs, 6000, think=False, json_mode=True, temperature=0.0)
            data = llm._json(llm._content(resp)) or {}
        if not data.get("items"):
            raise RuntimeError(f"não consegui extrair a rubrica da questão {q}")
        cache[ck] = data
    return cache[ck]


def _item_marker(letter: str, text: str) -> bool:
    """Does the transcription show the student working on item `letter`? ("c)", "(c)", "c]", "**c)**")
    followed by actual content: a bare "e)" with nothing after it is not an answer."""
    pat = rf"(^|\n)[\s*#>(\[]*{re.escape(letter)}\s*[)\]|.:]\**(.*?)(?=\n[\s*#>(\[]*[a-z]\s*[)\]|.:]|\[página|\Z)"
    for m in re.finditer(pat, text, flags=re.I | re.S):
        if len(re.sub(r"\s|\*|\$", "", m.group(2))) >= 15:
            return True
    return False


def split_items(q: int, rubric: dict, student_text: str, cache: dict, key: str) -> dict:
    if key not in cache:
        items = "; ".join(f"({it['item']}) {it.get('asks', '')}" for it in rubric.get("items", []))
        msgs = [{"role": "system", "content": SPLIT_SYSTEM},
                {"role": "user", "content": f"Itens da questão {q}: {items}\n\nTranscrição do aluno:\n{student_text}\n\nFormato JSON:\n{SPLIT_FORMAT}"}]
        resp = call("separar itens", msgs, 8000, think=False, json_mode=True, temperature=0.0)
        cache[key] = llm._json(llm._content(resp)) or {}
    out = {str(it.get("item", "")).strip("() ").lower(): it for it in cache[key].get("items", [])}
    # safety net: never call an item "not done" when the transcription visibly has it
    for it in rubric.get("items", []):
        letter = str(it.get("item", "")).strip("() ").lower()
        s = out.get(letter)
        has = _item_marker(letter, student_text)
        if (not s or not s.get("done") or not s.get("lines")) and has:
            out[letter] = {"done": True, "lines": [student_text], "final_answers": [], "pages": [],
                           "split_failed": True}
        elif s and s.get("done") and not has and not any(len(str(x).strip()) > 3 for x in s.get("lines", [])):
            s["done"] = False  # only the letter was written
    return out


def reread(page_url: str, line: str, why: str) -> str:
    msgs = [{"role": "user", "content": [
        {"type": "image_url", "image_url": {"url": page_url}},
        {"type": "text", "text": REREAD_PROMPT.format(line=line, why=why)},
    ]}]
    return llm._clean_latex(llm._content(call("releitura de linha", msgs, 300, think=False, temperature=0.0)))


def review_item(q, rit, sit, facts: str, images: list, scores: bool, confirm: bool, quick: dict | None = None):
    fmt = ITEM_FORMAT.replace('{"status"', '{' + ge.SCORE_FIELDS + '"status"') if scores else ITEM_FORMAT
    text = (f"Questão {q}, item ({rit['item']}), vale {rit.get('points')} pontos. O item pede: {rit.get('asks')}\n\n"
            f"Solução oficial do item: {rit.get('solution')}\nRespostas oficiais: {rit.get('final_answers')}\n\n"
            f"Resolução do aluno (transcrição; linhas relidas já corrigidas):\n" + "\n".join(sit.get("lines", [])) +
            f"\n\nFatos verificados automaticamente:\n{facts}\n")
    if confirm:
        text += f"\nRevisão rápida anterior: {json.dumps(quick, ensure_ascii=False)}\n"
    text += f"\nResponda neste formato JSON:\n{fmt}"
    system = ITEM_SYSTEM + (ge.SCORE_RULE if scores else "") + (CONFIRM_RULE if confirm else FAST_RULE)
    content = ([{"type": "image_url", "image_url": {"url": u}} for u in images] + [{"type": "text", "text": text}]
               if confirm else text)
    msgs = [{"role": "system", "content": system}, {"role": "user", "content": content}]
    resp = call("IA confirmação (raciocínio longo + imagem)" if confirm else "IA rápida (só o item)", msgs,
                12000 if confirm else 1500, think=confirm, json_mode=not confirm, temperature=0.2 if confirm else 0.1)
    return llm._json(llm._content(resp)) or {"status": "verificar", "explanation": "a IA não devolveu JSON válido"}


# ------------------------------------------------------------------ main flow
def review_question(q, rubric, items_s, sdoc, scores: bool):
    table = dims.table_from_rubric(rubric.get("variables", []))
    subs = substitutions(rubric)
    out = []
    for rit in rubric.get("items", []):
        letter = str(rit.get("item", "")).strip("() ").lower()
        sit = items_s.get(letter, {"done": False, "lines": [], "final_answers": [], "pages": []})
        res = {"item": letter, "points_max": rit.get("points"), "type": rit.get("type"),
               "official_answer": "; ".join(rit.get("final_answers", [])), "rereads": [], "dims_flags": []}
        if not sit.get("done") or not sit.get("lines"):
            res.update(status="nao_feito", source="estrutura", explanation="O aluno não apresentou este item.")
            if scores:
                res["points_suggested"] = 0
            out.append(res)
            continue
        pages = [int(p) for p in sit.get("pages", []) if str(p).isdigit()][:3]
        imgs = {}

        def img(p):
            if p not in imgs:
                imgs[p] = ge.page_png(sdoc, p - 1)
            return imgs[p]

        # 2. dimensional analysis -> targeted re-read of suspicious lines
        lines = list(sit.get("lines", []))
        for i, ln in enumerate(lines):
            chk = dims.check_equation(ln, table)
            if chk and not chk["ok"]:
                fixed = None
                for p in pages:
                    new = reread(img(p), ln, chk["why"])
                    c2 = dims.check_equation(new, table)
                    if new and c2 and c2["ok"]:
                        fixed = new
                        break
                if fixed:
                    res["rereads"].append({"antes": ln, "depois": fixed})
                    lines[i] = fixed
                    sit["final_answers"] = [fixed if f.strip() == ln.strip() else f for f in sit.get("final_answers", [])]
                else:
                    res["dims_flags"].append({"linha": ln, "problema": chk["why"]})
        sit["lines"] = lines
        res["student_answer"] = "; ".join(sit.get("final_answers", []))

        # 3. CAS on final answers
        cmp_ = compare_finals(sit.get("final_answers", []), rit.get("final_answers", []), subs)
        res["cas"] = cmp_
        results = {c["result"] for c in cmp_}
        all_match = bool(cmp_) and results == {"match"}
        form_only = bool(cmp_) and results <= {"match", "other_form"} and "other_form" in results

        if rit.get("type") == "calculo" and all_match and not res["dims_flags"]:
            res.update(status="sem_erros", source="CAS", error_type="nenhum",
                       explanation="Resposta final equivalente ao gabarito (verificado pelo CAS) e dimensionalmente consistente.")
            if scores:
                res["points_suggested"] = rit.get("points")
            out.append(res)
            continue
        if rit.get("type") == "calculo" and form_only and not res["dims_flags"]:
            res.update(status="incompleto", source="CAS", error_type="nenhum",
                       explanation="A resposta é equivalente à do gabarito, mas não está na forma pedida. "
                                   f"O item pede: {rit.get('asks')}",
                       hint="A sua expressão está certa. Em função de que variáveis o item pede a resposta, "
                            "e que resultado anterior permite essa substituição?")
            out.append(res)
            continue

        # 4. escalate: fast pass on the item only, then confirmation only if it accuses an error
        facts = ([f"- resposta final: {c['official']} -> {c['result']}" + (f" ({c.get('why')})" if c.get("why") else "")
                  for c in cmp_] +
                 [f"- linha relida do original: '{r['antes']}' era na verdade '{r['depois']}'" for r in res["rereads"]] +
                 [f"- inconsistência dimensional: {d['linha']} ({d['problema']})" for d in res["dims_flags"]])
        facts_s = "\n".join(facts) or "- nenhum"
        quick = review_item(q, rit, sit, facts_s, [], scores, confirm=False)
        res.update(quick)
        res["source"] = "IA rápida"
        if quick.get("status") in ("com_erros", "incompleto"):
            final = review_item(q, rit, sit, facts_s, [img(p) for p in pages], scores, confirm=True, quick=quick)
            res.update(final)
            res["source"] = "IA confirmada (raciocínio longo + imagem)"
        # 5. guard: never accuse an item whose final answer (or the expression to prove) the CAS confirmed
        if all_match and res.get("status") == "com_erros":
            res["status"] = "verificar"
            res["explanation"] = ("O CAS confirma a resposta final; o suposto erro intermediário precisa de "
                                  "verificação do professor. " + str(res.get("explanation", "")))
        out.append(res)
    return out


# ------------------------------------------------------------------ hybrid mode
EVIDENCE_PROMPT = (
    "Nestas páginas manuscritas, encontre o trecho parecido com:\n{line}\n\nUm corretor apontou um erro do aluno "
    "nesse trecho. Antes de aceitarmos, releia-o exatamente como está escrito à mão, com muita atenção a "
    "símbolos parecidos: P/ρ/p, γ/σ/r/δ, a/α, ν/v, θ/0, frações (o que está no numerador e no denominador), "
    "expoentes e índices. Responda só com o trecho em LaTeX, sem $."
)


def _symbols(s: str) -> set:
    """Rough symbol inventory of a LaTeX snippet, to tell whether a re-read changed what was written."""
    s = re.sub(r"\\(left|right|cdot|times|,|;|!|quad|qquad|Rightarrow|implies|therefore|because|to|boxed|"
               r"displaystyle|text\{[^}]*\})", " ", s or "")
    return set(re.findall(r"\\[A-Za-z]+|[A-Za-z]|\d+", s)) - {"\\frac", "\\sqrt", "\\int", "d"}


# Symbols a handwritten line (or the OCR) easily swaps. Each side is a LaTeX token as the transcript writes it.
CONFUSABLE = [(r"\rho", "P"), ("P", r"\rho"), (r"\nu", "v"), ("v", r"\nu"), (r"\alpha", "a"), ("a", r"\alpha"),
              (r"\omega", "w"), ("w", r"\omega"), (r"\gamma", "y"), (r"\tau", "T"), ("T", r"\tau")]


def _token_re(tok: str):
    # \rho not followed by letters (so not \rhob); P not part of a word or a command
    return re.compile(re.escape(tok) + r"(?![A-Za-z])" if tok.startswith("\\") else r"(?<![\\A-Za-z])" + tok + r"(?![A-Za-z])")


def resolve_notation(lines: list, table: dict) -> list:
    """Read an ambiguous symbol by what makes sense, as a teacher would.

    A line whose dimensions don't add up, and that becomes consistent by swapping ONE look-alike symbol for a
    quantity of the problem (P_c written like rho_c), was meant with that quantity: the swap is a lettering or
    OCR slip, not a physics error. Only one candidate may work, and the new symbol must exist in the rubric.
    Returns [(line_index, old_line, new_line, note)]."""
    fixes = []
    for i, ln in enumerate(lines):
        chk = dims.check_equation(ln, table)
        if not chk or chk["ok"]:
            continue
        found = []
        for a, b in CONFUSABLE:
            for m in _token_re(a).finditer(ln):
                new = ln[:m.start()] + b + ln[m.end():]
                sub = re.match(r"_(\{[^{}]*\}|\w)", new[m.start() + len(b):])  # the symbol with its subscript
                name = b + (sub.group(0) if sub else "")
                if dims.sym_key(name) not in table:  # only a quantity the problem actually has
                    continue
                if (dims.check_equation(new, table) or {}).get("ok"):
                    found.append((new, a + (sub.group(0) if sub else ""), name))
        if len({f[0] for f in found}) == 1:
            new, old_sym, new_sym = found[0]
            note = (f"leitura pelo contexto: em '{ln.strip()}' o símbolo ${old_sym}$ só faz sentido como ${new_sym}$ "
                    f"(é a única troca que deixa as dimensões coerentes: {chk['why']}); tratado como letra mal "
                    f"escrita ou mal lida, não como erro de física")
            fixes.append((i, ln, new, note))
    return fixes


def _letter(s) -> str:
    return re.sub(r"[^a-z0-9]", "", str(s or "").lower())


IMAGES = True  # send the student's pages to the main judgment call (run_review(images=...))
MAX_IMAGE_PAGES = 4  # ~1.3k tokens each at 1400 px; the slot has 32k tokens for prompt + 16k of reasoning
IMAGE_LONG_SIDE = 1400
STEP_GUARD = False  # steps.guard on "sem_erros" items; measure before enabling
VOTES = 1  # judgments per question; 3 = majority vote (measured 05/12/2026: no gain, 3x the time; see PLANO_MELHORIAS.md)
STEP_FACTS = True  # append the step checker's facts to the text the model reads (step_flags are always computed)
OCR_GUARD = False  # ocr_guards on accused items: "com_erros" -> "verificar" when the passage looks misread
SECOND_READER = False  # a second OCR model (port 8082) re-reads the accused line from the page image
MAIN_TEMPERATURE = 0.3
# Prompt rules found on the public test (ProcessBench, 06/12/2026); off until measured (autopilot experiments)
STATUS_RULES = False  # define the statuses: a missing justification with right results is "incompleto", not "com_erros"
FIRST_STEP_RULE = False  # an error that only follows from an earlier one: cite the earlier step
STATUS_RULES_TEXT = (
    " Significado dos status: \"com_erros\" = há pelo menos um passo errado (conta, física, lógica ou montagem); "
    "\"incompleto\" = todos os passos escritos estão certos e a resposta bate com o gabarito, mas falta uma "
    "justificativa que o gabarito exige (por exemplo, afirma que um valor é mínimo sem provar) ou falta parte do "
    "item; \"sem_erros\" = passos certos e completos; \"verificar\" = você não consegue decidir pela leitura.")
VERIFY_ACCUSED = False  # a second, separate call re-checks each accused step; not confirmed -> "verificar"
# "sem_erros" whose final answer the CAS proved different from the key -> "verificar" (never "com_erros": on real
# exams a misread final answer also gives "mismatch"). Synthetic sets: mismatch on 0/103 right items, 26/26 errors
# that change the final answer.
FINAL_MISMATCH_CHECK = False
VERIFY_PROMPT = (
    "Outra revisão acusou um erro na resolução abaixo. Sua tarefa é só conferir essa acusação, sem procurar "
    "outros erros. Refaça você mesmo a conta ou o argumento do trecho acusado a partir dos passos anteriores e "
    "do enunciado. Caminhos diferentes do gabarito são válidos. Uma justificativa que falta não é erro de conta. "
    "Responda só com JSON: {\"confirma\": true | false, \"motivo\": \"uma frase\"}. Use true só se o trecho "
    "acusado estiver de fato errado.")
FIRST_STEP_RULE_TEXT = (
    " Para achar o PRIMEIRO erro, percorra os passos em ordem e pare no primeiro que não segue dos anteriores ou "
    "do enunciado. Se um passo posterior está errado só porque herdou um valor errado de antes, o primeiro erro é "
    "o passo anterior: cite esse.")
MAIN_MAX_TOKENS = 16000
THINK_MAIN = True  # long reasoning in the main call; False = direct answer (much faster; measure the quality)
FAST_FIRST = False  # direct answer first; long reasoning only when it accuses, doubts, or the CAS flags a step
QUESTION_WORKERS = 2  # questions reviewed at once (the server has 2 slots; verdicts don't depend on the order)
IMAGE_TOKENS_1400 = int(__import__("os").environ.get("ATLAS_IMAGE_TOKENS", "1300"))  # prompt tokens of one page image at 1400 px (measured by the autopilot at start)
OCR2_URL = __import__("os").environ.get("ATLAS_OCR2_URL", "http://127.0.0.1:8082/v1/chat/completions")
_NCTX = {}


def _server_base() -> str:
    return llm.LLM_URL.split("/v1/")[0]


def slot_ctx() -> int:
    """Context per slot of the running server (read once per process from /props)."""
    if "n" not in _NCTX:
        try:
            gs = httpx.get(_server_base() + "/props", timeout=10).json().get("default_generation_settings", {})
            _NCTX["n"] = int(gs.get("n_ctx") or 32768)
        except Exception:  # noqa: BLE001
            _NCTX["n"] = 32768
    return _NCTX["n"]


def output_cap(msgs: list, wanted: int) -> int:
    """min(wanted, context per slot - prompt tokens - 512): a long prompt must not make the server cut the reply."""
    texts, n_img = [], 0
    for m in msgs:
        c = m.get("content")
        if isinstance(c, str):
            texts.append(c)
        else:
            for part in c or []:
                if part.get("type") == "text":
                    texts.append(part.get("text", ""))
                elif part.get("type") == "image_url":
                    n_img += 1
    try:
        r = httpx.post(_server_base() + "/tokenize", json={"content": "\n".join(texts)}, timeout=30)
        prompt = len(r.json().get("tokens", []))
    except Exception:  # noqa: BLE001 - no tokenizer: rough estimate
        prompt = sum(len(t) for t in texts) // 3
    prompt += int(n_img * IMAGE_TOKENS_1400 * (IMAGE_LONG_SIDE / 1400) ** 2) + 64  # chat template
    cap = max(1000, min(wanted, slot_ctx() - prompt - 512))
    if cap < wanted:
        COUNTERS["output_capped"] += 1
    return cap


SECOND_READER_PROMPT = (
    "Transcreva para LaTeX, linha por linha, o que está escrito nesta página manuscrita de física, sem corrigir nada."
)


def second_reading(page_url: str, accused: str):
    """Ask the second OCR model for the page; return its reading of the accused line if the symbols differ."""
    COUNTERS["second_reader_calls"] += 1
    try:
        body = {"messages": [{"role": "user", "content": [{"type": "image_url", "image_url": {"url": page_url}},
                                                          {"type": "text", "text": SECOND_READER_PROMPT}]}],
                "max_tokens": 3000, "temperature": 0.0}
        r = httpx.post(OCR2_URL, json=body, timeout=httpx.Timeout(600.0, connect=5.0))
        r.raise_for_status()
        text = llm._clean_latex(r.json()["choices"][0]["message"]["content"] or "")
    except Exception as e:  # noqa: BLE001 - the second reader is optional: no reading, no change
        COUNTERS["second_reader_errors"] += 1
        ge.LOG(f"  segundo leitor indisponível ({e})")
        return None
    def clean(ln):  # PaddleOCR wraps lines in \[ \] and writes \left[ ... \right]
        ln = re.sub(r"^\\\[|\\\]$", "", ln.strip()).strip().strip("$")
        return re.sub(r"\\(left|right)\b", "", ln)
    lines = [clean(ln) for ln in text.splitlines() if ln.strip()]
    if not lines:
        return None
    a = "".join(accused.replace("$", "").split())
    best = max(lines, key=lambda ln: difflib.SequenceMatcher(None, a, "".join(ln.split())).ratio())
    if difflib.SequenceMatcher(None, a, "".join(best.split())).ratio() < 0.5:
        return None
    return best if _symbols(best) != _symbols(accused) else None


def _same_step(a: dict, b: dict) -> bool:
    """Do two readings accuse the same passage of the student's work?"""
    x, y = ("".join(str(d.get("first_error") or "").replace("$", "").split()) for d in (a, b))
    if not x or not y:
        return not x and not y
    return x in y or y in x or difflib.SequenceMatcher(None, x, y).ratio() >= 0.6


def verify_accusation(q, key_text: str, student_text: str, item: str, res: dict):
    """(True/False/None, reason): does a separate call confirm the accused step? None = no usable answer."""
    COUNTERS["verify_calls"] += 1
    user = (f"# Questão {q}: enunciado e solução oficial\n\n{key_text}\n\n# Resolução do aluno (transcrição)\n\n"
            f"{student_text}\n\n# Acusação no item {item}\nTrecho acusado: {res.get('first_error')}\n"
            f"Motivo dado: {res.get('explanation', '')}")
    msgs = [{"role": "system", "content": VERIFY_PROMPT}, {"role": "user", "content": user}]
    try:
        data = llm._json(llm._content(call("IA (segunda opinião sobre o trecho acusado)", msgs,
                                           output_cap(msgs, 8000), think=True, temperature=0.1))) or {}
    except Exception as e:  # noqa: BLE001 - the check is best effort: keep the accusation
        ge.LOG(f"  Q{q}{item}: segunda opinião falhou ({e})")
        return None, ""
    ok = data.get("confirma")
    if ok is False:
        COUNTERS["verify_rejected"] += 1
    return (ok if isinstance(ok, bool) else None), str(data.get("motivo", ""))[:200]


def vote_item(ballots: list):
    """Combine k readings of one item. "com_erros" only when a majority accuses the SAME step; a majority for
    any other status wins; a split vote, or a lone accusation, goes to the teacher as "verificar"."""
    got = [b for b in ballots if isinstance(b, dict) and b.get("status")]
    if not got:
        return None
    tally = ", ".join(f"{s} {n}" for s, n in Counter(b["status"] for b in got).most_common())
    if len(got) == 1:
        return {**got[0], "votos": tally}
    need = len(got) // 2 + 1
    acc = [b for b in got if b["status"] == "com_erros"]
    if len(acc) >= need:
        best = max(acc, key=lambda b: sum(_same_step(b, o) for o in acc))
        if sum(_same_step(best, o) for o in acc) >= need:
            return {**best, "votos": tally}
        return {**best, "status": "verificar", "votos": tally,
                "vote_note": f"votação: a IA apontou erro em passos diferentes em cada leitura ({tally})"}
    status, n = Counter(b["status"] for b in got).most_common(1)[0]
    if n >= need and not acc:
        return {**next(b for b in got if b["status"] == status), "votos": tally}
    rep = acc[0] if acc else got[0]
    return {**rep, "status": "verificar", "votos": tally,
            "vote_note": f"votação: as leituras da IA não concordaram ({tally}); confira na folha"}


def hybrid_question(q, rubric, key_text, student_text, items_s, sdoc, page_list, scores):
    # 0. read ambiguous symbols by context (dimensions) before anyone judges the work
    table = dims.table_from_rubric(rubric.get("variables", []))
    notation = {}
    for letter, sit in items_s.items():
        for i, old, new, note in resolve_notation(sit.get("lines", []), table):
            sit["lines"][i] = new
            student_text = student_text.replace(old, new)
            notation.setdefault(_letter(letter), []).append(note)
        # the final answers are written apart ("$\rho_c = ...$" vs "$\Rightarrow \boxed{...}$"): resolve them too
        for i, old, new, note in resolve_notation(sit.get("final_answers", []), table):
            sit["final_answers"][i] = new
    notes = "".join(f"\n- item {k}: {n}" for k, ns in notation.items() for n in ns)
    if notes:
        student_text += "\n\n# Notas de leitura (símbolos resolvidos pelo contexto antes da revisão)" + notes

    # 0b. CAS step check: equations that don't follow from the previous ones, or contradict the key, are pointed
    # out to the model by line (it reads the whole question at once and overlooks errors that don't propagate)
    step_flags = {}
    for letter, sit in items_s.items():
        rit = next((r for r in rubric.get("items", []) if _letter(r.get("item")) == _letter(letter)), {})
        try:
            fl = steps.check_steps(sit.get("lines", []), rubric.get("variables"), steps.official_from_item(rit))
        except Exception as e:  # noqa: BLE001 - a checker failure must not stop the review
            ge.LOG(f"  Q{q}{letter}: verificador de passos falhou ({e})")
            fl = []
        if fl:
            step_flags[_letter(letter)] = fl
            if STEP_FACTS:  # only the text for the model; the flags stay (P1c and STEP_GUARD use them)
                student_text += f"\n\n# Item {letter}: " + steps.facts_for_llm(fl, sit["lines"])

    # preview in seconds: what the CAS alone says (final answer vs key, steps that don't follow)
    if PREVIEW:
        subs0, pv = substitutions(rubric), []
        for rit in rubric.get("items", []):
            letter = str(rit.get("item", "")).strip("() ").lower()
            sit = items_s.get(letter, {})
            if not sit.get("done") or not sit.get("lines"):
                pv.append({"item": letter, "feito": False})
                continue
            finals = list(sit.get("final_answers", []))
            try:
                cmp0 = compare_finals(finals, rit.get("final_answers", []), subs0)
            except Exception:  # noqa: BLE001
                cmp0 = []
            pv.append({"item": letter, "feito": True, "student_answer": "; ".join(finals),
                       "official_answer": "; ".join(rit.get("final_answers", [])), "cas": cmp0,
                       "passos": [f["reason"] for f in step_flags.get(_letter(letter), [])]})
        _preview(q, "cas", pv)

    # 1. one long-reasoning call for the whole question (the cheapest way to judge derivations)
    fmt = ge.GRADE_FORMAT.replace('{"item": "a", ', '{"item": "a", ' + ge.SCORE_FIELDS) if scores else ge.GRADE_FORMAT
    user = (f"# Questão {q}: enunciado e solução oficial (gabarito)\n\n{key_text}\n\n"
            f"# Resolução manuscrita do aluno (transcrição OCR)\n\n{student_text}\n\nResponda neste formato JSON:\n{fmt}"
            f"\n\nNo campo \"item\", use exatamente estes códigos, um objeto para cada: "
            + ", ".join(str(r.get("item")) for r in rubric.get("items", [])) + ".")
    system = ge.GRADE_SYSTEM + (ge.SCORE_RULE if scores else "")
    system += (STATUS_RULES_TEXT if STATUS_RULES else "") + (FIRST_STEP_RULE_TEXT if FIRST_STEP_RULE else "")
    content = user
    if IMAGES and sdoc is not None and page_list:
        # the model reads the original sheets too: the transcription is a guide, the image is the evidence
        pages = list(page_list)[:MAX_IMAGE_PAGES]
        content = [{"type": "text", "text": "# Folhas originais do aluno (imagens)"}]
        for p in pages:
            content += [{"type": "text", "text": f"[página {p} do aluno: imagem original]"},
                        {"type": "image_url", "image_url": {"url": ge.page_png(sdoc, p - 1, IMAGE_LONG_SIDE)}}]
        content.append({"type": "text", "text": user})
        system += ge.IMAGE_RULE
    msgs = [{"role": "system", "content": system}, {"role": "user", "content": content}]
    wanted = {_letter(r.get("item")) for r in rubric.get("items", [])}

    def parse(resp):
        data = llm._json(llm._content(resp)) or {}
        its = data.get("items") or data.get("itens") or [] if isinstance(data, dict) else []
        got = {_letter(it.get("item")): it for it in its if isinstance(it, dict)}
        got.update({k[len("item"):]: v for k, v in list(got.items()) if k.startswith("item")})
        return got

    def ballot(_, think=None):
        think = THINK_MAIN if think is None else think
        kind = "IA (1 chamada por questão, raciocínio longo)" if think else "IA (resposta rápida, sem raciocínio)"
        best = {}
        for _attempt in range(2):  # the reply sometimes names items differently or leaves some out: retry once
            resp = call(kind, msgs, output_cap(msgs, MAIN_MAX_TOKENS),
                        think=think, json_mode=not think, temperature=MAIN_TEMPERATURE)
            ai = parse(resp)
            if not ai and truncated(resp):
                ai = salvage(msgs, resp)
            if len(ai.keys() & wanted) > len(best.keys() & wanted):
                best = ai
            if wanted <= best.keys():
                break
            ge.LOG(f"  Q{q}: a resposta da IA não trouxe os itens {sorted(wanted)} (veio {sorted(ai)}); repetindo")
        return best

    def salvage(msgs, resp):
        """The reasoning used the whole output budget and no answer came out: ask for the JSON from that reasoning,
        without thinking again (the work is not lost and the question is not left as "a IA não analisou")."""
        COUNTERS["salvaged"] += 1
        rs = (resp["choices"][0].get("message") or {}).get("reasoning_content") or ""
        draft = rs if len(rs) <= 36000 else rs[:12000] + "\n[...]\n" + rs[-24000:]
        follow = msgs + [{"role": "user", "content": (
            "Sua análise acima foi cortada por tamanho antes da resposta. Rascunho dela:\n<<<\n" + draft + "\n>>>\n"
            "Com base nesse rascunho e na resolução, responda AGORA só com o JSON no formato pedido, sem raciocinar "
            "de novo. Item que o rascunho não chegou a decidir: status \"verificar\".")}]
        try:
            return parse(call("IA (resposta a partir do raciocínio cortado)", follow, output_cap(follow, 6000),
                              think=False, temperature=0.1))
        except Exception as e:  # noqa: BLE001 - the salvage is best effort
            ge.LOG(f"  Q{q}: resposta a partir do raciocínio cortado falhou ({e})")
            return {}

    # independent readings of the same work (the server has 2 slots); an error must be seen by the majority
    ballots, quick = None, {}
    if FAST_FIRST and THINK_MAIN:
        # layer 1: a direct answer. Every item clean and no CAS alert -> done in seconds; anything else (an
        # accusation, a doubt, a missing item, a suspicious step) gets the long-reasoning review below
        quick = ballot(0, think=False)
        _preview(q, "rapida", [{"item": k, **{f: v.get(f) for f in ("status", "first_error", "explanation")}}
                               for k, v in sorted(quick.items()) if k in wanted])
        if not step_flags and wanted <= quick.keys() and all(quick[k].get("status") == "sem_erros" for k in wanted):
            COUNTERS["fast_accepted"] += 1
            ballots = [{k: {**v, "vote_note": "resposta rápida (sem raciocínio longo): nenhum erro encontrado"}
                        for k, v in quick.items()}]
        else:
            COUNTERS["fast_escalated"] += 1
    if ballots is None:
        with ThreadPoolExecutor(min(VOTES, 2)) as pool:
            ballots = list(pool.map(ballot, range(VOTES)))
    ai = {k: v for k in wanted if (v := vote_item([b.get(k) for b in ballots]))}
    for k in (wanted - ai.keys()) & quick.keys():
        # the long review came back without this item (cut off by length): keep the quick answer, flagged
        COUNTERS["fast_fallback"] += 1
        ai[k] = {**quick[k], "vote_note": "a revisão longa não respondeu este item; resultado da resposta rápida "
                                          "(sem raciocínio longo), confira"}
    if VERIFY_ACCUSED:
        accused = [k for k, v in ai.items() if v.get("status") == "com_erros" and v.get("first_error")]
        with ThreadPoolExecutor(2) as pool:
            checks = list(pool.map(lambda k: verify_accusation(q, key_text, student_text, k, ai[k]), accused))
        for k, (ok, why) in zip(accused, checks):
            if ok is False:
                ai[k] = {**ai[k], "status": "verificar",
                         "vote_note": f"segunda opinião: a acusação não se confirmou ({why}); confira o trecho"}

    subs = substitutions(rubric)
    imgs = {}

    def img(p):
        if p not in imgs:
            imgs[p] = ge.page_png(sdoc, p - 1)
        return imgs[p]

    out = []
    for rit in rubric.get("items", []):
        letter = str(rit.get("item", "")).strip("() ").lower()
        sit = items_s.get(letter, {"done": False, "lines": [], "final_answers": [], "pages": []})
        res0 = ai.get(_letter(letter), {"status": "verificar", "explanation": "a IA não analisou este item"})
        res = {k: v for k, v in res0.items() if k != "vote_note"}
        res.update(item=letter, points_max=rit.get("points"), type=rit.get("type"), source="IA",
                   official_answer="; ".join(rit.get("final_answers", [])), rereads=[], dims_flags=[],
                   guards=list(notation.get(_letter(letter), [])) + ([res0["vote_note"]] if res0.get("vote_note") else []))
        pages = [int(p) for p in sit.get("pages", []) if str(p).isdigit()][:3] or page_list[:3]

        # 2a. structure: an item with no content is "not done", whatever the model said
        if not sit.get("done") or not sit.get("lines"):
            if res.get("status") != "nao_feito":
                res["guards"].append(f"estrutura: o aluno não apresentou o item (a IA tinha dito '{res.get('status')}')")
            res.update(status="nao_feito", source="estrutura", first_error="", hint="")
            if scores:
                res["points_suggested"] = 0
            out.append(res)
            continue

        # 2b. dimensional analysis -> re-read inconsistent lines
        finals = list(sit.get("final_answers", []))
        for ln in sit.get("lines", []):
            chk = dims.check_equation(ln, table)
            if chk and not chk["ok"]:
                fixed = None if sdoc is None else next((n for n in (reread(img(p), ln, chk["why"]) for p in pages)
                              if n and (dims.check_equation(n, table) or {}).get("ok")), None)
                if fixed:
                    res["rereads"].append({"antes": ln, "depois": fixed})
                    finals = [fixed if f.strip() == ln.strip() else f for f in finals]
                else:
                    res["dims_flags"].append({"linha": ln, "problema": chk["why"]})
        res["student_answer"] = "; ".join(finals)

        # 2c. CAS on the final answers
        cmp_ = compare_finals(finals, rit.get("final_answers", []), subs)
        if any(c["result"] == "mismatch" for c in cmp_):
            limits.upgrade_mismatches(cmp_, key_text, table)  # more exact than the key -> limit_equivalent
        res["cas"] = cmp_
        results = {c["result"] for c in cmp_}
        all_match = bool(cmp_) and results == {"match"}

        shifted = bool(cmp_) and "shifted" in results and results <= {"match", "shifted"}
        limit_eq = (bool(cmp_) and "limit_equivalent" in results
                    and results <= {"match", "shifted", "limit_equivalent"})

        if res.get("status") == "com_erros":
            # 3a. the CAS proved the final answer right: don't accuse, ask the teacher to look
            remark = {"first_error": res.get("first_error", ""), "explanation": res.get("explanation", "")}
            if shifted:  # another origin / axis direction is valid physics (never fired on a real error)
                res.update(status="sem_erros", source="CAS", first_error="", hint="", ia_remark=remark)
                res["guards"].append("CAS: " + "; ".join(c["why"] for c in cmp_ if c["result"] == "shifted")
                                     + ". O aluno usou outra origem de coordenadas, o que é válido; "
                                       "a observação da IA fica só como comentário")
            elif limit_eq:  # e.g. the student didn't neglect what the key neglects: more exact, not wrong
                res["status"] = "verificar"
                res["guards"].append("CAS: " + "; ".join(c["why"] for c in cmp_ if c["result"] == "limit_equivalent"))
            elif all_match and not any(f["kind"] == "salto" for f in step_flags.get(_letter(letter), [])):
                # right final answer AND no equation of the item contradicted by another: the remark is a note
                res.update(status="sem_erros", source="CAS", first_error="", hint="", ia_remark=remark)
                res["guards"].append("CAS: a resposta final confere com o gabarito e nenhuma equação do item "
                                     "contradiz outra; a observação da IA fica só como comentário")
            elif all_match:
                res["status"] = "verificar"
                res["guards"].append("CAS: a resposta final confere com o gabarito, mas uma equação intermediária "
                                     "não decorre das anteriores (erro não propagado ou leitura); confira na folha")
            # 3b. OCR guards (off until measured): the accused passage looks like a misreading of the sheet
            elif OCR_GUARD and (sus := ocr_guards.numeric_suspects(sit.get("lines", []))
                                + ocr_guards.symbol_suspects(res.get("first_error", ""), student_text)):
                COUNTERS["ocr_guard_fired"] += 1
                res["status"] = "verificar"
                res["guards"].append("leitura: " + ocr_guards.describe(sus)
                                     + ". A conta ou a notação do aluno fecha se o OCR tiver lido errado esse trecho")
            # 3b. re-read the exact passage the model accuses: a misread symbol is not the student's error
            elif res.get("first_error") and sdoc is not None:  # text-only evaluation has no page
                content = [{"type": "image_url", "image_url": {"url": img(p)}} for p in pages]
                content.append({"type": "text", "text": EVIDENCE_PROMPT.format(line=res["first_error"])})
                again = llm._clean_latex(llm._content(call("releitura do trecho acusado",
                                                           [{"role": "user", "content": content}], 400,
                                                           think=False, temperature=0.0)))
                if again and _symbols(again) != _symbols(res["first_error"]):
                    res["status"] = "verificar"
                    res["rereads"].append({"antes": res["first_error"], "depois": again})
                    res["guards"].append("releitura: o trecho acusado lê-se de outra forma no original; "
                                         "o erro pode ser de leitura (OCR), não do aluno")
                elif SECOND_READER and (other := next((o for o in (second_reading(img(p), res["first_error"])
                                                                   for p in pages) if o), None)):
                    res["status"] = "verificar"
                    res["rereads"].append({"antes": res["first_error"], "depois": other, "leitor": "segundo"})
                    res["guards"].append("segundo leitor: outro modelo de OCR lê o trecho acusado de outra forma; "
                                         "o erro pode ser de leitura, não do aluno")
        elif FINAL_MISMATCH_CHECK and res.get("status") == "sem_erros" and "mismatch" in results:
            res["status"] = "verificar"
            res["revisar"] = "resposta"
            res["guards"].append("CAS: a resposta final difere da do gabarito, mas a IA não achou o erro; confira "
                                 "a conta (ou a leitura da resposta final)")
        # a re-read changed a line the model used: flag for the teacher
        if res["rereads"] and res.get("status") == "com_erros":
            res["status"] = "verificar"
            res["guards"].append("houve linhas relidas do original; confirme o erro na folha do aluno")
        res["step_flags"] = step_flags.get(_letter(letter), [])
        if STEP_GUARD:  # a flagged step turns "sem_erros" into "verificar" (off until measured)
            st, note = steps.guard(res.get("status"), res["step_flags"])
            if note:
                res["status"] = st
                res["guards"].append(note)
        if res.get("status") == "verificar" and res.get("revisar") != "resposta":  # tell the teacher WHAT to check
            reading = (res["rereads"] or res["dims_flags"] or notation.get(_letter(letter))
                       or any("releitura" in g or "relidas" in g for g in res["guards"]))
            res["revisar"] = "leitura" if reading else "raciocinio"
        out.append(res)
    return out


# ------------------------------------------------------------------ question -> pages, automatically
# "4. Laço cosmológico (40 pontos)", "Q3 - Viagem de balão (10 pontos)", "Questão 2: Órbitas (20 pts)"
Q_HEAD = re.compile(r"^\s*(?:Quest[aã]o\s*|Q\s*)?(\d{1,2})\s*(?:[.)]|[-–—:])\s*\S[^\n]{0,80}?"
                    r"\(\s*\d+(?:[.,]\d+)?\s*(?:pontos?|pts?|pt)\s*\)", re.M | re.I)


def key_question_pages(kdoc, cache: dict, log=print) -> dict:
    """{q: [pages]} from the answer key. Uses the PDF text layer when there is one (free), else the transcription.
    A question runs from the page where its heading '4. Título (40 pontos)' appears to the next heading's page."""
    starts, titles = {}, {}
    for n in range(1, len(kdoc) + 1):
        text = kdoc[n - 1].get_text()
        if len(text.strip()) < 50:
            text = ge.transcribe(kdoc, n, "key", cache, "key")
        for m in Q_HEAD.finditer(text):
            q = int(m.group(1))
            if q not in starts and (not starts or q > max(starts)):
                starts[q] = n
                titles[q] = text[m.start():m.start() + 400].strip()
    if not starts:  # no headings: treat the whole key as one question ("Q3" in the text, else 1)
        text = kdoc[0].get_text() or ge.transcribe(kdoc, 1, "key", cache, "key")
        m = re.search(r"\b(?:Quest[aã]o|Q)\s*(\d{1,2})\b", text, re.I)
        q = int(m.group(1)) if m else 1
        starts, titles = {q: 1}, {q: text[:400].strip()}
    qs = sorted(starts)
    out = {q: list(range(starts[q], (starts[qs[i + 1]] if i + 1 < len(qs) else len(kdoc)) + 1))
           for i, q in enumerate(qs)}
    log(f"gabarito: questões {', '.join(f'{q} (pág. {p[0]}-{p[-1]})' for q, p in out.items())}")
    return {"pages": out, "titles": titles}


MAP_PROMPT = (
    "Uma prova tem estas questões (início de cada enunciado):\n{titles}\n\nAbaixo está o início da transcrição "
    "de cada página escaneada da resolução de um aluno. Diga a que questão(ões) pertence cada página. O "
    "cabeçalho escrito pelo aluno ('Questão 5', 'Q4', 'G.5') pode estar mal lido pelo OCR: confirme pelo "
    "conteúdo (símbolos, grandezas, assunto). Uma página sem cabeçalho costuma continuar a questão da página "
    "anterior. Páginas em branco: questions = [].\n\n{pages}\n\nResponda só com JSON: "
    '{{"pages": [{{"page": 1, "questions": [5]}}]}}'
)


OCR_WORKERS = 2  # pages transcribed at once (the server has 2 slots; rendering stays serialized in ge.page_png)


def transcribe_pages(doc, pages, kind: str, cache: dict) -> None:
    """Fill the cache for these pages, OCR_WORKERS at a time. Before this, a 4-page scan waited ~4 min in a row
    before the first preview. A failed page is retried later, one at a time, by the caller's own ge.transcribe."""
    todo = [n for n in pages if f"{kind}:{n}" not in cache]
    if len(todo) < 2 or OCR_WORKERS < 2:
        return
    with ThreadPoolExecutor(min(OCR_WORKERS, len(todo))) as pool:
        for f in [pool.submit(ge.transcribe, doc, n, kind, cache, kind) for n in todo]:
            try:
                f.result()
            except Exception as e:  # noqa: BLE001 - the sequential pass below raises it properly
                ge.LOG(f"   transcrição em paralelo falhou ({type(e).__name__}); refaço em sequência")


def student_question_pages(sdoc, key_map: dict, cache: dict, log=print) -> dict:
    """{q: [pages]} for a student scan: transcribe every page (cached), then one cheap call to assign them."""
    transcribe_pages(sdoc, range(1, len(sdoc) + 1), "student", cache)
    if len(key_map["pages"]) == 1:  # one-question exam: every page with writing belongs to it
        q = next(iter(key_map["pages"]))
        pages = [n for n in range(1, len(sdoc) + 1)
                 if len(re.sub(r"\s", "", ge.transcribe(sdoc, n, "student", cache, "student"))) > 20]
        log(f"aluno: questão {q} (pág. {_ranges(pages)})")
        return {q: pages}
    heads = []
    for n in range(1, len(sdoc) + 1):
        t = ge.transcribe(sdoc, n, "student", cache, "student")
        heads.append(f"[página {n}]\n{t[:700]}")
    titles = "\n".join(f"Questão {q}: {re.sub(r'\s+', ' ', t)[:300]}" for q, t in key_map["titles"].items())
    msgs = [{"role": "user", "content": MAP_PROMPT.format(titles=titles, pages="\n\n".join(heads))}]
    data = llm._json(llm._content(call("mapear páginas do aluno", msgs, 2000, think=False, json_mode=True,
                                        temperature=0.0))) or {}
    out: dict = {}
    for p in data.get("pages", []):
        for q in p.get("questions") or []:
            try:
                q, n = int(q), int(p.get("page"))
            except (TypeError, ValueError):
                continue
            if q in key_map["pages"] and 1 <= n <= len(sdoc):
                out.setdefault(q, []).append(n)
    out = {q: sorted(set(v)) for q, v in sorted(out.items())}
    log(f"aluno: {', '.join(f'questão {q} (pág. {_ranges(p)})' for q, p in out.items()) or 'nenhuma questão encontrada'}")
    return out


def _ranges(pages: list) -> str:
    """[1,2,3,6] -> '1-3,6' (the spec format ge.pages understands)."""
    parts, start = [], None
    for i, p in enumerate(pages):
        if start is None:
            start = p
        if i + 1 == len(pages) or pages[i + 1] != p + 1:
            parts.append(f"{start}-{p}" if p != start else str(p))
            start = None
    return ",".join(parts)


STATUS = {"sem_erros": "sem erros encontrados", "com_erros": "com erros", "incompleto": "incompleto",
          "nao_feito": "não feito", "verificar": "verificar"}


def write_report(all_res: dict, out: Path, wall: float, scores: bool):
    L = ["# Revisão de erros (protótipo Atlas Ink)\n",
         "> Aponta erros, falhas de lógica e trechos a verificar. Não atribui nota"
         + (": as pontuações são só sugestão de pré-correção, sem efeito avaliativo; o professor decide item a "
            "item depois de ler a resolução inteira (Resolução CNE/CP nº 1/2026, art. 40 §4)." if scores else ".") + "\n"]
    calls = ", ".join(f"{k}: {v}" for k, v in STATS["calls"].items())
    L.append(f"**Custo desta revisão:** {sum(STATS['calls'].values())} chamadas ao modelo ({calls}); "
             f"{STATS['prompt_tokens']} tokens lidos, {STATS['completion_tokens']} gerados; "
             f"{STATS['seconds']:.0f} s no modelo, {wall:.0f} s no total.\n")
    for q, items in all_res.items():
        L.append(f"\n## Questão {q}\n")
        for r in items:
            L.append(f"### ({r['item']}) {STATUS.get(r.get('status'), r.get('status'))}  ·  decidido por: {r.get('source')}\n")
            if scores and r.get("points_suggested") is not None:
                L.append(f"- Sugestão de pontuação (pré-correção): {r['points_suggested']} / {r.get('points_max')}. "
                         "Nota do professor após leitura integral: ____")
            if r.get("student_answer") or r.get("official_answer"):
                L.append(f"- Aluno: {r.get('student_answer', '')}  \n- Gabarito: {r.get('official_answer', '')}")
            for c in r.get("cas", []):
                L.append(f"- CAS: `{c['official']}` → **{c['result']}**" + (f" ({c.get('why')})" if c.get("why") else ""))
            for rr in r.get("rereads", []):
                L.append(f"- Releitura (dimensões inconsistentes): `{rr['antes']}` → `{rr['depois']}`")
            for d in r.get("dims_flags", []):
                L.append(f"- Dimensões: `{d['linha']}`: {d['problema']}")
            for g in r.get("guards", []):
                L.append(f"- Proteção automática: {g}")
            if r.get("first_error"):
                L.append(f"- Primeiro erro ({r.get('error_type')}): {r['first_error']}")
            if r.get("explanation"):
                L.append(f"- Para o professor: {r['explanation']}")
            if r.get("hint"):
                L.append(f"- Dica para o aluno: *{r['hint']}*")
            if r.get("other_issues"):
                L.append(f"- Outros pontos: {r['other_issues']}")
            L.append("")
    (out / "relatorio.md").write_text("\n".join(L), encoding="utf-8")


def run_review(key: str, student: str, out: Path, specs: dict | None = None, mode: str = "hibrido",
               scores: bool = False, cache_from: str | None = None, log=print, votes: int | None = None,
               images: bool | None = None, preview=None) -> dict:
    """specs: {q: (key_pages, student_pages)}; None = find the questions and pages automatically.
    votes: independent judgments per question in the hybrid mode (default VOTES).
    preview: callable(q, stage, items) for partial results (see PREVIEW)."""
    global VOTES, IMAGES, PREVIEW
    PREVIEW = preview
    if votes:
        VOTES = votes
    if images is not None:
        IMAGES = images
    for k in ("calls",):
        STATS[k] = {}
    STATS.update(prompt_tokens=0, completion_tokens=0, seconds=0.0)
    ge.LOG = log
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    cache_f = out / "cache.json"
    cache = json.loads(cache_f.read_text(encoding="utf-8")) if cache_f.exists() else {}
    if cache_from:
        for src in (Path(cache_from) / "transcricoes.json", Path(cache_from) / "cache.json"):
            if src.exists():
                for k, v in json.loads(src.read_text(encoding="utf-8")).items():
                    cache.setdefault(k, v)

    save_lock = threading.Lock()

    def save():
        with save_lock:  # dict(cache) is one atomic copy, safe while another question adds entries
            cache_f.write_text(json.dumps(dict(cache), ensure_ascii=False, indent=1), encoding="utf-8")

    kdoc, sdoc = pymupdf.open(key), pymupdf.open(student)
    t0 = time.time()
    if not specs:
        km = key_question_pages(kdoc, cache, log)
        save()
        sm = student_question_pages(sdoc, km, cache, log)
        save()
        specs = {q: (km["pages"][q], sm[q]) for q in sm}
        if not specs:
            raise ValueError("Não encontrei no PDF do aluno nenhuma questão do gabarito. Confira se os dois "
                             "arquivos são da mesma prova.")
    all_res = {}

    def one(q, kp, spg):
        q = int(q)
        log(f"== Questão {q}")
        key_text = "\n\n".join(ge.transcribe(kdoc, n, "key", cache, "key") for n in kp)
        save()  # keep the transcription even if a later call fails
        rubric = build_rubric(q, key_text, cache)
        save()
        st = "\n\n".join(f"[página {n} do aluno]\n" + ge.transcribe(sdoc, n, "student", cache, "student") for n in spg)
        save()
        items_s = split_items(q, rubric, st, cache, f"split:{q}")
        save()
        if mode == "hibrido":
            res = hybrid_question(q, rubric, key_text, st, items_s, sdoc, list(spg), scores)
        else:
            res = review_question(q, rubric, items_s, sdoc, scores)
        for r in res:
            log(f"   Q{q} ({r['item']}) {r.get('status')} · {r.get('source')}"
                + (f" · releituras: {len(r['rereads'])}" if r.get("rereads") else ""))
        _preview(q, "final", res)
        with save_lock:
            all_res[q] = res
            done = {k: all_res[k] for k in sorted(all_res)}
        (out / "resultado.json").write_text(json.dumps(done, ensure_ascii=False, indent=1, default=str),
                                            encoding="utf-8")

    with ThreadPoolExecutor(max(1, QUESTION_WORKERS)) as qpool:
        list(qpool.map(lambda s: one(s[0], *s[1]), specs.items()))  # list(): re-raise a question's error
    all_res = {k: all_res[k] for k in sorted(all_res)}
    wall = time.time() - t0
    write_report(all_res, out, wall, scores)
    log(f"chamadas: {STATS['calls']}  tokens: {STATS['prompt_tokens']} lidos / {STATS['completion_tokens']} gerados  "
        f"modelo: {STATS['seconds']:.0f}s  total: {wall:.0f}s")
    return {"results": all_res, "specs": {q: [list(k), list(s_)] for q, (k, s_) in specs.items()},
            "stats": {**STATS, "wall": wall}}


CONFIG = config.apply(sys.modules[__name__])  # settings from config.py (DEFAULTS + config_atual.json or ATLAS_CFG)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--key", required=True)
    ap.add_argument("--student", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--q", action="append", help="question:key_pages:student_pages (omit to detect automatically)")
    ap.add_argument("--suggest-scores", action="store_true")
    ap.add_argument("--sem-imagem", action="store_true", help="judge from the transcription only (no page images)")
    ap.add_argument("--votos", type=int, default=VOTES, help="judgments per question in the hybrid mode (1 = no voting)")
    ap.add_argument("--cache-from", help="reuse page transcriptions from another output folder")
    ap.add_argument("--mode", choices=["cascata", "hibrido"], default="hibrido",
                    help="cascata: model per item only where the CAS can't decide (best for school math); "
                         "hibrido: one long-reasoning call per question + automatic guards (best for olympiad derivations)")
    a = ap.parse_args()
    specs = None
    if a.q:
        specs = {}
        for spec in a.q:
            q, kp, sp_ = spec.split(":")
            specs[int(q)] = (ge.pages(kp), ge.pages(sp_))
    run_review(a.key, a.student, Path(a.out), specs, a.mode, a.suggest_scores, a.cache_from,
               log=lambda m: print(m, flush=True), votes=a.votos,
               images=not a.sem_imagem)
    print(f"relatório: {Path(a.out) / 'relatorio.md'}")


if __name__ == "__main__":
    main()
