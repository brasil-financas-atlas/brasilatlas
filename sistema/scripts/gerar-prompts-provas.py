"""Extrai os prompts de sistema do protótipo (apps/web/src/provas/py/) sem editá-los e gera
apps/api/src/ia/prompts-provas.gerado.ts com o resumo SHA-256 e metadados de cada etapa.

Uso:
  python sistema/scripts/gerar-prompts-provas.py
  python sistema/scripts/gerar-prompts-provas.py --verificar
"""
from __future__ import annotations

import ast
import hashlib
import itertools
import json
import sys
from pathlib import Path

RAIZ_SISTEMA = Path(__file__).resolve().parents[1]
PASTA_PY = RAIZ_SISTEMA / "apps" / "web" / "src" / "provas" / "py"
ARQUIVO_SAIDA = RAIZ_SISTEMA / "apps" / "api" / "src" / "ia" / "prompts-provas.gerado.ts"


def _carregar_constantes_str(arquivo: Path, externos: dict[str, object] | None = None) -> dict[str, object]:
    """Avalia apenas atribuições literais/constantes do arquivo Python via AST (sem executá-lo)."""
    arvore = ast.parse(arquivo.read_text(encoding="utf-8"), filename=str(arquivo))
    env: dict[str, object] = dict(externos or {})

    def avaliar(no: ast.AST) -> object:
        if isinstance(no, ast.Constant) and isinstance(no.value, (str, int, float, bool)):
            return no.value
        if isinstance(no, ast.Dict):
            return {avaliar(k): avaliar(v) for k, v in zip(no.keys, no.values) if k is not None}
        if isinstance(no, ast.Name) and no.id in env:
            return env[no.id]
        if isinstance(no, ast.Attribute) and isinstance(no.value, ast.Name):
            chave = f"{no.value.id}.{no.attr}"
            if chave in env:
                return env[chave]
        if isinstance(no, ast.BinOp) and isinstance(no.op, ast.Add):
            esq, dir_ = avaliar(no.left), avaliar(no.right)
            if isinstance(esq, str) and isinstance(dir_, str):
                return esq + dir_
        raise ValueError("expressão não suportada")

    for stmt in arvore.body:
        if isinstance(stmt, ast.Assign) and len(stmt.targets) == 1 and isinstance(stmt.targets[0], ast.Name):
            nome = stmt.targets[0].id
            try:
                env[nome] = avaliar(stmt.value)
            except ValueError:
                pass
    return env


