"use client";

import Link from "next/link";
import { useEffect, useRef, type KeyboardEvent } from "react";
import { ArrowUp, LoaderCircle, Plus } from "lucide-react";
import { MAX_QUESTION_LENGTH } from "@/lib/config";
import { cn } from "@/lib/utils";

const MAX_HEIGHT = 200;

type Props = {
  orgId: string;
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  pending?: boolean;
  autoFocus?: boolean;
  placeholder?: string;
  className?: string;
};

export function Composer({
  orgId,
  value,
  onChange,
  onSubmit,
  pending = false,
  autoFocus = false,
  placeholder = "Ask about your documents…",
  className,
}: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);

  // Grow with the text, up to a limit.
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = `${Math.min(element.scrollHeight, MAX_HEIGHT)}px`;
  }, [value]);

  const canSend = value.trim().length > 0 && !pending;
  const nearLimit = value.length > MAX_QUESTION_LENGTH * 0.8;

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      if (canSend) onSubmit();
    }
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (canSend) onSubmit();
      }}
      aria-busy={pending}
      className={cn(
        "rounded-2xl border border-white/10 bg-[#100d19]/90 shadow-2xl shadow-black/30 backdrop-blur-xl transition-all focus-within:border-violet-300/35 focus-within:shadow-violet-950/25",
        className,
      )}
    >
      <textarea
        ref={ref}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={onKeyDown}
        rows={2}
        maxLength={MAX_QUESTION_LENGTH}
        autoFocus={autoFocus}
        disabled={pending}
        aria-label="Your question"
        placeholder={placeholder}
        className="block max-h-[200px] w-full resize-none bg-transparent px-4 pt-4 text-base outline-none placeholder:text-muted-foreground disabled:opacity-60"
      />

      <div className="flex items-center justify-between gap-2 border-t border-white/[0.06] px-3 pt-2 pb-3">
        <Link
          href={`/w/${orgId}/documents`}
          aria-label="Add documents"
          title="Add documents"
          className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <Plus className="size-4" aria-hidden />
        </Link>

        <div className="flex items-center gap-3">
          {nearLimit && (
            <span className="text-xs text-muted-foreground tabular-nums">
              {value.length}/{MAX_QUESTION_LENGTH}
            </span>
          )}
          <button
            type="submit"
            aria-label="Send"
            disabled={!canSend}
            className="grid size-9 place-items-center rounded-full bg-foreground text-background transition-opacity disabled:opacity-30"
          >
            {pending ? (
              <LoaderCircle className="size-4 animate-spin" aria-hidden />
            ) : (
              <ArrowUp className="size-4" aria-hidden />
            )}
          </button>
        </div>
      </div>
    </form>
  );
}