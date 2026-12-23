"use client";

import { Badge } from "@/components/ui/badge";
import { describeError } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { useTickets } from "@/lib/queries";

export function TicketsView({ orgId }: { orgId: string }) {
  const tickets = useTickets(orgId);

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6 lg:py-10">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Tickets</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Created by the assistant after you confirm them in the chat.
        </p>
      </div>

      {tickets.isPending && <p className="text-sm text-muted-foreground">Loading…</p>}
      {tickets.isError && (
        <p role="alert" className="text-sm text-destructive">
          {describeError(tickets.error)}
        </p>
      )}

      {tickets.data && tickets.data.results.length === 0 && (
        <p className="rounded-xl border border-white/10 bg-card/75 p-5 text-sm text-muted-foreground backdrop-blur-sm">
          No tickets yet. Ask the assistant in the chat to create one.
        </p>
      )}

      <ul className="space-y-3">
        {tickets.data?.results.map((ticket) => (
          <li
            key={ticket.id}
            className="rounded-xl border border-white/10 bg-card/75 p-4 backdrop-blur-sm transition-colors hover:border-white/20"
          >
            <div className="flex flex-wrap items-center gap-3">
              <p className="min-w-0 flex-1 font-medium">{ticket.title}</p>
              <Badge variant={ticket.priority === "high" ? "destructive" : "secondary"}>
                {ticket.priority}
              </Badge>
            </div>
            {ticket.description && (
              <p className="mt-2 text-sm whitespace-pre-wrap text-muted-foreground">
                {ticket.description}
              </p>
            )}
            <p className="mt-2 text-xs text-muted-foreground">
              {formatDate(ticket.created_at)}
              {ticket.created_by ? ` · ${ticket.created_by}` : ""}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}