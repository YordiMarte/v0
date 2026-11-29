from functools import cached_property

from django.shortcuts import get_object_or_404

from organizations.models import Membership, Organization


class OrganizationScopedMixin:
    """Resolve the organization from the URL, only among the user's own.

    Not a member (or it does not exist): 404, so existence is not revealed.
    """

    org_url_kwarg = "org_id"

    @cached_property
    def organization(self) -> Organization:
        return get_object_or_404(
            Organization.objects.for_user(self.request.user),
            pk=self.kwargs[self.org_url_kwarg],
        )

    @cached_property
    def membership(self) -> Membership:
        return Membership.objects.get(user=self.request.user, organization=self.organization)
