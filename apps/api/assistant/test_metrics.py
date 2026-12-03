import pytest

from assistant.metrics import (
    Case,
    Outcome,
    best_threshold,
    hit_rate,
    mean_reciprocal_rank,
    reciprocal_rank,
    threshold_report,
)


def outcome(expected, *ranked) -> Outcome:
    return Outcome(case=Case(question="q", expected=expected), ranked=tuple(ranked))


OUTCOMES = [
    outcome("a.md", ("a.md", 0.2), ("b.md", 0.5)),  # found at rank 1
    outcome("a.md", ("b.md", 0.3), ("a.md", 0.6)),  # found at rank 2
    outcome("a.md", ("b.md", 0.4), ("c.md", 0.7)),  # not found
    outcome(None, ("b.md", 0.9)),  # unanswerable, far
    outcome(None, ("a.md", 0.55)),  # unanswerable, but close
]


def test_hit_rate_counts_only_answerable_questions():
    assert hit_rate(OUTCOMES, 1) == pytest.approx(1 / 3)
    assert hit_rate(OUTCOMES, 2) == pytest.approx(2 / 3)


def test_reciprocal_rank_rewards_higher_positions():
    assert reciprocal_rank(OUTCOMES[0]) == 1.0
    assert reciprocal_rank(OUTCOMES[1]) == 0.5
    assert reciprocal_rank(OUTCOMES[2]) == 0.0
    assert mean_reciprocal_rank(OUTCOMES) == pytest.approx(0.5)


def test_metrics_are_none_without_answerable_questions():
    only_unanswerable = [outcome(None, ("a.md", 0.5))]

    assert hit_rate(only_unanswerable, 3) is None
    assert mean_reciprocal_rank(only_unanswerable) is None


def test_threshold_report_trades_recall_against_false_accepts():
    rows = {row.threshold: row for row in threshold_report(OUTCOMES, [0.3, 0.6, 1.0])}

    assert rows[0.3].recall == pytest.approx(1 / 3)
    assert rows[0.3].false_accept == 0.0
    assert rows[0.6].recall == pytest.approx(2 / 3)
    assert rows[0.6].false_accept == pytest.approx(1 / 2)  # the close unanswerable gets in
    assert rows[1.0].false_accept == 1.0


def test_best_threshold_prefers_the_stricter_one_on_ties():
    rows = threshold_report(OUTCOMES, [0.3, 0.6, 1.0])

    best = best_threshold(rows)

    assert best is not None
    assert best.threshold == 0.3


def test_best_threshold_of_nothing_is_none():
    assert best_threshold([]) is None
