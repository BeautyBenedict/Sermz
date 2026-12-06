"use client";

import { useState } from "react";
import { SOLANA_ADDRESS } from "@/lib/quote";

export function CreateLink() {
  const [amount, setAmount] = useState("");
  const [wallet, setWallet] = useState("");
  const [note, setNote] = useState("");
  const [touched, setTouched] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const ngn = Number(amount.replace(/,/g, ""));
  const amountOk = Number.isFinite(ngn) && ngn > 0 && ngn <= 100_000_000;
  const walletOk = SOLANA_ADDRESS.test(wallet.trim());

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (!amountOk || !walletOk) return;

    const params = new URLSearchParams({
      amount: String(ngn),
      to: wallet.trim(),
    });
    if (note.trim()) params.set("note", note.trim().slice(0, 60));
    setLink(`${window.location.origin}/pay?${params.toString()}`);
    setCopied(false);
  }

  async function copy() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  if (link) {
    return (
      <div className="receipt">
        <h2 className="receipt-title">Link ready</h2>
        <p className="receipt-sub">Share it with your customer.</p>
        <code className="link-box">{link}</code>
        <div className="actions">
          <button type="button" className="btn btn-primary" onClick={copy}>
            {copied ? "Copied" : "Copy link"}
          </button>
          <a
            className="btn btn-ghost"
            href={`https://wa.me/?text=${encodeURIComponent(`Pay here: ${link}`)}`}
            target="_blank"
            rel="noreferrer"
          >
            Share on WhatsApp
          </a>
          <a className="btn btn-ghost" href={link}>
            Open pay page
          </a>
        </div>
        <p className="receipt-note">
          Anyone with this link sees the amount and the wallet that will be paid.
        </p>
      </div>
    );
  }

  return (
    <form className="receipt" onSubmit={submit} noValidate>
      <h2 className="receipt-title">New payment link</h2>
      <p className="receipt-sub">Price in naira. You receive USDC.</p>

      <label className="field">
        <span>Price in naira</span>
        <div className="amount-wrap">
          <span className="prefix" aria-hidden="true">
            ₦
          </span>
          <input
            className="input"
            inputMode="decimal"
            placeholder="25000"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            aria-invalid={touched && !amountOk}
          />
        </div>
        {touched && !amountOk && (
          <p className="err">Enter an amount above ₦0.</p>
        )}
      </label>

      <label className="field">
        <span>Your Solana wallet</span>
        <input
          className="input mono"
          placeholder="Wallet address that receives USDC"
          value={wallet}
          onChange={(e) => setWallet(e.target.value)}
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={touched && !walletOk}
        />
        {touched && !walletOk && (
          <p className="err">That doesn&apos;t look like a Solana address.</p>
        )}
        <small>Use a wallet you control. Payments go straight to it.</small>
      </label>

      <label className="field">
        <span>What is it for? (optional)</span>
        <input
          className="input"
          placeholder="Order 118, two bags of rice"
          maxLength={60}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </label>

      <button type="submit" className="btn btn-primary">
        Create link
      </button>
    </form>
  );
}
