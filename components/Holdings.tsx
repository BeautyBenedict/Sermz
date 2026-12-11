"use client";

import { useCallback, useEffect, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { VersionedTransaction } from "@solana/web3.js";
import type { Holding } from "@/app/api/holdings/route";
import { fmtNgn, PAYMENT_ALLOWANCE, SOL_FEE_RESERVE } from "@/lib/quote";
import { CoinGeckoCredit, GeckoTerminalCredit } from "@/components/Attribution";

const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

type Finding = { level: "ok" | "warn" | "block"; text: string };
type Facts = {
  symbol?: string;
  usdcOut: number;
  guaranteedUsdc: number;
  inputAmount: number;
  ngn: number;
  rate: number;
};
type QuoteOk = {
  verdict: "ok" | "warn" | "block";
  findings: Finding[];
  facts: Facts;
  order: { requestId: string; transaction: string; quotedAt: number; ttlMs: number } | null;
};

type HoldingsState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; holdings: Holding[]; hiddenCount: number };

type QuoteState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; quote: QuoteOk };

type PayState =
  | { status: "idle" }
  | { status: "signing" }
  | { status: "sending" }
  | { status: "done"; signature: string }
  | { status: "failed"; message: string };

function fmtAmount(n: number): string {
  if (n >= 1000) return n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  if (n >= 1) return n.toLocaleString("en-US", { maximumFractionDigits: 4 });
  return n.toLocaleString("en-US", { maximumSignificantDigits: 4 });
}

