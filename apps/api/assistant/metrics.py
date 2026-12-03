import json
from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from pathlib import Path
from statistics import mean

from assistant.retrieval import Retrieved


@dataclass(frozen=True)
class Case:
    question: str
    expected: str | None  # name of the document that holds the answer; None = not answerable


@dataclass(frozen=True)
class Outcome:
    case: Case
    # (document name, distance of its best passage), closest first, one per document
    ranked: tuple[tuple[str, float], ...]


@dataclass(frozen=True)
class ThresholdRow:
    threshold: float
    recall: float | None  # answerable questions whose document survives the threshold
    false_accept: float | None  # unanswerable questions that would still reach the model

    @property
    def score(self) -> float:
        return (self.recall or 0.0) - (self.false_accept or 0.0)


def load_cases(path: Path) -> list[Case]:
    raw = json.loads(path.read_text(encoding="utf-8"))
    return [Case(question=item["question"], expected=item["expected"]) for item in raw]


def rank_documents(passages: Iterable[Retrieved]) -> tuple[tuple[str, float], ...]:
    """One entry per document (its closest passage), in order of closeness."""
    seen: dict[str, float] = {}
    for passage in passages:  # already sorted by distance
        seen.setdefault(passage.document_name, passage.distance)
    return tuple(seen.items())


def _mean(values: Iterable[float]) -> float | None:
    values = list(values)
    return mean(values) if values else None


def _answerable(outcomes: Sequence[Outcome]) -> list[Outcome]:
    return [outcome for outcome in outcomes if outcome.case.expected is not None]


def hit_rate(outcomes: Sequence[Outcome], k: int) -> float | None:
    """Share of answerable questions whose document appears in the first k results."""
    return _mean(
        1.0 if any(name == outcome.case.expected for name, _ in outcome.ranked[:k]) else 0.0
        for outcome in _answerable(outcomes)
    )


def reciprocal_rank(outcome: Outcome) -> float:
    for rank, (name, _) in enumerate(outcome.ranked, start=1):
        if name == outcome.case.expected:
            return 1.0 / rank
    return 0.0


def mean_reciprocal_rank(outcomes: Sequence[Outcome]) -> float | None:
    return _mean(reciprocal_rank(outcome) for outcome in _answerable(outcomes))


def threshold_report(
    outcomes: Sequence[Outcome], thresholds: Iterable[float]
) -> list[ThresholdRow]:
    answerable = _answerable(outcomes)
    unanswerable = [outcome for outcome in outcomes if outcome.case.expected is None]

    rows = []
    for threshold in thresholds:
        recall = _mean(
            1.0
            if any(name == o.case.expected and distance <= threshold for name, distance in o.ranked)
            else 0.0
            for o in answerable
        )
        false_accept = _mean(
            1.0 if any(distance <= threshold for _, distance in o.ranked) else 0.0
            for o in unanswerable
        )
        rows.append(ThresholdRow(threshold, recall, false_accept))
    return rows


def best_threshold(rows: Sequence[ThresholdRow]) -> ThresholdRow | None:
    """The threshold that best separates answerable from unanswerable questions.

    Ties go to the stricter (smaller) threshold.
    """
    if not rows:
        return None
    return max(rows, key=lambda row: (row.score, -row.threshold))
