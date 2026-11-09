"use client";

import Link from "next/link";
import { useActionState } from "react";

import { requestPasswordReset, type AuthFormState } from "@/app/actions/auth";
import { AuthMessage } from "@/components/auth/auth-message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ForgotPasswordForm() {
  const [state, formAction, isPending] = useActionState<AuthFormState, FormData>(
    requestPasswordReset,
    { status: "idle" },
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <p className="text-[11px] leading-[14px] font-bold tracking-[0.14em] text-[#3b66f5] uppercase">
          Password
        </p>
        <h1 className="text-[28px] leading-9 font-bold tracking-tight text-[#0f172a]">
          Reset your password
        </h1>
        <p className="text-[14px] leading-[22px] text-[#475569]">
          Enter the email on your account. We will send a link to choose a new password.
        </p>
      </div>

      <form action={formAction} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <Label className="text-[12px] font-semibold text-[#334155]" htmlFor="email">
            Email
          </Label>
          <Input
            autoComplete="email"
            className="h-12 rounded-2xl border-[#e2e8f0] shadow-none"
            id="email"
            name="email"
            placeholder="you@company.com"
            required
            type="email"
          />
        </div>
        {state.status === "error" ? <AuthMessage tone="error">{state.message}</AuthMessage> : null}
        {state.status === "success" ? (
          <AuthMessage tone="success">{state.message}</AuthMessage>
        ) : null}
        <Button
          className="h-12 rounded-full bg-[#3b66f5] text-[14px] text-white shadow-[0_10px_30px_rgba(59,102,245,0.28)] hover:bg-[#254be3]"
          disabled={isPending}
          type="submit"
        >
          {isPending ? "Please wait…" : "Send reset link"}
        </Button>
      </form>

      <p className="text-center text-[13px] leading-[18px] text-[#475569]">
        <Link className="font-semibold text-[#3b66f5] hover:text-[#254be3]" href="/login">
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
