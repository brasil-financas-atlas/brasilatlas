"""Testes da ponte da pré-correção: separação das questões, sincronia dos prompts e validação do servidor."""
from __future__ import annotations

import importlib.util
import json
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

import ponte  # noqa: E402
import grade_exam as ge  # noqa: E402
import review_exam as rx  # noqa: E402

RAIZ_SISTEMA = Path(__file__).resolve().parents[5]
PNG_DATA_URL = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="
JPG_DATA_URL = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAA=="


class _Pagina:
    def __init__(self, texto: str, imagem: str = PNG_DATA_URL):
        self._dados = {"texto": texto, "imagem": imagem, "largura": 1000, "altura": 1400}
        self.texto = texto

    def get_text(self, *_a, **_k) -> str:
        return self.texto


class _DocFalso:
    def __init__(self, *paginas: _Pagina):
        self.paginas = list(paginas)

    def __len__(self):
        return len(self.paginas)

    def __getitem__(self, i):
        return self.paginas[i]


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
    script = RAIZ_SISTEMA / "scripts" / "gerar-prompts-provas.py"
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


# ---------------------------------------------------------------- validação cruzada com o servidor (provas-pages.ts)

def _sse(conteudo: str, *, finish: str = "stop", reasoning: str = "") -> str:
    eventos = []
    if reasoning:
        eventos.append({"choices": [{"delta": {"reasoning": reasoning}, "finish_reason": None}]})
    if conteudo:
        eventos.append({"choices": [{"delta": {"content": conteudo}, "finish_reason": None}]})
    eventos.append({"choices": [{"delta": {}, "finish_reason": finish}]})
    return "".join(f"data: {json.dumps(e, ensure_ascii=False)}\n\n" for e in eventos) + "data: [DONE]\n\n"


def _validar_no_servidor(casos: list[dict]) -> dict[str, dict]:
    """Chama a função pura `validarPedidoProva` real de apps/api/src/ia/provas-pages.ts via tsx."""
    tsx_cli = RAIZ_SISTEMA / "apps" / "api" / "node_modules" / "tsx" / "dist" / "cli.mjs"
    script = RAIZ_SISTEMA / "scripts" / "validar-pedido-prova.ts"
    proc = subprocess.run(
        ["node", str(tsx_cli), str(script)],
        input=json.dumps(casos, ensure_ascii=False),
        text=True,
        encoding="utf-8",
        capture_output=True,
        check=False,
    )
    assert proc.returncode == 0, f"falha ao chamar validarPedidoProva: {proc.stderr}"
    return {item["nome"]: item for item in json.loads(proc.stdout)}


def test_ponte_nao_tem_adaptar_pedido_e_remove_campos_proibidos():
    assert not hasattr(ponte, "adaptar_pedido")
    bruto = {
        "messages": [
            {"role": "system", "content": rx.RUBRIC_SYSTEM},
            {"role": "user", "content": "Questão 1"},
        ],
        "model": "algum-modelo",
        "max_tokens": 12000,
        "reasoning": {"enabled": True},
        "temperature": 0.2,
        "chat_template_kwargs": {"enable_thinking": True},
        "tools": [],
        "provider": {"data_collection": "allow"},
        "stream": True,
        "stream_options": {"include_usage": True},
    }
    preparado = ponte.preparar_pedido(bruto)
    assert list(preparado.keys()) == ["messages"]
    assert preparado["messages"] == bruto["messages"]


