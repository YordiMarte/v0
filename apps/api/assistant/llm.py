import logging
from dataclasses import dataclass
from functools import lru_cache

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from openai import BadRequestError, OpenAI, OpenAIError

from assistant.errors import AssistantUnavailable

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class ToolCall:
    name: str
    arguments: str  # raw JSON text, exactly as the model wrote it


@dataclass(frozen=True)
class LLMReply:
    content: str = ""
    tool_calls: tuple[ToolCall, ...] = ()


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


def generate(messages: list[dict[str, str]], tools: list[dict] | None = None) -> LLMReply:
    """Ask the model for a reply: text, tool calls, or both."""
    options = {"tools": tools} if tools else {}
    try:
        response = _client().chat.completions.create(
            model=settings.LLM_MODEL,
            messages=messages,
            temperature=0.2,
            max_tokens=settings.LLM_MAX_TOKENS,
            **options,
        )
    except BadRequestError as exc:
        if tools:
            # Some models reject tools outright. Keep answering without them.
            logger.warning("The model rejected tools; retrying without them: %s", exc)
            return generate(messages)
        logger.warning("LLM request failed: %s", exc)
        raise AssistantUnavailable from exc
    except OpenAIError as exc:
        logger.warning("LLM request failed: %s", exc)
        raise AssistantUnavailable from exc

    if not response.choices:
        raise AssistantUnavailable

    message = response.choices[0].message
    content = (message.content or "").strip()
    tool_calls = tuple(
        ToolCall(name=call.function.name, arguments=call.function.arguments or "")
        for call in (message.tool_calls or [])
        if getattr(call, "function", None) is not None
    )

    if not content and not tool_calls:
        logger.warning("LLM returned an empty reply")
        raise AssistantUnavailable
    return LLMReply(content=content, tool_calls=tool_calls)
