"""
Ponte entre a pré-correção de provas do protótipo Atlas Ink (review_exam.py e companhia, copiados sem
mudança) e o navegador (Pyodide, num Web Worker).

O que muda em relação ao protótipo, só aqui:
- `pymupdf`: as páginas chegam já prontas do aparelho (imagem e, num PDF digital, o texto). Nada de PDF aqui.
- `httpx`: só as classes de erro; os recursos do servidor local (contar tokens, segundo leitor) ficam desligados.
- Threads: o Pyodide não abre threads; o executor roda as tarefas em sequência.
- Modelo: `llm._stream` manda o pedido pela função `chamar_modelo` (JavaScript, pedido síncrono à rota
  /v1/provas/modelo do site), que devolve o texto do streaming; a leitura dos pedaços é a mesma do protótipo.
- Configuração: a mesma do protótipo afinado (avaliacao/config_atual.json), com uma questão de cada vez.

A pré-correção só SUGERE (Resolução CNE/CP 1/2026): o professor lê e decide cada item. Pontuação só se pedida.
"""
from __future__ import annotations

import json
import re
import sys
import types
from pathlib import Path

# ---------------------------------------------------------------- pymupdf falso

_DOCS: dict = {}


class _Retangulo:
    def __init__(self, largura: float, altura: float):
        self.width, self.height = largura, altura


class _Pagina:
    def __init__(self, dados: dict):
        self._dados = dados
        self.rect = _Retangulo(dados.get("largura", 1000), dados.get("altura", 1400))

    def get_text(self, *_a, **_k) -> str:
        return self._dados.get("texto", "")


class _Documento:
    def __init__(self, paginas: list):
        self.paginas = [_Pagina(p) for p in paginas]

    def __len__(self):
        return len(self.paginas)

    def __getitem__(self, i):
        return self.paginas[i]


_pymupdf = types.ModuleType("pymupdf")
_pymupdf.Document = _Documento
_pymupdf.Matrix = lambda *a, **k: None
_pymupdf.open = lambda nome: _DOCS[str(nome)]
sys.modules["pymupdf"] = _pymupdf

# ---------------------------------------------------------------- httpx mínimo

_httpx = types.ModuleType("httpx")


class HTTPError(Exception):
    pass


class HTTPStatusError(HTTPError):
    pass


class ConnectError(HTTPError):
    pass


class TimeoutException(HTTPError):
    pass


def _sem_rede(*_a, **_k):
    raise ConnectError("sem acesso direto à rede no navegador")


_httpx.HTTPError, _httpx.HTTPStatusError, _httpx.ConnectError, _httpx.TimeoutException = (
    HTTPError, HTTPStatusError, ConnectError, TimeoutException)
_httpx.ReadTimeout = TimeoutException
_httpx.Timeout = lambda *a, **k: None
_httpx.get = _httpx.post = _httpx.stream = _sem_rede
sys.modules["httpx"] = _httpx

# ---------------------------------------------------------------- módulos do protótipo

sys.path.insert(0, str(Path(__file__).resolve().parent))
import llm  # noqa: E402
import grade_exam as ge  # noqa: E402
import review_exam as rx  # noqa: E402


class _EmSequencia:
    """No lugar do ThreadPoolExecutor: as mesmas chamadas (submit, map), uma depois da outra."""

    def __init__(self, *_a, **_k):
        pass

    def __enter__(self):
        return self

    def __exit__(self, *_a):
        return False

    def submit(self, fn, *a, **k):
        from concurrent.futures import Future
        f = Future()
        try:
            f.set_result(fn(*a, **k))
        except BaseException as e:  # noqa: BLE001 - devolvido em f.result(), como no executor de verdade
            f.set_exception(e)
        return f

    def map(self, fn, *iteraveis):
        return [fn(*a) for a in zip(*iteraveis)]


rx.ThreadPoolExecutor = _EmSequencia

