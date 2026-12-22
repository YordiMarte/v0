"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { describeError } from "@/lib/errors";
import { useConversations, useDeleteConversation } from "@/lib/queries";
import { cn } from "@/lib/utils";

export function ConversationList({
  orgId,
  onNavigate,
}: {
  orgId: string;
  onNavigate?: () => void;
}) {
  const router = useRouter();
  const params = useParams<{ conversationId?: string }>();
  const conversations = useConversations(orgId);
  const remove = useDeleteConversation(orgId);

  function removeConversation(id: string) {
    if (!window.confirm("Delete this conversation?")) return;
    remove.mutate(id, {
      onSuccess: () => {
        if (params.conversationId === id) router.push(`/w/${orgId}/chat`);
      },
    });
  }

  if (conversations.isPending) {
    return <p className="px-2 text-xs text-muted-foreground">Loading…</p>;
  }
  if (conversations.isError) {
    return (
      <p role="alert" className="px-2 text-xs text-destructive">
        {describeError(conversations.error)}
      </p>
    );
  }

  const items = conversations.data.results;
  if (items.length === 0) {
    return <p className="px-2 text-xs text-muted-foreground">No conversations yet.</p>;
  }

  return (
    <>
      <ul className="space-y-0.5">
        {items.map((conversation) => {
          const active = params.conversationId === conversation.id;
          const title = conversation.title || "New conversation";
          return (
            <li key={conversation.id} className="group relative">
              <Link
                href={`/w/${orgId}/chat/${conversation.id}`}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "block truncate rounded-lg py-2 pr-9 pl-3 text-sm transition-colors",
                  active
                    ? "bg-accent text-foreground"
                    : "text-muted-foreground hover:bg-accent/50 hover:text-foreground",
                )}
              >
                {title}
              </Link>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Delete ${title}`}
                disabled={remove.isPending}
                onClick={() => removeConversation(conversation.id)}
                className="absolute top-1/2 right-1 size-7 -translate-y-1/2 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
              >
                <Trash2 className="size-3.5" aria-hidden />
              </Button>
            </li>
          );
        })}
      </ul>
      {remove.isError && (
        <p role="alert" className="mt-2 px-2 text-xs text-destructive">
          {describeError(remove.error)}
        </p>
      )}
    </>
  );
}