from types import SimpleNamespace

import httpx
import pytest
from openai import BadRequestError, RateLimitError

from assistant import llm
from assistant.errors import AssistantUnavailable


def test_a_model_without_tool_support_still_answers(monkeypatch):
    request = httpx.Request("POST", "http://ollama/v1/chat/completions")
    error = BadRequestError(
        "does not support tools", response=httpx.Response(400, request=request), body=None
    )

    class Completions:
        def create(self, **kwargs):
            if "tools" in kwargs:
                raise error
            message = SimpleNamespace(content="Plain answer", tool_calls=None)
            return SimpleNamespace(choices=[SimpleNamespace(message=message)])

    client = SimpleNamespace(chat=SimpleNamespace(completions=Completions()))
    monkeypatch.setattr(llm, "_client", lambda: client)

    reply = llm.generate([{"role": "user", "content": "hi"}], tools=[{"type": "function"}])

    assert reply.content == "Plain answer"
    assert reply.tool_calls == ()


def test_an_exhausted_openai_credit_balance_has_an_actionable_error(monkeypatch):
    monkeypatch.setattr("assistant.llm.settings.LLM_PROVIDER", "openai")
    request = httpx.Request("POST", "https://api.openai.com/v1/chat/completions")
    body = {
        "error": {
            "message": "You have no credits remaining",
            "code": "credit_balance_exhausted",
        }
    }
    error = RateLimitError(
        "You have no credits remaining",
        response=httpx.Response(429, request=request, json=body),
        body=body,
    )

    class Completions:
        def create(self, **kwargs):
            raise error

    client = SimpleNamespace(chat=SimpleNamespace(completions=Completions()))
    monkeypatch.setattr(llm, "_client", lambda: client)

    with pytest.raises(AssistantUnavailable, match="no remaining credits"):
        llm.generate([{"role": "user", "content": "hi"}])


def test_tool_schema_returned_as_text_is_retried_without_tools(monkeypatch):
    responses = iter(
        [
            '{"type":"function","function":{"name":"create_ticket","parameters":{}}}',
            "¡Hola! ¿En qué puedo ayudarte?",
        ]
    )
    calls = []

    class Completions:
        def create(self, **kwargs):
            calls.append(kwargs)
            message = SimpleNamespace(content=next(responses), tool_calls=None)
            return SimpleNamespace(choices=[SimpleNamespace(message=message)])

    client = SimpleNamespace(chat=SimpleNamespace(completions=Completions()))
    monkeypatch.setattr(llm, "_client", lambda: client)

    reply = llm.generate(
        [{"role": "user", "content": "hola"}],
        tools=[{"type": "function", "function": {"name": "create_ticket"}}],
    )

    assert reply.content == "¡Hola! ¿En qué puedo ayudarte?"
    assert len(calls) == 2
    assert "tools" in calls[0]
    assert "tools" not in calls[1]
