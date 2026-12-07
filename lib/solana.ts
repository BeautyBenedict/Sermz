// Server-side Solana JSON-RPC helpers. SOLANA_RPC_URL never reaches the browser.

export const WSOL_MINT = "So11111111111111111111111111111111111111112";
export const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

const TOKEN_PROGRAMS = [
  "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", // SPL Token
  "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb", // Token-2022
];

export class MissingRpcError extends Error {
  constructor() {
    super("SOLANA_RPC_URL is not set");
    this.name = "MissingRpcError";
  }
}

async function rpc<T>(method: string, params: unknown[]): Promise<T> {
  const url = process.env.SOLANA_RPC_URL;
  if (!url) throw new MissingRpcError();

  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Solana RPC ${method} failed: ${res.status}`);
  const json = (await res.json()) as { result?: T; error?: { message: string } };
  if (json.error) throw new Error(`Solana RPC ${method}: ${json.error.message}`);
  return json.result as T;
}

export type RawHolding = { mint: string; amount: number; decimals: number };

/** Native SOL balance, in SOL. */
export async function getSolBalance(owner: string): Promise<number> {
  const r = await rpc<{ value: number }>("getBalance", [owner]);
  return r.value / 1e9;
}

type ParsedAccounts = {
  value: {
    account: {
      data: {
        parsed?: {
          info?: {
            mint: string;
            tokenAmount: { uiAmountString: string; decimals: number };
          };
        };
      };
    };
  }[];
};

/** Non-zero SPL token balances across both token programs, merged per mint. */
export async function getTokenBalances(owner: string): Promise<RawHolding[]> {
  const results = await Promise.all(
    TOKEN_PROGRAMS.map((programId) =>
      rpc<ParsedAccounts>("getTokenAccountsByOwner", [
        owner,
        { programId },
        { encoding: "jsonParsed" },
      ]),
    ),
  );

  const byMint = new Map<string, RawHolding>();
  for (const r of results) {
    for (const { account } of r.value) {
      const info = account.data.parsed?.info;
      if (!info) continue;
      const amount = Number(info.tokenAmount.uiAmountString);
      if (!Number.isFinite(amount) || amount <= 0) continue;
      const prev = byMint.get(info.mint);
      byMint.set(info.mint, {
        mint: info.mint,
        decimals: info.tokenAmount.decimals,
        amount: (prev?.amount ?? 0) + amount,
      });
    }
  }
  return [...byMint.values()];
}
