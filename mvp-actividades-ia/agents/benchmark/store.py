"""Resultados del benchmark en JSON Lines (permite reanudar sin repetir corridas ya pagadas)."""
import json
import threading
from pathlib import Path

RESULTS = Path(__file__).resolve().parent / "results"
_lock = threading.Lock()


def path(name: str) -> Path:
    RESULTS.mkdir(exist_ok=True)
    return RESULTS / f"{name}.jsonl"


def load(name: str) -> list[dict]:
    file = path(name)
    if not file.exists():
        return []
    return [json.loads(line) for line in file.read_text(encoding="utf-8").splitlines() if line.strip()]


def append(name: str, record: dict) -> None:
    with _lock, path(name).open("a", encoding="utf-8") as file:
        file.write(json.dumps(record, ensure_ascii=False) + "\n")
