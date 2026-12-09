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


_LIMITE_QUESTAO = 200
_LIMITE_ENUNCIADO = 4_000
_LIMITE_GABARITO = 8_000
_LIMITE_RESOLUCAO = 12_000
_MAX_IMAGENS = 4
_MAX_IMAGEM_CHARS = 4_000_000
_DATA_URL_IMAGEM = re.compile(r"^data:image/(?:png|jpeg);base64,[A-Za-z0-9+/=\s]+$")


def adaptar_pedido(body: dict) -> dict:
    """Converte o {messages, ...} do protótipo para a lista branca de /v1/provas/modelo.
    Campos aceitos pelo servidor: etapa, questao, enunciado, gabarito, resolucao, imagens."""
    sistema_partes: list[str] = []
    usuario_partes: list[str] = []
    imagens: list[str] = []

    for m in body.get("messages") or []:
        if not isinstance(m, dict):
            continue
        papel = m.get("role", "")
        conteudo = m.get("content")
        if papel == "system":
            if isinstance(conteudo, str) and conteudo.strip():
                sistema_partes.append(conteudo.strip())
            elif isinstance(conteudo, list):
                for b in conteudo:
                    if isinstance(b, dict) and b.get("type") == "text" and str(b.get("text") or "").strip():
                        sistema_partes.append(str(b["text"]).strip())
            continue

        if isinstance(conteudo, str):
            if conteudo.strip():
                usuario_partes.append(conteudo.strip())
        elif isinstance(conteudo, list):
            for b in conteudo:
                if not isinstance(b, dict):
                    continue
                if b.get("type") == "image_url":
                    url = str((b.get("image_url") or {}).get("url") or "")
                    if len(imagens) < _MAX_IMAGENS and len(url) <= _MAX_IMAGEM_CHARS and _DATA_URL_IMAGEM.match(url):
                        imagens.append(url)
                elif b.get("type") == "text":
                    txt = str(b.get("text") or "").strip()
                    if txt and not txt.startswith("[página ") and txt != "# Folhas originais do aluno (imagens)":
                        usuario_partes.append(txt)

    sistema = "\n\n".join(sistema_partes)
    usuario = "\n\n".join(usuario_partes)
    sist_l = sistema.lower()
    usr_l = usuario.lower()

    if "rubrica" in sist_l:
        etapa = "gabarito"
    elif (
        "revisar" in sist_l
        or "erros" in sist_l
        or "pré-correção" in sist_l
        or "confirma" in sist_l
        or "resolução manuscrita do aluno" in usr_l
        or "solução oficial do item" in usr_l
    ):
        etapa = "revisar"
    elif "transcreva" in usr_l or "releia" in usr_l or "transcrição" in sist_l or (imagens and not sistema):
        etapa = "transcrever"
    else:
        etapa = "revisar"

    m_q = re.search(r"Quest[aã]o\s+\d+(?:\s*,\s*item\s*\([^)]+\))?", usuario, re.I)
    questao = m_q.group(0).strip()[:_LIMITE_QUESTAO] if m_q else ""

    enunciado = ""
    gabarito = ""
    resolucao = ""

    if etapa == "gabarito":
        gabarito = usuario[:_LIMITE_GABARITO]
    elif etapa == "revisar":
        m_res = re.search(r"^#\s*Resolu[çc][aã]o\b", usuario, re.M | re.I)
        if m_res:
            gabarito = usuario[:m_res.start()].strip()[:_LIMITE_GABARITO]
            resolucao = usuario[m_res.start():].strip()[:_LIMITE_RESOLUCAO]
        else:
            m_sol = re.search(r"^Solu[çc][aã]o oficial do item:", usuario, re.M | re.I)
            m_alu = re.search(r"^Resolu[çc][aã]o do aluno\b", usuario, re.M | re.I)
            if m_sol and m_alu and m_sol.start() < m_alu.start():
                enunciado = usuario[:m_sol.start()].strip()[:_LIMITE_ENUNCIADO]
                gabarito = usuario[m_sol.start():m_alu.start()].strip()[:_LIMITE_GABARITO]
                resolucao = usuario[m_alu.start():].strip()[:_LIMITE_RESOLUCAO]
            else:
                resolucao = usuario[:_LIMITE_RESOLUCAO]
    else:
        m_tr = re.search(r"^Transcri[çc][aã]o do aluno:", usuario, re.M | re.I)
        if m_tr:
            enunciado = usuario[:m_tr.start()].strip()[:_LIMITE_ENUNCIADO]
            resolucao = usuario[m_tr.start():].strip()[:_LIMITE_RESOLUCAO]
        elif "prova/gabarito" in usr_l:
            enunciado = usuario[:_LIMITE_ENUNCIADO]
        elif usuario:
            resolucao = usuario[:_LIMITE_RESOLUCAO]

    payload: dict = {"etapa": etapa}
    if questao:
        payload["questao"] = questao
    if enunciado:
        payload["enunciado"] = enunciado
    if gabarito:
        payload["gabarito"] = gabarito
    if resolucao:
        payload["resolucao"] = resolucao
    if imagens:
        payload["imagens"] = imagens
    if not any(payload.get(k) for k in ("imagens", "resolucao", "gabarito", "enunciado")):
        payload["resolucao"] = (sistema or "Prova")[:_LIMITE_RESOLUCAO]
    return payload


def _stream(body: dict) -> dict:
    payload = adaptar_pedido(body)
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
