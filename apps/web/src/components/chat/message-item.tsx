import { ActionCard } from "@/components/chat/action-card";
import { Badge } from "@/components/ui/badge";
import type { ChatMessage, Source } from "@/lib/types";
import { cn } from "@/lib/utils";

function Sources({ sources }: { sources: Source[] }) {
  return (
    <details className="mt-4 border-t border-white/10 pt-3 text-xs text-zinc-400">
      <summary className="cursor-pointer select-none text-zinc-300">
        Sources ({sources.length})
      </summary>
      <ol className="mt-2 space-y-2">
        {sources.map((source) => (
          <li key={source.ref} className="rounded-lg border border-white/10 bg-white/[0.03] p-3">
            <p className="font-medium text-foreground">
              [{source.ref}] {source.document_name}
              {source.cited && (
                <Badge variant="secondary" className="ml-2">
                  cited
                </Badge>
              )}
            </p>
            <p className="mt-1 whitespace-pre-wrap text-zinc-400">{source.excerpt}</p>
          </li>
        ))}
      </ol>
    </details>
  );
}

export function MessageItem({
  message,
  orgId,
  conversationId,
}: {
  message: ChatMessage;
  orgId: string;
  conversationId: string;
}) {
  const isUser = message.role === "user";

  return (
    <div className={cn("flex", isUser ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "min-w-0 text-sm",
          isUser
            ? "max-w-[85%] rounded-2xl bg-primary px-4 py-3 text-primary-foreground"
            : "w-full max-w-3xl text-foreground",
        )}
      >
        {/* Always rendered as text: the content comes from a model and from documents. */}
        <p className="break-words whitespace-pre-wrap">{message.content}</p>

        {message.sources.length > 0 && <Sources sources={message.sources} />}
        {message.action && (
          <ActionCard action={message.action} orgId={orgId} conversationId={conversationId} />
        )}
      </div>
    </div>
  );
}