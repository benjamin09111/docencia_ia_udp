"""Juez ciego: un modelo fuerte puntúa, en una sola llamada por escenario, todas las propuestas anonimizadas y mezcladas."""
import json
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from benchmark import bench_llm, store  # noqa: E402
from benchmark.models import JUDGE  # noqa: E402
from benchmark.run_benchmark import RUBRIC_SCENARIOS  # noqa: E402
from benchmark.scenarios import SCENARIOS  # noqa: E402

ACTIVITY_PROMPT = """
Eres un evaluador experto en diseño didáctico universitario. Recibes los parámetros que fijó un docente y varias propuestas
ANÓNIMAS (C01, C02...) generadas por distintos modelos para esos mismos parámetros. Puntúa cada propuesta de 1 a 10 en:
- fidelidad: respeta tipo, dinámica, modalidad, duración o plazo, personas por grupo e indicaciones; no mezcla otras tareas.
- autosuficiencia: el entregable del estudiante trae TODO el material (caso, preguntas, ejercicios, roles, datos) completo y
  redactado; el estudiante puede trabajar sin ayuda externa. Penaliza referencias a material inexistente ("ver anexo").
- pedagogia: pertinencia al contenido, nivel universitario, progresión, coherencia entre objetivo, tareas y entrega.
- claridad: redacción en español formal y claro dirigida al estudiante, instrucciones accionables, sin ambigüedades.
- guia: SOLO si hay guía docente: utilidad práctica, tiempos realistas y coherentes. Si no hay guía, null.
- general: tu valoración global (no es un promedio mecánico).
También lista en "problemas" (máximo 3, frases cortas) los defectos reales: errores conceptuales, contradicciones, puntajes o fechas
inventados, material faltante, tiempos irreales, texto fuera de tarea. Sé exigente y discrimina: usa todo el rango, reserva 9-10
para trabajo sobresaliente y no premies la longitud por sí sola.
Responde SOLO JSON: {"evaluaciones":[{"id":"C01","fidelidad":7,"autosuficiencia":6,"pedagogia":7,"claridad":8,"guia":null,"general":7,"problemas":["..."]}]}
Incluye exactamente una evaluación por propuesta.
""".strip()

RUBRIC_PROMPT = """
Eres un evaluador experto en evaluación auténtica universitaria. Recibes una actividad (entregable del estudiante), los parámetros
de la rúbrica pedidos por el docente y varias rúbricas ANÓNIMAS (C01, C02...) de distintos modelos. Puntúa cada una de 1 a 10 en:
- alineacion: los criterios evalúan realmente lo que la actividad pide entregar y su objetivo; cubren lo esencial sin redundancias.
- observabilidad: los descriptores describen evidencia observable y concreta, no juicios vagos ("bueno", "malo").
- progresion: los niveles son claramente distinguibles y progresivos; los nombres de nivel son adecuados.
- claridad: redacción en español formal, utilizable por un docente corrector.
- general: valoración global.
Lista en "problemas" (máximo 3) defectos reales. Sé exigente, usa todo el rango, no premies la longitud por sí sola.
Responde SOLO JSON: {"evaluaciones":[{"id":"C01","alineacion":7,"observabilidad":6,"progresion":7,"claridad":8,"general":7,"problemas":["..."]}]}
Incluye exactamente una evaluación por propuesta.
""".strip()


def judge_scenario(kind, scenario_id, candidates, extra, judge_model=JUDGE, tag=""):
    order = list(candidates)
    random.Random(f"{kind}-{scenario_id}").shuffle(order)
    labels = {f"C{index:02d}": item for index, item in enumerate(order, start=1)}
    request = SCENARIOS[scenario_id][0]
    data = {"parametrosDelDocente": {key: value for key, value in request.items() if key not in ("courseId", "contentIndex") and value is not None},
            **extra, "propuestas": {label: item["output"] for label, item in labels.items()}}
    messages = [{"role": "system", "content": ACTIVITY_PROMPT if kind == "activity" else RUBRIC_PROMPT},
                {"role": "user", "content": "<datos>\n" + json.dumps(data, ensure_ascii=False) + "\n</datos>\nEvalúa todas las propuestas."}]
    reply = bench_llm.call(messages, judge_model, 0, 16000)
    content = reply["content"].strip().removeprefix("```json").removesuffix("```").strip()
    entries = json.loads(content)["evaluaciones"]
    if isinstance(entries, dict):  # algunos jueces devuelven {"C01": {...}}
        entries = [{"id": key, **value} for key, value in entries.items()]
    scores = {entry["id"]: entry for entry in entries}
    for label, item in labels.items():
        store.append(f"judge{tag}_{kind}", {"scenario": scenario_id, "model": item["model"], **scores.get(label, {"general": None}), "judge_cost": reply["cost"] / len(labels)})
    return reply["cost"]


def main():
    judge_model = sys.argv[1] if len(sys.argv) > 1 else JUDGE
    tag = sys.argv[2] if len(sys.argv) > 2 else ""
    sys.stdout.reconfigure(encoding="utf-8")
    bench_llm.load_env(str(Path(__file__).resolve().parents[2] / ".env.local"))
    total, done = 0.0, {(kind, item["scenario"]) for kind in ("activity", "rubric") for item in store.load(f"judge{tag}_{kind}")}
    for kind in ("activity", "rubric"):
        results = store.load(kind)
        for scenario_id in SCENARIOS:
            ok, seen = [], set()
            for item in results:  # la primera salida válida de cada modelo (las repeticiones solo miden fiabilidad)
                if item["scenario"] == scenario_id and item["status"] == "ok" and item["output"] and item["model"] not in seen:
                    seen.add(item["model"])
                    ok.append(item)
            if (kind, scenario_id) in done or SCENARIOS[scenario_id][2] != "calidad" or len(ok) < 2:
                continue
            extra = {}
            if kind == "rubric":
                reference = next(item for item in store.load("activity") if item["scenario"] == scenario_id and item["model"] == "anthropic/claude-sonnet-5.5" and item["output"])
                extra = {"actividad": reference["output"]["entregable"], "objetivo": reference["output"]["objetivo"]}
            cost = judge_scenario(kind, scenario_id, ok, extra, judge_model, tag)
            total += cost
            print(f"juzgado {kind} {scenario_id}: {len(ok)} propuestas, ${cost:.4f}", flush=True)
    print(f"Costo del juez: ${total:.4f}")


if __name__ == "__main__":
    main()
