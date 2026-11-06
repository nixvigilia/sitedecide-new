"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";

import { setUserAdmin, type AdminAccessState } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initialState: AdminAccessState = {};

export function AccessForm() {
  const [state, action, pending] = useActionState(setUserAdmin, initialState);

  useEffect(() => {
    if (state.message) toast.success(state.message);
    if (state.error) toast.error(state.error);
  }, [state]);

  return (
    <form action={action} className="flex max-w-xl flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="admin-email">Account email</Label>
        <Input
          autoComplete="off"
          id="admin-email"
          name="email"
          placeholder="name@example.com"
          required
          type="email"
        />
      </div>
      <div className="flex gap-2">
        <Button disabled={pending} name="intent" type="submit" value="grant">
          Grant admin
        </Button>
        <Button disabled={pending} name="intent" type="submit" value="revoke" variant="outline">
          Revoke admin
        </Button>
      </div>
      {state.error ? <p className="text-sm text-error">{state.error}</p> : null}
      {state.message ? <p className="text-sm text-primary">{state.message}</p> : null}
    </form>
  );
}