# A mesma configuração do protótipo afinado, com uma questão por vez (sem threads aqui).
CONFIG = {
    "IMAGES": True, "IMAGE_LONG_SIDE": 1400, "MAX_IMAGE_PAGES": 4, "VOTES": 1, "STEP_GUARD": False,
    "STEP_FACTS": True, "OCR_GUARD": False, "SECOND_READER": False, "MAIN_TEMPERATURE": 0.3,
    "MAIN_MAX_TOKENS": 8000, "STATUS_RULES": True, "FIRST_STEP_RULE": True, "VERIFY_ACCUSED": True,
    "QUESTION_WORKERS": 1, "THINK_MAIN": True, "FAST_FIRST": True, "FINAL_MISMATCH_CHECK": True,
}
for _k, _v in CONFIG.items():
    setattr(rx, _k, _v)
rx.OCR_WORKERS = 1

# Cabeçalho de questão sem pontuação. O protótipo só reconhece "4. Título (40 pontos)"; uma prova de escola
# costuma escrever só "Questão 1." e "Questão 2.", e aí o gabarito inteiro virava uma questão só: no Bench, as
# duas questões da prova 3 foram revisadas juntas e o erro de juros (simples no lugar de compostos) passou como
# "sem erros". Exige a palavra "Questão" no começo da linha, para não pegar passos numerados da solução.
Q_HEAD_ESCOLA = re.compile(r"^[ \t]*Quest[aã]o[ \t]*(\d{1,2})[ \t]*(?:[.):]|[-–—])", re.M | re.I)

_questoes_do_gabarito = rx.key_question_pages


def questoes_do_gabarito(kdoc, cache: dict, log=print) -> dict:
    """Como no protótipo; se ele achar uma questão só, tenta de novo com o cabeçalho sem pontuação."""
    km = _questoes_do_gabarito(kdoc, cache, log)
    if len(km["pages"]) > 1:
        return km
    estrito = rx.Q_HEAD
    rx.Q_HEAD = Q_HEAD_ESCOLA
    try:
        outro = _questoes_do_gabarito(kdoc, cache, lambda _m: None)
    finally:
        rx.Q_HEAD = estrito
    if len(outro["pages"]) > 1:
        log(f"gabarito (cabeçalho sem pontuação): questões {', '.join(str(q) for q in outro['pages'])}")
        return outro
    return km


rx.key_question_pages = questoes_do_gabarito

# A imagem de cada página já vem pronta do aparelho (reduzida no lado maior).
ge.page_png = lambda doc, i, long_side=1600: doc.paginas[i]._dados["imagem"]

# ---------------------------------------------------------------- modelo

chamar_modelo = None  # definida pelo trabalhador (JavaScript): corpo JSON -> texto do streaming (SSE)

llm.LLM_PROVIDER = "openai"
llm.LLM_KEY = "pela-rota-do-site"  # liga o campo "reasoning" do pedido; a chave de verdade fica no servidor
llm.LLM_MODEL = ""  # quem escolhe o modelo é a rota do site


_SISTEMA_RELEITURA = rx.REREAD_PROMPT.split("símbolo mal lido. ", 1)[1]
_SISTEMA_EVIDENCIA = rx.EVIDENCE_PROMPT.split("{line}\n\n", 1)[1]
_SISTEMA_MAPA = (
    rx.MAP_PROMPT.split("{titles}\n\n", 1)[1].split("\n\n{pages}", 1)[0]
    + "\n\n"
    + rx.MAP_PROMPT.split("{pages}\n\n", 1)[1].replace("{{", "{").replace("}}", "}")
)
_PREFIXO_RELEITURA = rx.REREAD_PROMPT.split("{line}", 1)[0]
_PREFIXO_EVIDENCIA = rx.EVIDENCE_PROMPT.split("{line}", 1)[0]
_PREFIXO_MAPA = rx.MAP_PROMPT.split("{titles}", 1)[0]
_MEIO_MAPA = _SISTEMA_MAPA.split("\n\n", 1)[0]


