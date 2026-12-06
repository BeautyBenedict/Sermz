import { NextResponse } from "next/server";
import { getUsdcNgn, MissingKeyError } from "@/lib/coingecko";

export async function GET() {
  try {
    const usdcNgn = await getUsdcNgn();
    return NextResponse.json({
      usdcNgn,
      source: "CoinGecko API",
      fetchedAt: new Date().toISOString(),
    });
  } catch (err) {
    const status = err instanceof MissingKeyError ? 503 : 502;
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status });
  }
}
