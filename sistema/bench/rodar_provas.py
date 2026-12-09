"""
Atlas Bench, parte "provas": roda a pré-correção (o pipeline do protótipo, pela mesma ponte do site) nas provas
sintéticas e mede erros achados, acusações falsas, tempo e custo.

Uso (na pasta sistema/, com sympy, antlr4-python3-runtime 4.11 e, para o Claude, o pacote anthropic):
  python bench/rodar_provas.py openrouter:qwen/qwen3.6-35b-a3b   (chave em OPENROUTER_KEY ou BENCH_CHAVE_ARQUIVO)
  python bench/rodar_provas.py claude:claude-haiku-5-5           (chave em ANTHROPIC_API_KEY)
"""
from __future__ import annotations

import base64
import datetime
import json
import os
import re
import sys
import time
import urllib.request
from pathlib import Path

AQUI = Path(__file__).resolve().parent
DADOS = AQUI / "dados" / "provas"
PRECOS = {"claude-haiku-5-5": (0.10, 0.50), "claude-sonnet-5-5": (2.0, 10.0), "qwen/qwen3.6-35b-a3b": (0.10, 0.90)}
USO = {"entrada": 0, "saida": 0, "chamadas": 0}

spec = sys.argv[1] if len(sys.argv) > 1 else "openrouter:qwen/qwen3.6-35b-a3b"
tipo, _, modelo = spec.partition(":")

if tipo == "claude":
    import anthropic  # noqa: F401 - antes da ponte, que troca o httpx por um falso

sys.path.insert(0, str(AQUI.parent / "apps" / "web" / "src" / "provas" / "py"))
import ponte  # noqa: E402


def chamar_openrouter(corpo_json: str) -> str:
    """O mesmo que a rota /v1/provas/modelo do site faz: força o modelo, provedor sem retenção, streaming."""
    chave = os.environ.get("OPENROUTER_KEY") or Path(os.environ["BENCH_CHAVE_ARQUIVO"]).read_text(encoding="utf-8").strip()
    corpo = json.loads(corpo_json)
    corpo.pop("chat_template_kwargs", None)
    corpo.update(model=modelo, provider={"data_collection": "deny"}, stream=True)
    corpo["max_tokens"] = min(corpo.get("max_tokens", 4000), 16000)
    req = urllib.request.Request("https://openrouter.ai/api/v1/chat/completions", data=json.dumps(corpo).encode(),
                                 headers={"content-type": "application/json", "authorization": f"Bearer {chave}"})
    with urllib.request.urlopen(req, timeout=600) as r:
        texto = r.read().decode()
    USO["chamadas"] += 1
    for linha in texto.splitlines():
        if linha.startswith("data:") and '"usage"' in linha:
            try:
                u = json.loads(linha[5:]).get("usage") or {}
                USO["entrada"] += u.get("prompt_tokens", 0)
                USO["saida"] += u.get("completion_tokens", 0)
            except json.JSONDecodeError:
                pass
    return texto


if tipo == "openrouter":
    ponte.chamar_modelo = chamar_openrouter
elif tipo == "claude":
    ponte.llm.LLM_PROVIDER = "anthropic"
    ponte.llm.LLM_MODEL = modelo
    ponte.llm.LLM_KEY = os.environ.get("ANTHROPIC_API_KEY", "")
    original = ponte.llm._post_anthropic

    def _contando(*a, **k):
        r = original(*a, **k)
        u = r.get("usage", {})
        USO["chamadas"] += 1
        USO["entrada"] += u.get("prompt_tokens", 0)
        USO["saida"] += u.get("completion_tokens", 0)
        return r

    ponte.llm._post_anthropic = _contando
else:
    sys.exit(f"provedor desconhecido: {spec}")


def data_url(p: Path) -> str:
    return "data:image/png;base64," + base64.b64encode(p.read_bytes()).decode()


