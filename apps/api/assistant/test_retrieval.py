import pytest

from assistant.retrieval import retrieve

pytestmark = pytest.mark.django_db


def test_closest_passages_come_first(org_a, ready_document, make_chunk, set_question_vector):
    document = ready_document(org_a)
    make_chunk(document, "far", x=1.0, y=0.6)
    make_chunk(document, "near", x=1.0, y=0.1)
    set_question_vector(1.0)

    assert [p.content for p in retrieve(org_a, "question")] == ["near", "far"]


def test_never_returns_passages_of_another_organization(
    org_a, org_b, ready_document, make_chunk, set_question_vector
):
    make_chunk(ready_document(org_a), "mine", x=1.0, y=0.5)
    make_chunk(ready_document(org_b), "theirs", x=1.0, y=0.0)  # closer than mine
    set_question_vector(1.0)

    assert [p.content for p in retrieve(org_a, "question")] == ["mine"]


def test_ignores_chunks_embedded_with_another_model(
    org_a, ready_document, make_chunk, set_question_vector
):
    document = ready_document(org_a)
    make_chunk(document, "old model", model="local:some-other-model")
    set_question_vector(1.0)

    assert retrieve(org_a, "question") == []


def test_ignores_documents_that_are_not_ready(
    org_a, make_document, make_chunk, set_question_vector
):
    make_chunk(make_document(org_a), "still processing")  # status: pending
    set_question_vector(1.0)

    assert retrieve(org_a, "question") == []


def test_passages_beyond_the_distance_threshold_are_dropped(
    org_a, ready_document, make_chunk, set_question_vector
):
    document = ready_document(org_a)
    make_chunk(document, "unrelated", x=0.0, y=1.0)  # distance 1.0
    set_question_vector(1.0)

    assert retrieve(org_a, "question") == []
    assert len(retrieve(org_a, "question", max_distance=2.0)) == 1


def test_the_number_of_passages_is_limited(org_a, ready_document, make_chunk, set_question_vector):
    document = ready_document(org_a)
    for index in range(5):
        make_chunk(document, f"chunk {index}", x=1.0, y=0.1 * index)
    set_question_vector(1.0)

    assert len(retrieve(org_a, "question", limit=3)) == 3
