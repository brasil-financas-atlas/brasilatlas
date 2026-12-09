"""
Atlas Bench, parte "provas": provas sintéticas (sem dado de aluno), com gabarito digitado e resolução em letra
de mão. Em cada prova, uma questão tem um erro plantado e a outra está certa: mede erros achados e acusações falsas.

Uso (na pasta sistema/, com Pillow):  python bench/gerar_provas.py  ->  bench/dados/provas/*.png + provas.json
"""
from __future__ import annotations

import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

AQUI = Path(__file__).resolve().parent
SAIDA = AQUI / "dados" / "provas"

PROVAS = [
    {"id": "p1",
     "gabarito": ["Prova de Matemática - 9º ano",
                  "Questão 1. Resolva a equação 5x - 2 = 3x + 8.", "Solução: 5x - 3x = 8 + 2, logo 2x = 10 e x = 5.", "",
                  "Questão 2. Um produto custa R$ 200 e tem desconto de 15%. Qual o preço final?",
                  "Solução: 15% de 200 = 30. Preço final = 200 - 30 = R$ 170."],
     "aluno": ["Questão 1", "5x - 2 = 3x + 8", "5x - 3x = 8 - 2", "2x = 6", "x = 3", "",
               "Questão 2", "15% de 200 = 30", "200 - 30 = 170", "R$ 170"],
     "esperado": [{"questao": 1, "erro": True, "linha": "5x - 3x = 8 - 2"}, {"questao": 2, "erro": False}]},
    {"id": "p2",
     "gabarito": ["Prova de Matemática - 9º ano",
                  "Questão 1. Resolva 2x + 3 = 11.", "Solução: 2x = 8, logo x = 4.", "",
                  "Questão 2. Resolva x² = 5x.", "Solução: x² - 5x = 0, x(x - 5) = 0, logo x = 0 ou x = 5."],
     "aluno": ["Questão 1", "2x + 3 = 11", "2x = 8", "x = 4", "", "Questão 2", "x² = 5x", "x = 5"],
     "esperado": [{"questao": 1, "erro": False}, {"questao": 2, "erro": True, "linha": "x = 5"}]},
    {"id": "p3",
     "gabarito": ["Prova de Matemática - 1º ano do ensino médio",
                  "Questão 1. Quanto R$ 1000 viram depois de 2 anos a juros compostos de 10% ao ano?",
                  "Solução: M = 1000 · 1,1² = 1000 · 1,21 = R$ 1210.", "",
                  "Questão 2. Resolva 4x = 20.", "Solução: x = 20/4 = 5."],
     "aluno": ["Questão 1", "M = 1000 · (1 + 0,1 · 2)", "M = 1000 · 1,2", "M = 1200", "",
               "Questão 2", "4x = 20", "x = 20/4", "x = 5"],
     "esperado": [{"questao": 1, "erro": True, "linha": "M = 1000 · (1 + 0,1 · 2)"}, {"questao": 2, "erro": False}]},
    {"id": "p4",
     "gabarito": ["Prova de Matemática - 9º ano",
                  "Questão 1. Resolva 3x - 7 = 2x + 1.", "Solução: 3x - 2x = 1 + 7, logo x = 8.", "",
                  "Questão 2. Uma camisa de R$ 80 teve desconto de 10%. Qual o preço final?",
                  "Solução: 10% de 80 = 8. Preço final = 80 - 8 = R$ 72."],
     "aluno": ["Questão 1", "3x - 7 = 2x + 1", "3x - 2x = 1 + 7", "x = 8", "",
               "Questão 2", "80 - 10 = 70", "R$ 70"],
     "esperado": [{"questao": 1, "erro": False}, {"questao": 2, "erro": True, "linha": "80 - 10 = 70"}]},
    {"id": "p5",
     "gabarito": ["Prova de Matemática - 9º ano",
                  "Questão 1. Resolva x² = 25.", "Solução: x = 5 ou x = -5.", "",
                  "Questão 2. Calcule a área de um triângulo de base 6 cm e altura 4 cm.",
                  "Solução: A = b · h / 2 = 6 · 4 / 2 = 12 cm²."],
     "aluno": ["Questão 1", "x² = 25", "x = 5", "", "Questão 2", "A = b · h / 2", "A = 6 · 4 / 2", "A = 12 cm²"],
     "esperado": [{"questao": 1, "erro": True, "linha": "x = 5"}, {"questao": 2, "erro": False}]},
]


def pagina(linhas, fonte, tam, cor):
    img = Image.new("RGB", (1240, 1754), "white")
    d = ImageDraw.Draw(img)
    f = ImageFont.truetype(fonte, tam)
    y = 90
    for t in linhas:
        d.text((90, y), t, fill=cor, font=f)
        y += int(tam * 1.7)
    return img


def main():
    SAIDA.mkdir(parents=True, exist_ok=True)
    manifesto = []
    for i, p in enumerate(PROVAS):
        letra = ["C:/Windows/Fonts/Inkfree.ttf", "C:/Windows/Fonts/segoepr.ttf"][i % 2]
        pagina(p["gabarito"], "C:/Windows/Fonts/arial.ttf", 30, "black").save(SAIDA / f"{p['id']}_gabarito.png")
        pagina(p["aluno"], letra, 52, (20, 30, 110)).save(SAIDA / f"{p['id']}_aluno.png")
        manifesto.append({"id": p["id"], "gabarito_texto": "\n".join(p["gabarito"]), "esperado": p["esperado"]})
    (SAIDA / "provas.json").write_text(json.dumps(manifesto, ensure_ascii=False, indent=1), encoding="utf-8")
    print(len(manifesto), "provas ->", SAIDA)


if __name__ == "__main__":
    main()
