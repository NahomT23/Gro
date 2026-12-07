import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { env } from "@/lib/env";
import { ADMIN_COOKIE, SESSION_TTL_SECONDS, isValidSession, signSession } from "./session";

/** Constant-time comparison (hashing first makes the lengths equal). */
export function passwordMatches(input: string): boolean {
  const a = createHash("sha256").update(input).digest();
  const b = createHash("sha256").update(env.ADMIN_PASSWORD).digest();
  return timingSafeEqual(a, b);
}

export async function startAdminSession(): Promise<void> {
  const token = await signSession(env.ADMIN_SESSION_SECRET);
  (await cookies()).set(ADMIN_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function endAdminSession(): Promise<void> {
  (await cookies()).delete(ADMIN_COOKIE);
}

export async function isAdmin(): Promise<boolean> {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  return isValidSession(token, env.ADMIN_SESSION_SECRET);
}

/**
 * Call at the top of every admin page and server action. The proxy also
 * guards /admin, but server actions can be invoked directly, so each one
 * must check for itself.
 */
export async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
}
