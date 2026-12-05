import { ActionCard } from "@/components/chat/action-card";
import { Badge } from "@/components/ui/badge";
import type { ChatMessage, Source } from "@/lib/types";
import { cn } from "@/lib/utils";

function Sources({ sources }: { sources: Source[] }) {
  return (
    <details className="mt-3 text-xs text-muted-foreground">
      <summary className="cursor-pointer select-none">Sources ({sources.length})</summary>
      <ol className="mt-2 space-y-2">
        {sources.map((source) => (
          <li key={source.ref} className="rounded-md border p-2">
            <p className="font-medium text-foreground">
              [{source.ref}] {source.document_name}
              {source.cited && (
                <Badge variant="secondary" className="ml-2">
                  cited
                </Badge>
              )}
            </p>
            <p className="mt-1 whitespace-pre-wrap">{source.excerpt}</p>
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
          "max-w-[85%] rounded-2xl px-4 py-3 text-sm",
          isUser ? "bg-primary text-primary-foreground" : "border bg-card",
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