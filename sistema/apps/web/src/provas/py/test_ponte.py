"""Testes da ponte da pré-correção: separação das questões do gabarito (sem modelo, sem rede)."""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

import ponte  # noqa: E402
import review_exam as rx  # noqa: E402


class _Pagina:
    def __init__(self, texto: str):
        self.texto = texto

    def get_text(self, *_a, **_k) -> str:
        return self.texto


def _gabarito(*paginas: str) -> list:
    return [_Pagina(t) for t in paginas]


PROVA_3 = (
    "Prova de Matemática - 1º ano do ensino médio\n"
    "Questão 1. Quanto R$ 1000 viram depois de 2 anos a juros compostos de 10% ao ano?\n"
    "Solução: M = 1000 · 1,1² = 1000 · 1,21 = R$ 1210.\n\n"
    "Questão 2. Resolva 4x = 20.\n"
    "Solução: x = 20/4 = 5."
)


def test_cabecalho_sem_pontuacao_separa_as_questoes():
    km = rx.key_question_pages(_gabarito(PROVA_3), {}, log=lambda _m: None)
    assert sorted(km["pages"]) == [1, 2]
    assert km["titles"][2].startswith("Questão 2")


def test_cabecalho_com_pontuacao_continua_como_no_prototipo():
    texto = "1. Cinemática (40 pontos)\nUm carro parte do repouso e anda bastante pela estrada.\n" \
            "2. Dinâmica (60 pontos)\nUm bloco desce um plano inclinado sem atrito algum aqui."
    km = rx.key_question_pages(_gabarito(texto), {}, log=lambda _m: None)
    assert sorted(km["pages"]) == [1, 2]


def test_passos_numerados_nao_viram_questoes():
    texto = "Questão 3. Resolva x² - 5x + 6 = 0 e explique cada passo com cuidado.\n" \
            "1. Delta = 25 - 24 = 1\n2. x = (5 ± 1)/2\n3. x = 2 ou x = 3"
    km = rx.key_question_pages(_gabarito(texto), {}, log=lambda _m: None)
    assert list(km["pages"]) == [3]


def test_questoes_em_paginas_diferentes():
    p1 = "Questão 1. Calcule 15% de R$ 200,00 com todas as contas feitas.\nSolução: 0,15 · 200 = 30."
    p2 = "Questão 2. Resolva 3x + 1 = 10 mostrando cada passo da conta.\nSolução: x = 3."
    km = rx.key_question_pages(_gabarito(p1, p2), {}, log=lambda _m: None)
    # como no protótipo: a questão vai até a página onde começa a seguinte (pode terminar no meio dela)
    assert km["pages"] == {1: [1, 2], 2: [2]}


def test_prompts_gerados_atualizados():
    """Regenera os resumos SHA-256 a partir do protótipo e falha se prompts-provas.gerado.ts estiver desatualizado."""
    import importlib.util

    raiz_sistema = Path(__file__).resolve().parents[5]
    script = raiz_sistema / "scripts" / "gerar-prompts-provas.py"
    spec = importlib.util.spec_from_file_location("gerar_prompts_provas", script)
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)

    esperado = mod.gerar_conteudo_ts()
    atual = mod.ARQUIVO_SAIDA.read_text(encoding="utf-8")
    assert atual == esperado, (
        "apps/api/src/ia/prompts-provas.gerado.ts está desatualizado; "
        "rode: python sistema/scripts/gerar-prompts-provas.py"
    )
    assert len(mod.extrair_prompts()) >= 20


# ---------------------------------------------------------------- lista branca de /v1/provas/modelo
import json  # noqa: E402
import re  # noqa: E402
import grade_exam as ge  # noqa: E402

CAMPOS_SERVIDOR = {"etapa", "questao", "enunciado", "gabarito", "resolucao", "imagens"}
ETAPAS_SERVIDOR = {"transcrever", "gabarito", "revisar"}
LIMITES_TEXTO = {"questao": 200, "enunciado": 4_000, "gabarito": 8_000, "resolucao": 12_000}
DATA_URL_SERVIDOR = re.compile(r"^data:image/(?:png|jpeg);base64,[A-Za-z0-9+/=\s]+$")
PNG_DATA_URL = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="
JPG_DATA_URL = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAA=="


def _confere_lista_branca(payload: dict) -> None:
    """Mesma validação de validarPedidoProva em apps/api/src/ia/provas-pages.ts."""
    assert isinstance(payload, dict)
    assert set(payload.keys()) <= CAMPOS_SERVIDOR, f"campos proibidos: {set(payload.keys()) - CAMPOS_SERVIDOR}"
    assert payload.get("etapa") in ETAPAS_SERVIDOR
    for campo, limite in LIMITES_TEXTO.items():
        if campo in payload:
            assert isinstance(payload[campo], str)
            assert len(payload[campo]) <= limite, f"{campo} excedeu {limite}"
    if "imagens" in payload:
        imgs = payload["imagens"]
        assert isinstance(imgs, list) and 1 <= len(imgs) <= 4
        for img in imgs:
            assert isinstance(img, str) and len(img) <= 4_000_000
            assert DATA_URL_SERVIDOR.match(img), f"data URL inválida: {img[:40]}"
    assert any(payload.get(k) for k in ("imagens", "resolucao", "gabarito", "enunciado"))


