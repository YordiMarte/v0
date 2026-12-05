"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { ChevronLeft, LoaderCircle, SendHorizontal } from "lucide-react";
import { MessageItem } from "@/components/chat/message-item";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MAX_QUESTION_LENGTH } from "@/lib/config";
import { describeError } from "@/lib/errors";
import { useAsk, useConversation } from "@/lib/queries";

export function ChatView({
  orgId,
  conversationId,
}: {
  orgId: string;
  conversationId: string;
}) {
  const conversation = useConversation(orgId, conversationId);
  const ask = useAsk(orgId, conversationId);
  const [draft, setDraft] = useState("");
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const messageCount = conversation.data?.messages.length ?? 0;
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messageCount, pendingQuestion]);

  function submit() {
    const question = draft.trim();
    if (!question || ask.isPending) return;

    setError(null);
    setPendingQuestion(question);
    setDraft("");
    ask.mutate(question, {
      onError: (askError) => {
        setError(describeError(askError));
        setDraft(question); // give the text back so nothing is lost
      },
      onSettled: () => setPendingQuestion(null),
    });
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    submit();
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  }

  if (conversation.isPending) {
    return <p className="p-6 text-sm text-muted-foreground">Loading…</p>;
  }
  if (conversation.isError) {
    return (
      <p role="alert" className="p-6 text-sm text-destructive">
        {describeError(conversation.error)}
      </p>
    );
  }

  const messages = conversation.data.messages;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b px-4 py-2 md:hidden">
        <Link
          href={`/w/${orgId}/chat`}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground"
        >
          <ChevronLeft className="size-4" aria-hidden />
          Chats
        </Link>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-6">
        {messages.length === 0 && !pendingQuestion && (
          <p className="mx-auto max-w-md pt-10 text-center text-sm text-muted-foreground">
            Ask a question about your documents, or ask for an action such as creating a ticket.
          </p>
        )}

        {messages.map((message) => (
          <MessageItem
            key={message.id}
            message={message}
            orgId={orgId}
            conversationId={conversationId}
          />
        ))}

        {pendingQuestion && (
          <>
            <div className="flex justify-end">
              <p className="max-w-[85%] rounded-2xl bg-primary px-4 py-3 text-sm break-words whitespace-pre-wrap text-primary-foreground">
                {pendingQuestion}
              </p>
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <LoaderCircle className="size-4 animate-spin" aria-hidden />
              Thinking… a local model can take a while.
            </div>
          </>
        )}

        <div ref={endRef} />
      </div>

      <form onSubmit={onSubmit} className="border-t p-4">
        {error && (
          <p role="alert" className="mb-3 text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex items-end gap-2">
          <Textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onKeyDown}
            maxLength={MAX_QUESTION_LENGTH}
            rows={2}
            placeholder="Ask about your documents…"
            aria-label="Your question"
            className="min-h-0 resize-none"
          />
          <Button
            type="submit"
            size="icon"
            aria-label="Send"
            disabled={ask.isPending || !draft.trim()}
          >
            <SendHorizontal className="size-4" />
          </Button>
        </div>
      </form>
    </div>
  );
}