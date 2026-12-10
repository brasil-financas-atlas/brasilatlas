"""Testes do verificador simbólico. Rodar com: python -m pytest src/caderno/cas"""

import json
from pathlib import Path
import re

import pytest

from cas import ErroLeitura, normalizar, verificar


def estados(res):
    return [l["estado"] for l in res["linhas"]]


# --- leitura -----------------------------------------------------------------

@pytest.mark.parametrize(
    "entrada, esperado",
    [
        ("1,1", "1.1"),
        ("1.000,50", "1000.50"),
        ("R$ 2.500", "2500"),
        ("10%", "(10/100)"),
        ("12,5\\%", "(12.5/100)"),
        ("\\frac{7-3}{2}", "((7-3)/(2))"),
        ("2 \\cdot 3", "2 * 3"),
        ("x^2", "x**2"),
    ],
)
def test_normalizar(entrada, esperado):
    assert normalizar(entrada) == esperado


def test_comando_latex_desconhecido_vira_ilegivel():
    with pytest.raises(ErroLeitura):
        normalizar("\\lim_{x \\to 0} x")


# --- passos de álgebra ---------------------------------------------------------

def test_equacao_linear_certa():
    r = verificar(["2x + 3 = 7", "2x = 4", "x = 2"])
    assert estados(r) == ["inicio", "ok", "ok"]
    assert r["primeiro_erro"] is None
    assert r["final"] == "sem_gabarito"


def test_erro_de_sinal_ao_passar_para_o_outro_lado():
    r = verificar(["2x + 3 = 7", "2x = 7 + 3", "x = 5"])
    assert r["primeiro_erro"] == 2
    assert r["linhas"][1]["estado"] == "erro"


def test_passar_para_o_outro_lado_sem_trocar_o_sinal():
    r = verificar(["2x + 3 = 7", "2x = 7 + 3"])
    assert r["tipo_erro"] == "sinal"
    r = verificar(["5x - 2 = 3x + 8", "5x + 3x = 8 + 2"])
    assert r["tipo_erro"] == "sinal"


def test_passo_errado_que_nao_e_sinal_vira_algebra():
    r = verificar(["2(x + 3) = 10", "2x + 3 = 10"])
    assert r["tipo_erro"] == "algebra"


def test_continuacao_depois_de_variavel_igual_a_conta():
    r = verificar(["M = 2000(1 + 0,1)^2", "= 2000 * 1,21", "= 2420"], gabarito="R$ 2.420,00")
    assert estados(r) == ["inicio", "ok", "ok"]
    assert r["final"] == "confere"
    r = verificar(["M = 2000(1 + 0,1)^2", "= 2000 * 1,21", "= 2240"])
    assert r["primeiro_erro"] == 3


def test_aponta_o_primeiro_erro_e_nao_o_ultimo():
    r = verificar(["3x - 5 = 10", "3x = 5", "x = 5/3"])
    assert r["primeiro_erro"] == 2


def test_sinal_trocado_na_resposta():
    r = verificar(["x + 4 = 1", "x = 3"])
    assert r["primeiro_erro"] == 2
    assert r["tipo_erro"] == "sinal"


def test_dividir_por_x_perde_solucao():
    r = verificar(["x^2 = 2x", "x = 2"])
    assert r["linhas"][1]["estado"] == "erro"
    assert r["tipo_erro"] == "perdeu_solucoes"


def test_elevar_ao_quadrado_e_so_aviso_mas_raiz_falsa_no_final_e_erro():
    # sqrt(x+2) = x  -> x + 2 = x^2 (ganha x = -1) -> resposta com as duas raízes
    r = verificar(["\\sqrt{x+2} = x", "x + 2 = x^2", "x = 2 ou x = -1"])
    assert r["linhas"][1]["estado"] == "aviso"
    assert r["linhas"][1]["tipo"] == "ganhou_solucoes"
    assert r["linhas"][2]["estado"] == "erro"
    assert r["linhas"][2]["tipo"] == "raiz_falsa"
    assert r["final"] == "raiz_falsa"


def test_elevar_ao_quadrado_e_descartar_a_raiz_falsa_esta_certo():
    r = verificar(["\\sqrt{x+2} = x", "x + 2 = x^2", "x = 2"])
    assert r["primeiro_erro"] is None


def test_mais_ou_menos():
    r = verificar(["x^2 = 9", "x = \\pm 3"])
    assert estados(r) == ["inicio", "ok"]


def test_esquecer_a_raiz_negativa():
    r = verificar(["x^2 = 9", "x = 3"])
    assert r["linhas"][1]["estado"] == "erro"
    assert r["tipo_erro"] == "perdeu_solucoes"


def test_distributiva_errada():
    r = verificar(["2(x + 3) = 10", "2x + 3 = 10"])
    assert r["primeiro_erro"] == 2


def test_fracao_em_latex():
    r = verificar(["2x + 3 = 7", "x = \\frac{7-3}{2}"])
    assert estados(r) == ["inicio", "ok"]


# --- contas com dinheiro ---------------------------------------------------------

def test_juros_compostos_com_virgula_e_gabarito():
    r = verificar(["M = 2000(1,1)^2", "M = 2000 \\cdot 1,21", "M = 2420"], gabarito="R$ 2.420,00")
    assert r["primeiro_erro"] is None
    assert r["final"] == "confere"


def test_corrente_de_igualdades_na_mesma_linha():
    r = verificar(["M = 2000(1,1)^2 = 2000 \\cdot 1,21 = 2420"], gabarito="R$ 2.420")
    assert r["primeiro_erro"] is None
    assert r["final"] == "confere"


def test_conta_errada_dentro_da_linha():
    r = verificar(["M = 2000(1,1)^2 = 2000 \\cdot 1,21 = 2240"])
    assert r["primeiro_erro"] == 1
    assert r["linhas"][0]["tipo"] == "conta"


def test_arredondar_cedo_dentro_da_linha():
    r = verificar(["M = 2000(1,1)^2 = 2000 \\cdot 1,2 = 2400"])
    assert r["primeiro_erro"] == 1
    assert r["linhas"][0]["tipo"] == "arredondamento"


def test_continuacao_com_igual_no_comeco():
    r = verificar(["1000 \\cdot 1,01^{24}", "= 1269,73"], gabarito="R$ 1.269,73")
    assert estados(r) == ["inicio", "ok"]
    assert r["linhas"][1]["nota"] == "arredondamento"
    assert r["final"] == "confere"


def test_arredondar_centavos_e_aceito_mas_arredondar_cedo_demais_nao():
    assert verificar(["1000 \\cdot 1,01^{24}", "= 1269,73"])["primeiro_erro"] is None
    r = verificar(["1000 \\cdot 1,01^{24}", "= 1270"])
    assert r["primeiro_erro"] == 2
    assert r["tipo_erro"] == "arredondamento"


def test_desconto_sucessivo_somado_em_vez_de_composto():
    certo = verificar(["250 \\cdot 0,90 \\cdot 0,95", "= 213,75"], gabarito="R$ 213,75")
    assert certo["final"] == "confere"
    errado = verificar(["250 \\cdot (1 - 15\\%)", "= 212,50"], gabarito="R$ 213,75")
    assert errado["primeiro_erro"] is None  # a conta está certa...
    assert errado["final"] == "nao_confere"  # ...mas a montagem não bate com o gabarito


def test_porcentagem_trocada_por_cem():
    r = verificar(["0,05 \\cdot 300", "= 1500"])
    assert r["tipo_erro"] == "porcentagem"


def test_virgula_no_lugar_errado():
    r = verificar(["2,5 \\cdot 4", "= 100"])
    assert r["tipo_erro"] == "virgula"


def test_porcentagem_no_gabarito():
    r = verificar(["(1,12 / 1,04) - 1", "= 0,0769"], gabarito="7,69% ao ano")
    assert r["final"] == "confere"


def test_letras_que_o_sympy_usaria_como_constantes_viram_variaveis():
    # E, S, N, I e O não podem virar constante, função ou unidade imaginária.
    r = verificar(["S = 2E + I", "S - 2E = I"])
    assert estados(r) == ["inicio", "ok"]


def test_formula_com_varias_letras_reescrita():
    r = verificar(["M = C(1 + i)^n", "C = M/(1 + i)^n"])
    assert estados(r) == ["inicio", "ok"]


def test_substituir_dados_nao_e_marcado_como_erro():
    r = verificar(["M = C(1 + i)^n", "M = 2000(1 + 0,1)^2", "M = 2420"])
    assert r["linhas"][1]["estado"] == "indeciso"
    assert r["primeiro_erro"] is None


# --- casos de borda ---------------------------------------------------------------

def test_linha_ilegivel_nao_derruba_as_outras():
    r = verificar(["2x + 3 = 7", "2x = )(", "x = 2"])
    assert r["linhas"][1]["estado"] == "ilegivel"
    assert r["linhas"][2]["estado"] == "inicio"  # sem linha anterior entendida, recomeça


def test_linha_vazia_e_ignorada():
    r = verificar(["2x + 3 = 7", "", "x = 2"])
    assert estados(r) == ["inicio", "vazia", "ok"]


def test_gera_latex_para_mostrar():
    r = verificar(["M = 2000(1,1)^2"])
    assert "2000" in r["linhas"][0]["latex"]
    assert "{,}" in r["linhas"][0]["latex"]


# --- problemas de exemplo do aplicativo (src/problemas.ts) ---------------------------

@pytest.mark.parametrize(
    "linhas, gabarito",
    [
        (["M = 2000(1 + 10%)^2", "= 2000 * 1,21", "= 2420"], "R$ 2.420,00"),
        (["M = 1000 * 1,01^24", "= 1269,73"], "R$ 1.269,73"),
        (["250 * 0,90", "= 225", "225 * 0,95", "= 213,75"], "R$ 213,75"),
        (["1,12 / 1,04 - 1", "= 0,0769"], "7,69%"),
        (["5x - 2 = 3x + 8", "2x = 10", "x = 5"], "x = 5"),
        (["\\sqrt{x + 2} = x", "x + 2 = x^2", "x^2 - x - 2 = 0", "x = 2 ou x = -1", "x = 2"], "x = 2"),
        (["x^2 - 5x + 6 = 0", "(x - 2)(x - 3) = 0", "x = 2 ou x = 3"], "x = 2 ou x = 3"),
        (["1,1^n = 2", "n = log(2) / log(1,1)", "n = 7,27"], "7,27"),
        (["1,01^12 - 1", "= 0,1268"], "12,68%"),
        (["P = 1200 * 0,02 / (1 - 1,02^(-6))", "P = 214,23"], "R$ 214,23"),
        (["1,05 * 1,06 = 1,113", "1,113 - 1 = 0,113"], "11,3%"),
        (["5000 * 1,08^3 = 6298,56", "5000 * (1 + 0,08 * 3) = 6200", "6298,56 - 6200 = 98,56"], "R$ 98,56"),
        (["10 * 276 = 2760", "2760 - 2400 = 360"], "R$ 360,00"),
        (["D = 800 * 1,14^3", "D = 1185,24"], "R$ 1.185,24"),
    ],
)
def test_resolucoes_certas_dos_problemas_de_exemplo(linhas, gabarito):
    r = verificar(linhas, gabarito=gabarito)
    assert r["primeiro_erro"] is None, r
    assert r["final"] == "confere", r


