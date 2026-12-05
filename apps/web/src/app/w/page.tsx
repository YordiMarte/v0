"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { describeError } from "@/lib/errors";
import { useMe } from "@/lib/queries";

export default function WorkspacePage() {
  const me = useMe();
  const router = useRouter();
  const firstOrganization = me.data?.memberships[0]?.organization.id;

  useEffect(() => {
    if (firstOrganization) router.replace(`/w/${firstOrganization}/documents`);
  }, [firstOrganization, router]);

  let message = "Loading…";
  if (me.isError) message = describeError(me.error);
  else if (me.data && !firstOrganization) message = "You do not belong to any organization yet.";

  return (
    <main className="grid min-h-screen place-items-center px-6 text-sm text-muted-foreground">
      {message}
    </main>
  );
}