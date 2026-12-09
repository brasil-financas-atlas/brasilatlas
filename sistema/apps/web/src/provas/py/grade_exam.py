"""Grade a scanned handwritten exam against an official solution PDF (answer key) with the local model.

  .venv\\Scripts\\python tools\\grade_exam.py --key KEY.pdf --student SCAN.pdf --out amostras\\quiz2 \\
      --q 1:4-5:11-12 --q 4:13-17:6-10 --q 5:18-23:1-5

Each --q is  question:key_pages:student_pages  (1-based, inclusive ranges).
Steps: render pages -> vision model transcribes each page to Markdown+LaTeX (cached) ->
for each question the model compares the student's work with the official solution, item by item,
and reports the first error, its type and a Socratic hint. With --suggest-scores it also suggests a
per-item score as a pre-correction for the teacher; it never assigns a grade with academic effect.
"""
from __future__ import annotations

import argparse
import base64
import json
import sys
import time
from pathlib import Path

import pymupdf

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import llm  # noqa: E402

TRANSCRIBE_PROMPT = {
    "key": ("Transcreva esta página de uma prova/gabarito de olimpíada para Markdown com LaTeX ($...$ e $$...$$). "
            "Inclua enunciados e a solução completa (omita a pontuação dos itens).Ignore cabeçalhos e rodapés repetidos. "
            "Descreva figuras numa linha entre colchetes. Responda só com a transcrição."),
    "student": ("Esta é uma página manuscrita da resolução de um aluno numa prova de olimpíada de física/astronomia. "
                "Transcreva TUDO o que está escrito, linha a linha, em Markdown com LaTeX ($...$), exatamente como o aluno "
                "escreveu, SEM corrigir erros. Indique itens como (a), (b)... Marque trechos riscados como [riscado: ...] e "
                "trechos ilegíveis como [ilegível]. Descreva desenhos numa linha entre colchetes. Responda só com a transcrição."),
}

# Legal frame (Resolução CNE/CP nº 1/2026, from Parecer CNE/CP nº 15/2026, arts. 40-41): the AI may never
# assign a grade with academic effect. It may *suggest* a per-item score only as a preparatory pre-correction
# (art. 40 §1 X, §4): no effect without the teacher's correction, the teacher reads the whole work, no tacit
# or bulk approval, no mere ratification. Default output = errors only; --suggest-scores adds the suggestion.
SCORE_RULE = (
    " Além disso, SUGIRA uma pontuação por item apenas como pré-correção para o professor (sem efeito "
    "avaliativo; a nota é sempre decidida pelo professor após ler a resolução inteira): use a pontuação do "
    "enunciado e o critério usual de olimpíada (crédito parcial por passos corretos)."
)
SCORE_FIELDS = '"points_max": <n>, "points_suggested": <n>, '

GRADE_SYSTEM = (
    "Você ajuda professores de olimpíadas de física e astronomia a revisar resoluções. Você recebe o enunciado "
    "e a solução oficial (gabarito) de uma questão e a transcrição da resolução manuscrita de um aluno (feita "
    "por OCR, pode ter erros de leitura). NÃO atribua nota, pontuação nem conceito: a avaliação é sempre do "
    "professor. Sua tarefa principal é identificar erros e falhas de lógica. Para CADA item, compare a resolução com o "
    "gabarito: caminhos diferentes do gabarito, outra origem de coordenadas ou outra notação são válidos se a "
    "física e a matemática estiverem corretas. Encontre o PRIMEIRO erro de cada item (algébrico, lógico, "
    "conceitual de física, ou de montagem), cite o trecho do aluno, explique brevemente e escreva uma dica "
    "socrática (pergunta curta que não entrega a resposta). Leia os símbolos como um professor lê: pelo "
    "CONTEXTO. Letras parecidas (P/ρ, ν/v, γ/σ/r, a/α, ω/w, τ/T) podem estar mal escritas pelo aluno ou mal "
    "lidas pelo OCR. Antes de acusar, veja o papel do símbolo nos passos vizinhos: limites de integração (os "
    "limites de dP são pressões), o que o aluno define, como usa depois, as dimensões e a resposta final. Se o "
    "contexto deixa claro qual grandeza o aluno quis dizer e o raciocínio segue coerente com ela, leia como essa "
    "grandeza: NÃO é erro, o status não muda por isso, e apenas mencione em ocr_issues. Só é erro se o aluno de "
    "fato usou a grandeza errada na física (por exemplo, substituiu o valor numérico de uma densidade onde ia "
    "uma pressão). Se nem o contexto resolver a ambiguidade, use \"verificar\". Respeite as \"Notas de "
    "leitura\" que vierem depois da transcrição. Responda só com JSON."
)

