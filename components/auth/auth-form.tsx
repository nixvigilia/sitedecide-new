"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  useActionState,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  resendConfirmation,
  signInWithGoogle,
  signInWithPassword,
  signUpWithPassword,
  type AuthFormState,
} from "@/app/actions/auth";
import { AuthMessage } from "@/components/auth/auth-message";
import { PasswordInput } from "@/components/auth/password-input";
import { PasswordRequirements } from "@/components/auth/password-requirements";
import { SignupTurnstile } from "@/components/auth/signup-turnstile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const ERROR_MESSAGES: Record<string, string> = {
  oauth: "Google sign-in could not start. Please try again.",
  callback: "That sign-in link is invalid or expired. Please try again.",
};

type AuthFormProps = { mode: "login" | "signup" };

export function AuthForm({ mode }: AuthFormProps) {
  const searchParams = useSearchParams();
  const next = searchParams.get("next") ?? "/dashboard";
  const address = searchParams.get("address");
  const queryError = ERROR_MESSAGES[searchParams.get("error") ?? ""];

  const [state, formAction, isPending] = useActionState<
    AuthFormState,
    FormData
  >(mode === "login" ? signInWithPassword : signUpWithPassword, {
    status: "idle",
  });
  const [resendState, resendAction, isResending] = useActionState<AuthFormState, FormData>(
    resendConfirmation,
    { status: "idle" },
  );

  const isLogin = mode === "login";
  const [password, setPassword] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileReset, setTurnstileReset] = useState(0);
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const onTurnstileToken = useCallback((token: string) => setTurnstileToken(token), []);
  const [noticeOpen, setNoticeOpen] = useState(false);
  const submitted = useRef(false);

  useEffect(() => {
    if (!submitted.current || isPending) return;
    if (state.status === "success" && state.code === "confirm_email") setNoticeOpen(true);
    if (state.status === "error" && state.code === "account_exists") setNoticeOpen(true);
  }, [isPending, state]);

  useEffect(() => {
    if (isLogin || state.status !== "error") return;
    setTurnstileReset((count) => count + 1);
  }, [isLogin, state]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <p className="text-[11px] leading-[14px] font-bold tracking-[0.14em] text-[#3b66f5] uppercase">
          {isLogin ? "Sign in" : "Create account"}
        </p>
        <h1 className="text-[28px] leading-9 font-bold tracking-tight text-[#0f172a]">
          {isLogin ? "Welcome back" : "Start with one address"}
        </h1>
        <p className="text-[14px] leading-[22px] text-[#475569]">
          {isLogin
            ? "Sign in to continue a location brief."
            : address
              ? `We'll start a location brief for ${address}.`
              : "Lock a site, read who is nearby, and save the brief."}
        </p>
      </div>

      <form action={signInWithGoogle}>
        <input name="next" type="hidden" value={next} />
        <Button
          className="h-12 w-full rounded-full border-[#e2e8f0] bg-white text-[14px] text-[#0f172a] shadow-none hover:bg-[#f1f5f9]"
          type="submit"
          variant="outline"
        >
          <GoogleIcon />
          Continue with Google
        </Button>
      </form>

      <div className="flex items-center gap-3 text-[11px] font-bold tracking-[0.14em] text-[#64748b] uppercase">
        <span className="h-px flex-1 bg-[#e2e8f0]" />
        or
        <span className="h-px flex-1 bg-[#e2e8f0]" />
      </div>

      <form
        action={formAction}
        className="flex flex-col gap-4"
        onSubmit={() => {
          submitted.current = true;
        }}
      >
        <input name="next" type="hidden" value={next} />
        {!isLogin ? (
          <div className="flex flex-col gap-1.5">
            <Label className="text-[12px] font-semibold text-[#334155]" htmlFor="fullName">
              Full name
            </Label>
            <Input
              autoComplete="name"
              className="h-12 rounded-2xl border-[#e2e8f0] shadow-none"
              id="fullName"
              name="fullName"
              placeholder="Jane Doe"
            />
          </div>
        ) : null}
        <div className="flex flex-col gap-1.5">
          <Label className="text-[12px] font-semibold text-[#334155]" htmlFor="email">
            Email
          </Label>
          <Input
            autoComplete="email"
            className="h-12 rounded-2xl border-[#e2e8f0] shadow-none"
            defaultValue={isLogin ? (searchParams.get("email") ?? "") : undefined}
            id="email"
            name="email"
            placeholder="you@company.com"
            required
            type="email"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label className="text-[12px] font-semibold text-[#334155]" htmlFor="password">
            Password
          </Label>
          <PasswordInput
            autoComplete={isLogin ? "current-password" : "new-password"}
            className="h-12 rounded-2xl border-[#e2e8f0] shadow-none"
            id="password"
            minLength={isLogin ? 8 : undefined}
            name="password"
            onChange={(event) => setPassword(event.target.value)}
            required
            value={isLogin ? undefined : password}
          />
          {!isLogin ? <PasswordRequirements password={password} /> : null}
        </div>
        {!isLogin ? (
          <div className="flex flex-col gap-1.5">
            <Label className="text-[12px] font-semibold text-[#334155]" htmlFor="confirmPassword">
              Confirm password
            </Label>
            <PasswordInput
              autoComplete="new-password"
              className="h-12 rounded-2xl border-[#e2e8f0] shadow-none"
              id="confirmPassword"
              name="confirmPassword"
              required
            />
          </div>
        ) : (
          <Link
            className="self-end text-[13px] font-semibold text-[#3b66f5] hover:text-[#254be3]"
            href="/forgot-password"
          >
            Forgot password?
          </Link>
        )}

        {state.status === "error" && state.code !== "account_exists" ? (
          <AuthMessage tone="error">{state.message}</AuthMessage>
        ) : null}
        {queryError && state.status === "idle" ? (
          <AuthMessage tone="error">{queryError}</AuthMessage>
        ) : null}
        {state.status === "success" && state.code !== "confirm_email" ? (
          <AuthMessage tone="success">{state.message}</AuthMessage>
        ) : null}
        {resendState.status === "error" ? (
          <AuthMessage tone="error">{resendState.message}</AuthMessage>
        ) : null}
        {resendState.status === "success" ? (
          <AuthMessage tone="success">{resendState.message}</AuthMessage>
        ) : null}

        {!isLogin ? (
          <>
            <SignupTurnstile onToken={onTurnstileToken} resetKey={turnstileReset} />
            <input name="turnstileToken" type="hidden" value={turnstileToken} />
          </>
        ) : null}

        {!isLogin ? (
          <p className="text-[12px] leading-[18px] text-[#475569]">
            By creating an account, you agree to the{" "}
            <Link className="font-semibold text-[#0f172a] hover:text-[#3b66f5]" href="/terms">
              Terms of Use
            </Link>{" "}
            and{" "}
            <Link className="font-semibold text-[#0f172a] hover:text-[#3b66f5]" href="/privacy">
              Privacy Policy
            </Link>
            .
          </p>
        ) : null}

        <Button
          className="h-12 rounded-full bg-[#3b66f5] text-[14px] text-white shadow-[0_10px_30px_rgba(59,102,245,0.28)] hover:bg-[#254be3]"
          disabled={isPending || (!isLogin && Boolean(siteKey) && !turnstileToken)}
          type="submit"
        >
          {isPending ? "Please wait…" : isLogin ? "Sign in" : "Create account"}
        </Button>
      </form>

      {isLogin && state.status === "error" && state.code === "email_not_confirmed" ? (
        <form action={resendAction}>
          <input name="email" type="hidden" value={state.email ?? ""} />
          <input name="next" type="hidden" value={next} />
          <Button
            className="h-12 w-full rounded-full border-[#e2e8f0] bg-white text-[14px] text-[#0f172a] shadow-none hover:bg-[#f1f5f9]"
            disabled={isResending}
            type="submit"
            variant="outline"
          >
            {isResending ? "Sending…" : "Resend confirmation email"}
          </Button>
        </form>
      ) : null}

      {noticeOpen && state.status === "success" && state.code === "confirm_email" ? (
        <AuthNotice
          actionHref={`/login?next=${encodeURIComponent(next)}`}
          actionLabel="Go to sign in"
          title="Confirm your email"
        >
          {state.message}
        </AuthNotice>
      ) : null}
      {noticeOpen && state.status === "error" && state.code === "account_exists" ? (
        <AuthNotice
          actionHref={`/login?next=${encodeURIComponent(next)}&email=${encodeURIComponent(state.email ?? "")}`}
          actionLabel="Sign in"
          title="Account already exists"
        >
          {state.message}
        </AuthNotice>
      ) : null}

      <p className="text-center text-[13px] leading-[18px] text-[#475569]">
        {isLogin ? "New to SiteDecide? " : "Already have an account? "}
        <Link
          className="font-semibold text-[#3b66f5] hover:text-[#254be3]"
          href={`${isLogin ? "/signup" : "/login"}?next=${encodeURIComponent(next)}`}
        >
          {isLogin ? "Create an account" : "Sign in"}
        </Link>
      </p>
    </div>
  );
}

function AuthNotice({
  title,
  actionHref,
  actionLabel,
  children,
}: {
  title: string;
  actionHref: string;
  actionLabel: string;
  children: ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/50 p-4">
      <div
        aria-labelledby="auth-notice-title"
        aria-modal="true"
        className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-[0_24px_60px_rgba(15,23,42,0.22)]"
        role="dialog"
      >
        <h2 className="text-[20px] leading-7 font-bold tracking-tight text-[#0f172a]" id="auth-notice-title">
          {title}
        </h2>
        <p className="mt-2 text-[14px] leading-[22px] text-[#475569]">{children}</p>
        <Button
          asChild
          className="mt-6 h-12 w-full rounded-full bg-[#3b66f5] text-[14px] text-white shadow-[0_10px_30px_rgba(59,102,245,0.28)] hover:bg-[#254be3]"
        >
          <Link href={actionHref}>{actionLabel}</Link>
        </Button>
      </div>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg aria-hidden="true" className="size-4" viewBox="0 0 24 24">
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.1A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.34-2.1V7.06H2.18A11 11 0 0 0 1 12c0 1.78.43 3.45 1.18 4.94l3.66-2.84z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"
        fill="#EA4335"
      />
    </svg>
  );
}
