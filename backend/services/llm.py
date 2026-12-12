"""A single place to call the configured OpenAI-compatible model (a self-hosted Bifrost gateway)."""

import os

from openai import AsyncOpenAI


def is_configured() -> bool:
    return bool(os.getenv("LLM_BASE_URL") and os.getenv("LLM_API_KEY"))


async def complete(messages: list[dict], temperature: float = 0.3) -> str:
    client = AsyncOpenAI(
        base_url=os.environ["LLM_BASE_URL"],
        api_key=os.environ["LLM_API_KEY"],
        timeout=float(os.getenv("LLM_TIMEOUT_SECONDS", "60")),
        max_retries=1,
    )
    model = os.getenv("LLM_MODEL", "").strip()
    if not model:
        model = (await client.models.list()).data[0].id  # single-model keys: use what the gateway lists first
    resp = await client.chat.completions.create(model=model, temperature=temperature, messages=messages)
    return resp.choices[0].message.content or ""
