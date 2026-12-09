"""Central settings of the reviewer (what the autopilot experiments change).

Two ways to load:
  normal   DEFAULTS + <ATLAS_DATA>/avaliacao/config_atual.json (what the app and the CLI use)
  isolated ATLAS_CFG=<file.json> with a COMPLETE config; config_atual.json is ignored (the autopilot always uses this)

Any problem (missing file, bad JSON, unknown key, wrong type) prints a warning and falls back to DEFAULTS for
that key: a broken config never stops a review.
"""
from __future__ import annotations

import hashlib
import json
import os
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent

DEFAULTS = {
    "IMAGES": True,
    "IMAGE_LONG_SIDE": 1400,
    "MAX_IMAGE_PAGES": 4,
    "VOTES": 1,
    "STEP_GUARD": False,
    "STEP_FACTS": True,
    "OCR_GUARD": False,
    "SECOND_READER": False,
    "MAIN_TEMPERATURE": 0.3,
    "MAIN_MAX_TOKENS": 16000,
    "STATUS_RULES": False,
    "FIRST_STEP_RULE": False,
    "VERIFY_ACCUSED": False,
    "QUESTION_WORKERS": 2,
    "THINK_MAIN": True,
    "FAST_FIRST": False,
    "FINAL_MISMATCH_CHECK": False,
}
TYPES = {"IMAGES": bool, "IMAGE_LONG_SIDE": int, "MAX_IMAGE_PAGES": int, "VOTES": int, "STEP_GUARD": bool,
         "STEP_FACTS": bool, "OCR_GUARD": bool, "SECOND_READER": bool, "MAIN_TEMPERATURE": float,
         "MAIN_MAX_TOKENS": int, "STATUS_RULES": bool, "FIRST_STEP_RULE": bool,
         "VERIFY_ACCUSED": bool, "QUESTION_WORKERS": int,
         "THINK_MAIN": bool, "FAST_FIRST": bool, "FINAL_MISMATCH_CHECK": bool}
RANGES = {"IMAGE_LONG_SIDE": (400, 3000), "MAX_IMAGE_PAGES": (0, 8), "VOTES": (1, 5),
          "MAIN_TEMPERATURE": (0.0, 1.5), "MAIN_MAX_TOKENS": (1000, 32000),
          "QUESTION_WORKERS": (1, 4)}


def data_root() -> Path:
    return Path(os.environ.get("ATLAS_DATA") or ROOT)


def config_path() -> Path:
    """The file the app reads in normal mode."""
    return data_root() / "avaliacao" / "config_atual.json"


def _warn(msg: str):
    print(f"[config] aviso: {msg}", file=sys.stderr, flush=True)


def validate(raw: dict) -> dict:
    """Only whitelisted keys with the right type and range survive; everything else -> warning."""
    out = {}
    if not isinstance(raw, dict):
        _warn("configuração não é um objeto JSON; usando os padrões")
        return out
    for k, v in raw.items():
        if k.startswith("_"):
            continue  # comments / metadata
        t = TYPES.get(k)
        if t is None:
            _warn(f"chave desconhecida ignorada: {k}")
            continue
        if t is bool and not isinstance(v, bool):
            _warn(f"{k} deve ser true/false; ignorado")
            continue
        if t is int and (isinstance(v, bool) or not isinstance(v, int)):
            _warn(f"{k} deve ser inteiro; ignorado")
            continue
        if t is float:
            if isinstance(v, bool) or not isinstance(v, (int, float)):
                _warn(f"{k} deve ser número; ignorado")
                continue
            v = float(v)
        lo_hi = RANGES.get(k)
        if lo_hi and not lo_hi[0] <= v <= lo_hi[1]:
            _warn(f"{k}={v} fora de {lo_hi}; ignorado")
            continue
        out[k] = v
    return out


def _read(path: Path) -> dict:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return {}
    except Exception as e:  # noqa: BLE001
        _warn(f"não consegui ler {path} ({e}); usando os padrões")
        return {}


def load() -> tuple[dict, str]:
    """(effective config, source description)."""
    iso = os.environ.get("ATLAS_CFG")
    if iso:
        p = Path(iso)
        raw = _read(p)
        missing = set(DEFAULTS) - set(raw)
        if not p.exists():
            _warn(f"ATLAS_CFG={iso} não existe; usando os padrões")
        elif missing:
            _warn(f"ATLAS_CFG incompleto (faltam {sorted(missing)}); faltantes vêm dos padrões")
        return {**DEFAULTS, **validate(raw)}, f"isolado:{p}"
    p = config_path()
    return {**DEFAULTS, **validate(_read(p))}, (f"arquivo:{p}" if p.exists() else "padroes")


def hash_of(cfg: dict) -> str:
    canon = json.dumps({k: cfg[k] for k in sorted(DEFAULTS)}, sort_keys=True)
    return hashlib.sha256(canon.encode()).hexdigest()[:12]


def effective() -> dict:
    cfg, src = load()
    return {"config": cfg, "hash": hash_of(cfg), "fonte": src}


def apply(module) -> dict:
    """Set the module's globals (review_exam.IMAGES, ...) from the effective config."""
    cfg, _ = load()
    for k, v in cfg.items():
        setattr(module, k, v)
    return cfg


def save_atomic(cfg: dict, path: Path | None = None) -> Path:
    """Write a complete, validated config atomically (temp file + os.replace)."""
    path = Path(path or config_path())
    good = {**DEFAULTS, **validate(cfg)}
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(prefix=".cfg_", suffix=".json", dir=str(path.parent))
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        json.dump(good, f, ensure_ascii=False, indent=1)
    os.replace(tmp, path)
    return path
