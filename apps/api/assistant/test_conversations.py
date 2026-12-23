import pytest

from assistant.errors import AssistantUnavailable
from assistant.llm import LLMReply
from assistant.models import Conversation, Message
from ingestion.errors import IngestionError
from organizations.models import Membership

pytestmark = pytest.mark.django_db


def conversations_url(org) -> str:
    return f"/api/organizations/{org.id}/conversations/"


def conversation_url(org, conversation) -> str:
    return f"{conversations_url(org)}{conversation.id}/"


def ask_url(org, conversation) -> str:
    return f"{conversation_url(org, conversation)}messages/"


def ask(client, org, conversation, question="How much is it?"):
    return client.post(ask_url(org, conversation), {"question": question}, format="json")


def test_create_conversation_belongs_to_the_user_and_organization(auth_client, alice, org_a):
    response = auth_client(alice).post(conversations_url(org_a), {}, format="json")

    assert response.status_code == 201
    created = Conversation.objects.get()
    assert (created.organization, created.created_by) == (org_a, alice)


def test_users_only_list_their_own_conversations(auth_client, alice, org_a, make_member):
    carol = make_member("carol@example.com", org_a, Membership.Role.MEMBER)
    mine = Conversation.objects.create(organization=org_a, created_by=alice)
    Conversation.objects.create(organization=org_a, created_by=carol)

    body = auth_client(alice).get(conversations_url(org_a)).json()

    assert [item["id"] for item in body["results"]] == [str(mine.id)]


def test_a_conversation_is_private_even_inside_the_same_organization(
    auth_client, alice, org_a, make_member, conversation
):
    carol = make_member("carol@example.com", org_a, Membership.Role.ADMIN)
    client = auth_client(carol)

    assert client.get(conversation_url(org_a, conversation)).status_code == 404
    assert client.delete(conversation_url(org_a, conversation)).status_code == 404
    assert ask(client, org_a, conversation).status_code == 404


def test_other_organizations_are_not_found(auth_client, alice, org_b, bob):
    foreign = Conversation.objects.create(organization=org_b, created_by=bob)
    client = auth_client(alice)

    assert client.get(conversations_url(org_b)).status_code == 404
    assert client.get(conversation_url(org_b, foreign)).status_code == 404


def test_anonymous_requests_are_rejected(api_client, org_a, conversation):
    assert api_client.get(conversations_url(org_a)).status_code == 401
    assert ask(api_client, org_a, conversation).status_code == 401


def test_deleting_a_conversation_deletes_its_messages(
    auth_client, alice, org_a, conversation, knowledge, fake_llm
):
    ask(auth_client(alice), org_a, conversation)

    response = auth_client(alice).delete(conversation_url(org_a, conversation))

    assert response.status_code == 204
    assert Message.objects.count() == 0


def test_message_string_representation(conversation):
    message = Message(conversation=conversation, role=Message.Role.USER, content="private content")

    assert str(message) == f"User message in conversation {conversation.id}"


def test_answer_comes_with_sources_and_both_messages_are_saved(
    auth_client, alice, org_a, conversation, knowledge, fake_llm
):
    response = ask(auth_client(alice), org_a, conversation)

    assert response.status_code == 201
    body = response.json()
    assert body["user_message"]["content"] == "How much is it?"
    assert body["assistant_message"]["content"] == "The price is 10 [1]."
    source = body["assistant_message"]["sources"][0]
    assert source["document_name"] == "pricing.txt"
    assert source["excerpt"] == "The Launch plan costs 10 EUR."
    assert conversation.messages.count() == 2


def test_only_existing_citations_are_marked_as_cited(
    auth_client, alice, org_a, conversation, knowledge, fake_llm
):
    fake_llm.reply = LLMReply(content="Costs 10 [1], see also [9].")

    sources = ask(auth_client(alice), org_a, conversation).json()["assistant_message"]["sources"]

    assert [(s["ref"], s["cited"]) for s in sources] == [(1, True), (2, False)]


def test_without_passages_and_without_tools_general_messages_get_an_answer(
    auth_client, alice, org_a, conversation, fake_llm, set_question_vector, settings
):
    settings.ASSISTANT_TOOLS_ENABLED = False
    set_question_vector(1.0)  # no chunks exist
    fake_llm.reply = LLMReply(content="Hello! How can I help?")

    body = ask(auth_client(alice), org_a, conversation, "Hello").json()

    assert len(fake_llm) == 1
    assert body["assistant_message"]["content"] == "Hello! How can I help?"
    assert body["assistant_message"]["sources"] == []
    assert "Answer general questions" in fake_llm[0][0]["content"]


