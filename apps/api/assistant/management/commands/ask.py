from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError

from assistant import llm
from assistant.prompts import build_messages
from assistant.retrieval import retrieve
from assistant.services import NO_ANSWER
from organizations.models import Organization


class Command(BaseCommand):
    help = "Ask a question about an organization's documents (debugging and calibration)."

    def add_arguments(self, parser):
        parser.add_argument("organization_id")
        parser.add_argument("question")
        parser.add_argument("--retrieval-only", action="store_true")
        parser.add_argument(
            "--no-threshold",
            action="store_true",
            help="Show the closest passages even beyond RAG_MAX_DISTANCE.",
        )

    def handle(self, *args, organization_id, question, retrieval_only, no_threshold, **options):
        try:
            organization = Organization.objects.get(pk=organization_id)
        except (Organization.DoesNotExist, ValidationError) as exc:
            raise CommandError("Organization not found.") from exc

        found = retrieve(organization, question, max_distance=2.0 if no_threshold else None)
        for number, passage in enumerate(found, start=1):
            self.stdout.write(
                f"[{number}] distance={passage.distance:.3f} "
                f"{passage.document_name}#{passage.position}"
            )
            self.stdout.write(f"    {passage.content[:100]!r}")
        self.stdout.write(f"(RAG_MAX_DISTANCE = {settings.RAG_MAX_DISTANCE})")

        if retrieval_only:
            return

        usable = [p for p in found if p.distance <= settings.RAG_MAX_DISTANCE]
        if not usable:
            self.stdout.write(f"\nAnswer: {NO_ANSWER}")
            return

        reply = llm.generate(build_messages(question=question, passages=usable, history=[]))
        self.stdout.write(f"\nAnswer: {reply.content}")
