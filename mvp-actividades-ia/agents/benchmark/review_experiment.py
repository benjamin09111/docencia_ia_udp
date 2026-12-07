"""Experimento: ¿el paso revisor mejora la actividad lo suficiente como para justificar su costo y tiempo? (Haiku 5.5, S1-S6)"""
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from benchmark import bench_llm, runner, store  # noqa: E402

MODEL = "anthropic/claude-haiku-5.5"
SCENARIOS = ["S1-tarea", "S2-prueba", "S3-investigacion", "S4-laboratorio", "S5-roles", "S6-debate"]


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    bench_llm.load_env(str(Path(__file__).resolve().parents[2] / ".env.local"))
    runner.install()
    done = {(item["scenario"], item["review"]) for item in store.load("review_experiment")}
    jobs = [(s, flag) for s in SCENARIOS for flag in (False, True) if (s, flag) not in done]
    with ThreadPoolExecutor(max_workers=6) as pool:
        for (scenario, flag), result in zip(jobs, pool.map(lambda job: runner.run("activity", MODEL, job[0], None, job[1]), jobs)):
            store.append("review_experiment", {**result, "review": flag})
            print(f"{scenario:18s} revisor={flag!s:5s} {result['status']:8s} llamadas={result['attempts']} {result['latency']:5.1f}s ${result['cost']:.4f}", flush=True)
    print(f"Gasto: ${runner.spent():.4f}")


if __name__ == "__main__":
    main()
