import json
from dataclasses import replace
from datetime import timedelta

import pytest
from django.utils import timezone

from assistant import tools
from assistant.llm import LLMReply, ToolCall
from assistant.models import Action
from tickets.models import Ticket

pytestmark = pytest.mark.django_db


def conversation_url(org, conversation) -> str:
    return f"/api/organizations/{org.id}/conversations/{conversation.id}/"


def ask_url(org, conversation) -> str:
    return f"{conversation_url(org, conversation)}messages/"


def action_url(org, conversation, action, verb) -> str:
    return f"{conversation_url(org, conversation)}actions/{action.id}/{verb}/"


def tool_reply(name="create_ticket", **arguments) -> LLMReply:
    return LLMReply(tool_calls=(ToolCall(name=name, arguments=json.dumps(arguments)),))


def ask(client, org, conversation, question="Create a ticket to review the contract"):
    return client.post(ask_url(org, conversation), {"question": question}, format="json")


@pytest.fixture
def proposed(auth_client, alice, org_a, conversation, knowledge, fake_llm):
    """An action the assistant has proposed and nobody has decided yet."""
    fake_llm.reply = tool_reply(title="Review contract", priority="high")
    assert ask(auth_client(alice), org_a, conversation).status_code == 201
    return Action.objects.get()


# --- Proposing ---------------------------------------------------------------


def test_the_assistant_proposes_but_does_not_execute(
    auth_client, alice, org_a, conversation, knowledge, fake_llm
):
    fake_llm.reply = tool_reply(title="Review contract", priority="high")

    response = ask(auth_client(alice), org_a, conversation)

    assert response.status_code == 201
    action = response.json()["assistant_message"]["action"]
    assert action["status"] == "proposed"
    assert action["arguments"] == {
        "title": "Review contract",
        "description": "",
        "priority": "high",
    }
    assert "Review contract" in action["summary"]
    assert Ticket.objects.count() == 0  # nothing happens before confirmation


def test_actions_can_be_proposed_even_without_relevant_documents(
    auth_client, alice, org_a, conversation, fake_llm, set_question_vector
):
    set_question_vector(1.0)
    fake_llm.reply = tool_reply(title="Review contract")

    response = ask(auth_client(alice), org_a, conversation)

    assert response.json()["assistant_message"]["action"]["status"] == "proposed"
    assert fake_llm.tools_seen[0] is not None


def test_tool_calls_are_ignored_when_tools_are_disabled(
    auth_client, alice, org_a, conversation, knowledge, fake_llm, settings
):
    settings.ASSISTANT_TOOLS_ENABLED = False
    fake_llm.reply = LLMReply(
        content="Sure.", tool_calls=(ToolCall("create_ticket", '{"title": "x"}'),)
    )

    response = ask(auth_client(alice), org_a, conversation)

    assert fake_llm.tools_seen == [None]
    assert response.json()["assistant_message"]["content"] == "Sure."
    assert Action.objects.count() == 0


@pytest.mark.parametrize(
    "reply",
    [
        tool_reply(),  # missing title
        tool_reply(title=""),
        tool_reply(title="ok", priority="urgent"),
        tool_reply(title="ok", assignee="the boss"),  # unexpected argument
        LLMReply(tool_calls=(ToolCall("delete_everything", "{}"),)),  # unknown tool
        LLMReply(tool_calls=(ToolCall("create_ticket", "{not json"),)),
    ],
)
def test_invalid_tool_calls_never_become_actions(
    auth_client, alice, org_a, conversation, knowledge, fake_llm, reply
):
    fake_llm.reply = reply

    response = ask(auth_client(alice), org_a, conversation)

    assert response.status_code == 201
    assert "couldn't prepare" in response.json()["assistant_message"]["content"]
    assert Action.objects.count() == 0


# --- Confirming --------------------------------------------------------------


