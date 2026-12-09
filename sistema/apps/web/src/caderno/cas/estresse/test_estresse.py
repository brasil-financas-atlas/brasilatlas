"""Testes por propriedade (Hypothesis) e metamórficos do verificador (cas.py).

- Na CI (sem -m estresse): testes determinísticos com derandomize=True (rápidos e reprodutíveis).
- Busca longa (pytest -m estresse): exploração aleatória + varredura completa das 8 famílias
  gravando todas as falhas em estresse/falhas.jsonl.
"""

from __future__ import annotations

import sys
from pathlib import Path

import pytest
from hypothesis import given, settings, strategies as st

_CAS_DIR = Path(__file__).resolve().parent.parent
_ESTRESSE_DIR = Path(__file__).resolve().parent
for _p in (_CAS_DIR, _ESTRESSE_DIR):
    if str(_p) not in sys.path:
        sys.path.insert(0, str(_p))

import cas  # noqa: E402
import gerador  # noqa: E402


# --- Testes determinísticos (rodam na CI) ------------------------------------

@settings(derandomize=True, max_examples=25, deadline=None)
@given(
    a=st.integers(min_value=2, max_value=9),
    x_val=st.integers(min_value=-10, max_value=10),
    b=st.integers(min_value=1, max_value=15),
)
def test_linear_correta_sempre_confere(a: int, x_val: int, b: int):
    c = a * x_val + b
    r = cas.verificar([f"{a}x + {b} = {c}", f"{a}x = {c - b}", f"x = {x_val}"], gabarito=f"x = {x_val}")
    assert r["primeiro_erro"] is None
    assert r["final"] == "confere"


@settings(derandomize=True, max_examples=25, deadline=None)
@given(
    a=st.integers(min_value=2, max_value=9),
    x_val=st.integers(min_value=-10, max_value=10),
    b=st.integers(min_value=1, max_value=15),
)
def test_metamorfico_linhas_vazias_nao_mudam_veredito(a: int, x_val: int, b: int):
    c = a * x_val + b
    base = [f"{a}x + {b} = {c}", f"{a}x = {c - b}", f"x = {x_val}"]
    com_vazias = ["", base[0], "   ", base[1], "", base[2], ""]
    r1 = cas.verificar(base, gabarito=f"x = {x_val}")
    r2 = cas.verificar(com_vazias, gabarito=f"x = {x_val}")
    assert (r1["primeiro_erro"] is None) == (r2["primeiro_erro"] is None)
    assert r1["final"] == r2["final"]


@settings(derandomize=True, max_examples=25, deadline=None)
@given(
    a=st.integers(min_value=2, max_value=9),
    x_val=st.integers(min_value=-10, max_value=10),
    b=st.integers(min_value=1, max_value=15),
    delta=st.integers(min_value=1, max_value=5),
)
def test_metamorfico_erro_no_final_vira_erro(a: int, x_val: int, b: int, delta: int):
    c = a * x_val + b
    r = cas.verificar([f"{a}x + {b} = {c}", f"{a}x = {c - b}", f"x = {x_val + delta}"], gabarito=f"x = {x_val}")
    assert r["primeiro_erro"] == 3
    assert r["final"] in ("nao_confere", "raiz_falsa")


@settings(derandomize=True, max_examples=30, deadline=None)
@given(linhas=st.lists(st.text(max_size=60), min_size=1, max_size=5))
def test_verificar_nunca_lanca_excecao_com_texto_arbitrario(linhas: list[str]):
    r = cas.verificar(linhas, gabarito="42")
    assert isinstance(r, dict)
    assert len(r["linhas"]) == len(linhas)


def test_gerador_cobre_todas_as_familias_e_roda_rapido():
    resumo = gerador.rodar_estresse(caminho_falhas=None, n_por_familia=4, semente=42)
    esperadas = {
        "equacoes_lineares",
        "equacoes_quadraticas",
        "porcentagem_descontos",
        "juros",
        "dinheiro_br",
        "rotulos",
        "integrais",
        "vazias_e_lixo",
    }
    assert set(resumo["por_familia"].keys()) == esperadas
    assert resumo["duracao_s"] < 60.0


# --- Busca longa e varredura completa (fora da CI: pytest -m estresse) -------

@pytest.mark.estresse
def test_estresse_completo_grava_falhas():
    destino = _ESTRESSE_DIR / "falhas.jsonl"
    resumo = gerador.rodar_estresse(caminho_falhas=destino, n_por_familia=12, semente=42)
    assert resumo["duracao_s"] < 60.0
    assert resumo["falhas"] == 0, f"{resumo['falhas']} falhas gravadas em {destino}"


@pytest.mark.estresse
@settings(derandomize=False, max_examples=60, deadline=None)
@given(
    v=st.integers(min_value=10, max_value=9999),
    cent=st.integers(min_value=0, max_value=99),
    d=st.sampled_from([5, 10, 15, 20, 25, 50]),
)
def test_estresse_metamorfico_dinheiro_e_porcentagem(v: int, cent: int, d: int):
    valor = v + cent / 100
    esperado = valor * (100 - d) / 100
    r = cas.verificar(
        [f"{gerador._fmt_rs(valor)} * (1 - {d}%) = {gerador._fmt_rs(esperado)}"],
        gabarito=gerador._fmt_rs(esperado),
    )
    assert r["primeiro_erro"] is None
    assert r["final"] == "confere"