IMAGE_RULE = (
    " Você também recebe as IMAGENS das folhas originais do aluno. A transcrição OCR é só um guia e pode ter erros "
    "(símbolos trocados, expoentes, frações ou números perdidos, como 2,144 lido como 0,144). Antes de apontar um "
    "erro, confira o trecho na imagem: se a imagem mostra outra coisa, vale a imagem, e a diferença vai para "
    "ocr_issues, não para first_error. Cite em first_error o trecho como está escrito na folha."
)

GRADE_FORMAT = (
    '{"question": <n>, "items": [{"item": "a", '
    '"status": "sem_erros" | "com_erros" | "incompleto" | "nao_feito" | "verificar", '
    '"student_answer": "resposta final do aluno (LaTeX curto) ou vazio", '
    '"official_answer": "resposta do gabarito (LaTeX curto)", '
    '"first_error": "trecho do aluno onde está o primeiro erro, ou vazio", '
    '"error_type": "algebrico" | "logico" | "conceitual" | "montagem" | "nenhum", '
    '"explanation": "1-3 frases para o professor", "hint": "pergunta socrática para o aluno", '
    '"other_issues": "outros problemas depois do primeiro erro (ex.: item não concluído), ou vazio"}], '
    '"ocr_issues": "trechos que pareceram mal lidos, se houver"}'
)


_PDF_LOCK = __import__("threading").Lock()  # PyMuPDF is not thread-safe; questions may run in parallel


def page_png(doc: pymupdf.Document, i: int, long_side: int = 1600) -> str:
    with _PDF_LOCK:
        page = doc[i]
        zoom = long_side / max(page.rect.width, page.rect.height)
        pix = page.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom))
        png = pix.tobytes("png")
    return "data:image/png;base64," + base64.b64encode(png).decode()


def pages(spec: str) -> list[int]:
    a, _, b = spec.partition("-")
    return list(range(int(a), int(b or a) + 1))


LOG = lambda m: print(m, flush=True)  # noqa: E731 - replaced by the web app to stream progress


def transcribe(doc, n: int, kind: str, cache: dict, key: str) -> str:
    ck = f"{key}:{n}"
    if ck not in cache:
        t = time.time()
        msgs = [{"role": "user", "content": [
            {"type": "image_url", "image_url": {"url": page_png(doc, n - 1)}},
            {"type": "text", "text": TRANSCRIBE_PROMPT[kind]},
        ]}]
        cache[ck] = llm._content(llm._post(msgs, 4096, think=False, temperature=0.0))
        LOG(f"   transcrita {'gabarito' if kind == 'key' else 'aluno'} pág. {n} em {time.time() - t:.0f}s")
    return cache[ck]


def grade(q: int, key_text: str, student_text: str, think: bool, scores: bool = False) -> dict:
    fmt = GRADE_FORMAT.replace('{"item": "a", ', '{"item": "a", ' + SCORE_FIELDS) if scores else GRADE_FORMAT
    user = (f"# Questão {q}: enunciado e solução oficial (gabarito)\n\n{key_text}\n\n"
            f"# Resolução manuscrita do aluno (transcrição OCR)\n\n{student_text}\n\n"
            f"Responda neste formato JSON:\n{fmt}")
    system = GRADE_SYSTEM + (SCORE_RULE if scores else "")
    msgs = [{"role": "system", "content": system}, {"role": "user", "content": user}]
    resp = llm._post(msgs, 16000 if think else 4000, think=think, temperature=0.3 if think else 0.1)
    data = llm._json(llm._content(resp)) or {"error": "JSON inválido", "raw": llm._content(resp)[:3000]}
    data["_usage"] = resp.get("usage", {})
    return data


