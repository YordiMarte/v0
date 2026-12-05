"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { APP_NAME } from "@/lib/config";
import { useMe } from "@/lib/queries";
import { cn } from "@/lib/utils";

const NAV = [
  { segment: "documents", label: "Documents" },
  { segment: "chat", label: "Chat" },
  { segment: "tickets", label: "Tickets" },
] as const;

function CenteredMessage({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen place-items-center px-6 text-center text-sm text-muted-foreground">
      {children}
    </div>
  );
}

export function AppShell({ orgId, children }: { orgId: string; children: ReactNode }) {
  const me = useMe();
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    queryClient.clear();
    router.replace("/login");
  }

  if (me.isPending) return <CenteredMessage>Loading…</CenteredMessage>;

  if (me.isError) {
    return (
      <CenteredMessage>
        <div className="space-y-3">
          <p>We couldn&apos;t load your account.</p>
          <Button variant="outline" onClick={() => me.refetch()}>
            Try again
          </Button>
        </div>
      </CenteredMessage>
    );
  }

  const { email, memberships } = me.data;
  const current = memberships.find((membership) => membership.organization.id === orgId);

  // The API already answers 404 for foreign organizations; this is just the friendly version.
  if (!current) {
    return (
      <CenteredMessage>
        <div className="space-y-3">
          <p>You don&apos;t have access to this organization.</p>
          <Link href="/w" className="text-foreground underline underline-offset-4">
            Go to your workspace
          </Link>
        </div>
      </CenteredMessage>
    );
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 flex h-14 items-center gap-4 border-b bg-background/80 px-4 backdrop-blur">
        <Link href="/w" className="font-semibold">
          {APP_NAME}
        </Link>

        {memberships.length > 1 ? (
          <select
            aria-label="Organization"
            value={orgId}
            onChange={(event) => router.push(`/w/${event.target.value}/documents`)}
            className="rounded-md border bg-background px-2 py-1 text-sm"
          >
            {memberships.map((membership) => (
              <option key={membership.organization.id} value={membership.organization.id}>
                {membership.organization.name}
              </option>
            ))}
          </select>
        ) : (
          <span className="hidden text-sm text-muted-foreground sm:inline">
            {current.organization.name}
          </span>
        )}

        <nav aria-label="Main" className="flex flex-1 items-center gap-1 overflow-x-auto">
          {NAV.map((item) => {
            const href = `/w/${orgId}/${item.segment}`;
            const active = pathname.startsWith(href);
            return (
              <Link
                key={item.segment}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm transition-colors",
                  active
                    ? "bg-accent text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <span className="hidden text-sm text-muted-foreground md:inline">{email}</span>
        <Button variant="ghost" size="sm" onClick={signOut}>
          Sign out
        </Button>
      </header>

      <main>{children}</main>
    </div>
  );
}