def test_conta_nova_que_parte_do_resultado_de_cima():
    r = verificar(["250 * 0,90", "= 225", "225 * 0,95", "= 213,75"])
    assert r["linhas"][2]["estado"] == "inicio"
    assert r["linhas"][2]["nota"] == "nova_conta"


def test_simplificacao_errada_sem_usar_o_resultado_continua_erro():
    r = verificar(["2 * 3 + 4", "2 * 8"])
    assert r["primeiro_erro"] == 2


def test_numero_com_tres_casas_decimais_nao_vira_milhar():
    # "1,113" é um vírgula cento e treze; não pode ser lido como 1113 na segunda leitura.
    r = verificar(["1,05 * 1,06 = 1,113", "1,113 - 1 = 0,113"])
    assert r["primeiro_erro"] is None, r
    assert estados(r)[1] != "ilegivel"


def test_duas_solucoes_comparadas_com_o_gabarito():
    assert verificar(["x^2 - 5x + 6 = 0", "x = 3 ou x = 2"], gabarito="x = 2 ou x = 3")["final"] == "confere"
    assert verificar(["x^2 - 5x + 6 = 0", "x = 2"], gabarito="x = 2 ou x = 3")["final"] == "faltou_solucao"


def test_duas_contas_completas_seguidas_sao_contas_novas():
    r = verificar(["5000 * 1,08^3 = 6298,56", "5000 * (1 + 0,08 * 3) = 6200", "6298,56 - 6200 = 98,56"])
    assert r["primeiro_erro"] is None, r
    # conta nova e certa por dentro: aparece como certa, com a nota de conta nova
    assert estados(r)[1] == "ok" and r["linhas"][1]["nota"] == "nova_conta"


def test_reescrever_errado_continua_sendo_erro():
    # A linha de cima não terminou num resultado: a de baixo é um passo dela, e está errado.
    r = verificar(["2000 * 1,1^2", "2000 * 1,2 = 2400"])
    assert r["primeiro_erro"] == 2, r
    # Resultado escrito à parte, começando com "=": também é passo, e está errado.
    r = verificar(["2000 * 1,1^2 = 2420", "= 2400"])
    assert r["primeiro_erro"] == 2, r


def test_juros_simples_no_lugar_de_compostos_nao_confere():
    # Somar 14% três vezes (juros simples) dá 1136, não 1185,24.
    assert verificar(["800 * (1 + 0,14 * 3)", "= 1136"], gabarito="R$ 1.185,24")["final"] == "nao_confere"


def test_parcela_dividida_sem_juros_nao_confere():
    assert verificar(["P = 1200 / 6", "P = 200"], gabarito="R$ 214,23")["final"] == "nao_confere"


def test_latex_mostra_o_vezes_entre_dois_numeros():
    latex = verificar(["5000 * 1,08^3 = 6298,56"])["linhas"][0]["latex"]
    assert "5000 \\cdot" in latex, latex
    assert verificar(["2x + 3 = 7"])["linhas"][0]["latex"].startswith("2 x"), "não muda letra junto de número"


# ---------------------------------------------------------------- problemas com palavras (porcentagem, dinheiro)

DESCONTO = "Um produto de R$ 250 teve um desconto de 10% e, depois, mais um desconto de 5% sobre o novo preço. Qual o preço final?"


@pytest.mark.parametrize("linhas", [
    ["250 - 10% de 250 = 225", "225 - 5% de 225 = 213,75", "R$ 213,75"],
    ["250 * 0,9 = 225", "225 * 0,95 = 213,75", "R$ 213,75"],
    ["10% de 250 = 25", "250 - 25 = 225", "5% de 225 = 11,25", "225 - 11,25 = 213,75", "preço final = R$ 213,75"],
    ["10% do preço: 10% de 250 = 25", "250 - 25 = 225", "5% sobre 225 = 11,25", "225 - 11,25 = 213,75", "Resposta: 213,75"],
])
def test_desconto_sucessivo_resolvido_de_varios_jeitos(linhas):
    r = verificar(linhas, "R$ 213,75", DESCONTO)
    assert r["final"] == "confere", r
    assert r["primeiro_erro"] is None, r
    assert all(e == "ok" for e in estados(r)), r


def test_porcentagem_de_um_valor_e_multiplicacao():
    assert normalizar("10% de 250") == normalizar("10% * 250")
    assert normalizar("5% sobre 225") == normalizar("5% * 225")


def test_rotulo_em_palavras_sai_mas_variavel_fica():
    assert normalizar("preço final = R$ 213,75") == normalizar("213,75")
    assert normalizar("R: 213,75") == normalizar("213,75")
    assert normalizar("x = 5") != normalizar("5")
    assert normalizar("sen x = 1") != normalizar("1")


def test_conta_errada_no_desconto_e_apontada():
    r = verificar(["250 - 10% de 250 = 225", "225 - 5% de 225 = 212,50", "Resposta: R$ 212,50"], "R$ 213,75", DESCONTO)
    assert r["primeiro_erro"] == 2, r
    assert r["final"] == "nao_confere"


def test_desconto_somado_nao_confere_com_o_gabarito():
    # 10% + 5% = 15% de uma vez: cada conta está certa, mas a resposta não é a do problema.
    r = verificar(["250 - 15% de 250 = 212,50", "R: 212,50"], "R$ 213,75", DESCONTO)
    assert r["final"] == "nao_confere"


def test_numero_gigante_nunca_da_confere():
    r = verificar(["x = 10^999999"], gabarito="42")
    assert r["linhas"][0]["estado"] == "indeciso"
    assert r["final"] == "sem_valor"


@pytest.mark.parametrize("prefixo", ["Logo,", "Então,", "Portanto", "Assim,", "Daí"])
def test_conectivos_no_comeco_da_linha_saem(prefixo):
    r = verificar(["200 * (1 - 10%) = 180,00", f"{prefixo} R$ 180,00"], gabarito="R$ 180,00")
    assert r["primeiro_erro"] is None
    assert r["final"] == "confere"
    r_err = verificar(["200 * (1 - 10%) = 180,00", f"{prefixo} R$ 190,00"], gabarito="R$ 180,00")
    assert r_err["primeiro_erro"] == 2
    assert r_err["final"] == "nao_confere"


def test_ultima_linha_ilegivel_nunca_recua_para_dar_confere():
    r = verificar(["200 * (1 - 10%) = 180,00", "??? resposta ???"], gabarito="R$ 180,00")
    assert r["linhas"][1]["estado"] == "ilegivel"
    assert r["final"] == "sem_valor"


def test_juros_simples_troca_de_variavel_j_para_m():
    r = verificar(
        ["J = 5000 * 5% * 2", "= 500,00", "M = 5000 + 500,00", "= 5.500,00"],
        gabarito="R$ 5.500,00",
    )
    assert estados(r) == ["inicio", "ok", "inicio", "ok"]
    assert r["linhas"][2]["nota"] == "nova_conta"
    assert r["primeiro_erro"] is None
    assert r["final"] == "confere"


def test_juros_compostos_arredondamento_quatro_casas_e_erro_com_menos():
    r = verificar(
        ["M = 5000 * (1 + 0,05)^3", "= 5000 * 1,1576", "= 5.788,12"],
        gabarito="R$ 5.788,12",
    )
    assert r["primeiro_erro"] is None
    assert r["final"] == "confere"
    # Com menos casas (1,15 em vez de 1,1576), continua erro de arredondamento.
    r_err = verificar(["M = 5000 * (1 + 0,05)^3", "= 5000 * 1,15"], gabarito="R$ 5.788,12")
    assert r_err["primeiro_erro"] == 2
    assert r_err["tipo_erro"] == "arredondamento"


def test_arredondamento_intermediario_rejeita_para_cima_errado_e_aceita_truncado():
    # 1,05^3 = 1,157625 -> arredondado ou truncado em 4 casas dá 1,1576; 1,1577 é erro.
    r_err = verificar(["5000 * 1,05^3", "= 5000 * 1,1577"])
    assert r_err["linhas"][1]["estado"] == "erro"
    assert r_err["tipo_erro"] == "arredondamento"
    r_ok = verificar(["5000 * 1,05^3", "= 5000 * 1,1576"])
    assert r_ok["linhas"][1]["estado"] == "ok"
    assert r_ok["primeiro_erro"] is None

    # 1,04^4 = 1,16985856 -> arredondado dá 1,1699 (ok), truncado dá 1,1698 (ok), 1,1700 é erro.
    r_arr = verificar(["5000 * 1,04^4", "= 5000 * 1,1699"])
    assert r_arr["linhas"][1]["estado"] == "ok"
    r_trunc = verificar(["5000 * 1,04^4", "= 5000 * 1,1698"])
    assert r_trunc["linhas"][1]["estado"] == "ok"
    r_alto = verificar(["5000 * 1,04^4", "= 5000 * 1,1700"])
    assert r_alto["linhas"][1]["estado"] == "erro"
    assert r_alto["tipo_erro"] == "arredondamento"
    r_baixo = verificar(["5000 * 1,04^4", "= 5000 * 1,1697"])
    assert r_baixo["linhas"][1]["estado"] == "erro"
    assert r_baixo["tipo_erro"] == "arredondamento"


