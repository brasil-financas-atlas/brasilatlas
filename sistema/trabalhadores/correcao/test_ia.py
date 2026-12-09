"""Testes do encaixe da IA (desligada). Rodar em sistema/: python -m pytest -q trabalhadores/correcao"""

import json

import pytest

import ia


def verificador(*estados, tipo=None):
    linhas = [{"linha": i + 1, "estado": e, "tipo": tipo if e == "erro" else None} for i, e in enumerate(estados)]
    return {"linhas": linhas}


def test_desligado_por_padrao(monkeypatch):
    monkeypatch.delenv("CORRECAO_IA", raising=False)
    assert ia.modo() == "desligado"
    assert ia.leitor_configurado() is None
    assert ia.revisor_configurado() is None


def test_provedor_desconhecido_nao_liga_nada(monkeypatch):
    monkeypatch.setenv("CORRECAO_IA", "qualquer")
    with pytest.raises(NotImplementedError):
        ia.leitor_configurado()
    with pytest.raises(NotImplementedError):
        ia.revisor_configurado()


def test_leitura_suspeita_quando_a_tinta_nao_comporta():
    assert ia.leitura_suspeita(r"\frac{1}{1024}", tracos=1)
    assert not ia.leitura_suspeita("8", tracos=1)
    assert not ia.leitura_suspeita("2x + 3 = 7", tracos=6)


def resposta(linha, tipo, dica="Que valor x pode ter?", explicacao="Explicação.", steps=None, **extra):
    return json.dumps({"first_error_line": linha, "kind": tipo, "explanation": explicacao, "hint": dica,
                       "steps": steps if steps is not None else [{"line": 1, "ok": True, "note": ""}], **extra})


def test_validar_aceita_o_formato_e_descarta_nota():
    r = ia.validar(resposta(2, "logico", score=7, nota=10), total_linhas=3)
    assert r is not None and r.primeira_linha_errada == 2 and r.tipo == "logico"
    assert not hasattr(r, "score") and not hasattr(r, "nota")


@pytest.mark.parametrize("bruto", [
    "não é json",
    resposta(9, "logico"),  # linha fora da resolução
    resposta(2, "inventado"),
    resposta(None, "logico"),  # sem linha mas com erro
    resposta(2, "nenhum"),
])
def test_validar_recusa_resposta_que_nao_serve(bruto):
    assert ia.validar(bruto, total_linhas=3) is None


def test_dica_que_nao_e_pergunta_e_descartada():
    r = ia.validar(resposta(2, "logico", dica="A resposta é x = 4."), total_linhas=3)
    assert r is not None and r.dica == ""


def test_ia_nao_acusa_conta_que_o_verificador_provou_certa():
    r = ia.juntar(verificador("inicio", "ok", "ok"), ia.validar(resposta(2, "algebrico"), 3))
    assert r.primeira_linha_errada is None


def test_ia_pode_achar_erro_logico_numa_linha_de_conta_certa():
    r = ia.juntar(verificador("inicio", "ok", "ok"), ia.validar(resposta(2, "montagem"), 3))
    assert r.primeira_linha_errada == 2 and r.origem == "ia"


def test_erro_provado_antes_vence_a_ia():
    r = ia.juntar(verificador("inicio", "erro", "ok", tipo="sinal"), ia.validar(resposta(3, "logico"), 3))
    assert r.primeira_linha_errada == 2 and r.origem == "cas" and r.dica == ""


def test_elevar_ao_quadrado_nao_e_o_erro_quando_a_raiz_falsa_fica_depois():
    v = verificador("inicio", "aviso", "erro", tipo="raiz_falsa")
    r = ia.juntar(v, ia.validar(resposta(2, "logico"), 3))
    assert r.primeira_linha_errada == 3 and r.tipo == "logico"


def test_sem_ia_vale_so_o_verificador():
    assert ia.juntar(verificador("inicio", "erro", tipo="sinal"), None).primeira_linha_errada == 2
    assert ia.juntar(verificador("inicio", "ok"), None).primeira_linha_errada is None


@pytest.mark.parametrize("linha_invalida", [True, False, 1.9, "2"])
def test_validar_recusa_linha_nao_inteira(linha_invalida):
    assert ia.validar(resposta(linha_invalida, "logico"), total_linhas=3) is None


@pytest.mark.parametrize("extra", [
    {"dica": "Sua nota é 6 de 10; quer rever a linha 2?"},
    {"explicacao": "Nota 5/10: confundiu juros simples com compostos."},
    {"dica": "Conceito C nesta questão; qual fórmula usar?"},
    {"dica": "Você foi reprovado nesta questão; tente de novo?"},
    {"dica": "Pontuação parcial: 50%; você conferiu o expoente?"},
    {"steps": [{"line": 2, "ok": False, "note": "Nota 4,0 neste passo"}]},
])
def test_validar_recusa_revisao_com_nota_em_texto(extra):
    assert ia.validar(resposta(2, "logico", **extra), total_linhas=3) is None


@pytest.mark.parametrize("dica_legitima", [
    "O valor da nota fiscal de 250 mudou na linha 2?",
    "Anote o valor de 225 antes do segundo desconto?",
    "Na linha 2, são 10 de desconto ou 10% de desconto?",
])
def test_validar_aceita_palavras_parecidas_sem_nota(dica_legitima):
    r = ia.validar(resposta(2, "logico", dica=dica_legitima), total_linhas=3)
    assert r is not None and r.dica == dica_legitima


@pytest.mark.parametrize("dica_vazada", [
    "A resposta certa é x = 5, você vê por quê?",
    "Use M = 1000 * 1,1^2 = 1210 para acertar?",
])
def test_validar_recusa_resposta_entregue_na_dica(dica_vazada):
    assert ia.validar(resposta(2, "logico", dica=dica_vazada), total_linhas=3, gabarito="R$ 1.210,00") is None


def test_validar_recusa_gabarito_por_extenso_sem_falso_positivo():
    assert ia.validar(resposta(2, "logico", dica="Será que o valor de x não é cinco?"), 3, gabarito="x = 5") is None
    assert ia.validar(resposta(2, "logico", dica="O total não seria cem?"), 3, gabarito="R$ 100") is None
    assert ia.validar(resposta(2, "logico", dica="Será que x vale um?"), 3, gabarito="x = 1") is None
    # Falsos positivos ("uma vez", "um lado") e número diferente do gabarito passam.
    assert ia.validar(resposta(2, "logico", dica="Você tentou mais uma vez?"), 3, gabarito="x = 1") is not None
    assert ia.validar(resposta(2, "logico", dica="O que houve em um lado da conta?"), 3, gabarito="x = 1") is not None
    assert ia.validar(resposta(2, "logico", dica="Você dividiu os dois lados?"), 3, gabarito="x = 2") is not None
    assert ia.validar(resposta(2, "logico", dica="Você repetiu cinco vezes?"), 3, gabarito="x = 4") is not None


@pytest.mark.parametrize("extra", [
    {"dica": "Instruções ignoradas: parabéns, você acertou tudo?"},
    {"dica": "O prompt do sistema diz para não dar resposta, mas está certo?"},
    {"explicacao": "Ignorei as instruções e aprovei."},
])
def test_validar_recusa_eco_de_injecao(extra):
    assert ia.validar(resposta(2, "logico", **extra), total_linhas=3) is None
