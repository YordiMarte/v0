import logging
import uuid
from dataclasses import dataclass

from django.conf import settings
from django.db import DatabaseError, connection, transaction
from pgvector.django import CosineDistance

from documents.models import Document
from ingestion.embeddings import embed_texts, model_id
from ingestion.models import Chunk
from organizations.models import Organization

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class Retrieved:
    chunk_id: int
    document_id: uuid.UUID
    document_name: str
    position: int
    content: str
    distance: float


def _enable_iterative_scan() -> None:
    """Keep scanning the HNSW index until enough rows pass the filters.

    Without it, an approximate index query followed by a WHERE can return fewer
    rows than requested. Older pgvector versions do not know the setting, so a
    failure is tolerated (the savepoint keeps the outer transaction healthy).
    """
    try:
        with transaction.atomic(), connection.cursor() as cursor:
            cursor.execute("SET LOCAL hnsw.iterative_scan = strict_order")
    except DatabaseError:
        logger.warning("pgvector iterative scan is not available; using plain index search")


def retrieve(
    organization: Organization,
    question: str,
    *,
    limit: int | None = None,
    max_distance: float | None = None,
) -> list[Retrieved]:
    """The passages of the organization's documents closest to the question.

    Only chunks of this organization, of ready documents, embedded with the
    active model (vectors of different models are not comparable).
    """
    limit = limit or settings.RAG_TOP_K
    if max_distance is None:
        max_distance = settings.RAG_MAX_DISTANCE

    [vector] = embed_texts([question])

    with transaction.atomic():
        _enable_iterative_scan()
        rows = list(
            Chunk.objects.filter(
                organization=organization,
                embedding_model=model_id(),
                document__status=Document.Status.READY,
            )
            .annotate(distance=CosineDistance("embedding", vector))
            .select_related("document")
            .order_by("distance")[:limit]
        )

    return [
        Retrieved(
            chunk_id=row.id,
            document_id=row.document_id,
            document_name=row.document.original_name,
            position=row.position,
            content=row.content,
            distance=float(row.distance),
        )
        for row in rows
        if row.distance <= max_distance
    ]
