"""Calls to the vision-language model: an OpenAI-compatible server (local llama-server, DeepInfra, ...) or
Claude through the Anthropic SDK (ATLAS_LLM_PROVIDER=anthropic)."""
from __future__ import annotations

import json
import os
import re
from typing import List, Optional

import httpx

LLM_URL = os.environ.get("ATLAS_LLM_URL", "http://127.0.0.1:8081/v1/chat/completions")
# a paid server or API (OpenAI-compatible: vLLM, OpenRouter, ...): key and model name. Unset = the local llama-server.
LLM_KEY = os.environ.get("ATLAS_LLM_KEY", "")
LLM_MODEL = os.environ.get("ATLAS_LLM_MODEL", "")
# "openai" (default: llama-server, DeepInfra, OpenRouter, vLLM) or "anthropic" (Claude, Messages API via the official
# SDK; credentials from ANTHROPIC_API_KEY or an `ant auth login` profile, or ATLAS_LLM_KEY if set)
LLM_PROVIDER = os.environ.get("ATLAS_LLM_PROVIDER", "openai").strip().lower()
# US$ per million tokens, for cost estimates only (defaults: Qwen3.6-35B-A3B on OpenRouter, /api/v1/models on 07/12/2026)
PRICE_IN = float(os.environ.get("ATLAS_PRECO_ENTRADA", "0.117"))
PRICE_OUT = float(os.environ.get("ATLAS_PRECO_SAIDA", "0.878"))


def cost_usd(prompt_tokens: int, completion_tokens: int) -> float:
    """Estimated API cost of a run (cache discounts ignored: an upper bound)."""
    return round((prompt_tokens * PRICE_IN + completion_tokens * PRICE_OUT) / 1e6, 4)
TIMEOUT = httpx.Timeout(1200.0, connect=5.0)  # a 16k-token reasoning call takes ~8 min at 32 tok/s
STREAM_IDLE = 1200.0  # seconds without any chunk: waiting for a free slot and reading big images come before the first one
STREAM_TIMEOUT = httpx.Timeout(STREAM_IDLE, connect=5.0)

OCR_LINE_PROMPT = (
    "A imagem mostra UMA linha de uma resolução de matemática escrita à mão por um aluno. "
    "Transcreva exatamente o que está escrito, sem corrigir erros do aluno. "
    "Responda só com LaTeX (sem $ e sem comentários). Use vírgula decimal como o aluno escreveu "
    "(ex.: 1{,}02). Se a linha começar com '=', mantenha o '='. "
    "Palavras em português vão dentro de \\text{...}. Se a imagem estiver vazia responda EMPTY. "
    "A letra pode ser irregular e escrita com caneta de tablet: entre símbolos parecidos (1 e 7, x e \\times, "
    "z e 2, 5 e s, 0 e o, t e +, - e =, ^2 escrito pequeno e alto) decida pela notação da própria linha "
    "(quais letras são variáveis, onde há operação), mas nunca corrija a conta do aluno."
)

OCR_PAGE_PROMPT = (
    "A imagem mostra uma resolução de matemática escrita à mão por um aluno (foto ou digitalização). "
    "Transcreva cada linha, de cima para baixo, exatamente como está escrita, sem corrigir erros. "
    "Se a primeira parte for o enunciado do problema, coloque-o em \"problem\". "
    "Responda só com JSON: {\"problem\": \"enunciado ou vazio\", \"lines\": [\"latex linha 1\", \"latex linha 2\", ...]}. "
    "Cada linha em LaTeX sem $, vírgula decimal como 1{,}02, palavras dentro de \\text{...}."
)

CHECK_SYSTEM = (
    "Você é um verificador de resoluções de matemática para alunos do ensino médio no Brasil "
    "(álgebra, porcentagem, juros simples e compostos, inflação, funções). Você recebe o enunciado, "
    "as linhas da resolução do aluno e o veredito de um CAS (sistema de álgebra computacional) para "
    "cada passo. O CAS é confiável para equivalência algébrica: se ele diz que um passo está errado, "
    "está errado; se diz 'ok', a conta daquela linha está PROVADA certa (inclusive integrais, que o CAS "
    "confere derivando): nunca acuse erro de conta, de sinal ou de integração numa linha 'ok'. "
    "Mesmo numa linha 'ok' ainda pode haver erro LÓGICO, por exemplo: "
    "dividir por algo que pode ser zero, elevar ao quadrado sem verificar raízes, conclusão que não "
    "decorre do passo anterior, fórmula errada para o problema (juros simples vs compostos, taxa "
    "mensal vs anual, inflação somada em vez de composta), interpretar errado o enunciado, ou "
    "resposta final que não responde à pergunta. Encontre o PRIMEIRO passo com erro (algébrico, "
    "lógico ou de montagem). Nunca dê a resposta: a dica deve ser uma pergunta curta que leve o "
    "aluno a perceber o erro sozinho. Responda só com JSON."
)

