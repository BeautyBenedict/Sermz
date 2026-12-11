"use client";

import { useState } from "react";
import { fmtNgn, fmtUsdc, usdcDue } from "@/lib/quote";
import { CoinGeckoCredit } from "@/components/Attribution";

export function RateCalculator({ rate }: { rate?: number }) {
  const [raw, setRaw] = useState("25000");

  const ngn = Number(raw.replace(/,/g, ""));
  const valid = Number.isFinite(ngn) && ngn > 0;

  return (
    <div className="receipt" aria-live="polite">
      <h2 className="receipt-title">Invoice</h2>
      <p className="receipt-sub">Type a naira amount and see what it settles as.</p>

      <label className="field">
        <span>Price in naira</span>
        <div className="amount-wrap">
          <span className="prefix" aria-hidden="true">
            ₦
          </span>
          <input
            className="input"
            inputMode="decimal"
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            aria-label="Invoice amount in naira"
          />
        </div>
      </label>

      <dl className="receipt-rows">
        <div className="receipt-row">
          <dt>Rate</dt>
          <dd>{rate ? `${fmtNgn(rate)} / USDC` : "unavailable"}</dd>
        </div>
        <div className="receipt-row">
          <dt>Invoice</dt>
          <dd>{valid ? fmtNgn(ngn) : "—"}</dd>
        </div>
      </dl>

      <dl className="receipt-total">
        <dt>Merchant receives</dt>
        <dd>{valid && rate ? fmtUsdc(usdcDue(ngn, rate)) : "—"}</dd>
      </dl>

      <p className="receipt-note">
        Live market rate, not the official CBN rate. <CoinGeckoCredit />.
      </p>
    </div>
  );
}