def extrair_prompts(pasta_py: Path = PASTA_PY) -> list[dict[str, object]]:
    """Devolve a lista determinística de {sha256, origem, maxTokens, pensar, texto} do protótipo."""
    ge = _carregar_constantes_str(pasta_py / "grade_exam.py")
    rx = _carregar_constantes_str(
        pasta_py / "review_exam.py",
        externos={f"ge.{k}": v for k, v in ge.items()},
    )

    transcribe = ge["TRANSCRIBE_PROMPT"]
    assert isinstance(transcribe, dict)
    grade_system = str(ge["GRADE_SYSTEM"])
    score_rule = str(ge["SCORE_RULE"])
    image_rule = str(ge["IMAGE_RULE"])

    rubric_system = str(rx["RUBRIC_SYSTEM"])
    split_system = str(rx["SPLIT_SYSTEM"])
    reread_prompt = str(rx["REREAD_PROMPT"])
    item_system = str(rx["ITEM_SYSTEM"])
    fast_rule = str(rx["FAST_RULE"])
    confirm_rule = str(rx["CONFIRM_RULE"])
    evidence_prompt = str(rx["EVIDENCE_PROMPT"])
    status_rules_text = str(rx["STATUS_RULES_TEXT"])
    verify_prompt = str(rx["VERIFY_PROMPT"])
    first_step_rule_text = str(rx["FIRST_STEP_RULE_TEXT"])
    map_prompt = str(rx["MAP_PROMPT"])

    # Instruções fixas extraídas dos prompts das 4 chamadas que no protótipo vão só em `user`:
    # a ponte repete exatamente esta parte em `system` e mantém a mensagem `user` do protótipo intacta.
    sistema_releitura = reread_prompt.split("símbolo mal lido. ", 1)[1]
    sistema_evidencia = evidence_prompt.split("{line}\n\n", 1)[1]
    sistema_mapa = (
        map_prompt.split("{titles}\n\n", 1)[1].split("\n\n{pages}", 1)[0]
        + "\n\n"
        + map_prompt.split("{pages}\n\n", 1)[1].replace("{{", "{").replace("}}", "}")
    )

    itens: list[tuple[str, str, int, bool]] = [
        # (origem, texto, maxTokens, pensar)
        ("grade_exam.py:TRANSCRIBE_PROMPT[key]", str(transcribe["key"]), 4096, False),
        ("grade_exam.py:TRANSCRIBE_PROMPT[student]", str(transcribe["student"]), 4096, False),
        ("review_exam.py:MAP_PROMPT", sistema_mapa, 2000, False),
        ("review_exam.py:RUBRIC_SYSTEM", rubric_system, 12000, True),
        ("review_exam.py:SPLIT_SYSTEM", split_system, 8000, False),
        ("review_exam.py:REREAD_PROMPT", sistema_releitura, 300, False),
        ("review_exam.py:EVIDENCE_PROMPT", sistema_evidencia, 400, False),
        ("review_exam.py:VERIFY_PROMPT", verify_prompt, 8000, True),
    ]

    # review_exam.py:review_item (ITEM_SYSTEM + [SCORE_RULE] + FAST_RULE|CONFIRM_RULE)
    for com_score, confirmar in itertools.product((False, True), (False, True)):
        partes = ["ITEM_SYSTEM"]
        texto = item_system
        if com_score:
            partes.append("SCORE_RULE")
            texto += score_rule
        if confirmar:
            partes.append("CONFIRM_RULE")
            texto += confirm_rule
            max_tok, pensar = 12000, True
        else:
            partes.append("FAST_RULE")
            texto += fast_rule
            max_tok, pensar = 1500, False
        itens.append((f"review_exam.py:review_item({'+'.join(partes)})", texto, max_tok, pensar))

    # review_exam.py:hybrid_question e grade_exam.py:grade
    # (GRADE_SYSTEM + [SCORE_RULE] + [STATUS_RULES_TEXT] + [FIRST_STEP_RULE_TEXT] + [IMAGE_RULE])
    for com_score, com_status, com_first, com_imagem in itertools.product((False, True), repeat=4):
        partes = ["GRADE_SYSTEM"]
        texto = grade_system
        if com_score:
            partes.append("SCORE_RULE")
            texto += score_rule
        if com_status:
            partes.append("STATUS_RULES_TEXT")
            texto += status_rules_text
        if com_first:
            partes.append("FIRST_STEP_RULE_TEXT")
            texto += first_step_rule_text
        if com_imagem:
            partes.append("IMAGE_RULE")
            texto += image_rule
        origem = f"review_exam.py:hybrid_question({'+'.join(partes)})"
        itens.append((origem, texto, 16000, True))

    resultado: list[dict[str, object]] = []
    vistos: set[str] = set()
    for origem, texto, max_tok, pensar in itens:
        digest = hashlib.sha256(texto.encode("utf-8")).hexdigest()
        if digest in vistos:
            raise RuntimeError(f"resumo duplicado para {origem}: {digest}")
        vistos.add(digest)
        resultado.append({
            "sha256": digest,
            "origem": origem,
            "maxTokens": max_tok,
            "pensar": pensar,
            "texto": texto,
        })
    return resultado


def gerar_conteudo_ts(pasta_py: Path = PASTA_PY) -> str:
    entradas = extrair_prompts(pasta_py)
    linhas = [
        "/*",
        " * ARQUIVO GERADO — NÃO EDITE À MÃO.",
        " * Lista branca dos prompts de sistema do protótipo de provas (apps/web/src/provas/py/).",
        " * Para regenerar após alterar o protótipo: python sistema/scripts/gerar-prompts-provas.py",
        " */",
        "",
        "export interface PromptProvaPermitido {",
        "  readonly origem: string;",
        "  readonly maxTokens: number;",
        "  readonly pensar: boolean;",
        "}",
        "",
        "export const PROMPTS_PROVAS: Readonly<Record<string, PromptProvaPermitido>> = {",
    ]
    for e in entradas:
        linhas.append(
            f"  {json.dumps(e['sha256'])}: {{ "
            f"origem: {json.dumps(e['origem'], ensure_ascii=False)}, "
            f"maxTokens: {e['maxTokens']}, "
            f"pensar: {'true' if e['pensar'] else 'false'} }},"
        )
    linhas.append("};")
    linhas.append("")
    return "\n".join(linhas)


def main() -> int:
    esperado = gerar_conteudo_ts()
    if "--verificar" in sys.argv:
        atual = ARQUIVO_SAIDA.read_text(encoding="utf-8") if ARQUIVO_SAIDA.exists() else ""
        if atual != esperado:
            print(
                f"ERRO: {ARQUIVO_SAIDA} está desatualizado. Rode: python sistema/scripts/gerar-prompts-provas.py",
                file=sys.stderr,
            )
            return 1
        print(f"OK: {len(extrair_prompts())} prompts conferidos em {ARQUIVO_SAIDA.name}.")
        return 0
    ARQUIVO_SAIDA.write_text(esperado, encoding="utf-8", newline="\n")
    print(f"Gerado {ARQUIVO_SAIDA} com {len(extrair_prompts())} prompts.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
