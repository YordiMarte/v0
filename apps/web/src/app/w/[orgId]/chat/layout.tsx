import type { ReactNode } from "react";
import { ConversationList } from "@/components/chat/conversation-list";

export default async function ChatLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await params;

  return (
    <div className="grid h-[calc(100dvh-3.5rem)] md:grid-cols-[18rem_1fr]">
      <aside className="hidden overflow-y-auto border-r md:block">
        <ConversationList orgId={orgId} />
      </aside>
      <section className="min-h-0">{children}</section>
    </div>
  );
}