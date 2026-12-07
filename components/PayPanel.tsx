"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ConnectionProvider,
  WalletProvider,
  useWallet,
} from "@solana/wallet-adapter-react";
import { WalletReadyState } from "@solana/wallet-adapter-base";
import { shortAddr } from "@/lib/quote";
import { Holdings } from "@/components/Holdings";

// The connection is only needed by the adapter itself. Chain reads and swaps
// go through our own server routes so API keys never reach the browser.
const ADAPTER_ENDPOINT = "https://api.mainnet-beta.solana.com";

export function PayPanel({
  usdcDue,
  ngn,
  to,
}: {
  usdcDue?: number;
  ngn: number;
  to: string;
}) {
  // No wallets are hard-coded. The adapter discovers every wallet that
  // implements the Solana Wallet Standard (Phantom, Solflare, Jupiter, and others).
  const wallets = useMemo(() => [], []);

  return (
    <ConnectionProvider endpoint={ADAPTER_ENDPOINT}>
      <WalletProvider wallets={wallets} autoConnect>
        <PayPanelInner usdcDue={usdcDue} ngn={ngn} to={to} />
      </WalletProvider>
    </ConnectionProvider>
  );
}

function PayPanelInner({
  usdcDue,
  ngn,
  to,
}: {
  usdcDue?: number;
  ngn: number;
  to: string;
}) {
  const { wallets, wallet, publicKey, connected, connecting, select, connect, disconnect } =
    useWallet();
  const [open, setOpen] = useState(false);
  const [wantConnect, setWantConnect] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const detected = wallets.filter(
    (w) =>
      w.readyState === WalletReadyState.Installed ||
      w.readyState === WalletReadyState.Loadable,
  );

  // After the user picks a wallet, `wallet` updates on the next render; connect then.
  useEffect(() => {
    if (!wantConnect || !wallet) return;
    setWantConnect(false);
    connect().catch((e: unknown) => {
      setError(
        e instanceof Error && e.message
          ? `Could not connect: ${e.message}`
          : "Could not connect. Approve the request in your wallet and try again.",
      );
    });
  }, [wantConnect, wallet, connect]);

  useEffect(() => {
    if (connected) setOpen(false);
  }, [connected]);

  const pick = useCallback(
    (name: (typeof wallets)[number]["adapter"]["name"]) => {
      setError(null);
      select(name);
      setWantConnect(true);
    },
    [select],
  );

  if (connected && publicKey) {
    return (
      <div className="pay-block">
        <div className="wallet-chip">
          {wallet?.adapter.icon && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={wallet.adapter.icon} alt="" width={22} height={22} />
          )}
          <span>
            {wallet?.adapter.name} {shortAddr(publicKey.toBase58())}
          </span>
          <button type="button" className="link-btn" onClick={() => disconnect()}>
            Disconnect
          </button>
        </div>
        <Holdings owner={publicKey.toBase58()} to={to} ngn={ngn} usdcDue={usdcDue} />
      </div>
    );
  }

  return (
    <div className="pay-block">
      <button
        type="button"
        className="btn btn-primary"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
        disabled={connecting}
      >
        {connecting ? "Connecting…" : "Connect wallet to pay"}
      </button>
      {error && <p className="err-ground">{error}</p>}

      {open && (
        <div
          className="sheet-backdrop"
          role="presentation"
          onClick={() => setOpen(false)}
        >
          <div
            className="sheet"
            role="dialog"
            aria-modal="true"
            aria-label="Choose a wallet"
            onClick={(e) => e.stopPropagation()}
          >
            <h2>Choose a wallet</h2>

            {detected.length > 0 ? (
              <ul className="wallet-list">
                {detected.map((w) => (
                  <li key={w.adapter.name}>
                    <button type="button" onClick={() => pick(w.adapter.name)}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={w.adapter.icon} alt="" width={32} height={32} />
                      <span>{w.adapter.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="sheet-empty">
                No Solana wallet found in this browser. On a phone, open this
                page inside your wallet app&apos;s built-in browser (Phantom,
                Solflare or Jupiter). On a computer, install a wallet extension
                and reload.
              </p>
            )}

            <button type="button" className="link-btn" onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
