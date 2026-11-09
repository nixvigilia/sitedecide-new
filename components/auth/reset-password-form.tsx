"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import { updatePassword, type AuthFormState } from "@/app/actions/auth";
import { AuthMessage } from "@/components/auth/auth-message";
import { PasswordRequirements } from "@/components/auth/password-requirements";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ResetPasswordForm({ canReset }: { canReset: boolean }) {
  const [state, formAction, isPending] = useActionState<AuthFormState, FormData>(updatePassword, {
    status: "idle",
  });
  const [password, setPassword] = useState("");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <p className="text-[11px] leading-[14px] font-bold tracking-[0.14em] text-[#3b66f5] uppercase">
          Password
        </p>
        <h1 className="text-[28px] leading-9 font-bold tracking-tight text-[#0f172a]">
          Choose a new password
        </h1>
        <p className="text-[14px] leading-[22px] text-[#475569]">
          {canReset
            ? "This replaces the password on your account."
            : "This reset link is invalid or expired. Request a new one to continue."}
        </p>
      </div>

      {canReset ? (
        <form action={formAction} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label className="text-[12px] font-semibold text-[#334155]" htmlFor="password">
              New password
            </Label>
            <Input
              autoComplete="new-password"
              className="h-12 rounded-2xl border-[#e2e8f0] shadow-none"
              id="password"
              name="password"
              onChange={(event) => setPassword(event.target.value)}
              required
              type="password"
              value={password}
            />
            <PasswordRequirements password={password} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label className="text-[12px] font-semibold text-[#334155]" htmlFor="confirmPassword">
              Confirm password
            </Label>
            <Input
              autoComplete="new-password"
              className="h-12 rounded-2xl border-[#e2e8f0] shadow-none"
              id="confirmPassword"
              name="confirmPassword"
              required
              type="password"
            />
          </div>
          {state.status === "error" ? <AuthMessage tone="error">{state.message}</AuthMessage> : null}
          <Button
            className="h-12 rounded-full bg-[#3b66f5] text-[14px] text-white shadow-[0_10px_30px_rgba(59,102,245,0.28)] hover:bg-[#254be3]"
            disabled={isPending}
            type="submit"
          >
            {isPending ? "Please wait…" : "Update password"}
          </Button>
        </form>
      ) : (
        <Button
          asChild
          className="h-12 rounded-full bg-[#3b66f5] text-[14px] text-white shadow-[0_10px_30px_rgba(59,102,245,0.28)] hover:bg-[#254be3]"
        >
          <Link href="/forgot-password">Request a new link</Link>
        </Button>
      )}
    </div>
  );
}
