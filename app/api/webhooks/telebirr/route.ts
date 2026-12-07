import { NextRequest, NextResponse } from "next/server";
import { getPaymentLib } from "@/server/payments/paymenProcessing";
import { reconcileOrder } from "@/server/payments/reconcile";

export const dynamic = "force-dynamic";

/**
 * Telebirr notify URL. Same shape as the Chapa webhook: the provider's
 * webhook() verifies Telebirr's RSA signature (and rejects everything when
 * TELEBIRR_WEBHOOK_PUBLIC_KEY isn't set), then reconcileOrder re-queries
 * Telebirr for the real status.
 *
 * Not exercised end to end yet: target-jobs never wired this route, and it
 * needs a Telebirr merchant account to test.
 */
export async function POST(req: NextRequest) {
  const rawBody = await req.text();

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ code: "1", msg: "Invalid JSON" }, { status: 400 });
  }

  const event = await getPaymentLib().webhook({
    provider: "telebirr",
    headers: Object.fromEntries(req.headers.entries()),
    body,
    rawBody,
  });

  if (event.common.event === "invalid_signature") {
    console.warn("[webhooks/telebirr] signature verification failed; check TELEBIRR_WEBHOOK_PUBLIC_KEY");
    return NextResponse.json({ code: "1", msg: "Invalid signature" }, { status: 403 });
  }

  const txRef = event.common.txId;
  if (!txRef) return NextResponse.json({ code: "1", msg: "Missing merch_order_id" }, { status: 400 });

  const view = await reconcileOrder(txRef);
  if (!view) {
    console.warn("[webhooks/telebirr] no order found for merch_order_id:", txRef);
    return NextResponse.json({ code: "1", msg: "Unknown transaction" }, { status: 404 });
  }
  return NextResponse.json({ code: "0", msg: "success" });
}
