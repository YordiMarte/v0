from rest_framework import serializers

from assistant.models import Action, Conversation, Message
from assistant.tools import REGISTRY


class ActionSerializer(serializers.ModelSerializer):
    # An unconfirmed action past its deadline is reported as expired.
    status = serializers.CharField(source="effective_status", read_only=True)
    summary = serializers.SerializerMethodField()

    class Meta:
        model = Action
        fields = [
            "id",
            "tool",
            "arguments",
            "summary",
            "status",
            "result",
            "expires_at",
            "decided_at",
        ]

    def get_summary(self, action: Action) -> str:
        tool = REGISTRY.get(action.tool)
        if tool is None:
            return ""
        try:
            return tool.describe(action.arguments)
        except KeyError:
            return ""


class MessageSerializer(serializers.ModelSerializer):
    action = ActionSerializer(read_only=True)

    class Meta:
        model = Message
        fields = ["id", "role", "content", "sources", "action", "created_at"]
        read_only_fields = fields


class ConversationSerializer(serializers.ModelSerializer):
    title = serializers.CharField(max_length=120, required=False, allow_blank=True)

    class Meta:
        model = Conversation
        fields = ["id", "title", "created_at", "updated_at"]
        read_only_fields = ["id", "created_at", "updated_at"]


class ConversationDetailSerializer(ConversationSerializer):
    messages = MessageSerializer(many=True, read_only=True)

    class Meta(ConversationSerializer.Meta):
        fields = [*ConversationSerializer.Meta.fields, "messages"]


class AskSerializer(serializers.Serializer):
    question = serializers.CharField(max_length=1000)
