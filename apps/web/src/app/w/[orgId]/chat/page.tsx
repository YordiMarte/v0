import type { Metadata } from "next";
import { ConversationList } from "@/components/chat/conversation-list";

export const metadata: Metadata = { title: "Chat" };

export default async function ChatIndexPage({
  params,
}: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await params;

  return (
    <>
      {/* On small screens the sidebar is hidden, so the list lives here. */}
      <div className="md:hidden">
        <ConversationList orgId={orgId} />
      </div>
      <p className="hidden p-10 text-center text-sm text-muted-foreground md:block">
        Select a conversation or start a new chat.
      </p>
    </>
  );
}