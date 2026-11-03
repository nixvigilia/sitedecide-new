import type { Metadata } from "next";
import { Suspense } from "react";

import { AuthForm } from "@/components/auth/auth-form";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "Create account - SiteDecide",
  robots: "noindex",
};

export default function SignupPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[28rem] w-full" />}>
      <AuthForm mode="signup" />
    </Suspense>
  );
}
