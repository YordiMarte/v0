from django.shortcuts import get_object_or_404
from rest_framework import mixins, status, viewsets
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle
from rest_framework.views import APIView

from assistant.errors import AssistantUnavailable
from assistant.models import Conversation
from assistant.serializers import (
    AskSerializer,
    ConversationDetailSerializer,
    ConversationSerializer,
    MessageSerializer,
)
from assistant.services import answer_question
from organizations.mixins import OrganizationScopedMixin


class ConversationPagination(PageNumberPagination):
    page_size = 20


class AskRateThrottle(UserRateThrottle):
    scope = "ask"


class ConversationViewSet(
    OrganizationScopedMixin,
    mixins.ListModelMixin,
    mixins.CreateModelMixin,
    mixins.RetrieveModelMixin,
    mixins.DestroyModelMixin,
    viewsets.GenericViewSet,
):
    pagination_class = ConversationPagination

    def get_queryset(self):
        # Scoped to the organization AND to the user: conversations are private.
        queryset = Conversation.objects.filter(
            organization=self.organization, created_by=self.request.user
        )
        if self.action == "retrieve":
            queryset = queryset.prefetch_related("messages")
        return queryset

    def get_serializer_class(self):
        if self.action == "retrieve":
            return ConversationDetailSerializer
        return ConversationSerializer

    def perform_create(self, serializer):
        serializer.save(organization=self.organization, created_by=self.request.user)


class MessageCreateView(OrganizationScopedMixin, APIView):
    throttle_classes = [AskRateThrottle]

    def post(self, request, org_id, pk):
        conversation = get_object_or_404(
            Conversation.objects.filter(organization=self.organization, created_by=request.user),
            pk=pk,
        )

        serializer = AskSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            user_message, assistant_message = answer_question(
                conversation=conversation, question=serializer.validated_data["question"]
            )
        except AssistantUnavailable:
            return Response(
                {"detail": "The assistant is temporarily unavailable. Please try again later."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        return Response(
            {
                "user_message": MessageSerializer(user_message).data,
                "assistant_message": MessageSerializer(assistant_message).data,
            },
            status=status.HTTP_201_CREATED,
        )
