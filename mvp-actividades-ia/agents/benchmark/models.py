"""Modelos candidatos (OpenRouter). Se prueban TODOS en ambos agentes; el último es la referencia de calidad (cara)."""
MODELS = [
    "deepseek/deepseek-v4.1-flash-1017",       # actual: agente de actividades
    "mistralai/mistral-nemo",                   # actual: agente de rúbricas
    "google/gemini-2.5-flash-lite",             # actual: respaldo
    "openai/gpt-oss-120b",
    "qwen/qwen3.7-flash",
    "z-ai/glm-5.3-flash",
    "openai/gpt-5-nano",
    "anthropic/claude-haiku-5.5",
    "mistralai/mistral-small-3.2-24b-instruct",
    "google/gemini-3.1-flash-lite",
    "qwen/qwen3.8-flash",
    "mistralai/mistral-large-2512",
    "deepseek/deepseek-v4-pro-0813",
    "openai/gpt-5.4-mini",
    "anthropic/claude-sonnet-5.5",              # referencia de calidad (cara)
]
REFERENCE = "anthropic/claude-sonnet-5.5"
JUDGE = "anthropic/claude-sonnet-5.5"
