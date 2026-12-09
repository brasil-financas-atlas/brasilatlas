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
