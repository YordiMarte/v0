from types import SimpleNamespace

import httpx
from openai import BadRequestError

from assistant import llm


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
