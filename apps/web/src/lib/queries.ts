"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useRef } from "react";
import type {
  AskResponse,
  ConversationDetail,
  ConversationSummary,
  DocumentItem,
  Me,
  Paginated,
  Role,
  Ticket,

} from "@/lib/types";

export const keys = {
  me: ["me"] as const,
  documents: (org: string) => ["organizations", org, "documents"] as const,
  conversations: (org: string) => ["organizations", org, "conversations"] as const,
  conversation: (org: string, id: string) =>
    ["organizations", org, "conversations", id] as const,
  tickets: (org: string) => ["organizations", org, "tickets"] as const,
};

function useInvalidatingMutation<TVariables, TData>(
  mutationFn: (variables: TVariables) => Promise<TData>,
  queryKeys: readonly (readonly unknown[])[],
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    // Returning the promise keeps the mutation "pending" until fresh data arrives.
    onSettled: () =>
      Promise.all(queryKeys.map((queryKey) => queryClient.invalidateQueries({ queryKey }))),
  });
}

// --- Account -----------------------------------------------------------------

export function useMe() {
  return useQuery({
    queryKey: keys.me,
    queryFn: () => api<Me>("auth/me"),
    staleTime: 60_000,
  });
}

export function useRole(orgId: string): Role | undefined {
  const { data } = useMe();
  return data?.memberships.find((membership) => membership.organization.id === orgId)?.role;
}

// --- Documents ---------------------------------------------------------------

export function useDocuments(orgId: string) {
  return useQuery({
    queryKey: keys.documents(orgId),
    queryFn: () => api<Paginated<DocumentItem>>(`organizations/${orgId}/documents`),
    // Keep polling while something is still being processed.
    refetchInterval: (query) =>
      query.state.data?.results.some(
        (document) => document.status === "pending" || document.status === "processing",
      )
        ? 3000
        : false,
  });
}

export function useUploadDocument(orgId: string) {
  return useInvalidatingMutation(
    (form: FormData) =>
      api<DocumentItem>(`organizations/${orgId}/documents`, { method: "POST", form }),
    [keys.documents(orgId)],
  );
}

export function useDeleteDocument(orgId: string) {
  return useInvalidatingMutation(
    (documentId: string) =>
      api<void>(`organizations/${orgId}/documents/${documentId}`, { method: "DELETE" }),
    [keys.documents(orgId)],
  );
}

export function useReprocessDocument(orgId: string) {
  return useInvalidatingMutation(
    (documentId: string) =>
      api<DocumentItem>(`organizations/${orgId}/documents/${documentId}/reprocess`, {
        method: "POST",
      }),
    [keys.documents(orgId)],
  );
}

// --- Conversations -----------------------------------------------------------

export function useConversations(orgId: string) {
  return useQuery({
    queryKey: keys.conversations(orgId),
    queryFn: () =>
      api<Paginated<ConversationSummary>>(`organizations/${orgId}/conversations`),
  });
}

export function useConversation(orgId: string, conversationId: string) {
  return useQuery({
    queryKey: keys.conversation(orgId, conversationId),
    queryFn: () =>
      api<ConversationDetail>(`organizations/${orgId}/conversations/${conversationId}`),
  });
}

export function useCreateConversation(orgId: string) {
  return useInvalidatingMutation<void, ConversationSummary>(
    () =>
      api<ConversationSummary>(`organizations/${orgId}/conversations`, {
        method: "POST",
        json: {},
      }),
    [keys.conversations(orgId)],
  );
}

export function useDeleteConversation(orgId: string) {
  return useInvalidatingMutation(
    (conversationId: string) =>
      api<void>(`organizations/${orgId}/conversations/${conversationId}`, {
        method: "DELETE",
      }),
    [keys.conversations(orgId)],
  );
}

export function useAsk(orgId: string, conversationId: string) {
  return useInvalidatingMutation(
    (question: string) =>
      api<AskResponse>(`organizations/${orgId}/conversations/${conversationId}/messages`, {
        method: "POST",
        json: { question },
      }),
    [keys.conversation(orgId, conversationId), keys.conversations(orgId)],
  );
}

export function useDecideAction(orgId: string, conversationId: string) {
  return useInvalidatingMutation(
    ({ actionId, verb }: { actionId: string; verb: "confirm" | "reject" }) =>
      api(`organizations/${orgId}/conversations/${conversationId}/actions/${actionId}/${verb}`, {
        method: "POST",
      }),
    [keys.conversation(orgId, conversationId), keys.tickets(orgId)],
  );
}

// --- Tickets -----------------------------------------------------------------

export function useTickets(orgId: string) {
  return useQuery({
    queryKey: keys.tickets(orgId),
    queryFn: () => api<Paginated<Ticket>>(`organizations/${orgId}/tickets`),
  });
}

/** Creates a conversation (once) and asks the first question in it. */
export function useStartChat(orgId: string) {
  // Kept across retries: a failed first question must not create a second conversation.
  const conversationId = useRef<string | null>(null);

  return useInvalidatingMutation(
    async (question: string) => {
      if (!conversationId.current) {
        const created = await api<ConversationSummary>(
          `organizations/${orgId}/conversations`,
          { method: "POST", json: {} },
        );
        conversationId.current = created.id;
      }

      const id = conversationId.current;
      await api<AskResponse>(`organizations/${orgId}/conversations/${id}/messages`, {
        method: "POST",
        json: { question },
      });
      return id;
    },
    [keys.conversations(orgId)],
  );
}