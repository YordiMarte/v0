"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { LoaderCircle, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { describeError } from "@/lib/errors";
import {
  useConversations,
  useCreateConversation,
  useDeleteConversation,
} from "@/lib/queries";
import { cn } from "@/lib/utils";

export function ConversationList({ orgId }: { orgId: string }) {
  const router = useRouter();
  const params = useParams<{ conversationId?: string }>();
  const conversations = useConversations(orgId);
  const create = useCreateConversation(orgId);
  const remove = useDeleteConversation(orgId);

  function startNew() {
    create.mutate(undefined, {
      onSuccess: (created) => router.push(`/w/${orgId}/chat/${created.id}`),
    });
  }

  function removeConversation(id: string) {
    if (!window.confirm("Delete this conversation?")) return;
    remove.mutate(id, {
      onSuccess: () => {
        if (params.conversationId === id) router.push(`/w/${orgId}/chat`);
      },
    });
  }

  return (
    <div className="space-y-3 p-3">
      <Button onClick={startNew} disabled={create.isPending} className="w-full">
        {create.isPending ? (
          <LoaderCircle className="size-4 animate-spin" aria-hidden />
        ) : (
          <Plus className="size-4" aria-hidden />
        )}
        New chat
      </Button>

      {create.isError && (
        <p role="alert" className="text-xs text-destructive">
          {describeError(create.error)}
        </p>
      )}
      {conversations.isPending && <p className="text-xs text-muted-foreground">Loading…</p>}
      {conversations.isError && (
        <p role="alert" className="text-xs text-destructive">
          {describeError(conversations.error)}
        </p>
      )}

      <ul className="space-y-1">
        {conversations.data?.results.map((conversation) => {
          const active = params.conversationId === conversation.id;
          return (
            <li key={conversation.id} className="flex items-center gap-1">
              <Link
                href={`/w/${orgId}/chat/${conversation.id}`}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "min-w-0 flex-1 truncate rounded-md px-3 py-2 text-sm transition-colors",
                  active
                    ? "bg-accent text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {conversation.title || "New conversation"}
              </Link>
              <Button
                variant="ghost"
                size="icon"
                className="size-8 shrink-0"
                aria-label={`Delete ${conversation.title || "conversation"}`}
                disabled={remove.isPending}
                onClick={() => removeConversation(conversation.id)}
              >
                <Trash2 className="size-3.5" />
              </Button>
            </li>
          );
        })}
      </ul>

      {conversations.data?.results.length === 0 && (
        <p className="text-xs text-muted-foreground">No conversations yet.</p>
      )}
    </div>
  );
}