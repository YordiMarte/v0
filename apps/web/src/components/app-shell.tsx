"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Menu, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AppSidebar } from "@/components/app-sidebar";
import { Button } from "@/components/ui/button";
import { APP_NAME } from "@/lib/config";
import { useMe } from "@/lib/queries";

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
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLElement>(null);
  const menuTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menuOpen) return;

    const menu = menuRef.current;
    const focusable = menu?.querySelectorAll<HTMLElement>(
      'a[href], button:not(:disabled), select:not(:disabled), [tabindex]:not([tabindex="-1"])',
    );
    focusable?.[0]?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
        return;
      }
      if (event.key !== "Tab" || !menu) return;

      const items = menu.querySelectorAll<HTMLElement>(
        'a[href], button:not(:disabled), select:not(:disabled), [tabindex]:not([tabindex="-1"])',
      );
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      menuTriggerRef.current?.focus();
    };
  }, [menuOpen]);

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
  const isMember = memberships.some((membership) => membership.organization.id === orgId);

  // The API already answers 404 for foreign organizations; this is the friendly version.
  if (!isMember) {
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

  const sidebar = { orgId, email, memberships, onSignOut: signOut };

  return (
    <div className="flex h-dvh">
      <aside className="hidden w-72 shrink-0 border-r bg-card/30 md:block">
        <AppSidebar {...sidebar} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b px-4 md:hidden">
          <Button
            ref={menuTriggerRef}
            variant="ghost"
            size="icon"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? (
              <X className="size-5" aria-hidden />
            ) : (
              <Menu className="size-5" aria-hidden />
            )}
          </Button>
          <Link href="/w" className="font-mono text-sm font-bold tracking-tighter">
            {APP_NAME}
          </Link>
        </header>

        <main className="min-h-0 flex-1 overflow-y-auto">{children}</main>
      </div>

      {menuOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMenuOpen(false)}
          />
          <aside
            ref={menuRef}
            id="mobile-navigation"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            tabIndex={-1}
            className="absolute inset-y-0 left-0 w-72 border-r bg-background shadow-2xl"
          >
            <AppSidebar {...sidebar} onNavigate={() => setMenuOpen(false)} />
          </aside>
        </div>
      )}
    </div>
  );
}