def report(results: list[dict], trans: dict, out: Path) -> str:
    STATUS = {"sem_erros": "sem erros encontrados", "com_erros": "com erros", "incompleto": "incompleto",
              "nao_feito": "não feito", "verificar": "verificar (possível erro de leitura)"}
    L = ["# Revisão de erros (protótipo Atlas Ink)\n",
         "> Este relatório aponta erros, falhas de lógica e trechos a verificar. Qualquer pontuação que "
         "apareça é só uma sugestão de pré-correção, sem efeito avaliativo: a nota é decidida pelo "
         "professor, item a item, depois de ler a resolução inteira (Resolução CNE/CP nº 1/2026, art. 40 §4).\n"]
    for r in results:
        q = r.get("question")
        L.append(f"\n## Questão {q}\n")
        if r.get("error"):
            L.append(f"Falha da IA: {r['error']}\n\n```\n{r.get('raw', '')}\n```\n")
            continue
        for it in r.get("items", []):
            L.append(f"### ({it.get('item')}) {STATUS.get(it.get('status'), it.get('status'))}\n")
            if it.get("points_suggested") is not None:
                L.append(f"- Sugestão de pontuação (pré-correção, sem efeito avaliativo): "
                         f"{it.get('points_suggested')} / {it.get('points_max')}. "
                         f"Nota do professor após leitura integral: ____")
            if it.get("student_answer") or it.get("official_answer"):
                L.append(f"- Aluno: ${it.get('student_answer', '')}$  \n- Gabarito: ${it.get('official_answer', '')}$")
            if it.get("first_error"):
                L.append(f"- Primeiro erro ({it.get('error_type')}): {it.get('first_error')}")
            if it.get("explanation"):
                L.append(f"- Para o professor: {it['explanation']}")
            if it.get("hint"):
                L.append(f"- Dica para o aluno: *{it['hint']}*")
            if it.get("other_issues"):
                L.append(f"- Outros pontos: {it['other_issues']}")
            L.append("")
        if r.get("ocr_issues"):
            L.append(f"> Leitura (OCR): {r['ocr_issues']}\n")
    L.append("\n---\n\n## Transcrições do aluno (OCR)\n")
    for k in sorted((k for k in trans if k.startswith("student:")), key=lambda k: int(k.split(":")[1])):
        L.append(f"\n### Página {k.split(':')[1]}\n\n{trans[k]}\n")
    text = "\n".join(L)
    (out / "relatorio.md").write_text(text, encoding="utf-8")
    return text


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--key", required=True)
    ap.add_argument("--student", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--q", action="append", required=True, help="question:key_pages:student_pages")
    ap.add_argument("--think", action="store_true", help="long reasoning for grading (slower)")
    ap.add_argument("--suggest-scores", action="store_true",
                    help="add a per-item score SUGGESTION for the teacher (pre-correction, CNE/CP 1/2026 art. 40 §4)")
    a = ap.parse_args()
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    cache_f = out / "transcricoes.json"
    cache = json.loads(cache_f.read_text(encoding="utf-8")) if cache_f.exists() else {}
    kdoc, sdoc = pymupdf.open(a.key), pymupdf.open(a.student)

    results = []
    for spec in a.q:
        q, kp, sp_ = spec.split(":")
        print(f"== Questão {q}", flush=True)
        key_text = "\n\n".join(transcribe(kdoc, n, "key", cache, "key") for n in pages(kp))
        cache_f.write_text(json.dumps(cache, ensure_ascii=False, indent=1), encoding="utf-8")
        st_text = "\n\n".join(f"[página {n} do aluno]\n" + transcribe(sdoc, n, "student", cache, "student")
                              for n in pages(sp_))
        cache_f.write_text(json.dumps(cache, ensure_ascii=False, indent=1), encoding="utf-8")
        t = time.time()
        r = grade(int(q), key_text, st_text, a.think, a.suggest_scores)
        r.setdefault("question", int(q))
        found = [f"{it.get('item')}:{it.get('status')}" for it in r.get("items", [])]
        print(f"   revista em {time.time() - t:.0f}s: {', '.join(found) or r.get('error')}", flush=True)
        results.append(r)
        (out / "resultado.json").write_text(json.dumps(results, ensure_ascii=False, indent=1), encoding="utf-8")
    report(results, cache, out)
    print(f"relatório: {out / 'relatorio.md'}")


if __name__ == "__main__":
    main()
