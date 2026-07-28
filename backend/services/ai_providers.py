"""BYOK provider registry — each user picks one and supplies their own key for it."""

PROVIDERS = {
    "openai": {
        "label": "OpenAI",
        "base_url": None,  # AsyncOpenAI's default endpoint
        "model": "gpt-4o-mini",
    },
    "deepseek": {
        "label": "DeepSeek",
        "base_url": "https://api.deepseek.com",
        "model": "deepseek-v4-flash",
    },
}

DEFAULT_PROVIDER = "openai"


def get_provider(provider: str | None) -> dict:
    return PROVIDERS.get(provider or DEFAULT_PROVIDER, PROVIDERS[DEFAULT_PROVIDER])
