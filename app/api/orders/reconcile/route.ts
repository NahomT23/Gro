import { NextRequest, NextResponse } from "next/server";
import { reconcileOrder } from "@/server/payments/reconcile";

export const dynamic = "force-dynamic";

/**
 * Return-page backstop: re-verifies the order with its provider so the order
 * is confirmed even if the webhook is late or can't reach us (e.g. localhost).
 */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as { txRef?: unknown };
  const txRef = typeof body.txRef === "string" ? body.txRef : "";
  if (!txRef.startsWith("gro_")) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const view = await reconcileOrder(txRef);
  if (!view) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(view, { headers: { "Cache-Control": "no-store" } });
}
