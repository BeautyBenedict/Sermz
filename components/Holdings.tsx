"use client";

import { useEffect, useState } from "react";
import type { Holding } from "@/app/api/holdings/route";

// Allowance on top of the invoice so a small price move or fee does not leave the merchant short.
const PAYMENT_ALLOWANCE = 0.03;

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; holdings: Holding[]; hiddenCount: number };

function fmtAmount(n: number): string {
  if (n >= 1000) return n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  if (n >= 1) return n.toLocaleString("en-US", { maximumFractionDigits: 4 });
  return n.toLocaleString("en-US", { maximumSignificantDigits: 4 });
}

function fmtUsd(n: number): string {
  return `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Token amount needed to cover the invoice. USDC pays directly, so it needs no allowance. */
function needed(h: Holding, usdcDue: number): number {
  const isUsdc = h.symbol === "USDC";
  return (isUsdc ? usdcDue : usdcDue * (1 + PAYMENT_ALLOWANCE)) / h.priceUsd;
}

export function Holdings({
  owner,
  usdcDue,
}: {
  owner: string;
  usdcDue?: number;
}) {
  const [state, setState] = useState<State>({ status: "loading" });
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading" });
    setSelected(null);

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

  if (state.status === "loading") {
    return <p className="holdings-note">Loading your tokens…</p>;
  }
  if (state.status === "error") {
    return (
      <p className="err-ground">
        Could not load your tokens: {state.message}
      </p>
    );
  }
  if (state.holdings.length === 0) {
    return (
      <p className="holdings-note">
        No tokens with a market price found in this wallet. Add SOL, USDC or
        another listed token and reconnect.
      </p>
    );
  }

  const chosen = state.holdings.find((h) => h.mint === selected);

  return (
    <div className="holdings">
      <h2 className="holdings-title">Pay with</h2>
      <ul className="holding-list">
        {state.holdings.map((h) => {
          const need = usdcDue ? needed(h, usdcDue) : undefined;
          const covers = need !== undefined && h.amount >= need;
          return (
            <li key={h.mint}>
              <button
                type="button"
                className="holding"
                aria-pressed={selected === h.mint}
                disabled={!covers}
                onClick={() => setSelected(h.mint)}
              >
                <span className="holding-main">
                  <strong>{h.symbol}</strong>
                  <span>
                    {fmtAmount(h.amount)} · {fmtUsd(h.valueUsd)}
                  </span>
                </span>
                <span className={covers ? "badge badge-ok" : "badge"}>
                  {need === undefined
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
          {state.hiddenCount} other token{state.hiddenCount === 1 ? "" : "s"}{" "}
          hidden: no market price, or under $0.01.
        </p>
      )}

      <button type="button" className="btn btn-primary" disabled>
        {chosen ? `Pay with ${chosen.symbol}` : "Choose a token"}
      </button>
      <p className="holdings-note">
        Paying is not live yet. The amounts above include a{" "}
        {Math.round(PAYMENT_ALLOWANCE * 100)}% allowance for price movement and
        are estimates.
      </p>
    </div>
  );
}
