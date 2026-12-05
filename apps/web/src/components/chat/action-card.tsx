"use client";

import Link from "next/link";
import { Fragment } from "react";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { describeError } from "@/lib/errors";
import { useDecideAction } from "@/lib/queries";
import type { ActionItem } from "@/lib/types";

const STATUS_TEXT: Record<ActionItem["status"], string> = {
  proposed: "Waiting for your confirmation",
  executed: "Done",
  rejected: "Cancelled",
  expired: "Expired. Ask again to retry.",
  failed: "Something went wrong and nothing was created.",
};

export function ActionCard({
  action,
  orgId,
  conversationId,
}: {
  action: ActionItem;
  orgId: string;
  conversationId: string;
}) {
  const decide = useDecideAction(orgId, conversationId);
  // Show exactly what would be executed, so the confirmation is an informed one.
  const details = Object.entries(action.arguments).filter(
    ([, value]) => value !== "" && value !== null,
  );

  return (
    <div className="mt-3 rounded-lg border bg-background/40 p-3 text-sm">
      <p className="font-medium">{action.summary || action.tool}</p>

      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
        {details.map(([key, value]) => (
          <Fragment key={key}>
            <dt className="text-muted-foreground">{key}</dt>
            <dd className="break-words whitespace-pre-wrap">{String(value)}</dd>
          </Fragment>
        ))}
      </dl>

      {action.status === "proposed" ? (
        <div className="mt-3 flex gap-2">
          <Button
            size="sm"
            disabled={decide.isPending}
            onClick={() => decide.mutate({ actionId: action.id, verb: "confirm" })}
          >
            <Check className="size-3.5" aria-hidden />
            Confirm
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={decide.isPending}
            onClick={() => decide.mutate({ actionId: action.id, verb: "reject" })}
          >
            <X className="size-3.5" aria-hidden />
            Cancel
          </Button>
        </div>
      ) : (
        <p className="mt-3 text-xs text-muted-foreground">
          {STATUS_TEXT[action.status]}
          {action.status === "executed" && (
            <>
              {" "}
              <Link
                href={`/w/${orgId}/tickets`}
                className="text-foreground underline underline-offset-4"
              >
                View tickets
              </Link>
            </>
          )}
        </p>
      )}

      {decide.isError && (
        <p role="alert" className="mt-2 text-xs text-destructive">
          {describeError(decide.error)}
        </p>
      )}
    </div>
  );
}