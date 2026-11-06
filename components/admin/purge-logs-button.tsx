"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

import { purgeLogs } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";

export function PurgeLogsButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function purge() {
    startTransition(async () => {
      const result = await purgeLogs();
      if (!result.ok) {
        toast.error("Couldn't purge expired logs.");
        return;
      }
      toast.success("Expired logs purged.");
      router.refresh();
    });
  }

  return (
    <Button disabled={pending} onClick={purge} type="button" variant="outline">
      {pending ? "Purging…" : "Purge expired logs"}
    </Button>
  );
}
