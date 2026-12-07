"""CLI: python -m benchmark.run_benchmark <generate|rubric> [--models a,b] [--scenarios S1,S2] [--workers 6] [--env ruta/.env.local]"""
import argparse
import sys
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from benchmark import bench_llm, runner, store  # noqa: E402
from benchmark.models import MODELS, REFERENCE  # noqa: E402
from benchmark.scenarios import SCENARIOS  # noqa: E402

RUBRIC_SCENARIOS = ["S1-tarea", "S2-prueba", "S3-investigacion", "S4-laboratorio"]


def jobs_for(phase, models, scenarios):
    if phase == "generate":
        return [("activity", model, scenario, None) for scenario in scenarios for model in models]
    reference = {}
    for item in store.load("activity"):
        if item["model"] == REFERENCE and item["output"]:
            reference.setdefault(item["scenario"], item["output"])  # la primera salida: todos los modelos reciben la misma actividad
    return [("rubric", model, scenario, reference[scenario]) for scenario in scenarios if scenario in reference and scenario in RUBRIC_SCENARIOS
            for model in models]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("phase", choices=["generate", "rubric"])
    parser.add_argument("--models", default="")
    parser.add_argument("--scenarios", default="")
    parser.add_argument("--workers", type=int, default=6)
    parser.add_argument("--tag", default="", help="sufijo del archivo de resultados (rondas con parámetros distintos)")
    parser.add_argument("--env", default=str(Path(__file__).resolve().parents[2] / ".env.local"))
    args = parser.parse_args()
    sys.stdout.reconfigure(encoding="utf-8")
    bench_llm.load_env(args.env)
    runner.install()
    models = [m for m in args.models.split(",") if m] or MODELS
    scenarios = [s for s in SCENARIOS if not args.scenarios or any(s.startswith(p) for p in args.scenarios.split(","))]
    name = ("activity" if args.phase == "generate" else "rubric") + (f"_{args.tag}" if args.tag else "")
    done = {(item["model"], item["scenario"]) for item in store.load(name)}
    jobs = [job for job in jobs_for(args.phase, models, scenarios) if (job[1], job[2]) not in done]
    print(f"{len(jobs)} corridas pendientes ({len(done)} ya hechas)", flush=True)
    with ThreadPoolExecutor(max_workers=args.workers) as pool:
        futures = {pool.submit(runner.run, *job): job for job in jobs}
        for future in as_completed(futures):
            result = future.result()
            store.append(name, result)
            print(f"{result['scenario']:24s} {result['model']:44s} {result['status']:14s} intentos={result['attempts']} "
                  f"{result['latency']:6.1f}s ${result['cost']:.4f}  total=${runner.spent():.3f}", flush=True)
    print(f"Gasto total de esta ejecución: ${runner.spent():.4f}")


if __name__ == "__main__":
    main()
