from pathlib import Path

from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management.base import BaseCommand, CommandError

from assistant.metrics import (
    Outcome,
    best_threshold,
    hit_rate,
    load_cases,
    mean_reciprocal_rank,
    rank_documents,
    threshold_report,
)
from assistant.retrieval import retrieve
from documents.models import Document
from documents.services import DuplicateDocument, create_document
from ingestion.embeddings import model_id
from ingestion.models import Chunk
from ingestion.pipeline import process_document
from organizations.models import Organization

DATA_DIR = Path(__file__).resolve().parents[2] / "eval_data"
EVAL_ORGANIZATION = "__evaluation__"


def _pct(value: float | None) -> str:
    return "n/a" if value is None else f"{value:.0%}"


class Command(BaseCommand):
    help = "Measure retrieval quality on a small fixed corpus and suggest RAG_MAX_DISTANCE."

    def add_arguments(self, parser):
        parser.add_argument("--top-k", type=int, default=5)
        parser.add_argument(
            parser.add_argument(
                "--reset",
                action="store_true",
                help=(
                    "Delete the evaluation documents first "
                    "(needed after changing the model or corpus)."
                ),
            )
        )

    def handle(self, *args, top_k, reset, **options):
        organization, _ = Organization.objects.get_or_create(name=EVAL_ORGANIZATION)
        if reset:
            self._reset(organization)
        self._ingest(organization)

        if not Chunk.objects.filter(organization=organization, embedding_model=model_id()).exists():
            raise CommandError(
                "No chunks were embedded with the active model. Run again with --reset."
            )

        cases = load_cases(DATA_DIR / "questions.json")
        outcomes = [
            Outcome(
                case=case,
                # No threshold here: we want to see the real distances.
                ranked=rank_documents(
                    retrieve(organization, case.question, limit=top_k, max_distance=2.0)
                ),
            )
            for case in cases
        ]
        self._report(outcomes, top_k)

    def _reset(self, organization):
        for document in Document.objects.filter(organization=organization):
            document.file.delete(save=False)
            document.delete()

    def _ingest(self, organization):
        for path in sorted((DATA_DIR / "corpus").glob("*.md")):
            try:
                create_document(
                    organization=organization,
                    uploaded_by=None,
                    upload=SimpleUploadedFile(path.name, path.read_bytes()),
                )
            except DuplicateDocument:
                pass
        for document in Document.objects.filter(organization=organization).exclude(
            status=Document.Status.READY
        ):
            process_document(document)

    def _report(self, outcomes, top_k):
        answerable = [o for o in outcomes if o.case.expected is not None]
        write = self.stdout.write

        write(f"Model: {model_id()}")
        write(
            f"Questions: {len(outcomes)} ({len(answerable)} answerable, "
            f"{len(outcomes) - len(answerable)} not answerable)\n"
        )

        for k in sorted({1, 3, top_k}):
            write(f"hit@{k}: {_pct(hit_rate(outcomes, k))}")
        mrr = mean_reciprocal_rank(outcomes)
        write(f"MRR:   {'n/a' if mrr is None else f'{mrr:.3f}'}\n")

        misses = [o for o in answerable if hit_rate([o], top_k) == 0.0]
        if misses:
            write(f"Answerable questions where the right document is not in the top {top_k}:")
            for outcome in misses:
                found = ", ".join(f"{name} ({distance:.2f})" for name, distance in outcome.ranked)
                write(
                    f"  - {outcome.case.question} -> expected {outcome.case.expected}; got {found}"
                )
            write("")

        write("threshold  recall  false-accept")
        rows = threshold_report(outcomes, [round(0.30 + 0.05 * i, 2) for i in range(15)])
        for row in rows:
            write(f"  {row.threshold:.2f}     {_pct(row.recall):>5}   {_pct(row.false_accept):>8}")

        best = best_threshold(rows)
        if best is not None:
            write(
                f"\nSuggested RAG_MAX_DISTANCE = {best.threshold:.2f} "
                f"(recall {_pct(best.recall)}, false-accept {_pct(best.false_accept)})"
            )
        write("This is a small fictional set: use it as a sanity check, not a benchmark.")
