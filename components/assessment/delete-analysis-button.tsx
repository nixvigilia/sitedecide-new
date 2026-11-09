"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

import { deleteAnalysis } from "@/app/actions/analysis";
import { Button } from "@/components/ui/button";

export function DeleteAnalysisButton({ analysisId }: { analysisId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function remove() {
    startTransition(async () => {
      const result = await deleteAnalysis(analysisId);
      if (!result.deleted) {
        toast.error("Couldn't delete that analysis.");
        return;
      }
      toast.success("Analysis deleted.");
      router.push("/dashboard/analyses");
    });
  }

  return (
    <Button disabled={pending} onClick={remove} type="button" variant="outline">
      <span className="material-symbols-outlined text-[18px]">delete</span>
      {pending ? "Deleting…" : "Delete"}
    </Button>
  );
}
