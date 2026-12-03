import re
from datetime import timedelta

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from assistant import llm
from assistant.errors import AssistantUnavailable
from assistant.llm import LLMReply
from assistant.models import Action, Conversation, Message
from assistant.prompts import build_action_messages, build_messages
from assistant.retrieval import Retrieved, retrieve
from assistant.tools import ToolError, prepare, tool_definitions
from ingestion.errors import IngestionError

NO_ANSWER = (
    "I couldn't find information about that in your documents. / "
    "No encontré información sobre eso en tus documentos."
)

_CITATION = re.compile(r"\[(\d+)\]")
EXCERPT_CHARS = 300


def build_sources(passages: list[Retrieved], answer: str) -> list[dict]:
    """Sources come from what was retrieved, never from the model's own claims.

    `cited` only records which passage numbers the answer actually references;
    numbers that do not exist are ignored.
    """
    cited = {int(number) for number in _CITATION.findall(answer)}
    return [
        {
            "ref": number,
            "document_id": str(passage.document_id),
            "document_name": passage.document_name,
            "position": passage.position,
            "excerpt": passage.content[:EXCERPT_CHARS],
            "distance": round(passage.distance, 4),
            "cited": number in cited,
        }
        for number, passage in enumerate(passages, start=1)
    ]


def _reply_for(question: str, passages: list[Retrieved], history: list[Message], tools):
    if passages:
        return llm.generate(
            build_messages(question=question, passages=passages, history=history), tools=tools
        )
    if tools:
        # Nothing relevant to assert, but the user may be asking for an action.
        reply = llm.generate(build_action_messages(question=question, history=history), tools=tools)
        # Without passages, any text the model writes is discarded.
        return reply if reply.tool_calls else LLMReply(content=NO_ANSWER)
    return LLMReply(content=NO_ANSWER)


def answer_question(*, conversation: Conversation, question: str) -> tuple[Message, Message]:
    """Answer a question from the organization's documents and save the exchange.

    The model may propose an action, which is saved as "proposed" and does
    nothing until a person confirms it. Nothing is saved when the assistant
    fails, so no orphan questions remain.
    """
    try:
        passages = retrieve(conversation.organization, question)
    except IngestionError as exc:
        raise AssistantUnavailable from exc

    recent = conversation.messages.order_by("-id")[: settings.RAG_HISTORY_MESSAGES]
    history = list(recent)[::-1]
    tools = tool_definitions() if settings.ASSISTANT_TOOLS_ENABLED else None

    reply = _reply_for(question, passages, history, tools)

    content = reply.content
    proposal = None
    if tools and reply.tool_calls:
        # Only the first tool call is considered: one action at a time.
        try:
            tool, arguments = prepare(reply.tool_calls[0])
        except ToolError as exc:
            content = f"I couldn't prepare that action: {exc}"
        else:
            proposal = (tool, arguments)
            content = (
                f"Proposed action: {tool.describe(arguments)}. Confirm or cancel it to continue."
            )

    with transaction.atomic():
        user_message = Message.objects.create(
            conversation=conversation, role=Message.Role.USER, content=question
        )
        assistant_message = Message.objects.create(
            conversation=conversation,
            role=Message.Role.ASSISTANT,
            content=content,
            sources=build_sources(passages, content),
        )
        if proposal:
            tool, arguments = proposal
            Action.objects.create(
                conversation=conversation,
                message=assistant_message,
                tool=tool.name,
                arguments=arguments,
                expires_at=timezone.now() + timedelta(minutes=settings.ACTION_TTL_MINUTES),
            )
        if not conversation.title:
            conversation.title = question[:60]
        conversation.save(update_fields=["title", "updated_at"])

    return user_message, assistant_message
