"use client";

import { useActionState } from "react";
import { loginAction } from "@/app/admin/actions";
import { adminButton, adminInput } from "./ui";

export default function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, undefined);
  return (
    <form action={action} className="space-y-4">
      <label className="block">
        <span className="block text-sm font-semibold mb-1.5">Password</span>
        <input name="password" type="password" required autoFocus autoComplete="current-password" className={adminInput} />
      </label>
      {state?.error && <p className="text-sm text-red-600" role="alert">{state.error}</p>}
      <button type="submit" disabled={pending} className={`${adminButton} w-full`}>
        {pending ? "Signing in..." : "Sign in"}
      </button>
    </form>
  );
}