def test_arredondamento_intermediario_variavel_repetida_subtracao_e_propagacao():
    # Variável repetida (M = ...) com 4 casas e linha seguinte partindo do valor escrito
    r_4casas = verificar(
        ["M = 1000 * (1 + 1%)^24", "M = 1000 * 1,2697", "M = R$ 1.269,70"],
        gabarito="R$ 1.269,73",
    )
    assert r_4casas["primeiro_erro"] is None, r_4casas
    assert estados(r_4casas) == ["inicio", "ok", "aviso"], r_4casas
    assert r_4casas["linhas"][2]["motivo"] == (
        "Certo pelo caminho que você fez. Com mais casas no meio da conta, o valor exato é R$ 1.269,73."
    ), r_4casas
    assert r_4casas["final"] == "confere", r_4casas

    # Continuação com "=" e 4 casas partindo do valor escrito (sem virar raiz_falsa)
    r_eq4 = verificar(
        ["M = 1000 * (1 + 1%)^24", "= 1000 * 1,2697", "= 1269,70"],
        gabarito="R$ 1.269,73",
    )
    assert r_eq4["primeiro_erro"] is None, r_eq4
    assert r_eq4["final"] == "confere", r_eq4

    # Erro aritmético na linha final depois do arredondamento continua erro
    r_err_final = verificar(
        ["M = 1000 * (1 + 1%)^24", "M = 1000 * 1,2697", "M = R$ 1.269,71"],
        gabarito="R$ 1.269,73",
    )
    assert r_err_final["primeiro_erro"] == 3, r_err_final

    # Antes de "- 1" em taxa: certo (1,0769) e errado (1,0770)
    r_taxa_err = verificar(["r = 1,12 / 1,04 - 1", "r = 1,0770 - 1"])
    assert r_taxa_err["primeiro_erro"] == 2, r_taxa_err
    assert r_taxa_err["tipo_erro"] == "arredondamento", r_taxa_err

    # Truncamento em taxa (1,05^12 = 1,795856... -> 1,7958 -> 79,58% para gabarito 79,59%)
    r_taxa_trunc = verificar(
        ["(1 + 5%)^12 - 1", "= 1,7958 - 1", "= 0,7958", "= 79,58%"],
        gabarito="79,59%",
    )
    assert r_taxa_trunc["primeiro_erro"] is None, r_taxa_trunc
    assert r_taxa_trunc["final"] == "confere", r_taxa_trunc

    # Price com 4 casas (0,8880) propagando para 214,29 e rejeitando 0,8881
    r_price4 = verificar(
        [
            "PMT = 1200 * 2% / (1 - (1 + 2%)^(-6))",
            "PMT = 24 / (1 - 0,8880)",
            "PMT = 24 / 0,112",
            "PMT = R$ 214,29",
        ],
        gabarito="R$ 214,23",
    )
    assert r_price4["primeiro_erro"] is None, r_price4
    assert r_price4["final"] == "confere", r_price4

    r_price_err = verificar(
        ["PMT = 1200 * 2% / (1 - (1 + 2%)^(-6))", "PMT = 24 / (1 - 0,8881)"],
        gabarito="R$ 214,23",
    )
    assert r_price_err["primeiro_erro"] == 2, r_price_err

    # Rotativo: tanto partindo do escrito (1.185,23) quanto do exato na calculadora (1.185,24) passam; 1.185,25 e 1,4816 erram
    r_rot_esc = verificar(
        ["M = 800 * (1 + 14%)^3", "M = 800 * 1,48154", "M = R$ 1.185,23"],
        gabarito="R$ 1.185,24",
    )
    assert r_rot_esc["primeiro_erro"] is None, r_rot_esc
    assert r_rot_esc["final"] == "confere", r_rot_esc

    r_rot_err3 = verificar(
        ["M = 800 * (1 + 14%)^3", "M = 800 * 1,48154", "M = R$ 1.185,25"],
        gabarito="R$ 1.185,24",
    )
    assert r_rot_err3["primeiro_erro"] == 3, r_rot_err3

    r_rot_err2 = verificar(
        ["M = 800 * (1 + 14%)^3", "M = 800 * 1,4816"],
        gabarito="R$ 1.185,24",
    )
    assert r_rot_err2["primeiro_erro"] == 2, r_rot_err2

    # Tarefa 03 com propagação do valor escrito (5000 * 1,1576 = 5.788,00)
    r_03_esc = verificar(
        ["M = 5000 * (1 + 0,05)^3", "M = 5000 * 1,1576", "M = 5.788,00"],
        gabarito="R$ 5.788,12",
    )
    assert r_03_esc["primeiro_erro"] is None, r_03_esc
    assert r_03_esc["final"] == "confere", r_03_esc

    # Corrente na mesma linha com arredondamento intermediário de 5 casas
    r_corrente = verificar(
        ["M = 1000 * 1,01^24 = 1000 * 1,26973 = 1269,73"],
        gabarito="R$ 1.269,73",
    )
    assert r_corrente["primeiro_erro"] is None, r_corrente
    assert r_corrente["final"] == "confere", r_corrente

    # Dois fatores arredondados em 4 casas na mesma linha
    r_logs = verificar(
        ["1,1^n = 2", "n = log(2) / log(1,1)", "n = 0,3010 / 0,0414", "n = 7,27"],
        gabarito="7,27",
    )
    assert r_logs["primeiro_erro"] is None, r_logs
    assert r_logs["final"] == "confere", r_logs


# --- correções da auditoria 06 --------------------------------------------------

@pytest.mark.parametrize(
    "linha, tipo_esperado",
    [
        ("2 + 3 * 4 = 5 * 4 = 20", "conta"),
        ("2000 * 1,1^2 = 2000 * 1,2 = 2400", "arredondamento"),
        ("10% de 250 = 10 * 250 = 2500", "porcentagem"),
        ("Delta = (-5)^2 - 4*1*6 = 25 + 24 = 49", "conta"),
    ],
)
def test_corrente_numerica_sem_variavel_confere_primeira_igualdade(linha, tipo_esperado):
    r = verificar([linha])
    assert r["primeiro_erro"] == 1, r
    assert r["linhas"][0]["estado"] == "erro", r
    assert r["linhas"][0]["tipo"] == tipo_esperado, r
    # Corrente certa sem variável continua ok
    r_ok = verificar(["2 + 3 * 4 = 2 + 12 = 14"])
    assert r_ok["primeiro_erro"] is None, r_ok
    assert r_ok["linhas"][0]["estado"] == "ok", r_ok


def test_equacao_sem_solucao_nao_e_conta_certa_e_identidade_nao_e_erro():
    # Contradição sozinha não pode virar "conta certa" (ok)
    for eq in ("x = x + 1", "2x + 1 = 2x + 5"):
        r = verificar([eq])
        assert r["linhas"][0]["estado"] != "ok", r
        assert r["linhas"][0]["nota"] != "conta_certa", r

    # Contradição vinda de uma equação com solução é erro
    r_err = verificar(["2x + 1 = 5", "x = x + 1"])
    assert r_err["primeiro_erro"] == 2, r_err
    assert r_err["linhas"][1]["estado"] == "erro", r_err

    r_err2 = verificar(["2x + 1 = 5", "2x + 1 = 2x + 5"])
    assert r_err2["primeiro_erro"] == 2, r_err2
    assert r_err2["linhas"][1]["estado"] == "erro", r_err2

    # Identidade (toda solução) não pode ser erro
    r_id = verificar(["2x + 1 = 2x + 1"])
    assert r_id["primeiro_erro"] is None, r_id
    assert r_id["linhas"][0]["estado"] != "erro", r_id

    r_id2 = verificar(["2(x + 1) = 2x + 2", "2x + 2 = 2x + 2"])
    assert r_id2["primeiro_erro"] is None, r_id2
    assert estados(r_id2) == ["inicio", "ok"], r_id2

    # Expressões com mesma parte literal e constante diferente são erro (não indeciso)
    r_expr = verificar(["2x + 1", "2x + 5"])
    assert r_expr["primeiro_erro"] == 2, r_expr


def test_tolerancia_centavos_nao_vale_para_taxas_nem_menores_que_um():
    # Erros conceituais clássicos dos problemas de exemplo não podem dar confere
    r_juros_reais = verificar(["12% - 4% = 8%"], gabarito="7,69%")
    assert r_juros_reais["primeiro_erro"] is None, r_juros_reais
    assert r_juros_reais["final"] == "nao_confere", r_juros_reais

    r_inflacao = verificar(["5% + 6% = 11%"], gabarito="11,3%")
    assert r_inflacao["primeiro_erro"] is None, r_inflacao
    assert r_inflacao["final"] == "nao_confere", r_inflacao

    # Igualdades falsas em taxas ou números < 1 são erro
    r_pct = verificar(["2% = 2,5%"])
    assert r_pct["primeiro_erro"] == 1, r_pct
    assert r_pct["linhas"][0]["estado"] == "erro", r_pct

    r_pct_inv = verificar(["2,5% = 2%"])
    assert r_pct_inv["primeiro_erro"] == 1, r_pct_inv

    r_pct_grande = verificar(["120% = 120,4%"])
    assert r_pct_grande["primeiro_erro"] == 1, r_pct_grande

    r_frac = verificar(["1/200 = 0"])
    assert r_frac["primeiro_erro"] == 1, r_frac

    r_eq = verificar(["250x = 0", "x = 0,004"], gabarito="0")
    assert r_eq["primeiro_erro"] == 2, r_eq
    assert r_eq["final"] != "confere", r_eq

    # Arredondamento / truncamento legítimo nas casas escritas continua aceito
    r_arr = verificar(["(1,12 / 1,04) - 1", "= 7,69%"], gabarito="7,69%")
    assert r_arr["primeiro_erro"] is None, r_arr
    assert r_arr["final"] == "confere", r_arr

    r_trunc = verificar(["1,01^12 - 1", "= 12,68%"], gabarito="12,68%")
    assert r_trunc["primeiro_erro"] is None, r_trunc
    assert r_trunc["final"] == "confere", r_trunc

    # Arredondamento errado na última casa é rejeitado
    r_err_casa = verificar(["(1,12 / 1,04) - 1", "= 7,70%"], gabarito="7,69%")
    assert r_err_casa["primeiro_erro"] == 2, r_err_casa
    assert r_err_casa["final"] == "nao_confere", r_err_casa


def test_log_base_10_e_ln_natural_e_juros_dobrar():
    assert verificar(["log(100) = 2"])["linhas"][0]["estado"] == "ok"
    assert verificar(["log(2) = 0,301"])["linhas"][0]["estado"] == "ok"
    assert verificar(["log(1,1) = 0,0414"])["linhas"][0]["estado"] == "ok"
    assert verificar(["ln(2) = 0,693"])["linhas"][0]["estado"] == "ok"
    # log(2) não é ln(2)
    assert verificar(["log(2) = 0,693"])["primeiro_erro"] == 1

    # Problema juros-dobrar completo com contas ao lado em base 10
    r = verificar(
        [
            "1,1^n = 2",
            "n = log(2) / log(1,1)",
            "log(2) = 0,301",
            "log(1,1) = 0,0414",
            "n = 0,301 / 0,0414",
            "n = 7,27",
        ],
        gabarito="7,27",
    )
    assert r["primeiro_erro"] is None, r
    assert r["final"] == "confere", r


