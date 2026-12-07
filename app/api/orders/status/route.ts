import { NextRequest, NextResponse } from "next/server";
import { getOrderView } from "@/server/payments/reconcile";

export const dynamic = "force-dynamic";

/** Cheap DB-only status read for the return page's polling. No customer data. */
export async function GET(req: NextRequest) {
  const txRef = req.nextUrl.searchParams.get("tx_ref") ?? "";
  if (!txRef.startsWith("gro_")) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const view = await getOrderView(txRef);
  if (!view) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(view, { headers: { "Cache-Control": "no-store" } });
}
