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

export type TokenMarket = {
  priceUsd: number;
  /** Total liquidity reserve across the token's pools, in USD. Null if CoinGecko has none. */
  reserveUsd: number | null;
};

type TokenPriceResponse = {
  data?: {
    attributes?: {
      token_prices?: Record<string, string | null>;
      total_reserve_in_usd?: Record<string, string | null>;
    };
  };
};

function num(v: string | null | undefined): number | null {
  if (v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/**
 * USD price and pool liquidity for Solana mints, keyed by mint.
 * Mints CoinGecko does not know are omitted. CoinGecko takes up to 100 per call.
 */
export async function getSolanaTokenMarket(
  mints: string[],
): Promise<Record<string, TokenMarket>> {
  const unique = [...new Set(mints)];
  const out: Record<string, TokenMarket> = {};

  for (let i = 0; i < unique.length; i += 100) {
    const chunk = unique.slice(i, i + 100);
    const data = await cg<TokenPriceResponse>(
      `/onchain/simple/networks/solana/token_price/${chunk.join(",")}`,
      { include_total_reserve_in_usd: "true" },
    );
    const prices = data.data?.attributes?.token_prices ?? {};
    const reserves = data.data?.attributes?.total_reserve_in_usd ?? {};
    for (const [mint, raw] of Object.entries(prices)) {
      const priceUsd = num(raw);
      if (priceUsd == null || priceUsd <= 0) continue;
      out[mint] = { priceUsd, reserveUsd: num(reserves[mint]) };
    }
  }
  return out;
}

/** Symbol for a Solana mint from CoinGecko token info. Undefined if unavailable. */
export async function getSolanaTokenSymbol(
  mint: string,
): Promise<string | undefined> {
  try {
    const data = await cg<{ data?: { attributes?: { symbol?: string } } }>(
      `/onchain/networks/solana/tokens/${mint}/info`,
      {},
      3600,
    );
    const symbol = data.data?.attributes?.symbol;
    return typeof symbol === "string" && symbol ? symbol.slice(0, 12) : undefined;
  } catch {
    return undefined;
  }
}

export type TokenInfo = {
  symbol?: string;
  decimals?: number;
  honeypot: "yes" | "no" | "unknown";
  /** "no" when revoked, "yes" when a live authority exists, "unknown" when CoinGecko has no data. */
  mintAuthority: "yes" | "no" | "unknown";
  freezeAuthority: "yes" | "no" | "unknown";
  /** Share of supply held by the top 10 holders, in percent. */
  top10Pct?: number;
};

function authority(v: unknown): "yes" | "no" | "unknown" {
  if (v == null) return "unknown";
  const s = String(v).toLowerCase();
  if (s === "no" || s === "false") return "no";
  if (s === "unknown" || s === "") return "unknown";
  return "yes";
}

/** Token details and security flags from CoinGecko. Undefined if the lookup fails. */
export async function getSolanaTokenInfo(
  mint: string,
): Promise<TokenInfo | undefined> {
  try {
    const data = await cg<{ data?: { attributes?: Record<string, unknown> } }>(
      `/onchain/networks/solana/tokens/${mint}/info`,
      {},
      300,
    );
    const a = data.data?.attributes;
    if (!a) return undefined;

    const hp = a.is_honeypot;
    const honeypot =
      hp === true || hp === "true" || hp === "yes"
        ? "yes"
        : hp === false || hp === "false" || hp === "no"
          ? "no"
          : "unknown";

    const holders = a.holders as
      | { distribution_percentage?: { top_10?: string } }
      | undefined;
    const top10 = Number(holders?.distribution_percentage?.top_10);

    return {
      symbol: typeof a.symbol === "string" ? a.symbol.slice(0, 12) : undefined,
      decimals: typeof a.decimals === "number" ? a.decimals : undefined,
      honeypot,
      mintAuthority: authority(a.mint_authority),
      freezeAuthority: authority(a.freeze_authority),
      top10Pct: Number.isFinite(top10) ? top10 : undefined,
    };
  } catch {
    return undefined;
  }
}