def test_ponte_adapta_transcricao_para_lista_branca():
    body = {
        "messages": [{"role": "user", "content": [
            {"type": "image_url", "image_url": {"url": PNG_DATA_URL}},
            {"type": "text", "text": ge.TRANSCRIBE_PROMPT["student"]},
        ]}],
        "max_tokens": 4096,
        "temperature": 0.0,
        "reasoning": {"enabled": False},
        "stream": True,
    }
    payload = ponte.adaptar_pedido(body)
    _confere_lista_branca(payload)
    assert payload["etapa"] == "transcrever"
    assert payload["imagens"] == [PNG_DATA_URL]


def test_ponte_adapta_rubrica_do_gabarito():
    body = {
        "messages": [
            {"role": "system", "content": rx.RUBRIC_SYSTEM},
            {"role": "user", "content": f"Questão 1:\n\n{PROVA_3}\n\n{rx.RUBRIC_RULES}\n\nFormato JSON:\n{rx.RUBRIC_FORMAT}"},
        ],
        "max_tokens": 12000,
        "reasoning": {"enabled": True},
    }
    payload = ponte.adaptar_pedido(body)
    _confere_lista_branca(payload)
    assert payload["etapa"] == "gabarito"
    assert payload["questao"] == "Questão 1"
    assert "juros compostos" in payload["gabarito"]


def test_ponte_adapta_revisao_hibrida_e_respeita_limites():
    user = (
        "# Questão 2: enunciado e solução oficial (gabarito)\n\n"
        + ("Gabarito longo. " * 900)
        + "\n\n# Resolução manuscrita do aluno (transcrição OCR)\n\n"
        + ("Passo do aluno. " * 1200)
    )
    content = [
        {"type": "text", "text": "# Folhas originais do aluno (imagens)"},
        {"type": "image_url", "image_url": {"url": PNG_DATA_URL}},
        {"type": "image_url", "image_url": {"url": JPG_DATA_URL}},
        {"type": "image_url", "image_url": {"url": PNG_DATA_URL}},
        {"type": "image_url", "image_url": {"url": JPG_DATA_URL}},
        {"type": "image_url", "image_url": {"url": PNG_DATA_URL}},  # 5a imagem deve ser cortada
        {"type": "image_url", "image_url": {"url": "https://site-estranho.exemplo/x.png"}},  # URL externa ignorada
        {"type": "text", "text": user},
    ]
    body = {
        "messages": [{"role": "system", "content": ge.GRADE_SYSTEM}, {"role": "user", "content": content}],
        "max_tokens": 16000,
        "model": "algum-modelo",
        "reasoning": {"enabled": True},
    }
    payload = ponte.adaptar_pedido(body)
    _confere_lista_branca(payload)
    assert payload["etapa"] == "revisar"
    assert payload["questao"] == "Questão 2"
    assert len(payload["imagens"]) == 4
    assert len(payload["gabarito"]) <= 8_000
    assert len(payload["resolucao"]) <= 12_000


def test_ponte_adapta_review_item_com_enunciado_gabarito_e_resolucao():
    text = (
        "Questão 1, item (a), vale 20 pontos. O item pede: encontre x.\n\n"
        "Solução oficial do item: 2x = 8 -> x = 4\nRespostas oficiais: ['x = 4']\n\n"
        "Resolução do aluno (transcrição; linhas relidas já corrigidas):\n2x = 8\nx = 2\n"
    )
    body = {
        "messages": [{"role": "system", "content": rx.ITEM_SYSTEM}, {"role": "user", "content": text}],
        "max_tokens": 1500,
        "reasoning": {"enabled": False},
    }
    payload = ponte.adaptar_pedido(body)
    _confere_lista_branca(payload)
    assert payload["etapa"] == "revisar"
    assert "Questão 1" in payload["questao"]
    assert "encontre x" in payload["enunciado"]
    assert "x = 4" in payload["gabarito"]
    assert "x = 2" in payload["resolucao"]


def test_stream_envia_corpo_na_lista_branca_e_le_sse():
    enviado = []

    def falso_chamar(corpo_json: str) -> str:
        enviado.append(json.loads(corpo_json))
        return 'data: {"choices":[{"delta":{"content":"{\\"status\\":\\"sem_erros\\"}"}}]}\n\ndata: [DONE]\n\n'

    antigo = ponte.chamar_modelo
    ponte.chamar_modelo = falso_chamar
    try:
        resp = ponte._stream({
            "messages": [
                {"role": "system", "content": ge.GRADE_SYSTEM},
                {"role": "user", "content": "# Questão 1: enunciado e solução oficial\n\n2x=4\n\n# Resolução manuscrita do aluno\n\nx=2"},
            ],
            "max_tokens": 8000,
            "reasoning": {"enabled": True},
        })
    finally:
        ponte.chamar_modelo = antigo

    assert len(enviado) == 1
    _confere_lista_branca(enviado[0])
    assert "messages" not in enviado[0]
    assert resp["choices"][0]["message"]["content"] == '{"status":"sem_erros"}'
