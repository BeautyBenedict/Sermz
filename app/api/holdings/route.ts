import { NextResponse } from "next/server";
import {
  getSolanaTokenMarket,
  getSolanaTokenSymbol,
  MissingKeyError,
} from "@/lib/coingecko";
import {
  getSolBalance,
  getTokenBalances,
  MissingRpcError,
  USDC_MINT,
  WSOL_MINT,
} from "@/lib/solana";
import { SOLANA_ADDRESS } from "@/lib/quote";

export const dynamic = "force-dynamic";

const KNOWN_SYMBOLS: Record<string, string> = {
  [WSOL_MINT]: "SOL",
  [USDC_MINT]: "USDC",
  Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB: "USDT",
};

const MIN_VALUE_USD = 0.01;
const SYMBOL_LOOKUPS = 8;

export type Holding = {
  mint: string;
  symbol: string;
  amount: number;
  decimals: number;
  priceUsd: number;
  valueUsd: number;
  reserveUsd: number | null;
  native: boolean;
};

export async function GET(req: Request) {
  const owner = new URL(req.url).searchParams.get("owner") ?? "";
  if (!SOLANA_ADDRESS.test(owner)) {
    return NextResponse.json({ error: "Invalid wallet address" }, { status: 400 });
  }

  try {
    const [sol, tokens] = await Promise.all([
      getSolBalance(owner),
      getTokenBalances(owner),
    ]);

    // Native SOL is shown as SOL (wrapped-SOL mint). Skip any wSOL token account
    // so the same mint is not listed twice.
    const raw = [
      { mint: WSOL_MINT, amount: sol, decimals: 9, native: true },
      ...tokens
        .filter((t) => t.mint !== WSOL_MINT)
        .map((t) => ({ ...t, native: false })),
    ].filter((h) => h.amount > 0);

    const market = await getSolanaTokenMarket(raw.map((h) => h.mint));

    const priced = raw
      .filter((h) => market[h.mint])
      .map((h) => {
        const m = market[h.mint];
        return {
          mint: h.mint,
          symbol: KNOWN_SYMBOLS[h.mint] ?? "",
          amount: h.amount,
          decimals: h.decimals,
          priceUsd: m.priceUsd,
          valueUsd: h.amount * m.priceUsd,
          reserveUsd: m.reserveUsd,
          native: h.native,
        };
      })
      .filter((h) => h.valueUsd >= MIN_VALUE_USD)
      .sort((a, b) => b.valueUsd - a.valueUsd);

    // Look up symbols only for the biggest holdings we do not already know.
    await Promise.all(
      priced
        .filter((h) => !h.symbol)
        .slice(0, SYMBOL_LOOKUPS)
        .map(async (h) => {
          h.symbol = (await getSolanaTokenSymbol(h.mint)) ?? "";
        }),
    );

    const holdings: Holding[] = priced.map((h) => ({
      ...h,
      symbol: h.symbol || `${h.mint.slice(0, 4)}…${h.mint.slice(-4)}`,
    }));

    return NextResponse.json({
      owner,
      holdings,
      hiddenCount: raw.length - priced.length,
      source: "CoinGecko API",
      fetchedAt: new Date().toISOString(),
    });
  } catch (err) {
    const status =
      err instanceof MissingKeyError || err instanceof MissingRpcError ? 503 : 502;
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status });
  }
}