def test_confirming_creates_the_ticket(auth_client, alice, org_a, conversation, proposed):
    response = auth_client(alice).post(action_url(org_a, conversation, proposed, "confirm"))

    assert response.status_code == 200
    ticket = Ticket.objects.get()
    assert (ticket.organization, ticket.created_by) == (org_a, alice)
    assert (ticket.title, ticket.priority) == ("Review contract", "high")
    assert ticket.source_action == proposed
    body = response.json()
    assert body["status"] == "executed"
    assert body["result"]["ticket_id"] == str(ticket.id)


def test_confirming_twice_creates_only_one_ticket(
    auth_client, alice, org_a, conversation, proposed
):
    client = auth_client(alice)
    url = action_url(org_a, conversation, proposed, "confirm")

    assert client.post(url).status_code == 200
    assert client.post(url).status_code == 200

    assert Ticket.objects.count() == 1


def test_rejecting_prevents_execution(auth_client, alice, org_a, conversation, proposed):
    client = auth_client(alice)

    rejected = client.post(action_url(org_a, conversation, proposed, "reject"))
    confirmed = client.post(action_url(org_a, conversation, proposed, "confirm"))

    assert rejected.json()["status"] == "rejected"
    assert confirmed.status_code == 409
    assert Ticket.objects.count() == 0


def test_an_executed_action_cannot_be_rejected(auth_client, alice, org_a, conversation, proposed):
    client = auth_client(alice)
    client.post(action_url(org_a, conversation, proposed, "confirm"))

    response = client.post(action_url(org_a, conversation, proposed, "reject"))

    assert response.status_code == 409
    assert Ticket.objects.count() == 1


def test_an_expired_action_cannot_be_confirmed(auth_client, alice, org_a, conversation, proposed):
    Action.objects.filter(pk=proposed.pk).update(expires_at=timezone.now() - timedelta(minutes=1))
    client = auth_client(alice)

    response = client.post(action_url(org_a, conversation, proposed, "confirm"))

    assert response.status_code == 409
    assert Ticket.objects.count() == 0
    proposed.refresh_from_db()
    assert proposed.status == Action.Status.EXPIRED
    detail = client.get(conversation_url(org_a, conversation)).json()
    assert detail["messages"][-1]["action"]["status"] == "expired"


def test_a_failing_tool_marks_the_action_failed_without_leaking_details(
    auth_client, alice, org_a, conversation, proposed, monkeypatch
):
    def boom(_action, _user, _arguments):
        raise RuntimeError("secret internal detail")

    monkeypatch.setitem(
        tools.REGISTRY, "create_ticket", replace(tools.REGISTRY["create_ticket"], execute=boom)
    )

    response = auth_client(alice).post(action_url(org_a, conversation, proposed, "confirm"))

    assert response.status_code == 200
    assert response.json()["status"] == "failed"
    assert "secret" not in response.content.decode()
    assert Ticket.objects.count() == 0


# --- Who may decide ----------------------------------------------------------


def test_another_member_cannot_decide_on_someones_action(
    auth_client, org_a, conversation, proposed, make_member
):
    carol = make_member("carol@example.com", org_a)

    for verb in ("confirm", "reject"):
        response = auth_client(carol).post(action_url(org_a, conversation, proposed, verb))
        assert response.status_code == 404

    assert Ticket.objects.count() == 0


def test_users_of_other_organizations_cannot_decide(
    auth_client, org_a, conversation, proposed, bob
):
    response = auth_client(bob).post(action_url(org_a, conversation, proposed, "confirm"))

    assert response.status_code == 404
    assert Ticket.objects.count() == 0


def test_a_user_removed_from_the_organization_cannot_confirm(
    auth_client, alice, org_a, conversation, proposed
):
    client = auth_client(alice)
    alice.memberships.all().delete()

    response = client.post(action_url(org_a, conversation, proposed, "confirm"))

    assert response.status_code == 404
    assert Ticket.objects.count() == 0


def test_anonymous_requests_are_rejected(api_client, org_a, conversation, proposed):
    assert api_client.post(action_url(org_a, conversation, proposed, "confirm")).status_code == 401
