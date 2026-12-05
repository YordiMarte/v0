import type { Metadata } from "next";
import { TicketsView } from "@/components/tickets-view";

export const metadata: Metadata = { title: "Tickets" };

export default async function TicketsPage({
  params,
}: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await params;
  return <TicketsView orgId={orgId} />;
}