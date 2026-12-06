// Pure helpers shared by server and client components.

export const SOLANA_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

/** USDC the customer's payment must produce, rounded up to the cent so the merchant is never short. */
export function usdcDue(ngn: number, usdcNgn: number): number {
  return Math.ceil((ngn / usdcNgn) * 100) / 100;
}

export function shortAddr(addr: string): string {
  return addr.length > 10 ? `${addr.slice(0, 4)}…${addr.slice(-4)}` : addr;
}

export function fmtNgn(n: number): string {
  return `₦${n.toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;
}

export function fmtUsdc(n: number): string {
  return `${n.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} USDC`;
}