def test_gabarito_em_fracao_e_lido_como_um_valor_so():
    # Resposta em fração e em decimal equivalente conferem
    r_frac = verificar(["4x = 3", "x = 3/4"], gabarito="3/4")
    assert r_frac["primeiro_erro"] is None, r_frac
    assert r_frac["final"] == "confere", r_frac

    r_latex = verificar(["4x = 3", "x = 0,75"], gabarito=r"\frac{3}{4}")
    assert r_latex["primeiro_erro"] is None, r_latex
    assert r_latex["final"] == "confere", r_latex

    r_neg = verificar(["4x = -3", "x = -3/4"], gabarito=r"-\frac{3}{4}")
    assert r_neg["primeiro_erro"] is None, r_neg
    assert r_neg["final"] == "confere", r_neg

    # Numerador ou denominador sozinho NÃO pode dar confere
    assert verificar(["x = 2"], gabarito="1/2")["final"] == "nao_confere"
    assert verificar(["x = 1"], gabarito="1/2")["final"] == "nao_confere"
    assert verificar(["x = 3"], gabarito=r"\frac{3}{4}")["final"] == "nao_confere"
    assert verificar(["x = 4"], gabarito=r"\frac{3}{4}")["final"] == "nao_confere"


def test_gabarito_varias_solucoes_e_texto_com_varios_numeros():
    # Gabarito com várias soluções exige todas
    r_parcial = verificar(["x = 2"], gabarito="x = 2 ou x = 3")
    assert r_parcial["final"] != "confere", r_parcial
    assert r_parcial["final"] == "faltou_solucao", r_parcial
    assert verificar(["x = 9"], gabarito="x = 2 ou x = 3")["final"] == "nao_confere"
    assert verificar(["x = 2 ou x = 3"], gabarito="x = 2 ou x = 3")["final"] == "confere"

    # Gabarito com texto e R$: usa o valor com R$
    assert verificar(["1 + 1 = 2"], gabarito="R$ 220,00 em 2 parcelas")["final"] == "nao_confere"
    assert verificar(["440 / 2 = 220"], gabarito="R$ 220,00 em 2 parcelas")["final"] == "confere"
    assert verificar(["440 / 2 = 220"], gabarito="2 parcelas de R$ 220,00")["final"] == "confere"
    assert verificar(["1 + 1 = 2"], gabarito="2 parcelas de R$ 220,00")["final"] == "nao_confere"

    # Gabarito sem R$ mas com unidade: usa o primeiro com unidade
    assert verificar(["10 * 2 = 20"], gabarito="20 km em 2 trechos")["final"] == "confere"
    assert verificar(["1 + 1 = 2"], gabarito="20 km em 2 trechos")["final"] == "nao_confere"
    assert verificar(["(1,12 / 1,04) - 1", "= 0,0769"], gabarito="7,69% em 12 meses")["final"] == "confere"
    assert verificar(["6 + 6 = 12"], gabarito="7,69% em 12 meses")["final"] == "nao_confere"

    # Gabarito ambíguo (vários números sem valor principal claro): indeciso, nunca confere
    assert verificar(["1 + 1 = 2"], gabarito="entre 2 e 5")["final"] == "indeciso"
    assert verificar(["50 + 50 = 100"], gabarito="R$ 100,00 de juros e R$ 1.100,00 de montante")["final"] == "indeciso"


def test_ponto_decimal_vs_milhar_nos_dois_sentidos():
    # Ponto decimal com 3 casas não pode virar milhar
    r_zero = verificar(["0.125 + 0.125 = 0.25"], gabarito="0,25")
    assert r_zero["primeiro_erro"] is None, r_zero
    assert r_zero["linhas"][0]["estado"] == "ok", r_zero
    assert r_zero["final"] == "confere", r_zero

    # "1.025 = 1025" sem pista de formato fica ambíguo: indeciso, nunca ok nem erro
    r_amb = verificar(["1.025 = 1025"])
    assert r_amb["primeiro_erro"] is None, r_amb
    assert r_amb["linhas"][0]["estado"] == "indeciso", r_amb

    # Na mesma linha com outro ponto decimal, 1.025 é decimal e a igualdade falsa é erro
    r_falso = verificar(["1.025 + 0.0 = 1025"])
    assert r_falso["primeiro_erro"] == 1, r_falso
    assert r_falso["linhas"][0]["estado"] == "erro", r_falso

    # Errada nos dois sentidos (milhar e decimal) continua erro
    r_err_ambos = verificar(["1.025 = 999"])
    assert r_err_ambos["primeiro_erro"] == 1, r_err_ambos
    assert r_err_ambos["linhas"][0]["estado"] == "erro", r_err_ambos

    # Com enunciado em formato brasileiro, 1.025 é milhar
    r_enunc = verificar(["1.025 = 1025"], enunciado="Um boleto de R$ 1.025 foi pago à vista.")
    assert r_enunc["primeiro_erro"] is None, r_enunc
    assert r_enunc["linhas"][0]["estado"] == "ok", r_enunc

    r_comp = verificar(["1000 * (1.025)^2 = 1050.625"], gabarito="1050,625")
    assert r_comp["primeiro_erro"] is None, r_comp
    assert r_comp["linhas"][0]["estado"] == "ok", r_comp
    assert r_comp["final"] == "confere", r_comp

    # Milhar com padrão 1.000.000, 1.250,50 ou inteiros terminados em 0 (5.000, 2.400, 1.200)
    r_milhao = verificar(["1.000.000 = 1000000"])
    assert r_milhao["primeiro_erro"] is None, r_milhao
    assert r_milhao["linhas"][0]["estado"] == "ok", r_milhao

    r_br = verificar(["1.250,50 + 0,50 = 1.251,00"], gabarito="R$ 1.251,00")
    assert r_br["primeiro_erro"] is None, r_br
    assert r_br["linhas"][0]["estado"] == "ok", r_br
    assert r_br["final"] == "confere", r_br

    r_milhar_int = verificar(["2.760 - 2.400 = 360"], gabarito="R$ 360,00")
    assert r_milhar_int["primeiro_erro"] is None, r_milhar_int
    assert r_milhar_int["linhas"][0]["estado"] == "ok", r_milhar_int
    assert r_milhar_int["final"] == "confere", r_milhar_int

    r_milhar_div = verificar(["1.200 / 6 = 200"], gabarito="200")
    assert r_milhar_div["primeiro_erro"] is None, r_milhar_div
    assert r_milhar_div["linhas"][0]["estado"] == "ok", r_milhar_div
    assert r_milhar_div["final"] == "confere", r_milhar_div

    r_milhar_virg = verificar(
        [
            "5.000 * (1 + 8%)^3 = 6.298,56",
            "5.000 * (1 + 8% * 3) = 6.200,00",
            "6.298,56 - 6.200,00 = R$ 98,56",
        ],
        gabarito="R$ 98,56",
    )
    assert r_milhar_virg["primeiro_erro"] is None, r_milhar_virg
    assert all(e == "ok" for e in estados(r_milhar_virg)), r_milhar_virg
    assert r_milhar_virg["final"] == "confere", r_milhar_virg


def test_porcentagem_de_antes_de_variavel():
    assert normalizar("10% de x") == normalizar("10% * x")
    r_err = verificar(["10% de x = 50", "0,1x = 999", "x = 9990"])
    assert r_err["primeiro_erro"] == 2, r_err
    assert r_err["linhas"][1]["estado"] == "erro", r_err

    r_ok = verificar(["10% de x = 50", "0,1x = 50", "x = 500"], gabarito="500")
    assert r_ok["primeiro_erro"] is None, r_ok
    assert estados(r_ok) == ["inicio", "ok", "ok"], r_ok
    assert r_ok["final"] == "confere", r_ok


@pytest.mark.parametrize(
    "linhas",
    [
        ["x^2 - 5x + 6 = 0", "x = 2 e x = 3"],
        ["x^2 - 5x + 6 = 0", "x = 2, x = 3"],
        ["x^2 - 5x + 6 = 0", r"x = 2 \text{ e } x = 3"],
        ["x^2 - 5x + 6 = 0", "x1 = 2 e x2 = 3"],
        ["x^2 - 5x + 6 = 0", "x_1 = 2, x_2 = 3"],
        ["x^2 - 5x + 6 = 0", "x_{1} = 2, x_{2} = 3"],
        ["x^2 - 5x + 6 = 0", "x1 = 2", "x2 = 3"],
        ["x^2 - 5x + 6 = 0", "x_1 = 2", "x_2 = 3"],
        ["x^2 - 5x + 6 = 0", "x1 = (5 + 1)/2 = 3", "x2 = (5 - 1)/2 = 2"],
    ],
)
def test_lista_de_solucoes_com_e_virgula_e_subscritos(linhas):
    r = verificar(linhas, gabarito="x = 2 ou x = 3")
    assert r["primeiro_erro"] is None, r
    assert all(e in ("inicio", "ok") for e in estados(r)), r
    assert r["final"] == "confere", r


def test_subscritos_detectam_raiz_errada_e_raiz_esquecida():
    r_err = verificar(["x^2 - 5x + 6 = 0", "x1 = 2", "x2 = 5"], gabarito="x = 2 ou x = 3")
    assert r_err["primeiro_erro"] == 3, r_err
    assert r_err["final"] != "confere", r_err

    r_falta = verificar(["x^2 - 5x + 6 = 0", "x1 = 2"], gabarito="x = 2 ou x = 3")
    assert r_falta["final"] == "faltou_solucao", r_falta


def test_conta_nova_com_resultado_negativo_da_linha_anterior():
    r = verificar(["3 - 8", "= -5", "-5 * 2", "= -10"], gabarito="-10")
    assert r["primeiro_erro"] is None, r
    assert estados(r) == ["inicio", "ok", "inicio", "ok"], r
    assert r["linhas"][2]["nota"] == "nova_conta", r
    assert r["final"] == "confere", r

    r_par = verificar(["3 - 8", "= -5", "(-5) * 2", "= -10"], gabarito="-10")
    assert r_par["primeiro_erro"] is None, r_par
    assert r_par["final"] == "confere", r_par

    # Não usar o resultado negativo (sinal trocado) continua sendo erro
    r_err = verificar(["3 - 8", "= -5", "5 * 2", "= 10"])
    assert r_err["primeiro_erro"] == 3, r_err


