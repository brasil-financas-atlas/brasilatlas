"""Casos trazidos do protótipo do caderno com caneta (tests/test_cas.py e tests/test_enunciado.py de lá),
no formato deste verificador. Os estados de lá viram os daqui:
given -> inicio, ok -> ok, rounding -> ok com nota de arredondamento, error -> erro,
gained -> aviso, lost -> erro (perdeu_solucoes), unknown -> indeciso ou ilegivel.

As linhas vêm em LaTeX, como a leitura de letra devolve."""

import pytest
import sympy as sp

import cas
from cas import equacao_do_enunciado, verificar

NAO_CONFERIDA = ("indeciso", "ilegivel")


def estados(linhas, **kw):
    return [l["estado"] for l in verificar(linhas, **kw)["linhas"]]


# --- passos de álgebra em LaTeX ------------------------------------------------------

def test_segundo_grau_certo_com_texto_ou():
    assert estados([r"x^2-5x+6=0", r"(x-2)(x-3)=0", r"x=2 \text{ ou } x=3"]) == ["inicio", "ok", "ok"]


def test_erro_de_sinal():
    assert estados([r"2x+3=11", r"2x=14"]) == ["inicio", "erro"]


def test_elevar_ao_quadrado_ganha_solucoes():
    assert estados([r"\sqrt{x+1}=x-1", r"x+1=(x-1)^2"]) == ["inicio", "aviso"]


def test_dividir_por_x_perde_solucoes():
    r = verificar([r"x^2=3x", r"x=3"])
    assert r["linhas"][1]["estado"] == "erro" and r["tipo_erro"] == "perdeu_solucoes"


def test_simplificar_expressao():
    assert estados([r"(a+b)^2", r"a^2+2ab+b^2"]) == ["inicio", "ok"]
    assert estados([r"(a+b)^2", r"a^2+b^2"]) == ["inicio", "erro"]


def test_juros_compostos_com_virgula_em_latex():
    r = verificar([r"M=1000\cdot(1+2\%)^{3}", r"M=1000\cdot 1{,}02^{3}", r"M=1061{,}21"])
    assert [l["estado"] for l in r["linhas"]] == ["inicio", "ok", "ok"]
    assert r["linhas"][2]["nota"] == "arredondamento"


def test_juros_simples_no_lugar_de_compostos():
    assert estados([r"M=1000\cdot(1+0{,}02)^{3}", r"M=1000\cdot(1+3\cdot 0{,}02)"]) == ["inicio", "erro"]


def test_raiz_falsa_na_resposta_final():
    linhas = [r"\sqrt{x+1}=x-1", r"x+1=(x-1)^2", r"x+1=x^2-2x+1", r"x^2-3x=0", r"x(x-3)=0",
              r"x=0 \text{ ou } x=3"]
    r = verificar(linhas)
    assert [l["estado"] for l in r["linhas"]] == ["inicio", "aviso", "ok", "ok", "ok", "erro"]
    assert r["final"] == "raiz_falsa"


def test_continuacao_com_igual():
    assert estados([r"3\cdot(4+5)", r"=3\cdot 9", r"=27"]) == ["inicio", "ok", "ok"]
    assert estados([r"3\cdot(4+5)", r"=12+5"]) == ["inicio", "erro"]


@pytest.mark.parametrize("linhas, esperado", [
    (["1=1", "1=2"], ["ok", "erro"]),  # conta fechada certa abre a resolução como certa
    (["1", "1=2"], ["inicio", "erro"]),
    (["2x+3=11", "2x=8", r"2 \cdot 4 = 8", "x=4"], ["inicio", "ok", "ok", "ok"]),
    (["2x+3=11", "2x=8", r"2\cdot 4=9", "x=4"], ["inicio", "ok", "erro", "ok"]),
])
def test_igualdades_so_com_numeros(linhas, esperado):
    # "2 * 4 = 8" no meio de uma equação é conferida sozinha e não troca a equação das linhas seguintes.
    assert estados(linhas) == esperado


