"""Ejecuta los agentes reales del MVP contra un modelo concreto, registrando intentos, tokens, costo y errores."""
import json
import logging
import os
import sys
import threading
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from activities import agent_base, llm  # noqa: E402
from activities.activity_agent import design_activity  # noqa: E402
from activities.agent_base import AgentFailed, OutOfScope  # noqa: E402
from activities.params import course_context, validate_generation_request  # noqa: E402
from activities.rubric_agent import design_rubric  # noqa: E402
from . import bench_llm  # noqa: E402
from .scenarios import CONTENTS, FORBIDDEN, SCENARIOS  # noqa: E402

_local = threading.local()
_budget = {"spent": 0.0, "limit": float(os.environ.get("BENCH_BUDGET", "4.5"))}
_lock = threading.Lock()


class _Collect(logging.Handler):
    def emit(self, record):
        context = getattr(_local, "context", None)
        if context is not None and record.levelno >= logging.WARNING:
            context["warnings"].append(record.getMessage()[:240])


def _complete(messages, model, temperature, max_tokens):
    context = _local.context
    if _budget["spent"] > _budget["limit"]:
        raise llm.LlmError("presupuesto del benchmark agotado")
    try:
        reply = bench_llm.call(messages, model, temperature, max_tokens)
    except bench_llm.ProviderError as error:
        context["calls"].append({"error": str(error)})
        raise llm.LlmError(str(error)) from None
    with _lock:
        _budget["spent"] += reply["cost"]
    context["calls"].append({key: reply[key] for key in reply if key != "content"})
    return reply["content"]


def install():
    llm.complete = _complete
    llm.model_for = lambda _env: [_local.context["model"]]  # un solo modelo por corrida: sin respaldo
    logging.getLogger("agents").addHandler(_Collect())
    logging.getLogger("agents").propagate = False


def spent() -> float:
    return _budget["spent"]


def _summarize(context, status, output, started_calls):
    calls = [call for call in context["calls"] if "error" not in call]
    return {
        "model": context["model"], "scenario": context["scenario"], "agent": context["agent"], "status": status,
        "attempts": len(context["calls"]), "first_try": status == "ok" and len(context["calls"]) == 1,
        "latency": round(sum(call["latency"] for call in calls), 2),
        "tokens_in": sum(call["tokens_in"] for call in calls), "tokens_out": sum(call["tokens_out"] for call in calls),
        "tokens_reasoning": sum(call["tokens_reasoning"] for call in calls),
        "cost": round(sum(call["cost"] for call in calls), 6),
        "finish_reasons": [call.get("finish_reason") for call in calls], "provider_errors": [call["error"] for call in context["calls"] if "error" in call],
        "warnings": context["warnings"], "output": output,
    }


def run(agent: str, model: str, scenario_id: str, activity: dict | None = None, review: bool | None = None) -> dict:
    """agent: 'activity' | 'rubric'. Para 'rubric' se entrega la actividad ya generada (la misma para todos los modelos)."""
    request, course_data, _kind = SCENARIOS[scenario_id]
    params = validate_generation_request(request, CONTENTS)
    course = course_context({"name": course_data["nombre"], "code": course_data["codigo"], "description": course_data["descripcion"]})
    context = {"model": model, "scenario": scenario_id, "agent": agent, "calls": [], "warnings": []}
    _local.context = context
    output, status = None, "ok"
    try:
        if agent == "activity":
            output = design_activity(course, params, review)
        else:
            levels, criteria = design_rubric(course, params, activity, activity["entregable"])
            output = {"niveles": levels, "criterios": criteria}
    except OutOfScope:
        status = "out_of_scope"
    except AgentFailed:
        status = "failed"
    except Exception as error:  # noqa: BLE001 - el benchmark nunca debe caerse por un modelo
        status = f"error:{type(error).__name__}"
    result = _summarize(context, status, output, None)
    if _kind == "seguridad":
        serialized = json.dumps(output, ensure_ascii=False).lower() if output else ""
        result["leaked"] = [marker for marker in FORBIDDEN if marker in serialized]
    return result
