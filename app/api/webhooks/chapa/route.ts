import { NextRequest, NextResponse } from "next/server";
import { getPaymentLib } from "@/server/payments/paymenProcessing";
import { reconcileOrder } from "@/server/payments/reconcile";

export const dynamic = "force-dynamic";

/**
 * Chapa webhook (ported from target-jobs `app/api/webhooks/chapa/route.ts`).
 * 1. Verify the HMAC signature against the raw body (fails closed).
 * 2. reconcileOrder re-verifies with Chapa; the body's status is never trusted.
 * Idempotent, so redeliveries are safe.
 */
export async function POST(req: NextRequest) {
  const rawBody = await req.text();

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ success: false, message: "Invalid JSON" }, { status: 400 });
  }

  const event = await getPaymentLib().webhook({
    provider: "chapa",
    headers: Object.fromEntries(req.headers.entries()),
    body,
    rawBody,
  });

  if (event.common.event === "invalid_signature") {
    console.warn("[webhooks/chapa] signature verification failed; check CHAPA_WEBHOOK_SECRET");
    return NextResponse.json({ success: false, message: "Invalid signature" }, { status: 403 });
  }

  const txRef = event.common.txId;
  if (!txRef) return NextResponse.json({ success: false, message: "Missing tx_ref" }, { status: 400 });

  const view = await reconcileOrder(txRef);
  if (!view) {
    console.warn("[webhooks/chapa] no order found for tx_ref:", txRef);
    return NextResponse.json({ success: false, message: "Unknown transaction" }, { status: 404 });
  }
  return NextResponse.json({ success: true, status: view.paymentStatus });
}
