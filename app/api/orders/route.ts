import { NextRequest, NextResponse } from "next/server";
import { createOrderAndCheckout, createOrderSchema, OrderError } from "@/server/orders";

export const dynamic = "force-dynamic";

/** Creates a PENDING order (priced server-side) and returns the provider checkout URL. */
export async function POST(req: NextRequest) {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request", code: "invalid" }, { status: 400 });
  }

  const parsed = createOrderSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid order", code: "invalid" }, { status: 400 });
  }

  try {
    const result = await createOrderAndCheckout(parsed.data);
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof OrderError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 422 });
    }
    console.error("[api/orders] unexpected error", err);
    return NextResponse.json({ error: "Something went wrong. Please try again.", code: "generic" }, { status: 500 });
  }
}
