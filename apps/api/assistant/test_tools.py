import pytest

from assistant.llm import ToolCall
from assistant.tools import ToolError, prepare


def call(arguments: str, name: str = "create_ticket") -> ToolCall:
    return ToolCall(name=name, arguments=arguments)


def test_valid_arguments_are_normalized_with_defaults():
    tool, arguments = prepare(call('{"title": "Review contract"}'))

    assert tool.name == "create_ticket"
    assert arguments == {"title": "Review contract", "description": "", "priority": "medium"}


@pytest.mark.parametrize(
    "arguments",
    [
        "{not json",
        "[]",
        "{}",
        '{"title": ""}',
        '{"title": "' + "x" * 201 + '"}',
        '{"title": "ok", "priority": "urgent"}',
        '{"title": "ok", "assignee": "the boss"}',
        '{"title": 42}',
        '{"title": true}',
        '{"title": "ok", "description": 5}',
    ],
)
def test_invalid_arguments_are_rejected(arguments):
    with pytest.raises(ToolError):
        prepare(call(arguments))


def test_unknown_tools_are_rejected():
    with pytest.raises(ToolError):
        prepare(call("{}", name="delete_everything"))