def test_todas_as_chamadas_do_prototipo_passam_na_validacao_do_servidor():
    """Executa cada chamada real que o protótipo (grade_exam.py e review_exam.py) faz, com dublê de rede,
    e confere que TODOS os pedidos enviados pela ponte passam na validação real de provas-pages.ts."""
    capturados: list[dict] = []
    respostas: list[str] = []

    def registrar(nome: str, fn, fila_sse: list[str]):
        respostas.clear()
        respostas.extend(fila_sse)
        antes = len(capturados)
        fn()
        novos = capturados[antes:]
        assert novos, f"{nome} não fez nenhuma chamada ao modelo"
        return [(f"{nome}#{i}", p) for i, p in enumerate(novos)]

    def dublê_chamar(corpo_json: str) -> str:
        capturados.append(json.loads(corpo_json))
        return respostas.pop(0) if respostas else _sse("{}")

    antigo = ponte.chamar_modelo
    ponte.chamar_modelo = dublê_chamar
    casos: list[dict] = []

    try:
        kdoc = _DocFalso(_Pagina("Questão 1. Calcule x.\nSolução: x = 2.", PNG_DATA_URL))
        sdoc = _DocFalso(
            _Pagina("", PNG_DATA_URL),
            _Pagina("", JPG_DATA_URL),
        )

        # 1. grade_exam.transcribe (key e student)
        for nome, p in registrar("transcribe_key", lambda: ge.transcribe(kdoc, 1, "key", {}, "key"), [_sse("Questão 1")]):
            assert p["messages"][0] == {"role": "system", "content": ge.TRANSCRIBE_PROMPT["key"]}
            casos.append({"nome": nome, "payload": p})

        for nome, p in registrar("transcribe_student", lambda: ge.transcribe(sdoc, 1, "student", {}, "student"), [_sse("x = 2")]):
            assert p["messages"][0] == {"role": "system", "content": ge.TRANSCRIBE_PROMPT["student"]}
            casos.append({"nome": nome, "payload": p})

        # 2. review_exam.student_question_pages (MAP_PROMPT)
        km = {"pages": {1: [1], 2: [2]}, "titles": {1: "Questão 1", 2: "Questão 2"}}
        cache_mapa = {"student:1": "Questão 1: x = 2", "student:2": "Questão 2: y = 3"}
        for nome, p in registrar(
            "map_pages",
            lambda: rx.student_question_pages(sdoc, km, cache_mapa, log=lambda _m: None),
            [_sse('{"pages": [{"page": 1, "questions": [1]}, {"page": 2, "questions": [2]}]}')],
        ):
            casos.append({"nome": nome, "payload": p})

        # 3. review_exam.build_rubric (RUBRIC_SYSTEM)
        rubrica_json = json.dumps({
            "question": 1,
            "variables": [{"latex": "x", "meaning": "incógnita", "dims": {}}],
            "items": [{"item": "a", "points": 10, "type": "calculo", "asks": "encontre x", "final_answers": ["x = 2"], "solution": "2x = 4 -> x = 2"}],
        }, ensure_ascii=False)
        for nome, p in registrar("build_rubric", lambda: rx.build_rubric(1, PROVA_3, {}), [_sse(rubrica_json)]):
            assert p["messages"][0] == {"role": "system", "content": rx.RUBRIC_SYSTEM}
            casos.append({"nome": nome, "payload": p})

        rubrica = json.loads(rubrica_json)

        # 4. review_exam.split_items (SPLIT_SYSTEM)
        split_json = json.dumps({
            "items": [{"item": "a", "done": True, "pages": [1], "lines": ["2x = 4", "x = 3"], "final_answers": ["x = 3"]}],
        }, ensure_ascii=False)
        for nome, p in registrar("split_items", lambda: rx.split_items(1, rubrica, "a) 2x = 4\nx = 3", {}, "split:1"), [_sse(split_json)]):
            assert p["messages"][0] == {"role": "system", "content": rx.SPLIT_SYSTEM}
            casos.append({"nome": nome, "payload": p})

        # 5. review_exam.reread (REREAD_PROMPT)
        for nome, p in registrar("reread", lambda: rx.reread(PNG_DATA_URL, "P = m", "dimensões diferentes"), [_sse("P = mg")]):
            casos.append({"nome": nome, "payload": p})

        # 6. review_exam.review_item (todas as 4 combinações: scores x confirm)
        rit = rubrica["items"][0]
        sit = {"done": True, "lines": ["2x = 4", "x = 3"], "final_answers": ["x = 3"], "pages": [1]}
        for scores in (False, True):
            for confirm in (False, True):
                rotulo = f"review_item_s{int(scores)}_c{int(confirm)}"
                for nome, p in registrar(
                    rotulo,
                    lambda sc=scores, cf=confirm: rx.review_item(
                        1, rit, sit, "- resposta final: mismatch", [PNG_DATA_URL] if cf else [], sc, cf, quick={"status": "com_erros"}
                    ),
                    [_sse('{"status": "com_erros", "first_error": "x = 3", "error_type": "algebrico", "explanation": "erro", "hint": "revise"}')],
                ):
                    esperado_sys = rx.ITEM_SYSTEM + (ge.SCORE_RULE if scores else "") + (rx.CONFIRM_RULE if confirm else rx.FAST_RULE)
                    assert p["messages"][0] == {"role": "system", "content": esperado_sys}
                    casos.append({"nome": nome, "payload": p})

        # 7. review_exam.verify_accusation (VERIFY_PROMPT)
        for nome, p in registrar(
            "verify_accusation",
            lambda: rx.verify_accusation(1, PROVA_3, "2x = 4\nx = 3", "a", {"first_error": "x = 3", "explanation": "4/2 = 2"}),
            [_sse('{"confirma": true, "motivo": "conta errada"}')],
        ):
            assert p["messages"][0] == {"role": "system", "content": rx.VERIFY_PROMPT}
            casos.append({"nome": nome, "payload": p})

        # 8. review_exam.hybrid_question (fast pass -> main truncado -> salvage -> verify_accusation -> evidence reread)
        erro_item = json.dumps({
            "question": 1,
            "items": [{
                "item": "a", "status": "com_erros", "student_answer": "x = 3", "official_answer": "x = 2",
                "first_error": "x = 3", "error_type": "algebrico", "explanation": "4/2 = 2", "hint": "quanto é 4/2?", "other_issues": "",
            }],
            "ocr_issues": "",
        }, ensure_ascii=False)
        for scores in (False, True):
            items_s = {"a": {"done": True, "lines": ["2x = 4", "x = 3"], "final_answers": ["x = 3"], "pages": [1]}}
            fila = [
                _sse(erro_item),                                        # 1. fast pass (acusa -> escala)
                _sse("", finish="length", reasoning="analisando 2x=4"), # 2. main pass cortado -> chama salvage
                _sse(erro_item),                                        # 3. salvage -> retorna JSON
                _sse('{"confirma": true, "motivo": "confirmado"}'),     # 4. verify_accusation
                _sse("x = 3"),                                          # 5. EVIDENCE_PROMPT releitura
            ]
            novos = registrar(
                f"hybrid_s{int(scores)}",
                lambda sc=scores, it=items_s: rx.hybrid_question(1, rubrica, PROVA_3, "a) 2x = 4\nx = 3", it, sdoc, [1, 2], sc),
                fila,
            )
            assert len(novos) == 5, f"esperava 5 chamadas no modo híbrido (fast, main, salvage, verify, evidence), veio {len(novos)}"
            for nome, p in novos:
                casos.append({"nome": nome, "payload": p})

        # 9. grade_exam.grade (com e sem scores)
        for scores in (False, True):
            for nome, p in registrar(
                f"grade_s{int(scores)}",
                lambda sc=scores: ge.grade(1, PROVA_3, "x = 2", think=True, scores=sc),
                [_sse('{"question": 1, "items": []}')],
            ):
                esperado_sys = ge.GRADE_SYSTEM + (ge.SCORE_RULE if scores else "")
                assert p["messages"][0] == {"role": "system", "content": esperado_sys}
                casos.append({"nome": nome, "payload": p})
    finally:
        ponte.chamar_modelo = antigo

    # Todos os pedidos capturados do protótipo têm somente a chave "messages".
    for c in casos:
        assert list(c["payload"].keys()) == ["messages"], f"campo extra em {c['nome']}: {list(c['payload'].keys())}"

    # Casos negativos na mesma validação real do servidor.
    negativos = [
        {
            "nome": "neg_alterado_1_char",
            "payload": {
                "messages": [
                    {"role": "system", "content": rx.RUBRIC_SYSTEM[:-1] + "!"},
                    {"role": "user", "content": "Questão 1"},
                ],
            },
        },
        {
            "nome": "neg_system_no_meio",
            "payload": {
                "messages": [
                    {"role": "system", "content": rx.RUBRIC_SYSTEM},
                    {"role": "user", "content": "Questão 1"},
                    {"role": "system", "content": rx.RUBRIC_SYSTEM},
                ],
            },
        },
        {
            "nome": "neg_tools",
            "payload": {
                "messages": [
                    {"role": "system", "content": rx.RUBRIC_SYSTEM},
                    {"role": "user", "content": "Questão 1"},
                ],
                "tools": [{"type": "function", "function": {"name": "x"}}],
            },
        },
    ]

    resultados = _validar_no_servidor(casos + negativos)
    for c in casos:
        assert resultados[c["nome"]]["ok"] is True, f"servidor recusou pedido legítimo do protótipo: {c['nome']}"
    for n in negativos:
        assert resultados[n["nome"]]["ok"] is False, f"servidor aceitou pedido inválido: {n['nome']}"


def test_revisar_sempre_desliga_pontuacao_sugerida(monkeypatch):
    """Regra do projeto (item 16): a ponte nunca pede sugestão numérica de pontuação."""
    chamada: dict = {}

    def falso_run_review(k, s, saida, *, mode, scores, log, preview):
        chamada["mode"] = mode
        chamada["scores"] = scores
        return {"results": {}, "specs": {}, "stats": {}}

    monkeypatch.setattr(rx, "run_review", falso_run_review)
    entrada = json.dumps({"gabarito": [], "aluno": [], "pontuacao": True, "modo": "hibrido"})
    ponte.revisar(entrada, lambda _m: None, lambda _p: None)
    assert chamada["scores"] is False
