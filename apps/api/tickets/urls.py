from django.urls import path

from tickets.views import TicketViewSet

urlpatterns = [
    path(
        "organizations/<uuid:org_id>/tickets/",
        TicketViewSet.as_view({"get": "list"}),
        name="ticket-list",
    ),
    path(
        "organizations/<uuid:org_id>/tickets/<uuid:pk>/",
        TicketViewSet.as_view({"get": "retrieve"}),
        name="ticket-detail",
    ),
]