def test_dois_pontos_como_divisao_e_seta_como_entao():
    # Divisão escolar com dois-pontos
    r_div = verificar(["100 : 4 = 25"], gabarito="25")
    assert r_div["primeiro_erro"] is None, r_div
    assert r_div["linhas"][0]["estado"] == "ok", r_div
    assert r_div["final"] == "confere", r_div

    r_div_err = verificar(["100 : 4 = 20"])
    assert r_div_err["primeiro_erro"] == 1, r_div_err
    assert r_div_err["linhas"][0]["estado"] == "erro", r_div_err

    # Seta => no começo da linha e encadeando passos na mesma linha
    r_seta = verificar(["2x + 3 = 11 => 2x = 8", "=> x = 4"], gabarito="x = 4")
    assert r_seta["primeiro_erro"] is None, r_seta
    assert all(e in ("inicio", "ok") for e in estados(r_seta)), r_seta
    assert r_seta["final"] == "confere", r_seta

    r_seta_err = verificar(["2x + 3 = 11 => 2x = 14"])
    assert r_seta_err["primeiro_erro"] == 1, r_seta_err
    assert r_seta_err["linhas"][0]["estado"] == "erro", r_seta_err
    assert r_seta_err["linhas"][0]["tipo"] == "sinal", r_seta_err

    # Linha malformada com => não pode ser chamada de desigualdade
    r_incompleta = verificar(["2x + 3 = 11 =>"])
    assert r_incompleta["linhas"][0]["estado"] == "ilegivel", r_incompleta
    assert "desigualdades" not in (r_incompleta["linhas"][0]["motivo"] or ""), r_incompleta


def test_pmt_vp_vf_nao_sao_rotulos():
    assert normalizar("PMT = 500") == "PMT = 500"
    assert normalizar("VP = 1000") == "VP = 1000"
    assert normalizar("VF = 6000") == "VF = 6000"

    r = verificar(["PMT = 500", "VF = PMT * 12", "VF = 6000"], gabarito="6000")
    assert r["primeiro_erro"] is None, r
    assert r["linhas"][2]["estado"] == "ok", r
    assert r["final"] == "confere", r

    r_err = verificar(["PMT = 500", "VF = PMT * 12", "VF = 5000"], gabarito="6000")
    assert r_err["primeiro_erro"] == 3, r_err
    assert r_err["final"] == "nao_confere", r_err


def test_notacoes_tarefa_10_porcentagem_calculadora_bhaskara_linha_e_log():
    # 1. Porcentagem de calculadora (250 - 10% = 225), como em demonstracao.ts
    r_calc = verificar(["250 - 10% = 225", "225 - 5% = 213,75"], gabarito="R$ 213,75")
    assert r_calc["primeiro_erro"] is None, r_calc
    assert all(e == "ok" for e in estados(r_calc)), r_calc
    assert r_calc["final"] == "confere", r_calc

    r_soma = verificar(["250 + 10% = 275"], gabarito="R$ 275,00")
    assert r_soma["primeiro_erro"] is None, r_soma
    assert r_soma["final"] == "confere", r_soma

    r_enc = verificar(["250 - 10% - 5% = 213,75"], gabarito="R$ 213,75")
    assert r_enc["primeiro_erro"] is None, r_enc
    assert r_enc["final"] == "confere", r_enc

    r_var = verificar(["P = 250 - 10%", "P = 225"], gabarito="225")
    assert r_var["primeiro_erro"] is None, r_var
    assert r_var["final"] == "confere", r_var

    r_eq_pct = verificar(["x - 10% = 225", "0,9x = 225", "x = 250"], gabarito="250")
    assert r_eq_pct["primeiro_erro"] is None, r_eq_pct
    assert r_eq_pct["final"] == "confere", r_eq_pct

    # Conta errada com porcentagem de calculadora continua erro
    r_calc_err = verificar(["250 - 10% = 225", "225 - 5% = 220"], gabarito="R$ 213,75")
    assert r_calc_err["primeiro_erro"] == 2, r_calc_err

    # 2. Bhaskara com x' e x'' (inclusive Unicode e LaTeX)
    for linhas in (
        ["x² - 5x + 6 = 0", "Delta = (-5)^2 - 4 * 1 * 6 = 1", "x' = (5 + 1) / 2 = 3", "x'' = (5 - 1) / 2 = 2"],
        ["x^2 - 5x + 6 = 0", "x' = 3 e x'' = 2"],
        ["x^2 - 5x + 6 = 0", "x' = 3, x'' = 2"],
        ["x^2 - 5x + 6 = 0", "x′ = 3", "x″ = 2"],
        [r"x^2 - 5x + 6 = 0", r"x^\prime = 3", r"x^{\prime\prime} = 2"],
    ):
        r_bh = verificar(linhas, gabarito="x = 2 ou x = 3")
        assert r_bh["primeiro_erro"] is None, (linhas, r_bh)
        assert all(e in ("inicio", "ok") for e in estados(r_bh)), (linhas, r_bh)
        assert r_bh["final"] == "confere", (linhas, r_bh)

    r_bh_err = verificar(["x^2 - 5x + 6 = 0", "x' = 3", "x'' = 5"], gabarito="x = 2 ou x = 3")
    assert r_bh_err["primeiro_erro"] == 3, r_bh_err
    assert r_bh_err["final"] != "confere", r_bh_err

    r_bh_falta = verificar(["x^2 - 5x + 6 = 0", "x' = 3"], gabarito="x = 2 ou x = 3")
    assert r_bh_falta["final"] == "faltou_solucao", r_bh_falta

    # Derivada f'(x) continua ilegível com motivo de derivadas
    r_deriv = verificar(["f'(x) = 2x"])
    assert r_deriv["linhas"][0]["estado"] == "ilegivel", r_deriv
    assert "derivadas" in (r_deriv["linhas"][0]["motivo"] or ""), r_deriv

    # 3. log e ln sem parênteses
    r_log = verificar(
        ["(1 + 10%)^n = 2", "1,1^n = 2", "n = log 2 / log 1,1", "n = 0,301 / 0,0414", "n = 7,27"],
        gabarito="7,27",
    )
    assert r_log["primeiro_erro"] is None, r_log
    assert all(e in ("inicio", "ok") for e in estados(r_log)), r_log
    assert r_log["final"] == "confere", r_log

    r_log_pot = verificar(
        ["1,1^n = 2", "log 1,1^n = log 2", "n * log 1,1 = log 2", "n = log 2 / log 1,1", "n = 7,27"],
        gabarito="7,27",
    )
    assert r_log_pot["primeiro_erro"] is None, r_log_pot
    assert r_log_pot["final"] == "confere", r_log_pot

    assert verificar(["log 100 = 2"])["linhas"][0]["estado"] == "ok"
    assert verificar(["log 2 = 0,301"])["linhas"][0]["estado"] == "ok"
    assert verificar(["ln 2 = 0,693"])["linhas"][0]["estado"] == "ok"
    assert verificar([r"n = \log 2 / \log 1,1", "n = 7,27"], gabarito="7,27")["final"] == "confere"
    assert verificar(["log 2 = 0,693"])["primeiro_erro"] == 1
    assert verificar(["1,1^n = 2", "n = log 2 - log 1,1", "n = 0,26"])["primeiro_erro"] == 2


def test_aviso_arredondamento_intermediario_que_muda_o_final():
    r_price = verificar(
        [
            "PMT = 1200 * 2% / (1 - (1 + 2%)^(-6))",
            "PMT = 24 / (1 - 0,8880)",
            "PMT = 24 / 0,112",
            "PMT = R$ 214,29",
        ],
        gabarito="R$ 214,23",
    )
    assert r_price["primeiro_erro"] is None, r_price
    assert r_price["final"] == "confere", r_price
    assert estados(r_price) == ["inicio", "ok", "ok", "aviso"], r_price
    assert r_price["linhas"][-1]["tipo"] is None, r_price
    assert r_price["linhas"][-1]["motivo"] == (
        "Certo pelo caminho que você fez. Com mais casas no meio da conta, o valor exato é R$ 214,23."
    ), r_price

    # Taxa com truncamento intermediário que muda o final
    r_taxa = verificar(
        ["(1 + 5%)^12 - 1", "= 1,7958 - 1", "= 0,7958", "= 79,58%"],
        gabarito="79,59%",
    )
    assert r_taxa["primeiro_erro"] is None, r_taxa
    assert r_taxa["final"] == "confere", r_taxa
    assert r_taxa["linhas"][-1]["estado"] == "aviso", r_taxa
    assert r_taxa["linhas"][-1]["tipo"] is None, r_taxa
    assert r_taxa["linhas"][-1]["motivo"] == (
        "Certo pelo caminho que você fez. Com mais casas no meio da conta, o valor exato é 79,59%."
    ), r_taxa

    # Sem aviso quando a diferença entre o final do aluno e o gabarito é zero
    r_zero_corrente = verificar(
        ["M = 1000 * 1,01^24 = 1000 * 1,26973 = 1269,73"],
        gabarito="R$ 1.269,73",
    )
    assert r_zero_corrente["final"] == "confere", r_zero_corrente
    assert r_zero_corrente["linhas"][-1]["estado"] != "aviso", r_zero_corrente
    assert r_zero_corrente["linhas"][-1]["motivo"] is None, r_zero_corrente

    r_zero_linhas = verificar(
        ["M = 5000 * (1 + 0,05)^3", "= 5000 * 1,1576", "= 5.788,12"],
        gabarito="R$ 5.788,12",
    )
    assert r_zero_linhas["final"] == "confere", r_zero_linhas
    assert r_zero_linhas["linhas"][-1]["estado"] == "ok", r_zero_linhas
    assert r_zero_linhas["linhas"][-1]["motivo"] is None, r_zero_linhas

    r_zero_log = verificar(
        ["1,1^n = 2", "n = log(2) / log(1,1)", "n = 0,3010 / 0,0414", "n = 7,27"],
        gabarito="7,27",
    )
    assert r_zero_log["final"] == "confere", r_zero_log
    assert r_zero_log["linhas"][-1]["estado"] == "ok", r_zero_log
    assert r_zero_log["linhas"][-1]["motivo"] is None, r_zero_log


