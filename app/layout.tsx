import type { Metadata } from "next";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import Link from "next/link";
import "./globals.css";
import { CoinGeckoCredit, GeckoTerminalCredit } from "@/components/Attribution";

export const metadata: Metadata = {
  title: "Sermz",
  description:
    "Price in naira. Get paid in USDC. Payment links where customers pay with any Solana token.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <header className="site-header">
          <Link href="/" className="brand">
            sermz
          </Link>
          <nav>
            <Link href="/create" className="nav-link">
              Create a link
            </Link>
          </nav>
        </header>
        {children}
        <footer className="site-footer">
          <span>
            <CoinGeckoCredit />. <GeckoTerminalCredit />.
          </span>
          <span>Hackathon build in progress.</span>
        </footer>
      </body>
    </html>
  );
}
