import { NextResponse } from "next/server";
import { executeOrder } from "@/lib/jupiter";

export const dynamic = "force-dynamic";

// Relays a wallet-signed transaction to Jupiter so the API key stays on the server.
// Jupiter only lands transactions that came from its own /order, matched by requestId.
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as {
    signedTransaction?: string;
    requestId?: string;
  } | null;

  if (
    !body ||
    typeof body.signedTransaction !== "string" ||
    typeof body.requestId !== "string" ||
    body.signedTransaction.length > 20_000
  ) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  try {
    const result = await executeOrder(body.signedTransaction, body.requestId);
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