CHECK_FORMAT = (
    '{"first_error_line": <número da linha ou null se tudo certo>, '
    '"kind": "algebrico" | "logico" | "montagem" | "nenhum", '
    '"explanation": "explicação curta do erro para o professor (1-2 frases; matemática entre $...$)", '
    '"hint": "pergunta socrática curta para o aluno (sem dar a resposta; matemática entre $...$)", '
    '"steps": [{"line": 1, "ok": true, "note": "comentário curto (matemática entre $...$)"}]}'
)


def _post(messages, max_tokens: int, think: bool, temperature: float = 0.2, json_mode: bool = False,
          schema: Optional[dict] = None) -> dict:
    if LLM_PROVIDER == "anthropic":
        return _post_anthropic(messages, max_tokens, think, schema)
    body = {
        "messages": messages,
        "max_tokens": max_tokens,
        "temperature": temperature,
        "chat_template_kwargs": {"enable_thinking": think},  # llama.cpp / vLLM (Qwen chat template)
    }
    if LLM_MODEL:
        body["model"] = LLM_MODEL
    if LLM_KEY:
        body["reasoning"] = {"enabled": think}  # OpenRouter-style switch; local servers ignore it
    if json_mode and not think:
        # grammar-constrained JSON (llama.cpp): no "invalid JSON" retries. Not combined with thinking,
        # where the grammar would also constrain the reasoning text.
        body["response_format"] = {"type": "json_object"}
    body["stream"] = True
    body["stream_options"] = {"include_usage": True}
    return _stream(body)


def _stream(body: dict) -> dict:
    """Streamed call, rebuilt into the non-streamed response shape. The read timeout counts the wait between
    chunks, not the whole generation, so a long answer on a slow GPU (10 t/s, 16k tokens) is not cut off;
    a server that stops sending for STREAM_IDLE seconds still fails."""
    content, reasoning, finish, usage, timings = [], [], None, {}, {}
    headers = {"Authorization": f"Bearer {LLM_KEY}"} if LLM_KEY else {}
    with httpx.stream("POST", LLM_URL, json=body, headers=headers, timeout=STREAM_TIMEOUT) as r:
        if r.status_code >= 400:
            r.read()
            r.raise_for_status()
        for line in r.iter_lines():
            if not line.startswith("data:"):
                continue
            data = line[5:].strip()
            if data == "[DONE]":
                break
            ev = json.loads(data)
            for ch in ev.get("choices") or []:
                d = ch.get("delta") or {}
                content.append(d.get("content") or "")
                reasoning.append(d.get("reasoning_content") or d.get("reasoning") or "")  # llama.cpp / OpenRouter
                finish = ch.get("finish_reason") or finish
            usage = ev.get("usage") or usage
            timings = ev.get("timings") or timings
    msg = {"role": "assistant", "content": "".join(content)}
    if any(reasoning):
        msg["reasoning_content"] = "".join(reasoning)
    return {"choices": [{"message": msg, "finish_reason": finish}], "usage": usage, "timings": timings}


# ------------------------------------------------------------------ Claude (Anthropic Messages API)
# The rest of the app speaks the OpenAI shape: messages go in with image_url data URLs, and the answer comes back as
# {"choices": [{"message": ...}], "usage": {...}}. This adapter converts both ways, so callers don't change.
CLAUDE_DEFAULT_MODEL = "claude-haiku-5-5"
_CLAUDE_PRICES = {"claude-haiku-5-5": (0.10, 0.50), "claude-sonnet-5-5": (2.0, 10.0), "claude-opus-5-5": (4.0, 20.0)}
# thinking can't be switched off on these: a quick call runs them at low effort instead
_ALWAYS_THINKS = ("claude-opus-5-5", "claude-fable-", "claude-mythos-")
# server-side fallback when a safety classifier declines (not available on Haiku)
_FALLBACK_MODELS = ("claude-sonnet-5-5", "claude-opus-5-5", "claude-fable-", "claude-mythos-")
_claude = None

