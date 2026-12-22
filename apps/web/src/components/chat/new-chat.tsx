"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { Composer } from "@/components/chat/composer";
import { describeError } from "@/lib/errors";
import { useDocuments, useStartChat } from "@/lib/queries";

const SUGGESTIONS = [
  "Summarize the main points of my documents",
  "What do my documents say about pricing?",
  "Create a ticket to review the contract",
] as const;

export function NewChat({ orgId }: { orgId: string }) {
  const router = useRouter();
  const documents = useDocuments(orgId);
  const start = useStartChat(orgId);
  const [draft, setDraft] = useState("");

  function submit() {
    const question = draft.trim();
    if (!question || start.isPending) return;

    setDraft("");
    start.mutate(question, {
      onSuccess: (conversationId) => router.push(`/w/${orgId}/chat/${conversationId}`),
      onError: () => setDraft(question), // give the text back so nothing is lost
    });
  }

  // Tell the user early when there is nothing for the assistant to read.
  let notice: ReactNode = null;
  if (documents.data) {
    const items = documents.data.results;
    if (documents.data.count === 0) {
      notice = (
        <>
          You haven&apos;t uploaded any documents yet.{" "}
          <Link
            href={`/w/${orgId}/documents`}
            className="text-foreground underline underline-offset-4"
          >
            Upload one
          </Link>{" "}
          so the assistant has something to answer from.
        </>
      );
    } else if (!items.some((item) => item.status === "ready")) {
      notice = items.some((item) => item.status === "pending" || item.status === "processing")
        ? "Your documents are still being processed. Answers will be available once they are ready."
        : "None of your documents could be processed. Check the Documents page.";
    }
  }

  return (
    <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col justify-center px-4 py-12">
      {start.isPending ? (
        <div className="space-y-6 pb-8">
          <div className="flex justify-end">
            <p className="max-w-[85%] rounded-2xl bg-primary px-4 py-3 text-sm break-words whitespace-pre-wrap text-primary-foreground">
              {start.variables}
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <LoaderCircle className="size-4 animate-spin" aria-hidden />
            Thinking… a local model can take a while.
          </div>
        </div>
      ) : (
        <h1 className="mb-8 text-center text-4xl font-semibold tracking-tight">
          What do you want to ask?
        </h1>
      )}

      <Composer
        orgId={orgId}
        value={draft}
        onChange={setDraft}
        onSubmit={submit}
        pending={start.isPending}
        autoFocus
      />

      {start.isError && (
        <p
          role="alert"
          className="mt-3 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {describeError(start.error)}
        </p>
      )}

      {!start.isPending && (
        <>
          <ul className="mt-6 flex flex-wrap justify-center gap-2">
            {SUGGESTIONS.map((suggestion) => (
              <li key={suggestion}>
                <button
                  type="button"
                  onClick={() => setDraft(suggestion)}
                  className="rounded-full border border-white/10 px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  {suggestion}
                </button>
              </li>
            ))}
          </ul>
          {notice && (
            <p className="mt-6 text-center text-sm text-muted-foreground">{notice}</p>
          )}
        </>
      )}
    </div>
  );
}