def normal(s: str) -> str:
    s = str(s or "").replace("·", "*").replace("\\cdot", "*").replace("²", "^2").replace("^{2}", "^2")
    return re.sub(r"[\s{}$\\]", "", s).replace(".", ",").lower()


def avaliar(itens: list, esperado: list) -> dict:
    acusados = [it for it in itens if it.get("status") in ("com_erros", "verificar", "incompleto")]
    plantados = [e for e in esperado if e["erro"]]
    achou = 0
    for e in plantados:
        alvo = normal(e["linha"])
        if any(alvo and alvo in normal(it.get("first_error")) for it in acusados):
            achou += 1
    # acusação falsa = item acusado que não corresponde a nenhum erro plantado
    falsas = max(0, len(acusados) - achou)
    return {"plantados": len(plantados), "achados": achou, "acusacoes_falsas": falsas, "itens": len(itens)}


def main():
    manifesto = json.loads((DADOS / "provas.json").read_text(encoding="utf-8"))
    linhas_log, total = [], {"plantados": 0, "achados": 0, "acusacoes_falsas": 0}
    t_total = time.time()
    detalhes = []
    for p in manifesto:
        pg = {"imagem": data_url(DADOS / f"{p['id']}_gabarito.png"), "texto": p["gabarito_texto"], "largura": 1240, "altura": 1754}
        pa = {"imagem": data_url(DADOS / f"{p['id']}_aluno.png"), "texto": "", "largura": 1240, "altura": 1754}
        t0 = time.time()
        try:
            saida = json.loads(ponte.revisar(json.dumps({"gabarito": [pg], "aluno": [pa], "pontuacao": False, "modo": "hibrido"}),
                                             log=lambda m: None, previa=lambda x: None))
            itens = [it for q in sorted(saida["results"], key=int) for it in saida["results"][q]]
            r = avaliar(itens, p["esperado"])
            erro = None
        except Exception as e:  # noqa: BLE001 - uma prova que falha não para o Bench
            itens, r, erro = [], {"plantados": sum(e["erro"] for e in p["esperado"]), "achados": 0, "acusacoes_falsas": 0, "itens": 0}, str(e)[:160]
        seg = round(time.time() - t0)
        for k in total:
            total[k] += r[k]
        detalhes.append({"prova": p["id"], **r, "segundos": seg, "erro": erro,
                         "itens_status": [(it.get("item"), it.get("status"), it.get("first_error")) for it in itens]})
        print(f"{p['id']}: {r['achados']}/{r['plantados']} erros achados, {r['acusacoes_falsas']} acusações falsas, {seg} s" + (f" ERRO {erro}" if erro else ""))
    preco = PRECOS.get(modelo)
    custo = (USO["entrada"] * preco[0] + USO["saida"] * preco[1]) / 1e6 if preco else None
    n = len(manifesto)
    texto = "\n".join([
        f"# Atlas Bench, provas: {spec}", "", f"Data: {datetime.datetime.now(datetime.timezone.utc).date()}", "",
        "| Medida | Valor |", "| --- | --- |",
        f"| Provas | {n} |",
        f"| Erros plantados achados | {total['achados']} de {total['plantados']} |",
        f"| Acusações falsas | {total['acusacoes_falsas']} |",
        f"| Tempo médio por prova | {round((time.time() - t_total) / n)} s |",
        f"| Chamadas ao modelo | {USO['chamadas']} |",
        f"| Custo médio por prova | {'US$ %.4f' % (custo / n) if custo is not None else 'preço desconhecido'} |",
        "",
    ])
    pasta = AQUI / "resultados" / f"{datetime.datetime.now(datetime.timezone.utc).date()}-{re.sub(r'[^a-zA-Z0-9.-]+', '_', spec)}"
    pasta.mkdir(parents=True, exist_ok=True)
    (pasta / "provas.json").write_text(json.dumps(detalhes, ensure_ascii=False, indent=1, default=str), encoding="utf-8")
    (pasta / "provas.md").write_text(texto, encoding="utf-8")
    print("\n" + texto)


if __name__ == "__main__":
    main()
