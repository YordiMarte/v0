import logging
from functools import lru_cache

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from openai import OpenAI, OpenAIError

from assistant.errors import AssistantUnavailable

logger = logging.getLogger(__name__)


@lru_cache(maxsize=1)
def _client() -> OpenAI:
    provider = settings.LLM_PROVIDER
    if provider == "ollama":
        # Ollama speaks the OpenAI API; the SDK requires a key but Ollama ignores it.
        # No retries: a retry would double an already long wait.
        return OpenAI(
            base_url=settings.LLM_BASE_URL,
            api_key="ollama",
            timeout=settings.LLM_TIMEOUT_SECONDS,
            max_retries=0,
        )
    if provider == "openai":
        if not settings.OPENAI_API_KEY:
            raise ImproperlyConfigured("OPENAI_API_KEY is not set.")
        return OpenAI(
            api_key=settings.OPENAI_API_KEY,
            timeout=settings.LLM_TIMEOUT_SECONDS,
            max_retries=2,
        )
    raise ImproperlyConfigured(f"Unknown LLM_PROVIDER: {provider!r}")


def generate(messages: list[dict[str, str]]) -> str:
    """Return the model's answer, or raise AssistantUnavailable."""
    try:
        response = _client().chat.completions.create(
            model=settings.LLM_MODEL,
            messages=messages,
            temperature=0.2,
            max_tokens=settings.LLM_MAX_TOKENS,
        )
    except OpenAIError as exc:
        logger.warning("LLM request failed: %s", exc)
        raise AssistantUnavailable from exc

    content = (response.choices[0].message.content or "").strip() if response.choices else ""
    if not content:
        logger.warning("LLM returned an empty answer")
        raise AssistantUnavailable
    return content
