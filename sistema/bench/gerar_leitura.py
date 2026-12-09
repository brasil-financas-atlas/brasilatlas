"""
Atlas Bench, parte "leitura": linhas de conta desenhadas em fontes de letra de mão (sem dado de aluno), com o
texto certo de cada uma. Potência, fração e raiz são desenhadas como na folha, não escritas com ^ e /.

Uso (na pasta sistema/, com Pillow):  python bench/gerar_leitura.py  ->  bench/dados/leitura/*.png + gabarito.json
"""
from __future__ import annotations

import json
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

AQUI = Path(__file__).resolve().parent
SAIDA = AQUI / "dados" / "leitura"
FONTES = ["C:/Windows/Fonts/Inkfree.ttf", "C:/Windows/Fonts/segoepr.ttf", "C:/Windows/Fonts/segoesc.ttf"]

# (texto certo, pedaços para desenhar): n = normal, sup = expoente, frac = (cima, baixo), raiz = radicando
LINHAS = [
    ("2x + 3 = 11", [("2x + 3 = 11", "n")]),
    ("5x - 3x = 8 + 2", [("5x - 3x = 8 + 2", "n")]),
    ("x = 2 ou x = 3", [("x = 2 ou x = 3", "n")]),
    ("= 1,21", [("= 1,21", "n")]),
    ("250 * 0,9 = 225", [("250 · 0,9 = 225", "n")]),
    ("x^2 - 5x + 6 = 0", [("x", "n"), ("2", "sup"), (" - 5x + 6 = 0", "n")]),
    ("M = 1000 * 1,01^24", [("M = 1000 · 1,01", "n"), ("24", "sup")]),
    ("3/4 + 1/2 = 5/4", [(("3", "4"), "frac"), (" + ", "n"), (("1", "2"), "frac"), (" = ", "n"), (("5", "4"), "frac")]),
    ("sqrt(x + 2) = x", [(("x + 2"), "raiz"), (" = x", "n")]),
    ("x^2 = 9", [("x", "n"), ("2", "sup"), (" = 9", "n")]),
    ("4x = 20", [("4x = 20", "n")]),
    ("x = 20/4", [("x = ", "n"), (("20", "4"), "frac")]),
    ("x = 5", [("x = 5", "n")]),
    ("y = 3x - 7", [("y = 3x - 7", "n")]),
    ("2(x + 4) = 18", [("2(x + 4) = 18", "n")]),
    ("2x + 8 = 18", [("2x + 8 = 18", "n")]),
    ("1500 * 0,12 = 180", [("1500 · 0,12 = 180", "n")]),
    ("P = 200 - 30 = 170", [("P = 200 - 30 = 170", "n")]),
    ("a^2 + b^2 = c^2", [("a", "n"), ("2", "sup"), (" + b", "n"), ("2", "sup"), (" = c", "n"), ("2", "sup")]),
    ("(x - 1)(x + 4) = 0", [("(x - 1)(x + 4) = 0", "n")]),
    ("x = 1 ou x = -4", [("x = 1 ou x = -4", "n")]),
    ("v = 12/3 = 4", [("v = ", "n"), (("12", "3"), "frac"), (" = 4", "n")]),
    ("F = m * a", [("F = m · a", "n")]),
    ("2^10 = 1024", [("2", "n"), ("10", "sup"), (" = 1024", "n")]),
    ("x/3 + 2 = 5", [(("x", "3"), "frac"), (" + 2 = 5", "n")]),
    ("x = 9", [("x = 9", "n")]),
    ("0,5x = 7", [("0,5x = 7", "n")]),
    ("x = 14", [("x = 14", "n")]),
    ("sqrt(49) = 7", [(("49"), "raiz"), (" = 7", "n")]),
    ("3x - 7 = 2x + 1", [("3x - 7 = 2x + 1", "n")]),
    ("x = 8", [("x = 8", "n")]),
    ("1,05^2 = 1,1025", [("1,05", "n"), ("2", "sup"), (" = 1,1025", "n")]),
    ("10% de 80 = 8", [("10% de 80 = 8", "n")]),
    ("80 - 8 = 72", [("80 - 8 = 72", "n")]),
    ("2x^2 = 50", [("2x", "n"), ("2", "sup"), (" = 50", "n")]),
    ("x^2 = 25", [("x", "n"), ("2", "sup"), (" = 25", "n")]),
    ("x = 5 ou x = -5", [("x = 5 ou x = -5", "n")]),
    ("7/2 = 3,5", [(("7", "2"), "frac"), (" = 3,5", "n")]),
    ("A = b * h / 2", [("A = b · h / 2", "n")]),
    ("A = 6 * 4 / 2 = 12", [("A = 6 · 4 / 2 = 12", "n")]),
]


def desenhar(pedacos, fonte_arq, tam=54):
    f = ImageFont.truetype(fonte_arq, tam)
    fp = ImageFont.truetype(fonte_arq, int(tam * 0.6))
    img = Image.new("L", (1600, 170), 255)
    d = ImageDraw.Draw(img)
    x, base = 20, 44
    for conteudo, tipo in pedacos:
        if tipo == "n":
            d.text((x, base), conteudo, fill=0, font=f)
            x += d.textlength(conteudo, font=f)
        elif tipo == "sup":
            d.text((x + 2, base - 18), conteudo, fill=0, font=fp)
            x += d.textlength(conteudo, font=fp) + 6
        elif tipo == "frac":
            a, b = conteudo
            w = max(d.textlength(a, font=fp), d.textlength(b, font=fp)) + 8
            d.text((x + (w - d.textlength(a, font=fp)) / 2, base - 14), a, fill=0, font=fp)
            d.line([(x, base + 26), (x + w, base + 26)], fill=0, width=3)
            d.text((x + (w - d.textlength(b, font=fp)) / 2, base + 30), b, fill=0, font=fp)
            x += w + 6
        else:  # raiz
            w = d.textlength(conteudo, font=f)
            d.line([(x, base + 34), (x + 8, base + 54), (x + 20, base - 2), (x + 30 + w, base - 2)], fill=0, width=3)
            d.text((x + 26, base), conteudo, fill=0, font=f)
            x += w + 36
    caixa = img.point(lambda p: 255 - p).getbbox()
    img = img.crop((max(0, caixa[0] - 14), max(0, caixa[1] - 14), caixa[2] + 14, caixa[3] + 14))
    img = img.rotate(random.uniform(-2, 2), expand=True, fillcolor=255).filter(ImageFilter.GaussianBlur(0.5))
    return img.convert("RGB")


def main():
    random.seed(11)
    SAIDA.mkdir(parents=True, exist_ok=True)
    gabarito = []
    for i, (certo, pedacos) in enumerate(LINHAS):
        fonte = FONTES[i % len(FONTES)]
        nome = f"l{i:02d}.png"
        desenhar(pedacos, fonte).save(SAIDA / nome)
        gabarito.append({"arquivo": nome, "certo": certo, "fonte": Path(fonte).stem})
    (SAIDA / "gabarito.json").write_text(json.dumps(gabarito, ensure_ascii=False, indent=1), encoding="utf-8")
    print(len(gabarito), "linhas ->", SAIDA)


if __name__ == "__main__":
    main()
