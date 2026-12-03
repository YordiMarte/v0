import json
from collections.abc import Callable
from dataclasses import dataclass

from rest_framework import serializers

from assistant.llm import ToolCall
from assistant.models import Action
from tickets.models import Ticket


class ToolError(Exception):
    """The proposed action is invalid. The message is safe to show to the user."""


class StrictCharField(serializers.CharField):
    """DRF coerces numbers to text by design. Model output must not be coerced."""

    def to_internal_value(self, data):
        if not isinstance(data, str):
            self.fail("invalid")
        return super().to_internal_value(data)


class CreateTicketArguments(serializers.Serializer):
    title = StrictCharField(max_length=200)
    description = StrictCharField(max_length=4000, required=False, allow_blank=True, default="")
    priority = serializers.ChoiceField(choices=Ticket.Priority.choices, default="medium")


@dataclass(frozen=True)
class Tool:
    name: str
    description: str
    parameters: dict  # JSON schema shown to the model
    arguments: type[serializers.Serializer]  # what actually validates the arguments
    describe: Callable[[dict], str]
    execute: Callable[[Action, object, dict], dict]  # (action, user, arguments) -> result


def _describe_create_ticket(arguments: dict) -> str:
    return f'Create ticket "{arguments["title"]}" (priority: {arguments["priority"]})'


def _create_ticket(action: Action, user, arguments: dict) -> dict:
    ticket = Ticket.objects.create(
        organization=action.conversation.organization,
        created_by=user,
        source_action=action,
        title=arguments["title"],
        description=arguments["description"],
        priority=arguments["priority"],
    )
    return {"ticket_id": str(ticket.id), "title": ticket.title}


REGISTRY: dict[str, Tool] = {
    "create_ticket": Tool(
        name="create_ticket",
        description=(
            "Create a ticket (a task to follow up on) for the team. Use it only when "
            "the user explicitly asks to create a ticket or task."
        ),
        parameters={
            "type": "object",
            "properties": {
                "title": {"type": "string", "description": "Short title, at most 200 characters."},
                "description": {"type": "string", "description": "What needs to be done and why."},
                "priority": {"type": "string", "enum": ["low", "medium", "high"]},
            },
            "required": ["title"],
        },
        arguments=CreateTicketArguments,
        describe=_describe_create_ticket,
        execute=_create_ticket,
    )
}


def tool_definitions() -> list[dict]:
    """The tools in the format the chat API expects."""
    return [
        {
            "type": "function",
            "function": {
                "name": tool.name,
                "description": tool.description,
                "parameters": tool.parameters,
            },
        }
        for tool in REGISTRY.values()
    ]


def validate_arguments(tool: Tool, raw: object) -> dict:
    """Strict validation: right types, allowed values, no unexpected keys."""
    if not isinstance(raw, dict):
        raise ToolError("The action arguments were not valid.")

    unexpected = set(raw) - set(tool.arguments().fields)
    if unexpected:
        raise ToolError("The action had unexpected arguments.")

    serializer = tool.arguments(data=raw)
    if not serializer.is_valid():
        problems = "; ".join(f"{field}: {errors[0]}" for field, errors in serializer.errors.items())
        raise ToolError(f"Invalid action ({problems}).")
    return dict(serializer.validated_data)


def prepare(call: ToolCall) -> tuple[Tool, dict]:
    """Turn the model's tool call into a validated (tool, arguments) pair."""
    tool = REGISTRY.get(call.name)
    if tool is None:
        raise ToolError("That action is not available.")
    try:
        raw = json.loads(call.arguments or "{}")
    except json.JSONDecodeError as exc:
        raise ToolError("The action arguments were not valid.") from exc
    return tool, validate_arguments(tool, raw)
