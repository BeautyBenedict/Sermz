import Link from "next/link";
import { RateCalculator } from "@/components/RateCalculator";
import { getUsdcNgn } from "@/lib/coingecko";
import { fmtNgn } from "@/lib/quote";
import { CoinGeckoCredit } from "@/components/Attribution";

export const dynamic = "force-dynamic";

async function loadRate(): Promise<number | undefined> {
  try {
    return await getUsdcNgn();
  } catch {
    return undefined;
  }
}

export default async function Home() {
  const rate = await loadRate();

  return (
    <main>
      <section className="hero">
        <div>
          <h1>Price in naira. Get paid in USDC.</h1>
          <p className="lede">
            Send one link. Your customer pays with any Solana token they hold.
            You receive USDC.
          </p>
          <Link href="/create" className="btn btn-primary">
            Create a payment link
          </Link>
          <p className="rate-line">
            {rate ? (
              <>
                Today&apos;s rate: {fmtNgn(rate)} per USDC. <CoinGeckoCredit />.
              </>
            ) : (
              "Live rate temporarily unavailable."
            )}
          </p>
        </div>

        <RateCalculator rate={rate} />
      </section>

      <section className="section">
        <h2>How a payment works</h2>
        <ol className="steps">
          <li>
            <strong>You set the price in naira</strong>
            <p>Enter the amount and your Solana wallet. You get a link to share on WhatsApp or anywhere else.</p>
          </li>
          <li>
            <strong>Your customer picks a token</strong>
            <p>They connect a wallet and see which of their tokens can cover the invoice.</p>
          </li>
          <li>
            <strong>Sermz checks the token first</strong>
            <p>
              Thin liquidity or a price that disagrees with CoinGecko&apos;s
              market price blocks the payment before anyone signs.
            </p>
          </li>
          <li>
            <strong>One signature settles it</strong>
            <p>The token is swapped to USDC and sent straight to your wallet.</p>
          </li>
        </ol>
      </section>
    </main>
  );
}
