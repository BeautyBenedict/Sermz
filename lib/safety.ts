// Safety policy for paying with a token. Every threshold here is our own choice,
// not a CoinGecko or Jupiter rule. They are listed in the README.

import type { TokenInfo } from "@/lib/coingecko";

export type Level = "ok" | "warn" | "block";
export type Finding = { level: Level; text: string };

/** Pool liquidity must be at least this many times the payment, and never below the floor. */
const MIN_LIQUIDITY_MULTIPLE = 100;
const MIN_LIQUIDITY_FLOOR_USD = 10_000;
const COMFORTABLE_LIQUIDITY_USD = 100_000;

/** Gap between the swap's real cost and CoinGecko's market price. */
const GAP_WARN_PCT = 2;
const GAP_BLOCK_PCT = 5;

const TOP10_WARN_PCT = 80;

function usd(n: number): string {
  return `$${n.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

export function assess(input: {
  paymentUsd: number;
  reserveUsd: number | null;
  /** Percent. Positive means the payer gives up more value than the market price implies. */
  gapPct: number;
  info?: TokenInfo;
  /** SOL and large stablecoins: skip token-authority checks. */
  trusted: boolean;
}): { verdict: Level; findings: Finding[] } {
  const findings: Finding[] = [];

  // 1. Liquidity (CoinGecko pool reserves)
  if (input.reserveUsd == null) {
    findings.push({
      level: "block",
      text: "CoinGecko has no liquidity data for this token.",
    });
  } else {
    const needed = Math.max(
      MIN_LIQUIDITY_FLOOR_USD,
      input.paymentUsd * MIN_LIQUIDITY_MULTIPLE,
    );
    if (input.reserveUsd < needed) {
      findings.push({
        level: "block",
        text: `Too little liquidity: ${usd(input.reserveUsd)} in pools, at least ${usd(needed)} needed for this payment.`,
      });
    } else if (input.reserveUsd < COMFORTABLE_LIQUIDITY_USD) {
      findings.push({
        level: "warn",
        text: `Thin liquidity: ${usd(input.reserveUsd)} across pools.`,
      });
    } else {
      findings.push({
        level: "ok",
        text: `Liquidity: ${usd(input.reserveUsd)} across pools.`,
      });
    }
  }

  // 2. Price gap against CoinGecko's market price
  const absGap = Math.abs(input.gapPct);
  const gapText = `${absGap.toFixed(2)}% ${input.gapPct >= 0 ? "below" : "above"} CoinGecko's market price`;
  if (absGap > GAP_BLOCK_PCT) {
    findings.push({
      level: "block",
      text: `Swap price is ${gapText}. Too far apart to trust.`,
    });
  } else if (absGap > GAP_WARN_PCT) {
    findings.push({ level: "warn", text: `Swap price is ${gapText}.` });
  } else {
    findings.push({ level: "ok", text: `Swap price is ${gapText}.` });
  }

  // 3. Token flags from CoinGecko token info
  if (!input.trusted) {
    const info = input.info;
    if (!info) {
      findings.push({
        level: "warn",
        text: "Could not read token security details.",
      });
    } else {
      if (info.honeypot === "yes") {
        findings.push({
          level: "block",
          text: "CoinGecko flags this token as a honeypot.",
        });
      }
      if (info.mintAuthority === "yes") {
        findings.push({
          level: "warn",
          text: "The creator can still mint more of this token.",
        });
      }
      if (info.freezeAuthority === "yes") {
        findings.push({
          level: "warn",
          text: "The creator can freeze balances of this token.",
        });
      }
      if (info.top10Pct !== undefined && info.top10Pct > TOP10_WARN_PCT) {
        findings.push({
          level: "warn",
          text: `Top 10 holders own ${info.top10Pct.toFixed(0)}% of the supply.`,
        });
      }
      if (
        info.honeypot !== "yes" &&
        info.mintAuthority === "no" &&
        info.freezeAuthority === "no"
      ) {
        findings.push({
          level: "ok",
          text: "Creator cannot mint or freeze this token.",
        });
      }
    }
  }

  const verdict: Level = findings.some((f) => f.level === "block")
    ? "block"
    : findings.some((f) => f.level === "warn")
      ? "warn"
      : "ok";
  return { verdict, findings };
}