def test_desigualdade_fica_sem_conferencia_com_motivo_em_palavras():
    r = verificar(["2>1", "3>1"])
    assert [l["estado"] for l in r["linhas"]] == ["ilegivel", "ilegivel"]
    assert "desigualdades" in r["linhas"][0]["motivo"]


def test_falha_do_sympy_numa_linha_nao_derruba_a_conferencia(monkeypatch):
    monkeypatch.setattr(cas, "_comparar", lambda *a: 1 / 0)
    assert estados(["x+y=1", "x-y=2"]) == ["inicio", "indeciso"]


@pytest.mark.parametrize("latex, esperado", [
    (r"\ln(x) + C", "C + log(x)"),
    (r"\ln|x| + C", "C + log(Abs(x))"),
    (r"\sin(x) + 1", "sin(x) + 1"),
])
def test_argumento_da_funcao_termina_nos_parenteses_ou_nas_barras(latex, esperado):
    assert str(cas._ler_expressao(latex)) == esperado


# --- integrais, conferidas derivando ---------------------------------------------------

INTEGRAL = [r"\int \frac{1}{1-x^2} = \int \frac{1}{(1-x)(1+x)}", r"= \int \frac{A}{1-x} + \frac{B}{1+x}",
            r"1 = A(1+x) + B(1-x)", r"x=1: 1 = 2A", r"A = \frac{1}{2}", r"B = \frac{1}{2}",
            r"= \frac{1}{2}\int \frac{1}{1-x} + \frac{1}{2}\int \frac{1}{1+x}",
            r"= -\frac{1}{2}\ln|1-x| + \frac{1}{2}\ln|1+x| + C",
            r"= \frac{1}{2}\ln\left|\frac{1+x}{1-x}\right| + C"]


def test_integral_por_fracoes_parciais():
    r = verificar(INTEGRAL)
    st = [l["estado"] for l in r["linhas"]]
    assert st[0] == "ok" and st[6:] == ["ok", "ok", "ok"], r
    assert "erro" not in st and r["primeiro_erro"] is None
    assert st[1] == "indeciso" and "A, B" in r["linhas"][1]["motivo"]  # letras novas: ainda não dá
    assert r["linhas"][6]["continua"] == 2  # continua a linha 2, com A e B substituídos


def test_nenhuma_mensagem_e_texto_do_leitor():
    for l in verificar(INTEGRAL)["linhas"]:
        motivo = l["motivo"] or ""
        assert "CARET" not in motivo and "Unexpected" not in motivo and "Error" not in motivo
        assert l["nota"] is None or " " not in l["nota"]  # nota é código; frase vai em motivo


def test_erro_de_sinal_na_integral():
    r = verificar(INTEGRAL[:7] + [r"= \frac{1}{2}\ln|1-x| + \frac{1}{2}\ln|1+x| + C"])
    assert r["linhas"][7]["estado"] == "erro"
    assert r["primeiro_erro"] == 8


@pytest.mark.parametrize("linha, estado", [
    (r"\int x^2 dx = \frac{x^3}{3} + C", "ok"),
    (r"\int x^2\,dx = \frac{x^3}{2} + C", "erro"),
    (r"\int_0^1 x^2 dx = \frac{1}{3}", "ok"),
    (r"\int_0^1 x^2 dx = \frac{1}{2}", "erro"),
    (r"\int_{0}^{2} 3t^2 \, dt = 8", "ok"),
])
def test_uma_linha_com_integral(linha, estado):
    assert verificar([linha])["linhas"][0]["estado"] == estado


def test_linha_ilegivel_nunca_gera_veredito_nas_seguintes():
    # "= ..." depois de uma linha que não deu para ler não é comparada com uma conta mais antiga
    r = verificar([r"1 = A(1+x) + B(1-x)", r"\lim_{x \to 0} x", r"= 5"])
    assert r["linhas"][1]["estado"] == "ilegivel"
    assert r["linhas"][2]["estado"] in NAO_CONFERIDA
    assert r["primeiro_erro"] is None


def test_resposta_final_sem_veredito_quando_parte_nao_foi_lida():
    r = verificar([r"\sqrt{x+1}=x-1", r"\lim_{x \to 1} x", r"x=0 \text{ ou } x=3"])
    assert r["final"] != "raiz_falsa" and r["primeiro_erro"] is None