def test_without_passages_the_model_can_answer_without_sources(
    auth_client, alice, org_a, conversation, fake_llm, set_question_vector
):
    set_question_vector(1.0)
    fake_llm.reply = LLMReply(content="The capital of France is Paris.")

    body = ask(auth_client(alice), org_a, conversation).json()

    assert body["assistant_message"]["content"] == "The capital of France is Paris."
    assert body["assistant_message"]["sources"] == []


def test_general_question_does_not_send_action_tools(
    auth_client, alice, org_a, conversation, knowledge, fake_llm
):
    fake_llm.reply = LLMReply(content="¡Hola! ¿En qué puedo ayudarte?")

    response = ask(auth_client(alice), org_a, conversation, "hola")

    assert response.status_code == 201
    assert fake_llm.tools_seen == [None]
    assert response.json()["assistant_message"]["content"] == "¡Hola! ¿En qué puedo ayudarte?"


def test_passages_of_other_organizations_never_reach_the_prompt(
    auth_client, alice, org_a, org_b, conversation, knowledge, ready_document, make_chunk, fake_llm
):
    make_chunk(ready_document(org_b), "SECRET OF ANOTHER COMPANY", x=1.0, y=0.0)

    ask(auth_client(alice), org_a, conversation)

    prompt = fake_llm[0][-1]["content"]
    assert "SECRET OF ANOTHER COMPANY" not in prompt
    assert "Launch plan" in prompt


def test_previous_turns_are_sent_as_history(
    auth_client, alice, org_a, conversation, knowledge, fake_llm
):
    client = auth_client(alice)
    ask(client, org_a, conversation, "First question")

    ask(client, org_a, conversation, "Second question")

    roles_and_texts = [(m["role"], m["content"]) for m in fake_llm[1]]
    assert ("user", "First question") in roles_and_texts
    assert ("assistant", "The price is 10 [1].") in roles_and_texts


def test_the_first_question_becomes_the_title(
    auth_client, alice, org_a, conversation, knowledge, fake_llm
):
    ask(auth_client(alice), org_a, conversation, "How much is the Launch plan?")

    conversation.refresh_from_db()
    assert conversation.title == "How much is the Launch plan?"


def test_model_failure_returns_503_and_saves_nothing(
    auth_client, alice, org_a, conversation, knowledge, broken_llm
):
    response = ask(auth_client(alice), org_a, conversation)

    assert response.status_code == 503
    assert conversation.messages.count() == 0


def test_actionable_provider_error_is_returned_to_the_client(
    auth_client, alice, org_a, conversation, monkeypatch
):
    detail = "The OpenAI API account has no remaining credits."

    def exhausted_provider(**kwargs):
        raise AssistantUnavailable(detail)

    monkeypatch.setattr("assistant.views.answer_question", exhausted_provider)

    response = ask(auth_client(alice), org_a, conversation)

    assert response.status_code == 503
    assert response.json()["detail"] == detail


def test_embedding_failure_returns_503(auth_client, alice, org_a, conversation, monkeypatch):
    def broken(_texts):
        raise IngestionError("embedding service down")

    monkeypatch.setattr("assistant.retrieval.embed_texts", broken)

    response = ask(auth_client(alice), org_a, conversation)

    assert response.status_code == 503
    assert "embedding" not in response.content.decode()


@pytest.mark.parametrize("question", ["", "   ", "x" * 1001])
def test_invalid_questions_are_rejected(auth_client, alice, org_a, conversation, question):
    assert ask(auth_client(alice), org_a, conversation, question).status_code == 400


def test_asking_is_rate_limited(
    auth_client, alice, org_a, conversation, knowledge, fake_llm, settings
):
    settings.REST_FRAMEWORK = {
        **settings.REST_FRAMEWORK,
        "DEFAULT_THROTTLE_RATES": {
            **settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"],
            "ask": "2/hour",
        },
    }
    from assistant.views import AskRateThrottle

    AskRateThrottle.THROTTLE_RATES = settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]
    client = auth_client(alice)

    assert ask(client, org_a, conversation).status_code == 201
    assert ask(client, org_a, conversation).status_code == 201
    assert ask(client, org_a, conversation).status_code == 429


def test_the_assistant_can_be_switched_off(
    auth_client, alice, org_a, conversation, knowledge, fake_llm, settings
):
    settings.ASSISTANT_ENABLED = False

    response = ask(auth_client(alice), org_a, conversation)

    assert response.status_code == 503
    assert "not enabled" in response.json()["detail"]
    assert fake_llm == []
    assert conversation.messages.count() == 0