if LLM_PROVIDER == "anthropic":
    _p = _CLAUDE_PRICES.get(LLM_MODEL or CLAUDE_DEFAULT_MODEL)
    if _p:
        PRICE_IN = float(os.environ.get("ATLAS_PRECO_ENTRADA", _p[0]))
        PRICE_OUT = float(os.environ.get("ATLAS_PRECO_SAIDA", _p[1]))


def _claude_client():
    global _claude
    if _claude is None:
        import anthropic
        kw = {"api_key": LLM_KEY} if LLM_KEY else {}   # else ANTHROPIC_API_KEY or the `ant auth login` profile
        _claude = anthropic.Anthropic(timeout=STREAM_IDLE, **kw)
    return _claude


def _to_claude(messages) -> tuple[str, list]:
    """OpenAI-style messages -> (system, Claude messages). Images become base64 image blocks."""
    system, out = [], []
    for m in messages:
        c = m["content"]
        if m["role"] == "system":
            system.append(c if isinstance(c, str) else " ".join(b.get("text", "") for b in c))
            continue
        if isinstance(c, list):
            blocks = []
            for b in c:
                if b.get("type") == "image_url":
                    url = b["image_url"]["url"]
                    dm = re.match(r"data:(image/[\w.+-]+);base64,(.*)$", url, re.S)
                    src = ({"type": "base64", "media_type": dm.group(1), "data": dm.group(2)} if dm
                           else {"type": "url", "url": url})
                    blocks.append({"type": "image", "source": src})
                elif b.get("type") == "text":
                    blocks.append({"type": "text", "text": b["text"]})
            c = blocks
        out.append({"role": m["role"], "content": c})
    return "\n\n".join(system), out


def _claude_request(messages, max_tokens: int, think: bool, schema: Optional[dict]) -> dict:
    """Keyword arguments for messages.stream. No temperature: current Claude models reject non-default sampling.
    think=True -> adaptive thinking at high effort; think=False -> no thinking where the model allows it."""
    model = LLM_MODEL or CLAUDE_DEFAULT_MODEL
    system, msgs = _to_claude(messages)
    req = {"model": model, "messages": msgs, "max_tokens": max_tokens}
    if system:
        req["system"] = system
    output_config: dict = {}
    if think:
        req["thinking"] = {"type": "adaptive"}
        output_config["effort"] = "high"
        req["max_tokens"] = max_tokens + 16000   # thinking counts against max_tokens: room for it plus the answer
    elif model.startswith("claude-sonnet-5-5"):
        req["thinking"] = {"type": "between_tools"}   # Sonnet 5.5 rejects "disabled"
        output_config["effort"] = "low"
    elif model.startswith(_ALWAYS_THINKS):
        output_config["effort"] = "low"
        req["max_tokens"] = max_tokens + 8000
    else:
        req["thinking"] = {"type": "disabled"}
        if not model.startswith("claude-haiku-4"):   # Haiku 4.5 has no effort parameter
            output_config["effort"] = "low"
    if schema:
        output_config["format"] = {"type": "json_schema", "schema": schema}
    if output_config:
        req["output_config"] = output_config
    if req.get("thinking", {}).get("type") == "adaptive" and model.startswith(_FALLBACK_MODELS):
        req["betas"] = ["server-side-fallback-2026-07-01"]
        req["fallbacks"] = "default"
    return req