def test_conta_dinheiro_ou_taxa_errada_e_nao_confere_nao_raiz_falsa():
    r_dinheiro = verificar(
        ["M = 1000 * 1,01^24", "M = 1000 * 1,27", "M = 1270"],
        gabarito="R$ 1.269,73",
    )
    assert r_dinheiro["primeiro_erro"] == 2, r_dinheiro
    assert r_dinheiro["tipo_erro"] == "arredondamento", r_dinheiro
    assert r_dinheiro["final"] == "nao_confere", r_dinheiro
    assert r_dinheiro["linhas"][-1]["tipo"] != "raiz_falsa", r_dinheiro

    r_taxa = verificar(
        ["r = 1,12 / 1,04 - 1", "r = 1,08 - 1", "r = 8%"],
        gabarito="7,69%",
    )
    assert r_taxa["primeiro_erro"] == 2, r_taxa
    assert r_taxa["final"] == "nao_confere", r_taxa
    assert r_taxa["linhas"][-1]["tipo"] != "raiz_falsa", r_taxa


# --- casos típicos de aluno para cada problema de src/problemas.ts ------------------

_ARQ_CASOS = Path(__file__).with_name("casos_problemas.json")
_CASOS_PROBLEMAS = json.loads(_ARQ_CASOS.read_text(encoding="utf-8"))


def _params_casos(lado: str):
    saida = []
    for caso in _CASOS_PROBLEMAS:
        falha = caso[lado].get("falha_verificador")
        marks = [pytest.mark.xfail(reason=falha, strict=True)] if falha else []
        saida.append(pytest.param(caso, id=caso["id"], marks=marks))
    return saida


def test_casos_problemas_cobre_todos_de_problemas_ts():
    arq_problemas = Path(__file__).resolve().parents[2] / "problemas.ts"
    ids_ts = re.findall(r'^\s*id:\s*"([^"]+)"', arq_problemas.read_text(encoding="utf-8"), flags=re.M)
    ids_json = [c["id"] for c in _CASOS_PROBLEMAS]
    assert ids_json == ids_ts


@pytest.mark.parametrize("caso", _params_casos("certa"))
def test_casos_problemas_resolucao_certa(caso):
    r = verificar(caso["certa"]["linhas"], gabarito=caso["gabarito"], enunciado=caso["enunciado"])
    assert r["primeiro_erro"] is None, r
    assert all(e in ("inicio", "ok", "aviso") for e in estados(r)), r
    assert r["final"] == "confere", r


@pytest.mark.parametrize("caso", _params_casos("certa_alternativa"))
def test_casos_problemas_resolucao_certa_alternativa(caso):
    r = verificar(caso["certa_alternativa"]["linhas"], gabarito=caso["gabarito"], enunciado=caso["enunciado"])
    assert r["primeiro_erro"] is None, r
    assert all(e in ("inicio", "ok", "aviso") for e in estados(r)), r
    assert r["final"] == "confere", r


@pytest.mark.parametrize("caso", _params_casos("errada"))
def test_casos_problemas_resolucao_errada(caso):
    err = caso["errada"]
    r = verificar(err["linhas"], gabarito=caso["gabarito"], enunciado=caso["enunciado"])
    if err["tipo"] == "linha":
        assert r["primeiro_erro"] == err["linha_erro"], r
        assert r["linhas"][err["linha_erro"] - 1]["estado"] == "erro", r
    else:
        assert r["primeiro_erro"] is None, r
        assert r["final"] == err["final"], r


# --- rodada adversarial 15: notações escolares, unidades, sistemas 2x2 e 80 casos ----

def test_x_como_vezes_sem_quebrar_variavel_x():
    r = verificar(["3/15 = 5/x", "3x = 15 x 5", "3x = 75", "x = 75 ÷ 3 = 25"], gabarito="25")
    assert r["primeiro_erro"] is None, r
    assert r["final"] == "confere", r

    # "2 x + 3 = 7" e "2 x - 3 = 7" continuam usando x como incógnita
    r_mais = verificar(["2 x + 3 = 7", "2x = 4", "x = 2"], gabarito="x = 2")
    assert r_mais["primeiro_erro"] is None, r_mais
    assert r_mais["final"] == "confere", r_mais

    r_menos = verificar(["2 x - 3 = 7", "2x = 10", "x = 5"], gabarito="x = 5")
    assert r_menos["primeiro_erro"] is None, r_menos
    assert r_menos["final"] == "confere", r_menos


def test_fracao_de_quantidade():
    r_ok = verificar(["3/4 de 80 = 3 x 80 ÷ 4", "= 240 ÷ 4", "= 60"], gabarito="60")
    assert r_ok["primeiro_erro"] is None, r_ok
    assert r_ok["final"] == "confere", r_ok

    r_latex = verificar([r"\frac{2}{5} de 100 = 40"], gabarito="40")
    assert r_latex["primeiro_erro"] is None, r_latex
    assert r_latex["final"] == "confere", r_latex

    r_err = verificar(["3/4 de 60 = 60 ÷ 3 x 4", "= 80"], gabarito="45")
    assert r_err["primeiro_erro"] == 1, r_err
    assert r_err["final"] != "confere", r_err


def test_unidades_conversoes_dimensoes_e_variaveis_de_uma_letra():
    # Conversões válidas
    for linhas, gab in (
        (["2,5 km = 2,5 x 1000 m = 2.500 m"], "2500 m"),
        (["1,5 h = 1,5 x 60 min", "Logo, 90 min"], "90 min"),
        (["72 km/h = 72 ÷ 3,6 m/s = 20 m/s"], "20 m/s"),
        (["500 mL = 0,5 L"], "0,5 L"),
        (["2 m + 30 cm = 230 cm"], "230 cm"),
        (["8 cm x 5 cm = 40 cm²"], "40 cm²"),
        (["A = 8 x 5", "A = 40 cm²"], "40 cm²"),
    ):
        r = verificar(linhas, gabarito=gab)
        assert r["primeiro_erro"] is None, (linhas, r)
        assert r["final"] == "confere", (linhas, r)

    # Erros de conversão e de dimensão física
    for linhas, gab in (
        (["2,5 km = 250 m"], "2500 m"),
        (["1,5 h = 150 min"], "90 min"),
        (["72 km/h = 72 x 3,6 m/s = 259,2 m/s"], "20 m/s"),
        (["8 cm x 5 cm = 40 cm"], "40 cm²"),
    ):
        r = verificar(linhas, gabarito=gab)
        assert r["primeiro_erro"] == 1, (linhas, r)
        assert r["final"] != "confere", (linhas, r)

    # Unidade errada na resposta final contra gabarito com outra dimensão não confere
    r_dim_gab = verificar(["A = 8 x 5", "A = 40 cm"], gabarito="40 cm²")
    assert r_dim_gab["final"] == "nao_confere", r_dim_gab

    # Letras m, h, s, g usadas como variáveis algébricas não viram unidades
    r_var = verificar(["2m + 3 = 7", "2m = 4", "m = 2"], gabarito="m = 2")
    assert r_var["primeiro_erro"] is None, r_var
    assert r_var["final"] == "confere", r_var

    r_var_h = verificar(["h = 10", "2 h = 20"])
    assert r_var_h["primeiro_erro"] is None, r_var_h


def test_unidades_compostas_nao_viram_variaveis_e_divisao_de_quantidades():
    for linhas, gab in (
        (["d = 72 km/h * 2 h = 144 km"], "144 km"),
        (["v = 100 km / 2 h = 50 km/h"], "50 km/h"),
        (["v = (100 km) / (2 h) = 50 km/h"], "50 km/h"),
        (["d = 10 m/s * 5 s = 50 m"], "50 m"),
        (["v = 10 m/s² * 3 s = 30 m/s"], "30 m/s"),
        (["a = 20 m/s / 4 s = 5 m/s²"], "5 m/s²"),
        (["72 km/h * 2 h = 144 km"], "144 km"),
        (["100 km / 2 h = 50 km/h"], "50 km/h"),
    ):
        r = verificar(linhas, gabarito=gab)
        assert r["primeiro_erro"] is None, (linhas, r)
        assert all(e in ("inicio", "ok") for e in estados(r)), (linhas, r)
        assert r["final"] == "confere", (linhas, r)

    # Erro de conta com unidades compostas continua erro
    r_err = verificar(["d = 72 km/h * 2 h = 150 km"], gabarito="144 km")
    assert r_err["primeiro_erro"] == 1, r_err
    assert r_err["linhas"][0]["estado"] == "erro", r_err
    assert r_err["final"] != "confere", r_err

    # Variáveis algébricas m, h, s da tarefa 15 continuam funcionando
    r_alg = verificar(["h = 10", "2 h = 20"])
    assert r_alg["primeiro_erro"] is None, r_alg
    r_alg_ms = verificar(["m = 10", "s = 2", "2 m / s = 10"])
    assert r_alg_ms["primeiro_erro"] is None, r_alg_ms


def test_erro_conversao_unidade_fator_100_nao_vira_porcentagem():
    # Achado 14: 1 m² = 100 cm² tem unidade física e não tem %, então não pode ser tipo='porcentagem'
    for linhas in (
        ["1 m² = 100 cm²"],
        ["100 cm² = 1 m²"],
        ["1 m²", "= 100 cm²"],
        ["A = 1 m²", "A = 100 cm²"],
    ):
        r = verificar(linhas)
        assert r["primeiro_erro"] is not None, (linhas, r)
        assert r["tipo_erro"] != "porcentagem", (linhas, r)
        assert r["tipo_erro"] == "conta", (linhas, r)

    # Com % explícito, razão 100 continua sendo classificada como porcentagem
    r_pct_unid = verificar(["10% de 200 m = 2000 m"])
    assert r_pct_unid["primeiro_erro"] == 1, r_pct_unid
    assert r_pct_unid["tipo_erro"] == "porcentagem", r_pct_unid


def test_tolerancia_um_centavo_valores_em_reais():
    # Achado 12: para valores em R$ no gabarito, aceita diferença de até 1 centavo por arredondamento
    for resp, gab in (
        ("R$ 214,24", "R$ 214,23"),
        ("R$ 214,22", "R$ 214,23"),
        ("214,24", "R$ 214,23"),
        ("R$ 2.420,01", "R$ 2.420,00"),
    ):
        r = verificar([resp], gabarito=gab)
        assert r["final"] == "confere", (resp, gab, r)

    for resp, gab in (
        ("R$ 214,25", "R$ 214,23"),
        ("R$ 1.269,70", "R$ 1.269,73"),
        ("1269,7", "R$ 1.269,73"),
        ("R$ 0,01", "R$ 0,00"),
        ("214,24", "214,23"),
        ("R$ 5,01", "x = 5"),
    ):
        r = verificar([resp], gabarito=gab)
        assert r["final"] == "nao_confere", (resp, gab, r)


