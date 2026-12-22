"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { FileText, LogOut, MessageSquare, Plus, Ticket } from "lucide-react";
import { ConversationList } from "@/components/chat/conversation-list";
import { Button } from "@/components/ui/button";
import { APP_NAME } from "@/lib/config";
import type { Membership } from "@/lib/types";
import { cn } from "@/lib/utils";

const NAV = [
  { segment: "chat", label: "Chat", icon: MessageSquare },
  { segment: "documents", label: "Documents", icon: FileText },
  { segment: "tickets", label: "Tickets", icon: Ticket },
] as const;

type Props = {
  orgId: string;
  email: string;
  memberships: Membership[];
  onSignOut: () => void;
  /** Called after a link is followed (closes the mobile panel). */
  onNavigate?: () => void;
};

export function AppSidebar({ orgId, email, memberships, onSignOut, onNavigate }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const current = memberships.find((membership) => membership.organization.id === orgId);

  return (
    <div className="flex h-full flex-col">
      <div className="space-y-3 p-3">
        <div className="flex items-center gap-2 px-2 pt-1">
          <Link
            href="/w"
            onClick={onNavigate}
            className="font-mono text-sm font-bold tracking-tighter"
          >
            {APP_NAME}
          </Link>

          {memberships.length > 1 ? (
            <select
              aria-label="Organization"
              value={orgId}
              onChange={(event) => router.push(`/w/${event.target.value}/chat`)}
              className="min-w-0 flex-1 truncate rounded-md border bg-background px-2 py-1 text-sm text-foreground"
            >
              {memberships.map((membership) => (
                <option key={membership.organization.id} value={membership.organization.id}>
                  {membership.organization.name}
                </option>
              ))}
            </select>
          ) : (
            <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
              {current?.organization.name}
            </span>
          )}
        </div>

        <Button asChild variant="secondary" className="h-10 w-full">
          <Link href={`/w/${orgId}/chat`} onClick={onNavigate}>
            <Plus className="size-4" aria-hidden />
            New chat
          </Link>
        </Button>
      </div>

      <nav aria-label="Main" className="px-3">
        <ul className="space-y-0.5">
          {NAV.map((item) => {
            const href = `/w/${orgId}/${item.segment}`;
            const active = pathname.startsWith(href);
            return (
              <li key={item.segment}>
                <Link
                  href={href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                    active
                      ? "bg-accent text-foreground"
                      : "text-muted-foreground hover:bg-accent/50 hover:text-foreground",
                  )}
                >
                  <item.icon className="size-4" aria-hidden />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="mt-5 min-h-0 flex-1 overflow-y-auto px-3">
        <p className="px-2 pb-2 text-xs font-medium text-muted-foreground">Recent chats</p>
        <ConversationList orgId={orgId} onNavigate={onNavigate} />
      </div>

      <div className="flex items-center gap-2 border-t p-3">
        <span className="min-w-0 flex-1 truncate px-2 text-sm text-muted-foreground">
          {email}
        </span>
        <Button variant="ghost" size="icon" aria-label="Sign out" onClick={onSignOut}>
          <LogOut className="size-4" aria-hidden />
        </Button>
      </div>
    </div>
  );
}