def _sistema_para_chamada_sem_system(msgs: list) -> str | None:
    """As 4 chamadas do protótipo enviadas só com mensagem `user` (transcrição, releitura,
    evidência e mapa de páginas) recebem como `system` a instrução fixa do próprio protótipo,
    mantendo a mensagem `user` intacta."""
    if not msgs or not isinstance(msgs[0], dict) or msgs[0].get("role") != "user":
        return None
    conteudo = msgs[0].get("content")
    textos: list[str] = []
    if isinstance(conteudo, str):
        textos.append(conteudo)
    elif isinstance(conteudo, list):
        for b in conteudo:
            if isinstance(b, dict) and b.get("type") == "text" and isinstance(b.get("text"), str):
                textos.append(b["text"])
    for t in textos:
        if t == ge.TRANSCRIBE_PROMPT["key"]:
            return ge.TRANSCRIBE_PROMPT["key"]
        if t == ge.TRANSCRIBE_PROMPT["student"]:
            return ge.TRANSCRIBE_PROMPT["student"]
        if t.startswith(_PREFIXO_RELEITURA) and t.endswith(_SISTEMA_RELEITURA):
            return _SISTEMA_RELEITURA
        if t.startswith(_PREFIXO_EVIDENCIA) and t.endswith(_SISTEMA_EVIDENCIA):
            return _SISTEMA_EVIDENCIA
        if t.startswith(_PREFIXO_MAPA) and _MEIO_MAPA in t:
            return _SISTEMA_MAPA
    return None


def preparar_pedido(body: dict) -> dict:
    """Mantém o pedido do protótipo como ele é, apenas sem os campos que o servidor controla
    (model, max_tokens, reasoning, temperature, stream, etc.)."""
    msgs = list(body.get("messages") or [])
    if msgs and isinstance(msgs[0], dict) and msgs[0].get("role") != "system":
        sistema = _sistema_para_chamada_sem_system(msgs)
        if sistema is not None:
            msgs = [{"role": "system", "content": sistema}, *msgs]
    return {"messages": msgs}


def _stream(body: dict) -> dict:
    payload = preparar_pedido(body)
    texto = chamar_modelo(json.dumps(payload, ensure_ascii=False))
    content, reasoning, finish, usage = [], [], None, {}
    for line in str(texto).splitlines():
        if not line.startswith("data:"):
            continue
        data = line[5:].strip()
        if data == "[DONE]":
            break
        try:
            ev = json.loads(data)
        except json.JSONDecodeError:
            continue
        if ev.get("error"):
            raise HTTPError(str(ev["error"].get("message", ev["error"]))[:200])
        for ch in ev.get("choices") or []:
            d = ch.get("delta") or {}
            content.append(d.get("content") or "")
            reasoning.append(d.get("reasoning_content") or d.get("reasoning") or "")
            finish = ch.get("finish_reason") or finish
        usage = ev.get("usage") or usage
    msg = {"role": "assistant", "content": "".join(content)}
    if any(reasoning):
        msg["reasoning_content"] = "".join(reasoning)
    return {"choices": [{"message": msg, "finish_reason": finish}], "usage": usage, "timings": {}}


llm._stream = _stream

# ---------------------------------------------------------------- entrada


def revisar(entrada_json: str, log, previa) -> str:
    """entrada: {gabarito: [páginas], aluno: [páginas], pontuacao: bool, modo: hibrido|cascata}; página: {imagem, texto, largura, altura}.
    Devolve o JSON do protótipo: {results: {questão: [itens]}, specs, stats}."""
    e = json.loads(entrada_json)
    _DOCS.clear()
    _DOCS["gabarito"] = _Documento(e["gabarito"])
    _DOCS["aluno"] = _Documento(e["aluno"])
    saida = Path("/tmp/provas")
    if saida.exists():
        for f in saida.iterdir():
            f.unlink()
    modo = e.get("modo") if e.get("modo") in ("hibrido", "cascata") else "hibrido"
    out = rx.run_review("gabarito", "aluno", saida, mode=modo, scores=bool(e.get("pontuacao")),
                        log=lambda m: log(str(m)),
                        preview=lambda q, estagio, itens: previa(json.dumps({"q": q, "estagio": estagio, "itens": itens},
                                                                            ensure_ascii=False, default=str)))
    return json.dumps(out, ensure_ascii=False, default=str)
