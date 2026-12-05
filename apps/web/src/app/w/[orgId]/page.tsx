import { redirect } from "next/navigation";

export default async function OrganizationHome({
  params,
}: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await params;
  redirect(`/w/${orgId}/documents`);
}