function fmtUsd(n: number): string {
  return `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Token amount needed to cover the invoice, including the allowance and, for SOL, the fee reserve. */
function needed(h: Holding, usdcDue: number): number {
  return (usdcDue * (1 + PAYMENT_ALLOWANCE)) / h.priceUsd + (h.native ? SOL_FEE_RESERVE : 0);
}

const toBytes = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
const toB64 = (u: Uint8Array) => {
  let s = "";
  for (const b of u) s += String.fromCharCode(b);
  return btoa(s);
};

const MARK = { ok: "✓", warn: "!", block: "✕" } as const;

export function Holdings({
  owner,
  to,
  ngn,
  usdcDue,
}: {
  owner: string;
  to: string;
  ngn: number;
  usdcDue?: number;
}) {
  const { signTransaction } = useWallet();
  const [state, setState] = useState<HoldingsState>({ status: "loading" });
  const [selected, setSelected] = useState<string | null>(null);
  const [quote, setQuote] = useState<QuoteState>({ status: "idle" });
  const [pay, setPay] = useState<PayState>({ status: "idle" });

  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading" });
    setSelected(null);
    setQuote({ status: "idle" });
    setPay({ status: "idle" });

    fetch(`/api/holdings?owner=${encodeURIComponent(owner)}`)
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body.error ?? `Request failed (${res.status})`);
        if (!cancelled) {
          setState({
            status: "ready",
            holdings: body.holdings as Holding[],
            hiddenCount: body.hiddenCount as number,
          });
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setState({
            status: "error",
            message: e instanceof Error ? e.message : "Could not load your tokens.",
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [owner]);

  const requestQuote = useCallback(
    async (mint: string): Promise<QuoteOk | null> => {
      setPay({ status: "idle" });
      setQuote({ status: "loading" });
      try {
        const res = await fetch("/api/quote", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ owner, to, mint, ngn }),
        });
        const body = await res.json();
        if (!res.ok) throw new Error(body.error ?? `Request failed (${res.status})`);
        setQuote({ status: "ready", quote: body as QuoteOk });
        return body as QuoteOk;
      } catch (e) {
        setQuote({
          status: "error",
          message: e instanceof Error ? e.message : "Could not get a quote.",
        });
        return null;
      }
    },
    [owner, to, ngn],
  );

  function choose(mint: string) {
    setSelected(mint);
    void requestQuote(mint);
  }

  async function payNow() {
    if (!selected || quote.status !== "ready") return;
    const order = quote.quote.order;
    if (!order) return;

    // Quotes expire. If this one is stale, refresh it and let the customer review again.
    if (Date.now() - order.quotedAt > order.ttlMs) {
      await requestQuote(selected);
      return;
    }
    if (!signTransaction) {
      setPay({ status: "failed", message: "This wallet cannot sign transactions." });
      return;
    }

    try {
      setPay({ status: "signing" });
      const tx = VersionedTransaction.deserialize(toBytes(order.transaction));
      const signed = await signTransaction(tx);

      setPay({ status: "sending" });
      const res = await fetch("/api/execute", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          signedTransaction: toB64(signed.serialize()),
          requestId: order.requestId,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? `Request failed (${res.status})`);
      if (body.status === "Success" && body.signature) {
        setPay({ status: "done", signature: body.signature });
      } else {
        throw new Error(body.error ?? "The payment did not go through.");
      }
    } catch (e) {
      setPay({
        status: "failed",
        message: e instanceof Error && e.message ? e.message : "The payment did not go through.",
      });
    }
  }

  if (pay.status === "done" && quote.status === "ready") {
    const f = quote.quote.facts;
    return (
      <div className="receipt receipt-paid">
        <h2 className="receipt-title">Payment sent</h2>
        <p className="receipt-sub">{fmtNgn(f.ngn)} invoice</p>
        <dl className="receipt-rows">
          <div className="receipt-row">
            <dt>You paid</dt>
            <dd>
              {fmtAmount(f.inputAmount)} {f.symbol ?? "tokens"}
            </dd>
          </div>
          <div className="receipt-row">
            <dt>Merchant receives (quoted)</dt>
            <dd>{f.usdcOut.toFixed(2)} USDC</dd>
          </div>
          <div className="receipt-row">
            <dt>Rate</dt>
            <dd>{fmtNgn(f.rate)} / USDC</dd>
          </div>
        </dl>
        <p className="receipt-note">
          <a href={`https://solscan.io/tx/${pay.signature}`} target="_blank" rel="noreferrer">
            View the transaction on Solscan
          </a>
          . Market rate, not the official CBN rate. <CoinGeckoCredit />.
        </p>
      </div>
    );
  }

  if (state.status === "loading") {
    return <p className="holdings-note">Loading your tokens…</p>;
  }
  if (state.status === "error") {
    return <p className="err-ground">Could not load your tokens: {state.message}</p>;
  }
  if (state.holdings.length === 0) {
    return (
      <p className="holdings-note">
        No tokens with a market price found in this wallet. Add SOL or another
        listed token and reconnect.
      </p>
    );
  }

  const chosen = state.holdings.find((h) => h.mint === selected);
  const q = quote.status === "ready" ? quote.quote : null;
  const busy = pay.status === "signing" || pay.status === "sending";
  const canPay = !!q && q.verdict !== "block" && !!q.order && !busy;

  return (
    <div className="holdings">
      <h2 className="holdings-title">Pay with</h2>
      <ul className="holding-list">
        {state.holdings.map((h) => {
          const isUsdc = h.mint === USDC_MINT;
          const need = usdcDue ? needed(h, usdcDue) : undefined;
          const covers = need !== undefined && h.amount >= need;
          return (
            <li key={h.mint}>
              <button
                type="button"
                className="holding"
                aria-pressed={selected === h.mint}
                disabled={!covers || isUsdc || busy}
                onClick={() => choose(h.mint)}
              >
                <span className="holding-main">
                  <strong>{h.symbol}</strong>
                  <span>
                    {fmtAmount(h.amount)} · {fmtUsd(h.valueUsd)}
                  </span>
                </span>
                <span className={covers && !isUsdc ? "badge badge-ok" : "badge"}>
                  {isUsdc
                    ? "Direct USDC soon"
                    : need === undefined
                      ? "Rate unavailable"
                      : covers
                        ? "Covers invoice"
                        : `Needs ${fmtAmount(need)}`}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {state.hiddenCount > 0 && (
        <p className="holdings-note">
          {state.hiddenCount} other token{state.hiddenCount === 1 ? "" : "s"} hidden:
          no market price, or under $0.01.
        </p>
      )}

      {quote.status === "loading" && <p className="holdings-note">Checking this token…</p>}
      {quote.status === "error" && <p className="err-ground">{quote.message}</p>}

      {q && (
        <section className={`check check-${q.verdict}`} aria-live="polite">
          <h3>
            {q.verdict === "ok" && "Safe to pay"}
            {q.verdict === "warn" && "Check these before you pay"}
            {q.verdict === "block" && "Payment blocked"}
          </h3>
          <ul>
            {q.findings.map((f, i) => (
              <li key={i} className={`finding finding-${f.level}`}>
                <span aria-hidden="true">{MARK[f.level]}</span>
                <span>{f.text}</span>
              </li>
            ))}
          </ul>
          <p className="check-foot">
            You pay about {fmtAmount(q.facts.inputAmount)} {q.facts.symbol ?? ""}. The
            merchant is guaranteed at least {q.facts.guaranteedUsdc.toFixed(2)} USDC.
            Checked with market data. <CoinGeckoCredit />. <GeckoTerminalCredit />.
          </p>
        </section>
      )}

      <button type="button" className="btn btn-primary" disabled={!canPay} onClick={payNow}>
        {pay.status === "signing"
          ? "Approve in your wallet…"
          : pay.status === "sending"
            ? "Sending…"
            : chosen
              ? `Pay ${fmtNgn(ngn)} with ${chosen.symbol}`
              : "Choose a token"}
      </button>
      {pay.status === "failed" && <p className="err-ground">{pay.message}</p>}
    </div>
  );
}
