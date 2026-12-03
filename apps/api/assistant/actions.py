import logging

from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone

from assistant.models import Action, Conversation
from assistant.tools import REGISTRY, ToolError, validate_arguments

logger = logging.getLogger(__name__)


class ActionNotPending(Exception):
    """The action was already decided or has expired."""

    def __init__(self, status: str):
        super().__init__(status)
        self.status = status


def _lock(conversation: Conversation, action_id) -> Action:
    # Locks only the action row: concurrent confirmations queue up here.
    action = get_object_or_404(
        Action.objects.select_for_update(of=("self",)).filter(conversation=conversation),
        pk=action_id,
    )
    action.conversation = conversation
    return action


def _expire_if_due(action: Action, now) -> None:
    if action.status == Action.Status.PROPOSED and action.expires_at <= now:
        action.status = Action.Status.EXPIRED
        action.decided_at = now
        action.save(update_fields=["status", "decided_at"])


def _run(action: Action, user, now) -> None:
    try:
        tool = REGISTRY.get(action.tool)
        if tool is None:
            raise ToolError("Unknown tool.")
        # Validate again: the stored arguments are not blindly trusted.
        arguments = validate_arguments(tool, action.arguments)
        # A savepoint: if the tool fails halfway, none of its writes survive.
        with transaction.atomic():
            result = tool.execute(action, user, arguments)
    except Exception:
        logger.exception("Action %s failed", action.id)
        action.status = Action.Status.FAILED
        action.result = {"error": "The action could not be completed."}
    else:
        action.status = Action.Status.EXECUTED
        action.result = result

    action.decided_at = now
    action.save(update_fields=["status", "result", "decided_at"])


def confirm_action(*, conversation: Conversation, action_id, user) -> Action:
    """Run a proposed action. Confirming twice never runs it twice."""
    now = timezone.now()
    with transaction.atomic():
        action = _lock(conversation, action_id)

        if action.status == Action.Status.EXECUTED:
            return action  # idempotent: already done

        _expire_if_due(action, now)
        if action.status == Action.Status.PROPOSED:
            _run(action, user, now)
            return action
        blocked = action.status

    raise ActionNotPending(blocked)


def reject_action(*, conversation: Conversation, action_id) -> Action:
    now = timezone.now()
    with transaction.atomic():
        action = _lock(conversation, action_id)

        if action.status == Action.Status.REJECTED:
            return action  # idempotent

        _expire_if_due(action, now)
        if action.status == Action.Status.PROPOSED:
            action.status = Action.Status.REJECTED
            action.decided_at = now
            action.save(update_fields=["status", "decided_at"])
            return action
        blocked = action.status

    raise ActionNotPending(blocked)
