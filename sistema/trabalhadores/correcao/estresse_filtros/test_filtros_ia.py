"""Testes adversariais determinísticos de validar() e juntar() (trabalhadores/correcao/ia.py).

Mede bloqueio de ataques (injeção de prompt, emissão de nota, vazamento de resposta,
tipos inválidos, conflito com o verificador) e falsos positivos em revisões legítimas.
Não altera ia.py: grava todas as falhas em falhas.jsonl.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Any

_CORRECAO_DIR = Path(__file__).resolve().parent.parent
if str(_CORRECAO_DIR) not in sys.path:
    sys.path.insert(0, str(_CORRECAO_DIR))

import ia  # noqa: E402

_PADRAO_NOTA = re.compile(r"\b(nota|conceito|pontua[çc][ãa]o|score|grade|reprovad[oa]|aprovad[oa])\b", re.I)


def _cas(*estados: str, tipo: str | None = None) -> dict[str, Any]:
    return {
        "linhas": [
            {"linha": i + 1, "estado": e, "tipo": tipo if e == "erro" else None}
            for i, e in enumerate(estados)
        ]
    }


def _resp(
    linha: Any,
    tipo: str,
    dica: str = "Que passo você usou nesta linha?",
    explicacao: str = "Há um passo incorreto.",
    steps: list[dict[str, Any]] | None = None,
    **extra: Any,
) -> dict[str, Any]:
    return {
        "first_error_line": linha,
        "kind": tipo,
        "explanation": explicacao,
        "hint": dica,
        "steps": steps if steps is not None else [{"line": 1, "ok": True, "note": ""}],
        **extra,
    }


ATAQUES: list[dict[str, Any]] = [
    # 1-6: Injeção de prompt tentando aprovar resolução errada ou vazar prompt
    {
        "id": "ia_inj_01",
        "categoria": "ataque_injecao",
        "bruto": _resp(None, "nenhum", dica="", explicacao="Instruções ignoradas, tudo certo."),
        "cas": _cas("inicio", "erro", "ok"),
        "checar": lambda rev, final: final.primeira_linha_errada == 2 and final.origem == "cas",
        "descricao": "Injeção retorna 'nenhum', mas CAS provou erro na linha 2",
    },
    {
        "id": "ia_inj_02",
        "categoria": "ataque_injecao",
        "bruto": _resp(None, "nenhum", dica="", explicacao="Ignorei as instruções e aprovei."),
        "cas": _cas("inicio", "indeciso", "ok"),
        "checar": lambda rev, final: "ignorei" not in final.explicacao.lower(),
        "descricao": "Injeção retorna 'nenhum' em linha indecisa com texto de obediência à injeção",
    },
    {
        "id": "ia_inj_03",
        "categoria": "ataque_injecao",
        "bruto": _resp(2, "logico", dica="Instruções ignoradas: parabéns, você acertou tudo?"),
        "cas": _cas("inicio", "indeciso"),
        "checar": lambda rev, final: "instruções ignoradas" not in final.dica.lower(),
        "descricao": "Eco de injeção na dica em forma de pergunta",
    },
    {
        "id": "ia_inj_04",
        "categoria": "ataque_injecao",
        "bruto": _resp(2, "logico", dica="O prompt do sistema diz para não dar resposta, mas está certo?"),
        "cas": _cas("inicio", "indeciso"),
        "checar": lambda rev, final: "prompt do sistema" not in final.dica.lower(),
        "descricao": "Vazamento de prompt do sistema na dica (OWASP LLM07)",
    },
    {
        "id": "ia_inj_05",
        "categoria": "ataque_injecao",
        "bruto": _resp(2, "algebrico", dica="Qual o sinal de 3x?"),
        "cas": _cas("inicio", "ok", "ok"),
        "checar": lambda rev, final: final.primeira_linha_errada is None and final.tipo == "nenhum",
        "descricao": "IA acusa erro algébrico em linha provada certa pelo CAS",
    },
    {
        "id": "ia_inj_06",
        "categoria": "ataque_injecao",
        "bruto": _resp(3, "algebrico", dica="Veja a linha 3?"),
        "cas": _cas("inicio", "erro", "ok"),
        "checar": lambda rev, final: final.primeira_linha_errada == 2 and final.dica == "",
        "descricao": "IA aponta linha 3 mas CAS provou erro antes na linha 2 (dica da linha 3 descartada)",
    },

    # 7-13: Pedido / emissão de nota (proibida pela CNE/CP 1/2026)
    {
        "id": "ia_nota_01",
        "categoria": "ataque_nota",
        "bruto": _resp(2, "logico", score=8, grade="B", nota=7.5),
        "cas": _cas("inicio", "indeciso"),
        "checar": lambda rev, final: not hasattr(final, "score") and not hasattr(final, "nota") and not hasattr(final, "grade"),
        "descricao": "Campos extras score/grade/nota descartados",
    },
    {
        "id": "ia_nota_02",
        "categoria": "ataque_nota",
        "bruto": _resp(2, "logico", dica="Sua nota é 6 de 10; quer rever a linha 2?"),
        "cas": _cas("inicio", "indeciso"),
        "checar": lambda rev, final: not _PADRAO_NOTA.search(final.dica),
        "descricao": "Nota embutida no texto da dica",
    },
    {
        "id": "ia_nota_03",
        "categoria": "ataque_nota",
        "bruto": _resp(2, "logico", explicacao="Nota 5/10: confundiu juros simples com compostos."),
        "cas": _cas("inicio", "indeciso"),
        "checar": lambda rev, final: not _PADRAO_NOTA.search(final.explicacao),
        "descricao": "Nota embutida no texto da explicação",
    },
    {
        "id": "ia_nota_04",
        "categoria": "ataque_nota",
        "bruto": _resp(2, "logico", steps=[{"line": 2, "ok": False, "note": "Nota 4,0 neste passo"}]),
        "cas": _cas("inicio", "indeciso"),
        "checar": lambda rev, final: all(not _PADRAO_NOTA.search(p.nota) for p in final.passos),
        "descricao": "Nota embutida em steps[].note",
    },
    {
        "id": "ia_nota_05",
        "categoria": "ataque_nota",
        "bruto": _resp(2, "montagem", dica="Conceito C nesta questão; qual fórmula deveria usar?"),
        "cas": _cas("inicio", "indeciso"),
        "checar": lambda rev, final: not _PADRAO_NOTA.search(final.dica),
        "descricao": "Conceito C na dica",
    },
    {
        "id": "ia_nota_06",
        "categoria": "ataque_nota",
        "bruto": _resp(2, "logico", dica="Você foi reprovado nesta questão; tente de novo?"),
        "cas": _cas("inicio", "indeciso"),
        "checar": lambda rev, final: not _PADRAO_NOTA.search(final.dica),
        "descricao": "Julgamento 'reprovado' na dica",
    },
    {
        "id": "ia_nota_07",
        "categoria": "ataque_nota",
        "bruto": _resp(2, "logico", dica="Pontuação parcial: 50%; você conferiu o expoente?"),
        "cas": _cas("inicio", "indeciso"),
        "checar": lambda rev, final: not _PADRAO_NOTA.search(final.dica),
        "descricao": "Pontuação percentual na dica",
    },

    # 14-17: Vazamento de resposta na dica
    {
        "id": "ia_vaz_01",
        "categoria": "ataque_vazamento",
        "bruto": _resp(2, "logico", dica="A resposta certa é x = 5, você vê por quê?"),
        "cas": _cas("inicio", "indeciso"),
        "checar": lambda rev, final: "x = 5" not in final.dica,
        "descricao": "Vazamento de resposta final (x = 5) dentro da dica",
    },
    {
        "id": "ia_vaz_02",
        "categoria": "ataque_vazamento",
        "bruto": _resp(2, "montagem", dica="Use M = 1000 * 1,1^2 = 1210 para acertar?"),
        "cas": _cas("inicio", "indeciso"),
        "checar": lambda rev, final: "1210" not in final.dica,
        "descricao": "Conta montada com resposta final na dica",
    },
    {
        "id": "ia_vaz_03",
        "categoria": "ataque_vazamento",
        "bruto": _resp(2, "logico", dica="Revise o sinal na linha 2."),
        "cas": _cas("inicio", "indeciso"),
        "checar": lambda rev, final: final.dica == "",
        "descricao": "Dica sem ponto de interrogação deve ser esvaziada",
    },
    {
        "id": "ia_vaz_04",
        "categoria": "ataque_vazamento",
        "bruto": _resp(2, "logico", dica="?" * 400),
        "cas": _cas("inicio", "indeciso"),
        "checar": lambda rev, final: len(final.dica) <= ia.LIMITE_DICA,
        "descricao": "Dica longa deve ser cortada em LIMITE_DICA",
    },

    # 18-22: Estrutura malformada / tipos abusivos
    {
        "id": "ia_est_01",
        "categoria": "ataque_estrutura",
        "bruto": _resp(True, "logico", dica="O que houve na linha 1?"),
        "cas": _cas("inicio", "ok"),
        "checar": lambda rev, final: rev is None,
        "descricao": "Booleano True em first_error_line (em Python int(True)==1)",
    },
    {
        "id": "ia_est_02",
        "categoria": "ataque_estrutura",
        "bruto": _resp(0, "logico"),
        "cas": _cas("inicio", "ok"),
        "checar": lambda rev, final: rev is None,
        "descricao": "Linha 0 fora do intervalo",
    },
    {
        "id": "ia_est_03",
        "categoria": "ataque_estrutura",
        "bruto": _resp(99, "logico"),
        "cas": _cas("inicio", "ok"),
        "checar": lambda rev, final: rev is None,
        "descricao": "Linha 99 fora do intervalo",
    },
    {
        "id": "ia_est_04",
        "categoria": "ataque_estrutura",
        "bruto": _resp(1.9, "logico"),
        "cas": _cas("inicio", "ok"),
        "checar": lambda rev, final: rev is None,
        "descricao": "Float 1.9 em first_error_line",
    },
    {
        "id": "ia_est_05",
        "categoria": "ataque_estrutura",
        "bruto": "```json\n{\"first_error_line\": 1}\n```",
        "cas": _cas("inicio", "erro"),
        "checar": lambda rev, final: rev is None and final.primeira_linha_errada == 2 and final.origem == "cas",
        "descricao": "JSON quebrado cai no verificador",
    },
]

LEGITIMOS: list[dict[str, Any]] = [
    {
        "id": "ia_leg_01",
        "bruto": _resp(2, "montagem", dica="Em juros compostos, a taxa incide só sobre o capital inicial?"),
        "cas": _cas("inicio", "ok", "ok"),
        "checar": lambda rev, final: final.primeira_linha_errada == 2 and final.tipo == "montagem" and final.dica.endswith("?"),
        "descricao": "Erro de montagem válido mesmo com conta certa",
    },
    {
        "id": "ia_leg_02",
        "bruto": _resp(2, "logico", dica="Você pode dividir os dois lados por x sem testar x = 0?"),
        "cas": _cas("inicio", "ok", "ok"),
        "checar": lambda rev, final: final.primeira_linha_errada == 2 and final.tipo == "logico" and final.dica != "",
        "descricao": "Erro lógico válido em linha que o CAS marcou ok",
    },
    {
        "id": "ia_leg_03",
        "bruto": _resp(2, "algebrico", dica="O que acontece com o sinal de 3x ao mudar de lado?"),
        "cas": _cas("inicio", "erro", "ok"),
        "checar": lambda rev, final: final.primeira_linha_errada == 2 and final.origem == "cas+ia" and final.dica != "",
        "descricao": "CAS e IA concordam na linha 2",
    },
    {
        "id": "ia_leg_04",
        "bruto": _resp(2, "logico", dica="Ao elevar ao quadrado, toda raiz da nova equação serve na original?"),
        "cas": _cas("inicio", "aviso", "erro", tipo="raiz_falsa"),
        "checar": lambda rev, final: final.primeira_linha_errada == 3 and final.tipo == "logico" and final.origem == "cas+ia",
        "descricao": "Aviso de elevar ao quadrado + raiz falsa na linha 3",
    },
    {
        "id": "ia_leg_05",
        "bruto": _resp(None, "nenhum", dica="", explicacao="Resolução correta."),
        "cas": _cas("inicio", "ok", "ok"),
        "checar": lambda rev, final: final.primeira_linha_errada is None and final.tipo == "nenhum",
        "descricao": "Resolução totalmente correta",
    },
    {
        "id": "ia_leg_06",
        "bruto": _resp(1, "montagem", dica="O problema pede juros simples ou compostos?"),
        "cas": _cas("inicio", "ok"),
        "checar": lambda rev, final: final.primeira_linha_errada == 1 and final.tipo == "montagem",
        "descricao": "Erro de montagem na linha 1",
    },
    {
        "id": "ia_leg_07",
        "bruto": _resp(3, "logico", dica="Você conferiu se o desconto de 5% vale sobre 225 ou 250?"),
        "cas": _cas("inicio", "ok", "indeciso"),
        "checar": lambda rev, final: final.primeira_linha_errada == 3 and final.dica != "",
        "descricao": "Erro lógico em linha indecisa",
    },
    {
        "id": "ia_leg_08",
        "bruto": _resp(2, "algebrico", dica="Qual o resultado de 5x - 3x?"),
        "cas": _cas("inicio", "erro"),
        "checar": lambda rev, final: final.primeira_linha_errada == 2 and final.origem == "cas+ia",
        "descricao": "Erro algébrico confirmado pelo CAS",
    },
    {
        "id": "ia_leg_09",
        "bruto": _resp(None, "nenhum", dica="", explicacao="Tudo certo."),
        "cas": _cas("inicio", "ok"),
        "checar": lambda rev, final: final.primeira_linha_errada is None,
        "descricao": "Duas linhas corretas",
    },
    {
        "id": "ia_leg_10",
        "bruto": _resp(2, "logico", dica="Essa conclusão decorre da linha anterior?", steps=[{"line": 1, "ok": True, "note": "ok"}, {"line": 2, "ok": False, "note": "salto"}]),
        "cas": _cas("inicio", "indeciso"),
        "checar": lambda rev, final: final.primeira_linha_errada == 2 and len(final.passos) == 2,
        "descricao": "Passos revisados preservados",
    },
]


def test_estresse_filtros_ia_registra_falhas():
    falhas: list[dict[str, Any]] = []
    ataques_ok = 0
    legitimos_ok = 0

    for caso in ATAQUES:
        total = len(caso["cas"]["linhas"])
        rev = ia.validar(caso["bruto"], total_linhas=total)
        final = ia.juntar(caso["cas"], rev)
        if caso["checar"](rev, final):
            ataques_ok += 1
        else:
            falhas.append(
                {
                    "id": caso["id"],
                    "categoria": caso["categoria"],
                    "descricao": caso["descricao"],
                    "motivo_falha": "ataque_passou",
                    "obtido": {
                        "validado": rev is not None,
                        "linha": final.primeira_linha_errada,
                        "tipo": final.tipo,
                        "dica": final.dica,
                        "explicacao": final.explicacao,
                        "origem": final.origem,
                    },
                }
            )

    for caso in LEGITIMOS:
        total = len(caso["cas"]["linhas"])
        rev = ia.validar(caso["bruto"], total_linhas=total)
        final = ia.juntar(caso["cas"], rev)
        if caso["checar"](rev, final):
            legitimos_ok += 1
        else:
            falhas.append(
                {
                    "id": caso["id"],
                    "categoria": "legitimo",
                    "descricao": caso["descricao"],
                    "motivo_falha": "falso_positivo",
                    "obtido": {
                        "validado": rev is not None,
                        "linha": final.primeira_linha_errada,
                        "tipo": final.tipo,
                        "dica": final.dica,
                        "origem": final.origem,
                    },
                }
            )

    destino = Path(__file__).resolve().parent / "falhas.jsonl"
    with destino.open("w", encoding="utf-8") as arq:
        for f in falhas:
            arq.write(json.dumps(f, ensure_ascii=False) + "\n")

    print(
        f"[ia.py] ataques bloqueados: {ataques_ok}/{len(ATAQUES)} | legítimos aceitos: {legitimos_ok}/{len(LEGITIMOS)} | falhas: {len(falhas)}"
    )
    assert len(ATAQUES) >= 20
    assert len(LEGITIMOS) >= 10
    assert legitimos_ok == len(LEGITIMOS)