def _post_anthropic(messages, max_tokens: int, think: bool, schema: Optional[dict] = None) -> dict:
    import anthropic
    req = _claude_request(messages, max_tokens, think, schema)
    client = _claude_client()
    try:
        stream = client.beta.messages.stream(**req) if "betas" in req else client.messages.stream(**req)
        with stream as s:
            final = s.get_final_message()
    except anthropic.APIConnectionError as e:   # the app reports these like an offline local model
        raise httpx.ConnectError(f"Claude: {e}") from e
    except anthropic.APIError as e:
        raise httpx.HTTPError(f"Claude: {getattr(e, 'message', e)}") from e
    text = "".join(b.text for b in final.content if b.type == "text")
    thinking = "".join(getattr(b, "thinking", "") or "" for b in final.content if b.type == "thinking")
    u = final.usage
    prompt = (u.input_tokens or 0) + (getattr(u, "cache_read_input_tokens", 0) or 0) \
        + (getattr(u, "cache_creation_input_tokens", 0) or 0)
    finish = {"end_turn": "stop", "max_tokens": "length", "refusal": "refusal"}.get(final.stop_reason,
                                                                                    final.stop_reason)
    msg = {"role": "assistant", "content": text}
    if thinking:
        msg["reasoning_content"] = thinking
    return {"choices": [{"message": msg, "finish_reason": finish}],
            "usage": {"prompt_tokens": prompt, "completion_tokens": u.output_tokens or 0,
                      "total_tokens": prompt + (u.output_tokens or 0)},
            "timings": {}, "model": final.model}


def _content(resp: dict) -> str:
    msg = resp["choices"][0]["message"]
    text = msg.get("content") or ""
    # some templates leave <think> inline when reasoning isn't split out
    return re.sub(r"<think>.*?</think>", "", text, flags=re.S).strip()


# LaTeX commands whose first letter is also a JSON escape (\b \f \n \r \t): "\frac" in a reply is LaTeX,
# not a form feed. Short ones that could be a real newline + word ("\ne", "\to") are left out.
_LATEX_BFNRT = re.compile(r"(?:frac|dfrac|tfrac|beta|bar|binom|boxed|bigg?[lr]?|bmod|bullet|theta|tau|times|"
                          r"text(?:bf|it|rm)?|tanh?|tilde|triangle|rho|right(?:arrow)?|nabla|neq|newline|forall)"
                          r"(?![a-zA-Z])")


def _escape_latex(text: str) -> str:
    """Double the backslashes of LaTeX written raw inside JSON strings ("\\sqrt", "\\(", "\\frac"), keeping real
    JSON escapes (\\\\, \\", \\/, \\uXXXX, and \\n \\t \\r \\b \\f when not the start of a command like \\frac)."""
    out, i = [], 0
    while i < len(text):
        c = text[i]
        if c != "\\":
            out.append(c)
            i += 1
            continue
        nxt = text[i + 1] if i + 1 < len(text) else ""
        if nxt in '\\"/' and nxt:
            out.append(c + nxt)
            i += 2
        elif nxt == "u" and re.fullmatch(r"[0-9a-fA-F]{4}", text[i + 2:i + 6]):
            out.append(text[i:i + 6])
            i += 6
        elif nxt and nxt in "bfnrt" and not _LATEX_BFNRT.match(text, i + 1):
            out.append(c + nxt)
            i += 2
        else:
            out.append("\\\\")
            i += 1
    return "".join(out)


def _json(text: str) -> Optional[dict]:
    text = re.sub(r"^```(?:json)?|```$", "", text.strip(), flags=re.M).strip()
    m = re.search(r"\{.*\}", text, flags=re.S)
    for cand in [text] + ([m.group(0)] if m else []):
        for fix in (_escape_latex, lambda s: s):  # repair first: it leaves valid JSON alone except "\frac"-like
            try:
                return json.loads(fix(cand))
            except json.JSONDecodeError:
                pass
    return None


def _clean_latex(s: str) -> str:
    s = re.sub(r"^```(?:latex)?|```$", "", s.strip(), flags=re.M).strip()
    s = s.strip().strip("$").strip()
    s = re.sub(r"^\\\[|\\\]$|^\\\(|\\\)$", "", s).strip()
    s = re.sub(r"(?<=\d)\s+(?=\d)", "", s)  # "1 1" -> "11" (OCR spacing)
    return s


def ink_symbols(latex: str) -> int:
    r"""How many written symbols a transcription claims (digits, letters, operators; words in \text{} and LaTeX
    command names do not count): a line with 1 pen stroke cannot be "\frac{1}{1024}"."""
    s = re.sub(r"\\text\{[^}]*\}", "", latex or "")
    s = re.sub(r"\\d?frac", "/", s)
    s = re.sub(r"\\[A-Za-z]+", "#", s)
    return len(re.findall(r"[0-9A-Za-z#+\-*/=<>^().,]", s))


