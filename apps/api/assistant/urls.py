from django.urls import path

from assistant.views import (
    ConfirmActionView,
    ConversationViewSet,
    MessageCreateView,
    RejectActionView,
)

urlpatterns = [
    path(
        "organizations/<uuid:org_id>/conversations/",
        ConversationViewSet.as_view({"get": "list", "post": "create"}),
        name="conversation-list",
    ),
    path(
        "organizations/<uuid:org_id>/conversations/<uuid:pk>/",
        ConversationViewSet.as_view({"get": "retrieve", "delete": "destroy"}),
        name="conversation-detail",
    ),
    path(
        "organizations/<uuid:org_id>/conversations/<uuid:pk>/messages/",
        MessageCreateView.as_view(),
        name="conversation-ask",
    ),
    path(
        "organizations/<uuid:org_id>/conversations/<uuid:pk>/actions/<uuid:action_id>/confirm/",
        ConfirmActionView.as_view(),
        name="action-confirm",
    ),
    path(
        "organizations/<uuid:org_id>/conversations/<uuid:pk>/actions/<uuid:action_id>/reject/",
        RejectActionView.as_view(),
        name="action-reject",
    ),
]
