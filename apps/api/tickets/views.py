from rest_framework import mixins, viewsets
from rest_framework.pagination import PageNumberPagination

from organizations.mixins import OrganizationScopedMixin
from tickets.models import Ticket
from tickets.serializers import TicketSerializer


class TicketPagination(PageNumberPagination):
    page_size = 20


class TicketViewSet(
    OrganizationScopedMixin,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    viewsets.GenericViewSet,
):
    serializer_class = TicketSerializer
    pagination_class = TicketPagination

    def get_queryset(self):
        return Ticket.objects.filter(organization=self.organization).select_related("created_by")
