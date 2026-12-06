import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sermz",
  description:
    "Solana payment links priced in NGN. Pay with any token, merchants settle in USDC.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
