import type { Metadata } from "next";
import { NewChat } from "@/components/chat/new-chat";

export const metadata: Metadata = { title: "Chat" };

export default async function ChatIndexPage({
  params,
}: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await params;
  return <NewChat orgId={orgId} />;
}