def test_inequacoes_unicode_nunca_viram_erro_nem_confere():
    r_certa = verificar(["4x - 2 ≥ 2x + 6", "2x ≥ 8", "x ≥ 4"], gabarito="x >= 4")
    assert r_certa["primeiro_erro"] is None, r_certa
    assert all(e == "ilegivel" for e in estados(r_certa)), r_certa
    assert all("desigualdades" in (l["motivo"] or "") for l in r_certa["linhas"]), r_certa

    # Gabarito com desigualdade nunca dá confere para uma igualdade
    r_gab = verificar(["x = 4"], gabarito="x > 4")
    assert r_gab["final"] == "indeciso", r_gab


def test_erro_em_linha_nunca_fecha_como_confere():
    # Mesmo que o número à direita coincida com o gabarito, 7 + 8 + 9 ÷ 3 = 18 != 8
    r = verificar(["7 + 8 + 9 ÷ 3 = 8"], gabarito="8")
    assert r["primeiro_erro"] == 1, r
    assert r["final"] != "confere", r


def test_sistemas_2x2_substituicao_adicao_resumo_e_erros():
    r_ok = verificar(
        [
            "x + y = 10",
            "x - y = 2",
            "x = 10 - y",
            "(10 - y) - y = 2",
            "10 - 2y = 2",
            "-2y = -8",
            "y = 4",
            "x = 10 - 4 = 6",
            "Logo, x = 6 e y = 4",
        ],
        gabarito="x = 6 e y = 4",
    )
    assert r_ok["primeiro_erro"] is None, r_ok
    assert all(e in ("inicio", "ok") for e in estados(r_ok)), r_ok
    assert r_ok["final"] == "confere", r_ok

    # Só achar uma incógnita marca faltou_solucao
    r_falta = verificar(["2x + y = 7", "x - y = 2", "3x = 9", "x = 3"], gabarito="x = 3 e y = 1")
    assert r_falta["primeiro_erro"] is None, r_falta
    assert r_falta["final"] == "faltou_solucao", r_falta

    # Coincidência não-linear que passa por (6, 4) não vira ok (fica indeciso)
    r_nl = verificar(["x + y = 10", "x - y = 2", "x^2 - y^2 = 20", "x = 6"], gabarito="x = 6 e y = 4")
    assert r_nl["linhas"][2]["estado"] == "indeciso", r_nl

    # Erro de sinal ao isolar é apontado na linha 3
    r_err = verificar(["x + y = 10", "x - y = 2", "x = 10 + y"], gabarito="x = 6 e y = 4")
    assert r_err["primeiro_erro"] == 3, r_err
    assert r_err["tipo_erro"] == "sinal", r_err


_ARQ_ADV = Path(__file__).with_name("casos_adversariais.json")
_CASOS_ADV = json.loads(_ARQ_ADV.read_text(encoding="utf-8"))


def test_casos_adversariais_tem_80_metade_certa_metade_errada():
    assert len(_CASOS_ADV) == 80
    assert sum(1 for c in _CASOS_ADV if c["esperado"] == "certa") == 40
    assert sum(1 for c in _CASOS_ADV if isinstance(c["esperado"], int)) == 40


@pytest.mark.parametrize("caso", [pytest.param(c, id=c["id"]) for c in _CASOS_ADV])
def test_casos_adversariais_regra_de_ouro(caso):
    r = verificar(caso["linhas"], gabarito=caso["gabarito"])
    sts = estados(r)
    esp = caso["esperado"]

    if caso["tema"] == "Inequação simples":
        # Desigualdades ficam honestamente sem conferência: nunca erro em certa nem ok em errada.
        assert r["primeiro_erro"] is None, r
        assert all(s in ("indeciso", "ilegivel") for s in sts), r
        assert r["final"] != "confere", r
        return

    if esp == "certa":
        assert r["primeiro_erro"] is None, r
        assert all(s in ("inicio", "ok", "aviso", "vazia") for s in sts), r
        assert r["final"] == "confere", r
    else:
        assert r["primeiro_erro"] == esp, r
        assert sts[esp - 1] == "erro", r
        assert r["final"] != "confere", r


# --- rodada adversarial 18b: física, geometria, π/3,14, √, unidades SI e 100 casos ----

def test_unidades_fisica_si_dimensoes_e_protecao_de_variaveis():
    for linhas, gab in (
        (["600 N ÷ 0,5 m² = 1200 Pa"], "1200 Pa"),
        (["600 N ÷ 0,5 m² = 1200 N/m²"], "1200 Pa"),
        (["20.000 Pa = 20 kPa"], "20 kPa"),
        (["5 kg x 10 m/s² x 8 m = 400 J"], "400 J"),
        (["E = (10 x 20²) ÷ 2", "E = 2.000 J = 2 kJ"], "2 kJ"),
        (["12 Ω x 2,5 A = 30 V"], "30 V"),
        (["220 V x 10 A = 2.200 W = 2,2 kW"], "2,2 kW"),
        (["5 kW x 2 h = 10 kWh"], "10 kWh"),
        (["5 kW x 2 h = 36.000.000 J"], "10 kWh"),
    ):
        r = verificar(linhas, gabarito=gab)
        assert r["primeiro_erro"] is None, (linhas, r)
        assert all(e in ("inicio", "ok") for e in estados(r)), (linhas, r)
        assert r["final"] == "confere", (linhas, r)
        assert all(l["latex"] for l in r["linhas"]), (linhas, r)

    # Erros dimensionais e de conversão em física são rejeitados
    for linhas, gab, linha_err in (
        (["600 N ÷ 0,5 m² = 1200 N"], "1200 Pa", 1),
        (["12 Ω x 2 A = 24 W"], "24 V", 1),
        (["220 V x 5 A = 1100 V"], "1100 W", 1),
        (["E = (10 x 20²) ÷ 2", "E = 200 J = 0,2 kJ"], "2 kJ", 2),
        (["E = (10 x 20²) ÷ 2", "E = 2.000 J = 20 kJ"], "2 kJ", 2),
    ):
        r = verificar(linhas, gabarito=gab)
        assert r["primeiro_erro"] == linha_err, (linhas, r)
        assert r["final"] != "confere", (linhas, r)

    # Variáveis algébricas A, V, J e produtos ma/mv não viram unidades elétricas
    r_alg_a = verificar(["A = 10", "2 A = 20"])
    assert r_alg_a["primeiro_erro"] is None, r_alg_a
    r_alg_v = verificar(["V = 5", "3 V = 15"])
    assert r_alg_v["primeiro_erro"] is None, r_alg_v
    assert "_U_mA" not in normalizar("F = 2 ma")
    assert "_U_mV" not in normalizar("E = 2 mv²")


def test_pi_unicode_aproximacao_314_e_raiz_sem_parenteses():
    r_pi = verificar(["A = π x 4²", "A = 3,14 x 16", "Logo, A = 50,24 cm²"], gabarito="50,24 cm²")
    assert r_pi["primeiro_erro"] is None, r_pi
    assert r_pi["final"] == "confere", r_pi

    r_circ = verificar(["C = 2 x π x 5", "C = 10π cm"], gabarito="10π cm")
    assert r_circ["primeiro_erro"] is None, r_circ
    assert r_circ["final"] == "confere", r_circ

    # Aproximação errada ou conta errada com π continua sendo erro
    r_err_pi = verificar(["A = π x 4²", "A = 3,14 x 8", "A = 25,12 cm²"], gabarito="50,24 cm²")
    assert r_err_pi["primeiro_erro"] == 2, r_err_pi

    r_err_3 = verificar(["A = π x 4²", "A = 3 x 16", "A = 48 cm²"], gabarito="50,24 cm²")
    assert r_err_3["primeiro_erro"] == 2, r_err_3

    # Raiz Unicode sem parênteses (√100, √2,25, 5√2)
    r_sqrt = verificar(["c = √2,25 = 1,5", "Logo, 1,5 m"], gabarito="1,5 m")
    assert r_sqrt["primeiro_erro"] is None, r_sqrt
    assert r_sqrt["final"] == "confere", r_sqrt

    r_sqrt_err = verificar(["c = 5√2 = √10"])
    assert r_sqrt_err["primeiro_erro"] == 1, r_sqrt_err


def test_pitagoras_grandeza_positiva_nao_enfraquece_algebra_pura():
    # Pitágoras com unidade física aceita descartar apenas a raiz estritamente negativa
    r_pit = verificar(["c² = 6² + 8²", "c² = 100", "c = √100 = 10", "Logo, 10 cm"], gabarito="10 cm")
    assert r_pit["primeiro_erro"] is None, r_pit
    assert r_pit["final"] == "confere", r_pit

    # Álgebra pura sem unidades continua exigindo ±3
    r_alg = verificar(["x^2 = 9", "x = 3"])
    assert r_alg["primeiro_erro"] == 2, r_alg
    assert r_alg["tipo_erro"] == "perdeu_solucoes", r_alg

    # Mesmo com unidade física, perder a raiz 0 ou manter só a negativa continua erro
    r_zero = verificar(["x^2 = 2x", "x = 2"], gabarito="2 m")
    assert r_zero["primeiro_erro"] == 2, r_zero
    assert r_zero["tipo_erro"] == "perdeu_solucoes", r_zero

    r_neg = verificar(["c² = 100", "c = -10 cm"], gabarito="10 cm")
    assert r_neg["primeiro_erro"] == 2, r_neg
    assert r_neg["final"] != "confere", r_neg

    # Se o gabarito exige as duas raízes, não descarta a negativa
    r_duas = verificar(["c² = 100", "c = 10 cm"], gabarito="c = 10 cm ou c = -10 cm")
    assert r_duas["primeiro_erro"] == 2, r_duas
    assert r_duas["tipo_erro"] == "perdeu_solucoes", r_duas


_ARQ_ADV_3 = Path(__file__).with_name("casos_adversariais_3.json")
_CASOS_ADV_3 = json.loads(_ARQ_ADV_3.read_text(encoding="utf-8"))


def test_casos_adversariais_3_tem_100_metade_certa_metade_errada():
    assert len(_CASOS_ADV_3) == 100
    assert sum(1 for c in _CASOS_ADV_3 if c["esperado"] == "certa") == 50
    assert sum(1 for c in _CASOS_ADV_3 if isinstance(c["esperado"], int)) == 50


