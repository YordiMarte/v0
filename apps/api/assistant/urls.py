from django.urls import path

from assistant.views import ConversationViewSet, MessageCreateView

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
]
