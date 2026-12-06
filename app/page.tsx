import { getUsdcNgn } from "@/lib/coingecko";

export const dynamic = "force-dynamic";

async function loadRate(): Promise<{ rate?: number; error?: string }> {
  try {
    return { rate: await getUsdcNgn() };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Unknown error" };
  }
}

export default async function Home() {
  const { rate, error } = await loadRate();

  return (
    <main className="wrap">
      <h1>Sermz</h1>
      <p className="lede">
        Solana payment links priced in naira. Customers pay with any token,
        merchants settle in USDC.
      </p>

      <section className="card">
        <h2>Live NGN rate</h2>
        {rate !== undefined ? (
          <p className="rate">
            1 USDC = ₦{rate.toLocaleString("en-NG", { maximumFractionDigits: 2 })}
          </p>
        ) : (
          <p className="err">Rate unavailable: {error}</p>
        )}
        <p className="muted">
          Market rate from CoinGecko API, not the official CBN rate.
        </p>
      </section>

      <footer className="muted">Data provided by CoinGecko API.</footer>
    </main>
  );
}