@pytest.mark.parametrize("caso", [pytest.param(c, id=c["id"]) for c in _CASOS_ADV_3])
def test_casos_adversariais_3_regra_de_ouro(caso):
    r = verificar(caso["linhas"], gabarito=caso["gabarito"])
    sts = estados(r)
    esp = caso["esperado"]

    if esp == "certa":
        assert r["primeiro_erro"] is None, r
        assert all(s in ("inicio", "ok", "aviso", "vazia") for s in sts), r
        assert r["final"] == "confere", r
    else:
        assert r["primeiro_erro"] == esp, r
        assert sts[esp - 1] == "erro", r
        assert r["final"] != "confere", r


# --- rodada adversarial 20b: unidades incompatíveis e álgebra do 8º e 9º ano (100 casos) ----

def test_unidades_incompativeis_em_soma_e_subtracao():
    for linhas, gab in (
        (["5 m + 3 s = 8"], "8"),
        (["2 kg + 3 m = 5"], "5"),
        (["5 m - 3 s = 2"], "2"),
        (["10 m² + 5 m = 15"], "15"),
        (["10 m/s + 5 m/s² = 15"], "15"),
        (["10 N + 5 J = 15"], "15"),
        (["x = 5 m + 3 s"], None),
        (["(5 m + 3 s) * 2 = 16"], "16"),
    ):
        r = verificar(linhas, gabarito=gab)
        assert r["primeiro_erro"] == 1, (linhas, r)
        assert r["tipo_erro"] == "conta", (linhas, r)
        assert r["linhas"][0]["nota"] == "unidades_incompativeis", (linhas, r)
        assert r["final"] != "confere", (linhas, r)

    # Somas e subtrações com unidades compatíveis seguem certas
    for linhas, gab in (
        (["2 m + 30 cm = 2,3 m"], "2,3 m"),
        (["2 m + 30 cm = 230 cm"], "230 cm"),
        (["2 m - 30 cm = 1,7 m"], "1,7 m"),
        (["120 min + 1 h = 3 h"], "3 h"),
        (["500 mL + 1,5 L = 2 L"], "2 L"),
        (["36 km/h + 5 m/s = 15 m/s"], "15 m/s"),
        (["10 m + 5 m/s x 8 s = 50 m"], "50 m"),
        (["√2 m + 3 m = (3 + √2) m"], None),
    ):
        r = verificar(linhas, gabarito=gab)
        assert r["primeiro_erro"] is None, (linhas, r)
        assert all(e in ("inicio", "ok") for e in estados(r)), (linhas, r)
        if gab is not None:
            assert r["final"] == "confere", (linhas, r)

    # Soma com unidade à esquerda e número sem unidade errado à direita nunca vira ok
    r_sem_u = verificar(["2 m + 30 cm = 999"], gabarito="999")
    assert estados(r_sem_u) == ["indeciso"], r_sem_u
    assert r_sem_u["final"] != "confere", r_sem_u


def test_algebra_8_9_ano_bhaskara_biquadrada_funcao_afim_e_gabarito_algebrico():
    # Bhaskara com Delta ASCII e simplificação mental da quadrática
    r_d = verificar(["2x² - 10x + 12 = 0", "Delta = (-5)² - 4·1·6 = 1", "x = (5 ± 1)/2"], gabarito="x = 2 ou x = 3")
    assert r_d["primeiro_erro"] is None, r_d
    assert r_d["final"] == "confere", r_d

    # Biquadrada combinada com Bhaskara
    r_biq = verificar(
        [
            "x⁴ - 5x² + 4 = 0",
            "y = x²",
            "y² - 5y + 4 = 0",
            "Δ = (-5)² - 4·1·4 = 9",
            "y = (5 ± 3)/2",
            "x = ±2 ou x = ±1",
        ],
        gabarito="x = -2 ou x = -1 ou x = 1 ou x = 2",
    )
    assert r_biq["primeiro_erro"] is None, r_biq
    assert r_biq["final"] == "confere", r_biq

    # Biquadrada sem raízes reais com substituição errada não passa como ok
    r_biq_err = verificar(["x⁴ + 5x² + 4 = 0", "y = x²", "y² + 2y + 2 = 0"])
    assert r_biq_err["primeiro_erro"] == 3, r_biq_err

    # Função afim com continuação "=" e com "f(x) = 0" explícito
    r_fc = verificar(["f(x) = 2x + 5", "f(3) = 2·3 + 5", "= 6 + 5", "= 11"], gabarito="11")
    assert r_fc["primeiro_erro"] is None and r_fc["final"] == "confere", r_fc

    r_fz = verificar(["f(x) = 3x - 12", "f(x) = 0", "3x - 12 = 0", "x = 4"], gabarito="4")
    assert r_fz["primeiro_erro"] is None and r_fz["final"] == "confere", r_fz

    # Cópia errada da lei da função ao igualar a zero não fecha como confere nem ok
    r_fbad = verificar(["f(x) = 3x - 12", "3x + 12 = 0", "x = -4"], gabarito="4")
    assert estados(r_fbad)[1] == "indeciso" and r_fbad["final"] != "confere", r_fbad

    # Superscrito negativo Unicode
    r_sup = verificar(["2⁻³", "= 1/8"], gabarito="1/8")
    assert r_sup["primeiro_erro"] is None and r_sup["final"] == "confere", r_sup


_ARQ_ADV_4 = Path(__file__).with_name("casos_adversariais_4.json")
_CASOS_ADV_4 = json.loads(_ARQ_ADV_4.read_text(encoding="utf-8"))


def test_casos_adversariais_4_tem_100_metade_certa_metade_errada():
    assert len(_CASOS_ADV_4) == 100
    assert sum(1 for c in _CASOS_ADV_4 if c["esperado"] == "certa") == 50
    assert sum(1 for c in _CASOS_ADV_4 if isinstance(c["esperado"], int)) == 50
    assert all("inequa" not in c["tema"].lower() for c in _CASOS_ADV_4)


@pytest.mark.parametrize("caso", [pytest.param(c, id=c["id"]) for c in _CASOS_ADV_4])
def test_casos_adversariais_4_regra_de_ouro(caso):
    r = verificar(caso["linhas"], gabarito=caso["gabarito"])
    sts = estados(r)
    esp = caso["esperado"]

    assert all(l["latex"] for l in r["linhas"] if l["estado"] != "vazia"), r
    if esp == "certa":
        assert r["primeiro_erro"] is None, r
        assert all(s in ("inicio", "ok", "aviso", "vazia") for s in sts), r
        assert r["final"] == "confere", r
    else:
        assert r["primeiro_erro"] == esp, r
        assert sts[esp - 1] == "erro", r
        assert r["final"] != "confere", r


# --- rodada adversarial 21b: ensino médio (exponencial, log, PA, PG, juros, vértice, trig, prob, comb) ----

def test_ensino_medio_notacoes_variadas_e_protecoes():
    # Logaritmo com base em Unicode, LaTeX e sem parênteses
    for linhas in (
        ["log₂(8) = x", "2^x = 8", "x = 3"],
        [r"\log_{2}(8) = x", "2^x = 8", "x = 3"],
        ["log_2 8 = 3"],
    ):
        r = verificar(linhas, gabarito="3")
        assert r["primeiro_erro"] is None and r["final"] == "confere", (linhas, r)

    # Trigonometria em LaTeX com ^\circ e parênteses
    r_trig = verificar([r"\sin(30^\circ) = x / 10", "1/2 = x / 10", "x = 5"], gabarito="5")
    assert r_trig["primeiro_erro"] is None and r_trig["final"] == "confere", r_trig

    # Combinatória em LaTeX (\binom e subscrito) e proteção contra fatorial gigante
    for linhas, gab in (
        ([r"\binom{5}{2} = 10"], "10"),
        ([r"C_{5,2} = 10"], "10"),
        ([r"A_{5,2} = 20"], "20"),
    ):
        r = verificar(linhas, gabarito=gab)
        assert r["primeiro_erro"] is None and r["final"] == "confere", (linhas, r)

    r_gig = verificar(["999999! = 1"])
    assert r_gig["linhas"][0]["estado"] == "indeciso", r_gig

    # Rótulo 'R:' continua funcionando, mas variável 'r =' é preservada
    r_pa = verificar(["28 = 7r", "r = 4"], gabarito="4")
    assert r_pa["primeiro_erro"] is None and r_pa["final"] == "confere", r_pa

    # Aproximação com \approx no início e no meio da linha
    r_ap = verificar(["log 2", r"\approx 0,301"], gabarito="0,301")
    assert r_ap["primeiro_erro"] is None and r_ap["final"] == "confere", r_ap

    # Vértice de função quadrática: x_v certo e y_v errado pega erro na linha de y_v
    r_qv = verificar(["f(x) = x² - 6x + 5", "x_v = 3", "y_v = 4"], gabarito="-4")
    assert r_qv["primeiro_erro"] == 3 and r_qv["final"] != "confere", r_qv


_ARQ_ADV_5 = Path(__file__).with_name("casos_adversariais_5.json")
_CASOS_ADV_5 = json.loads(_ARQ_ADV_5.read_text(encoding="utf-8"))


def test_casos_adversariais_5_tem_100_metade_certa_metade_errada():
    assert len(_CASOS_ADV_5) == 100
    assert sum(1 for c in _CASOS_ADV_5 if c["esperado"] == "certa") == 50
    assert sum(1 for c in _CASOS_ADV_5 if isinstance(c["esperado"], int)) == 50


@pytest.mark.parametrize("caso", [pytest.param(c, id=c["id"]) for c in _CASOS_ADV_5])
def test_casos_adversariais_5_regra_de_ouro(caso):
    r = verificar(caso["linhas"], gabarito=caso["gabarito"])
    sts = estados(r)
    esp = caso["esperado"]

    assert all(l["latex"] for l in r["linhas"] if l["estado"] != "vazia"), r
    if esp == "certa":
        assert r["primeiro_erro"] is None, r
        assert all(s in ("inicio", "ok", "aviso", "vazia") for s in sts), r
        assert r["final"] == "confere", r
    else:
        assert r["primeiro_erro"] == esp, r
        assert sts[esp - 1] == "erro", r
        assert r["final"] != "confere", r


def test_previa_mantem_a_ordem_do_aluno():
    # Teste de 08/12: a prévia reordenava os termos e o aluno não reconhecia a própria linha.
    r = verificar(["3 + x^2 - 2x"])
    assert r["linhas"][0]["latex"].startswith("3 + x^{2} - 2 x"), r["linhas"][0]["latex"]
