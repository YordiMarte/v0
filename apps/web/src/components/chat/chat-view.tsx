"use client";

import { useEffect, useRef, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { Composer } from "@/components/chat/composer";
import { MessageItem } from "@/components/chat/message-item";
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
  const { mutate, isPending } = useAsk(orgId, conversationId);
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
    if (!question || isPending) return;

    setError(null);
    setPendingQuestion(question);
    setDraft("");
    mutate(question, {
      onError: (askError) => {
        setError(describeError(askError));
        setDraft(question); // give the text back so nothing is lost
      },
      onSettled: () => setPendingQuestion(null),
    });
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
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-8">
          {messages.length === 0 && !pendingQuestion && (
            <p className="pt-10 text-center text-sm text-muted-foreground">
              Ask about your company documents, ask a general question, or request an action
              such as creating a ticket.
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
                Thinking… The local model may take a minute or more.
              </div>
            </>
          )}

          <div ref={endRef} />
        </div>
      </div>

      <div className="shrink-0 px-4 pb-4">
        <div className="mx-auto w-full max-w-3xl">
          {error && (
            <p
              role="alert"
              className="mb-3 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </p>
          )}
          <Composer
            orgId={orgId}
            value={draft}
            onChange={setDraft}
            onSubmit={submit}
            pending={isPending}
          />
          <p className="mt-2 text-center text-xs text-muted-foreground">
            Answers come only from your documents. Check the sources.
          </p>
        </div>
      </div>
    </div>
  );
}