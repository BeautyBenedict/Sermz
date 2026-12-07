import { NextResponse } from "next/server";
import {
  getSolanaTokenInfo,
  getSolanaTokenMarket,
  getUsdcNgn,
  MissingKeyError,
} from "@/lib/coingecko";
import { getOrder, JupiterError, type JupiterOrder } from "@/lib/jupiter";
import { assess, type Finding } from "@/lib/safety";
import {
  PAYMENT_ALLOWANCE,
  SOL_FEE_RESERVE,
  SOLANA_ADDRESS,
  usdcDue,
} from "@/lib/quote";
import { getSolBalance, MissingRpcError, USDC_MINT, WSOL_MINT } from "@/lib/solana";

export const dynamic = "force-dynamic";

const SLIPPAGE_BPS = 50;
/** Our own limit: quotes older than this are refreshed before the customer signs. */
const QUOTE_TTL_MS = 30_000;
const TRUSTED_MINTS = new Set([
  WSOL_MINT,
  "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", // USDT
]);

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

/** Smallest USDC amount the merchant is guaranteed to receive, in base units. */
function guaranteedOut(o: JupiterOrder): number {
  return o.otherAmountThreshold
    ? Number(o.otherAmountThreshold)
    : Number(o.outAmount) * (1 - SLIPPAGE_BPS / 10_000);
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as {
    owner?: string;
    to?: string;
    mint?: string;
    ngn?: number;
  } | null;

  const owner = body?.owner ?? "";
  const to = body?.to ?? "";
  const mint = body?.mint ?? "";
  const ngn = Number(body?.ngn);

  if (!SOLANA_ADDRESS.test(owner) || !SOLANA_ADDRESS.test(to) || !SOLANA_ADDRESS.test(mint)) {
    return fail("Invalid wallet or token address.", 400);
  }
  if (!Number.isFinite(ngn) || ngn <= 0 || ngn > 100_000_000) {
    return fail("Invalid amount.", 400);
  }
  if (owner === to) {
    return fail("You cannot pay your own link. Connect a different wallet.", 400);
  }
  if (mint === USDC_MINT) {
    return fail("Paying with USDC directly is not supported yet.", 501);
  }

  try {
    const rate = await getUsdcNgn();
    const due = usdcDue(ngn, rate);
    const dueRaw = Math.round(due * 1e6);

    const [market, info, solBalance] = await Promise.all([
      getSolanaTokenMarket([mint]),
      getSolanaTokenInfo(mint),
      getSolBalance(owner),
    ]);

    const m = market[mint];
    if (!m) return fail("CoinGecko has no market price for this token.", 422);

    const decimals = mint === WSOL_MINT ? 9 : info?.decimals;
    if (decimals === undefined) {
      return fail("Could not read this token's details from CoinGecko.", 502);
    }

    const inputUi = (due * (1 + PAYMENT_ALLOWANCE)) / m.priceUsd;
    let amount = BigInt(Math.ceil(inputUi * 10 ** decimals));

    const request = (a: bigint) =>
      getOrder({
        inputMint: mint,
        outputMint: USDC_MINT,
        amount: a.toString(),
        taker: owner,
        receiver: to,
        slippageBps: SLIPPAGE_BPS,
      });

    let order = await request(amount);

    // If the guaranteed output falls short of the invoice, scale the input once and re-quote.
    const minOut = guaranteedOut(order);
    if (minOut < dueRaw && minOut > 0) {
      amount = BigInt(Math.ceil(Number(amount) * (dueRaw / minOut) * 1.005));
      order = await request(amount);
    }

    const inUi = Number(order.inAmount) / 10 ** decimals;
    const outUsdc = Number(order.outAmount) / 1e6;
    const inValueUsd = inUi * m.priceUsd;
    const gapPct = inValueUsd > 0 ? (1 - outUsdc / inValueUsd) * 100 : 100;

    const { verdict: baseVerdict, findings } = assess({
      paymentUsd: due,
      reserveUsd: m.reserveUsd,
      gapPct,
      info,
      trusted: TRUSTED_MINTS.has(mint),
    });

    const extra: Finding[] = [];
    if (guaranteedOut(order) < dueRaw) {
      extra.push({
        level: "block",
        text: "The swap cannot guarantee the full invoice amount right now.",
      });
    }
    const solNeeded = (mint === WSOL_MINT ? inUi : 0) + SOL_FEE_RESERVE;
    if (solBalance < solNeeded) {
      extra.push({
        level: "block",
        text: `Keep about ${SOL_FEE_RESERVE} SOL for network fees. This payment needs ${solNeeded.toFixed(4)} SOL in total and your wallet has ${solBalance.toFixed(4)}.`,
      });
    }
    if (!order.transaction) {
      extra.push({
        level: "block",
        text: "Jupiter did not return a transaction for this payment.",
      });
    }

    const all = [...findings, ...extra];
    const verdict = all.some((f) => f.level === "block")
      ? "block"
      : baseVerdict;

    return NextResponse.json({
      verdict,
      findings: all,
      facts: {
        symbol: info?.symbol ?? (mint === WSOL_MINT ? "SOL" : undefined),
        priceUsd: m.priceUsd,
        reserveUsd: m.reserveUsd,
        inputAmount: inUi,
        usdcOut: outUsdc,
        guaranteedUsdc: guaranteedOut(order) / 1e6,
        dueUsdc: due,
        gapPct,
        feeBps: order.feeBps ?? null,
        ngn,
        rate,
      },
      // Withheld when blocked, so a blocked payment cannot be signed from this response.
      order:
        verdict === "block"
          ? null
          : {
              requestId: order.requestId,
              transaction: order.transaction,
              quotedAt: Date.now(),
              ttlMs: QUOTE_TTL_MS,
            },
    });
  } catch (err) {
    const status =
      err instanceof MissingKeyError || err instanceof MissingRpcError
        ? 503
        : 502;
    const message =
      err instanceof JupiterError || err instanceof Error
        ? err.message
        : "Unknown error";
    return fail(message, status);
  }
}
