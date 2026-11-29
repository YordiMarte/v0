# 0006. Answering questions from documents

## Context

Users ask questions in natural language and expect answers grounded in their
own documents, with sources. The answer model is a small local model (Ollama),
because the project must run without a paid API.

## Decisions

1. **Sources come from retrieval, not from the model.** The system returns the
   passages it supplied as context. The model may cite `[n]`; only numbers that
   exist count. Small models invent citations, so they are not trusted to
   produce sources.
2. **A relevance threshold gates generation.** If no passage is close enough,
   the model is not called and a fixed message is returned. The threshold
   depends on the embedding model and is calibrated with `manage.py ask`.
3. **Strict tenant filtering in the query**: organization, embedding model and
   ready documents. HNSW iterative scan is enabled so a filtered approximate
   search does not return fewer rows than requested.
4. **Provider-neutral generation.** Ollama and OpenAI share the same client
   (the OpenAI-compatible API); switching is configuration.
5. **Documents are untrusted input.** Passages are delimited and the prompt
   tells the model to ignore instructions inside them. This reduces, but does
   not eliminate, prompt injection.
6. **Conversations are private to the user**, not shared with the organization
   or its admins. They are deliberately absent from the Django admin.
7. **The exchange is saved only after a successful answer**, in one
   transaction.
8. **Per-user rate limit (30/hour)** on asking, because each answer is costly.

## Consequences and limits

- Retrieval uses only the current question, so follow-ups that depend on
  earlier turns ("and the price?") can retrieve poorly. Query rewriting is the
  usual fix, at the cost of one more model call.
- A 3B model can still ignore the rules or answer badly. A larger or hosted
  model is a configuration change.
- No streaming: the user waits for the whole answer, which can take tens of
  seconds on CPU.
- Message sources are a snapshot, so excerpts of a deleted document remain in
  old conversations.
- The prompt budget assumes a 4096-token context. If the server runs with a
  smaller one, Ollama may cut the start of the prompt silently.
- Threshold calibration used a handful of questions. The evaluation set planned
  for Day 6 replaces intuition with numbers.