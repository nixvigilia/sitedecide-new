import type { Metadata } from "next";

import { AccessForm } from "@/components/admin/access-form";

export const metadata: Metadata = { title: "Administrator access - SiteDecide" };

export default function AccessPage() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-8 sm:px-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-primary">Access</h1>
        <p className="text-sm text-slate">
          Grant or revoke administrator access for an existing account. The last administrator cannot be removed.
          The first administrator is set with the SQL bootstrap in the logging documentation.
        </p>
      </div>
      <AccessForm />
    </div>
  );
}
