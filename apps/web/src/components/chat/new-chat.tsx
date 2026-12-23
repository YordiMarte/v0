"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { FileText, LoaderCircle, Search, Sparkles, Ticket } from "lucide-react";
import { Composer } from "@/components/chat/composer";
import { describeError } from "@/lib/errors";
import { useDocuments, useStartChat } from "@/lib/queries";

const SUGGESTIONS = [
  { label: "Summarize my documents", icon: FileText },
  { label: "Find details about pricing", icon: Search },
  { label: "Create a contract review ticket", icon: Ticket },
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
    <div className="mx-auto flex min-h-full w-full max-w-5xl flex-col justify-center px-4 py-8 sm:px-8 sm:py-12">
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
        <div className="mb-8 text-center">
          <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-violet-300/15 bg-violet-400/[0.08] px-3 py-1.5 text-xs font-medium tracking-wide text-violet-100">
            <Sparkles className="size-3.5 text-violet-300" aria-hidden />
            YOUR COMPANY ASSISTANT
          </span>
          <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl">
            What do you want to ask?
          </h1>
          <p className="mt-3 text-sm text-zinc-300 sm:text-base">
            Get answers grounded in your company&apos;s knowledge.
          </p>
        </div>
      )}

      <div className="rounded-[28px] border border-white/10 bg-[#0b0814]/55 p-4 shadow-[0_24px_100px_rgba(0,0,0,0.35)] backdrop-blur-xl sm:p-8">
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
            <div className="mt-6">
              <p className="mb-3 text-center text-xs font-medium uppercase tracking-[0.16em] text-zinc-500">
                Try asking
              </p>
              <ul className="flex flex-wrap justify-center gap-2">
                {SUGGESTIONS.map(({ label, icon: Icon }) => (
                  <li key={label}>
                    <button
                      type="button"
                      onClick={() => setDraft(label)}
                      className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.035] px-3.5 py-2 text-sm text-zinc-300 transition-colors hover:border-violet-300/30 hover:bg-violet-400/[0.08] hover:text-white"
                    >
                      <Icon className="size-3.5 text-violet-300" aria-hidden />
                      {label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            {notice && (
              <p className="mt-6 rounded-xl border border-white/[0.07] bg-white/[0.025] px-4 py-3 text-center text-sm text-zinc-300">
                {notice}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}