import pytest

from tickets.models import Ticket

pytestmark = pytest.mark.django_db


def tickets_url(org) -> str:
    return f"/api/organizations/{org.id}/tickets/"


def test_users_only_see_tickets_of_their_organization(auth_client, alice, org_a, org_b):
    mine = Ticket.objects.create(organization=org_a, title="Mine")
    Ticket.objects.create(organization=org_b, title="Theirs")

    body = auth_client(alice).get(tickets_url(org_a)).json()

    assert [ticket["id"] for ticket in body["results"]] == [str(mine.id)]


def test_other_organizations_are_not_found(auth_client, alice, org_b):
    assert auth_client(alice).get(tickets_url(org_b)).status_code == 404


def test_a_ticket_of_another_organization_is_not_found_under_your_own(
    auth_client, alice, org_a, org_b
):
    foreign = Ticket.objects.create(organization=org_b, title="Theirs")

    response = auth_client(alice).get(f"{tickets_url(org_a)}{foreign.id}/")

    assert response.status_code == 404


def test_anonymous_requests_are_rejected(api_client, org_a):
    assert api_client.get(tickets_url(org_a)).status_code == 401
