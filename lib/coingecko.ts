// Server-side CoinGecko API helpers. The API key never reaches the browser.

const BASE =
  process.env.COINGECKO_API_BASE ?? "https://pro-api.coingecko.com/api/v3";

export class MissingKeyError extends Error {
  constructor() {
    super("COINGECKO_API_KEY is not set");
    this.name = "MissingKeyError";
  }
}

async function cg<T>(
  path: string,
  params: Record<string, string> = {},
  revalidateSeconds = 30,
): Promise<T> {
  const key = process.env.COINGECKO_API_KEY;
  if (!key) throw new MissingKeyError();

  const url = new URL(`${BASE}${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);

  const res = await fetch(url, {
    headers: { accept: "application/json", "x-cg-pro-api-key": key },
    next: { revalidate: revalidateSeconds },
  });
  if (!res.ok) {
    throw new Error(`CoinGecko ${path} failed: ${res.status} ${res.statusText}`);
  }
  return (await res.json()) as T;
}

/** Naira per 1 USDC, from CoinGecko's market data (not the official CBN rate). */
export async function getUsdcNgn(): Promise<number> {
  const data = await cg<Record<string, { ngn?: number }>>("/simple/price", {
    ids: "usd-coin",
    vs_currencies: "ngn",
  });
  const rate = data["usd-coin"]?.ngn;
  if (typeof rate !== "number") {
    throw new Error("CoinGecko returned no NGN rate for usd-coin");
  }
  return rate;
}

/** USD prices for Solana token mint addresses, keyed by mint. */
export async function getSolanaTokenPricesUsd(
  mints: string[],
): Promise<Record<string, number>> {
  if (mints.length === 0) return {};
  const data = await cg<{
    data?: { attributes?: { token_prices?: Record<string, string | null> } };
  }>(`/onchain/simple/networks/solana/token_price/${mints.join(",")}`);

  const raw = data.data?.attributes?.token_prices ?? {};
  const out: Record<string, number> = {};
  for (const [mint, price] of Object.entries(raw)) {
    const n = price == null ? NaN : Number(price);
    if (Number.isFinite(n)) out[mint] = n;
  }
  return out;
}
