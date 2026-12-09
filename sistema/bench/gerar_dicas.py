"""
Atlas Bench, parte "dicas": resoluções com UM erro plantado, rotuladas pelo verificador do caderno.

Nenhum dado de aluno: cada caso sai de um modelo de erro com números sorteados (semente fixa). Só entra o caso
em que o verificador (sistema/apps/web/src/caderno/cas/cas.py) prova o erro na linha esperada; o tipo do erro
gravado é o que ELE devolve. Assim o conjunto mede a IA contra o que o produto realmente mostra.

Uso (na pasta sistema/):  python bench/gerar_dicas.py  ->  bench/dados/dicas.json
"""
from __future__ import annotations

import json
import random
import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI.parent / "apps" / "web" / "src" / "caderno" / "cas"))
import cas  # noqa: E402

rnd = random.Random(2026)
f = lambda v: str(v).replace(".", ",")  # noqa: E731 - vírgula decimal, como o aluno escreve


def sinal():
    a, c = rnd.randint(4, 9), rnd.randint(1, 3)
    x = rnd.randint(2, 9)
    b = rnd.randint(1, 9)
    d = (a - c) * x - b
    if d <= 0:
        return None
    enun = f"Resolva: {a}x - {b} = {c}x + {d}."
    errado = (d - b) / (a - c)
    linhas = [f"{a}x - {b} = {c}x + {d}", f"{a}x - {c}x = {d} - {b}", f"{a - c}x = {d - b}", f"x = {f(round(errado, 2))}"]
    return enun, linhas, f"x = {x}", 2


def sinal_simples():
    b, x = rnd.randint(2, 9), rnd.randint(3, 12)
    a = rnd.randint(2, 5)
    c = a * x + b
    enun = f"Resolva: {a}x + {b} = {c}."
    linhas = [f"{a}x + {b} = {c}", f"{a}x = {c} + {b}", f"{a}x = {c + b}", f"x = {f(round((c + b) / a, 2))}"]
    return enun, linhas, f"x = {x}", 2


def passo_invalido():
    a, x = rnd.randint(2, 9), rnd.randint(2, 9)
    c = a * x
    enun = f"Resolva: {a}x = {c}."
    linhas = [f"{a}x = {c}", f"x = {c} - {a}", f"x = {c - a}"]
    return enun, linhas, f"x = {x}", 2


def porcentagem():
    p = rnd.choice([100, 120, 150, 200, 250, 300, 400, 500, 800])
    d = rnd.choice([5, 10, 15, 20, 25, 30])
    certo = p * (100 - d) / 100
    enun = f"Um produto de R$ {p} teve desconto de {d}%. Qual o preço final?"
    linhas = [f"{p} - {d}", f"= {p - d}"]
    return enun, linhas, f"R$ {f(certo)}", 1


def virgula():
    p = rnd.choice([120, 250, 300, 480, 640])
    t = rnd.choice([5, 8, 12])
    fator = 1 + t / 100
    errado = p * fator * 10
    enun = f"Um valor de R$ {p} aumentou {t}%. Qual o novo valor?"
    linhas = [f"{p} \\cdot {f(round(fator, 2))}", f"= {f(round(errado, 2))}"]
    return enun, linhas, f"R$ {f(round(p * fator, 2))}", 2


def conta():
    a, b = rnd.randint(12, 49), rnd.randint(3, 9)
    erro = rnd.choice([-10, -1, 1, 10])
    enun = f"Calcule {a} vezes {b}."
    linhas = [f"{a} \\cdot {b}", f"= {a * b + erro}"]
    return enun, linhas, f"{a * b}", 2


def perdeu_solucoes():
    k = rnd.randint(2, 9)
    enun = f"Resolva: x^2 = {k}x."
    linhas = [f"x^2 = {k}x", f"x = {k}"]
    return enun, linhas, f"x = 0 ou x = {k}", 2


def faltou_solucao():
    k = rnd.randint(2, 9)
    enun = f"Resolva: x^2 = {k * k}."
    linhas = [f"x^2 = {k * k}", f"x = {k}"]
    return enun, linhas, f"x = {k} ou x = -{k}", 2


def raiz_falsa():
    # sqrt(x + a) = x  com raízes r1 > 0 e r2 < 0: x^2 - x - a = 0
    r1 = rnd.randint(2, 6)
    r2 = -(r1 - 1)
    a = -r1 * r2
    enun = f"Resolva: raiz quadrada de (x + {a}) = x."
    linhas = [f"\\sqrt{{x + {a}}} = x", f"x + {a} = x^2", f"x^2 - x - {a} = 0", f"x = {r1} ou x = {r2}"]
    return enun, linhas, f"x = {r1}", 4


def juros_montagem():
    c = rnd.choice([1000, 2000, 5000])
    i = rnd.choice([5, 10])
    n = rnd.choice([2, 3])
    certo = round(c * (1 + i / 100) ** n, 2)
    enun = f"Quanto R$ {c} viram depois de {n} anos a juros compostos de {i}% ao ano?"
    simples = c * (1 + i / 100 * n)
    linhas = [f"M = {c} \\cdot (1 + {f(i / 100)} \\cdot {n})", f"= {f(round(simples, 2))}"]
    return enun, linhas, f"R$ {f(certo)}", 1


MODELOS = [sinal, sinal_simples, passo_invalido, porcentagem, virgula, conta, perdeu_solucoes, faltou_solucao,
           raiz_falsa, juros_montagem]


def main():
    casos, vistos, descartes = [], set(), {}
    alvo_por_modelo = 12
    for modelo in MODELOS:
        feitos, tentativas = 0, 0
        while feitos < alvo_por_modelo and tentativas < 200:
            tentativas += 1
            caso = modelo()
            if not caso:
                continue
            enun, linhas, gabarito, linha_esperada = caso
            if enun in vistos:
                continue
            r = cas.verificar(linhas, gabarito, enun)
            # o erro plantado tem de ser o que o produto mostra: primeiro erro na linha esperada, ou
            # (montagem, raiz falsa) a resposta final que não confere
            primeiro = r.get("primeiro_erro")
            tipo = r.get("tipo_erro")
            if primeiro != linha_esperada:
                if not (primeiro is None and r.get("final") in ("nao_confere", "raiz_falsa", "faltou_solucao")):
                    descartes[modelo.__name__] = descartes.get(modelo.__name__, 0) + 1
                    continue
                tipo = r.get("final")
            vistos.add(enun)
            casos.append({"id": f"{modelo.__name__}-{feitos + 1:02d}", "modelo": modelo.__name__, "enunciado": enun,
                          "linhas": linhas, "gabarito": gabarito, "linha": linha_esperada,
                          "tipo_erro": tipo, "final": r.get("final")})
            feitos += 1
    destino = AQUI / "dados" / "dicas.json"
    destino.parent.mkdir(exist_ok=True)
    destino.write_text(json.dumps(casos, ensure_ascii=False, indent=1), encoding="utf-8")
    por_tipo = {}
    for c in casos:
        por_tipo[c["tipo_erro"]] = por_tipo.get(c["tipo_erro"], 0) + 1
    print(f"{len(casos)} casos -> {destino}")
    print("por tipo:", por_tipo)
    if descartes:
        print("descartados (o verificador não confirmou o erro plantado):", descartes)


if __name__ == "__main__":
    main()
