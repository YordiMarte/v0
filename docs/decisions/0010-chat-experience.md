# 0010. Chat experience

## Context

The chat should feel like a modern assistant: ask first, organize later. The
earlier layout made the user create a conversation before typing.

## Decisions

1. **The first message creates the conversation.** "New chat" is only a link to
   an empty composer, so empty conversations are not created by clicking.
2. **Creation and first question are one mutation** that remembers the
   conversation id, so retrying a failed first question does not create a
   second conversation.
3. **A global sidebar** (organization, navigation, recent chats, account)
   replaces the top bar. On small screens it is a Radix sheet, which provides
   focus handling and Escape.
4. **One composer component** for the new and the open chat.
5. **Controls that do nothing are not shown.** No model picker, voice or
   project selector.
6. **The user's text is never lost**: on failure it returns to the input.
7. **Early notice when there are no processed documents**, since asking would
   only produce "nothing found".

## Consequences and limits

- A failed first question leaves an empty conversation in the list.
- The first answer is awaited on the new-chat screen before navigating, so the
  wait happens without streaming.
- Mobile uses a drawer, so reaching Documents or Tickets takes an extra tap.
- Component behaviour is not covered by automated tests yet.