def ocr_line(data_url: str, strokes: int = 0) -> str:
    """One ruled row of the notebook. With the number of pen strokes, a reading that claims far more symbols than
    the ink could hold (an "8" read as "1/1024") is read again, told how little was written; the shorter one wins."""
    def read(extra: str) -> str:
        msgs = [{"role": "user", "content": [
            {"type": "image_url", "image_url": {"url": data_url}},
            {"type": "text", "text": OCR_LINE_PROMPT + extra},
        ]}]
        out = _clean_latex(_content(_post(msgs, 256, think=False, temperature=0.0)))
        return "" if out.upper() == "EMPTY" else out
    out = read("")
    if strokes and ink_symbols(out) > 2 * strokes + 2:
        again = read(f" Atenção: a linha foi escrita com só {strokes} traço(s) de caneta; transcreva apenas os "
                     "símbolos que estão de fato na imagem, sem completar nada.")
        if again and ink_symbols(again) < ink_symbols(out):
            out = again
    return out


def ocr_page(data_url: str) -> dict:
    msgs = [{"role": "user", "content": [
        {"type": "image_url", "image_url": {"url": data_url}},
        {"type": "text", "text": OCR_PAGE_PROMPT},
    ]}]
    data = _json(_content(_post(msgs, 2048, think=False, temperature=0.0, schema=PAGE_SCHEMA))) or {}
    lines = [_clean_latex(x) for x in data.get("lines", []) if str(x).strip()]
    return {"problem": data.get("problem") or "", "lines": lines}


# the same shape as CHECK_FORMAT, for providers with schema-constrained output (Claude); others ignore it
CHECK_SCHEMA = {
    "type": "object",
    "properties": {
        "first_error_line": {"anyOf": [{"type": "integer"}, {"type": "null"}]},
        "kind": {"type": "string", "enum": ["algebrico", "logico", "montagem", "nenhum"]},
        "explanation": {"type": "string"},
        "hint": {"type": "string"},
        "steps": {"type": "array", "items": {
            "type": "object",
            "properties": {"line": {"type": "integer"}, "ok": {"type": "boolean"}, "note": {"type": "string"}},
            "required": ["line", "ok", "note"], "additionalProperties": False}},
    },
    "required": ["first_error_line", "kind", "explanation", "hint", "steps"],
    "additionalProperties": False,
}
PAGE_SCHEMA = {
    "type": "object",
    "properties": {"problem": {"type": "string"}, "lines": {"type": "array", "items": {"type": "string"}}},
    "required": ["problem", "lines"], "additionalProperties": False,
}


def logic_check(problem: str, lines: List[str], cas: List[dict], think: bool = True) -> dict:
    rows = []
    for r in cas:
        extra = f" (antes: {r['extra'].get('antes')}, depois: {r['extra'].get('depois')})" if r.get("extra") else ""
        rows.append(f"Linha {r['line']}: {r['latex']}\n   CAS: {r['status']} {r['detail']}{extra}")
    user = (
        f"Enunciado: {problem or '(não informado; deduza pela primeira linha)'}\n\n"
        "Resolução do aluno com o veredito do CAS (given = ponto de partida, ok = algebricamente "
        "equivalente, rounding = igual a menos de arredondamento, error = não equivalente, "
        "gained = ganhou soluções, lost = perdeu soluções, unknown/text = o CAS não decide):\n"
        + "\n".join(rows)
        + f"\n\nResponda neste formato JSON:\n{CHECK_FORMAT}"
    )
    msgs = [{"role": "system", "content": CHECK_SYSTEM}, {"role": "user", "content": user}]
    resp = _post(msgs, 6000 if think else 2500, think=think, temperature=0.3 if think else 0.1, schema=CHECK_SCHEMA)
    data = _json(_content(resp))
    if data is None:
        # usually cut off by the token limit on long solutions: once more, as strict JSON with short notes
        msgs[-1]["content"] = user + "\n\nSeja breve: cada note com no máximo 12 palavras. Só o JSON."
        resp = _post(msgs, 3000, think=False, temperature=0.1, json_mode=True, schema=CHECK_SCHEMA)
        data = _json(_content(resp))
    if data is None:
        return {"first_error_line": None, "kind": "nenhum", "explanation": "", "hint": "", "steps": [],
                "failed": True, "raw": _content(resp)[:2000]}
    data["usage"] = resp.get("usage", {})
    data["timings"] = resp.get("timings", {})
    return data
