import Link from "next/link";
import { getUsdcNgn } from "@/lib/coingecko";
import {
  fmtNgn,
  fmtUsdc,
  SOLANA_ADDRESS,
  shortAddr,
  usdcDue,
} from "@/lib/quote";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pay | Sermz" };

type Search = { amount?: string; to?: string; note?: string };

export default async function PayPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const { amount, to, note } = await searchParams;
  const ngn = Number(amount);
  const valid =
    Number.isFinite(ngn) && ngn > 0 && !!to && SOLANA_ADDRESS.test(to);

  if (!valid) {
    return (
      <main>
        <div className="narrow">
          <div className="panel-error">
            <h1>This payment link is incomplete</h1>
            <p>
              It needs an amount and a Solana wallet address. Ask the merchant
              to send a new link.
            </p>
            <Link href="/create" className="btn btn-primary">
              Create a link instead
            </Link>
          </div>
        </div>
      </main>
    );
  }

  let rate: number | undefined;
  try {
    rate = await getUsdcNgn();
  } catch {
    rate = undefined;
  }

  return (
    <main>
      <div className="narrow">
        <h1 className="page-title">Pay {fmtNgn(ngn)}</h1>
        <p className="page-lede">
          {note ? note : "Pay with any Solana token. The merchant receives USDC."}
        </p>

        <div className="receipt">
          <h2 className="receipt-title">Payment</h2>
          <p className="receipt-sub">To {shortAddr(to)}</p>

          <dl className="receipt-rows">
            <div className="receipt-row">
              <dt>Invoice</dt>
              <dd>{fmtNgn(ngn)}</dd>
            </div>
            <div className="receipt-row">
              <dt>Rate</dt>
              <dd>{rate ? `${fmtNgn(rate)} / USDC` : "unavailable"}</dd>
            </div>
          </dl>

          <dl className="receipt-total">
            <dt>Merchant receives</dt>
            <dd>{rate ? fmtUsdc(usdcDue(ngn, rate)) : "—"}</dd>
          </dl>

          <p className="receipt-note">
            {rate
              ? "Rate refreshes about every 30 seconds. Market rate from CoinGecko API, not the official CBN rate."
              : "The live rate could not be loaded. Reload to try again."}
          </p>
        </div>

        <div className="pay-block">
          <button type="button" className="btn btn-primary" disabled>
            Connect wallet to pay
          </button>
          <p>Wallet payments are not live yet. They arrive in the next update.</p>
        </div>
      </div>
    </main>
  );
}
