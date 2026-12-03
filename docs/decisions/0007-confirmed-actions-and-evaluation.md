# 0007. Confirmed actions and retrieval evaluation

## Context

The assistant should be able to act (create a ticket), not only answer. The
model is small and local, and the documents it reads are untrusted input, so
it must never be able to cause effects on its own. We also need numbers, not
intuition, to tune retrieval.

## Decisions

1. **The model proposes, a person confirms.** A tool call becomes an `Action`
   in state "proposed". Only an explicit confirmation executes it. This limits
   prompt injection and model mistakes to "the user pressed Reject".
2. **Arguments are validated strictly**, with a serializer that rejects wrong
   types, disallowed values and unexpected keys, both when proposing and again
   when executing.
3. **A small state machine** (proposed, executed, rejected, expired, failed)
   with a row lock. Confirming twice returns the same result. `Ticket.source_action`
   is unique, so the database also refuses a second ticket for the same action.
4. **Proposals expire** after 15 minutes. Expiry is evaluated on read and
   persisted on decision.
5. **Authorization is re-checked at decision time**: the user must still belong
   to the organization and own the conversation.
6. **Without relevant passages the model is still called, but only to detect an
   action**; any text it returns is discarded.
7. **Models that reject tools** fall back to plain answers instead of failing.
8. **Retrieval is evaluated offline** on a fixed fictional corpus: hit@k, MRR
   and a threshold sweep that reports recall against false accepts. The
   suggested `RAG_MAX_DISTANCE` comes from that sweep.

## Consequences and limits

- A small model may not call the tool when it should, or call it when it
  should not. Confirmation makes the second harmless; the first is a usability
  limit, measured by trying real prompts.
- Only the first tool call of a reply is considered, one action at a time.
- A failed action cannot be retried; the user asks again.
- Ticket text copied from a document stays within the same organization, but a
  user could confirm content they did not read carefully. The confirmation
  shows the exact arguments.
- The evaluation measures retrieval only, not the quality of generated answers,
  and the corpus is tiny and fictional. It is a sanity check, not a benchmark.
- There is no audit log beyond the action row (who confirmed and when).