import re

from django.conf import settings
from django.db import transaction

from assistant import llm
from assistant.errors import AssistantUnavailable
from assistant.models import Conversation, Message
from assistant.prompts import build_messages
from assistant.retrieval import Retrieved, retrieve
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


def answer_question(*, conversation: Conversation, question: str) -> tuple[Message, Message]:
    """Answer a question from the organization's documents and save the exchange.

    Nothing is saved when the assistant fails, so no orphan questions remain.
    """
    try:
        passages = retrieve(conversation.organization, question)
    except IngestionError as exc:
        raise AssistantUnavailable from exc

    if passages:
        recent = conversation.messages.order_by("-id")[: settings.RAG_HISTORY_MESSAGES]
        history = list(recent)[::-1]
        answer = llm.generate(build_messages(question=question, passages=passages, history=history))
    else:
        # Nothing relevant: do not ask the model to improvise.
        answer = NO_ANSWER

    with transaction.atomic():
        user_message = Message.objects.create(
            conversation=conversation, role=Message.Role.USER, content=question
        )
        assistant_message = Message.objects.create(
            conversation=conversation,
            role=Message.Role.ASSISTANT,
            content=answer,
            sources=build_sources(passages, answer),
        )
        if not conversation.title:
            conversation.title = question[:60]
        conversation.save(update_fields=["title", "updated_at"])

    return user_message, assistant_message
