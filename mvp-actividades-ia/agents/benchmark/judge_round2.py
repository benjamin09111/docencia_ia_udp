"""Ronda 2: juzga las corridas con razonamiento apagado junto con la salida de Haiku 5.5 como ancla (mismo juez ciego)."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from benchmark import bench_llm, store  # noqa: E402
from benchmark.judge import judge_scenario  # noqa: E402

ANCHOR = "anthropic/claude-haiku-5.5"


def main():
    bench_llm.load_env(str(Path(__file__).resolve().parents[2] / ".env.local"))
    for kind in ("activity", "rubric"):
        base, new = store.load(kind), store.load(f"{kind}_noreason")
        done = {item["scenario"] for item in store.load(f"judge_r22_{kind}")}
        for scenario in sorted({item["scenario"] for item in new} - done):
            candidates = [next(item for item in base if item["scenario"] == scenario and item["model"] == ANCHOR and item["output"])]
            seen = set()
            for item in new:
                if item["scenario"] == scenario and item["status"] == "ok" and item["model"] not in seen:
                    seen.add(item["model"])
                    candidates.append(item)
            extra = {}
            if kind == "rubric":
                reference = next(item for item in store.load("activity") if item["scenario"] == scenario and item["model"] == "anthropic/claude-sonnet-5.5" and item["output"])
                extra = {"actividad": reference["output"]["entregable"], "objetivo": reference["output"]["objetivo"]}
            for model, tag in (("anthropic/claude-sonnet-5.5", "_r2"), ("openai/gpt-5.4", "_r22")):
                judge_scenario(kind, scenario, candidates, extra, model, tag)
            print(f"juzgado {kind} {scenario}: {len(candidates)} propuestas", flush=True)


if __name__ == "__main__":
    main()