# --- linha 1 contra a equação do enunciado ---------------------------------------------------

@pytest.mark.parametrize("texto, eq", [
    ("Resolva 2x + 3 = 11", "2x + 3 = 11"),
    ("Resolva x^2 - 5x + 6 = 0.", "x^2 - 5x + 6 = 0"),
    (r"Resolva em R: \sqrt{x+1} = x - 1", r"\sqrt{x+1} = x - 1"),
    ("Resolva: 5x - 2 = 3x + 8.", "5x - 2 = 3x + 8"),
    ("Resolva: x² - 5x + 6 = 0.", "x² - 5x + 6 = 0"),
    ("Resolva: raiz quadrada de (x + 2) = x.", None),  # a conta começa em palavras
    ("Uma aplicação de R$ 1.000 rende 2% ao mês. Quanto terá após 3 meses?", None),
    ("x + y = 3 e x - y = 1", None),  # sistema: não há uma equação só para copiar
    ("", None),
])
def test_equacao_do_enunciado(texto, eq):
    assert equacao_do_enunciado(texto) == eq


def test_copia_errada_do_enunciado_e_o_primeiro_erro():
    r = verificar(["2x+3=17", "2x=14", "x=7"], enunciado="Resolva 2x + 3 = 11")
    assert r["primeiro_erro"] == 1
    assert "enunciado" in r["linhas"][0]["motivo"]
    assert r["linhas"][1]["estado"] == "ok"
    assert verificar(["2x+3=17", "2x=14", "x=7"])["primeiro_erro"] is None  # sem enunciado, nada a comparar


def test_copia_certa_ou_primeira_linha_ja_reescrita():
    r = verificar(["2x+3=11", "2x=8", "x=4"], enunciado="Resolva 2x + 3 = 11")
    assert [l["estado"] for l in r["linhas"]] == ["inicio", "ok", "ok"]
    assert r["linhas"][0]["nota"] == "confere_enunciado"
    assert verificar(["2x=8", "x=4"], enunciado="Resolva 2x + 3 = 11")["linhas"][0]["estado"] == "inicio"


def test_dados_de_outras_letras_nao_sao_comparados():
    r = verificar(["d=vt", "d=20t"], enunciado="Se v = 20 m/s, ache d.")
    assert r["linhas"][0]["estado"] == "inicio"


@pytest.mark.parametrize("enunciado, linhas, gabarito", [
    ("Resolva: 5x - 2 = 3x + 8.", ["5x - 2 = 3x + 8", "2x = 10", "x = 5"], "x = 5"),
    ("Resolva: raiz quadrada de (x + 2) = x.", ["\\sqrt{x + 2} = x", "x + 2 = x^2", "x^2 - x - 2 = 0",
                                                 "x = 2 ou x = -1", "x = 2"], "x = 2"),
    ("Resolva: x² - 5x + 6 = 0.", ["x^2 - 5x + 6 = 0", "(x - 2)(x - 3) = 0", "x = 2 ou x = 3"], "x = 2 ou x = 3"),
    ("Quanto R$ 2.000 viram depois de 2 anos aplicados a juros compostos de 10% ao ano?",
     ["M = 2000(1 + 10%)^2", "= 2000 * 1,21", "= 2420"], "R$ 2.420,00"),
])
def test_problemas_de_exemplo_com_o_enunciado(enunciado, linhas, gabarito):
    r = verificar(linhas, gabarito=gabarito, enunciado=enunciado)
    assert r["primeiro_erro"] is None, r
    assert r["final"] == "confere", r


def test_modulo_de_fracao_com_left_right():
    x = sp.Symbol("x")
    lido = cas._ler_expressao(r"\frac{1}{2}\ln\left|\frac{1+x}{1-x}\right|")
    assert sp.simplify(lido - sp.log(sp.Abs((1 + x) / (1 - x))) / 2) == 0


def test_integral_definida_vale_o_numero():
    assert cas._iguais(cas._ler_expressao(r"\int_0^1 x^2 dx"), sp.Rational(1, 3))[0] is True
