// Server-side Jupiter Swap V2 helpers. The API key never reaches the browser.

const BASE = "https://api.jup.ag/swap/v2";

export class JupiterError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "JupiterError";
  }
}

function headers(): Record<string, string> {
  const h: Record<string, string> = { accept: "application/json" };
  const key = process.env.JUPITER_API_KEY;
  if (key) h["x-api-key"] = key;
  return h;
}

export type JupiterOrder = {
  requestId: string;
  inAmount: string;
  outAmount: string;
  otherAmountThreshold?: string;
  feeBps?: number;
  transaction: string | null;
};

type RawOrder = Partial<JupiterOrder> & { error?: string; message?: string };

/** Exact-in quote plus an unsigned transaction that sends the output straight to `receiver`. */
export async function getOrder(p: {
  inputMint: string;
  outputMint: string;
  amount: string;
  taker: string;
  receiver: string;
  slippageBps: number;
}): Promise<JupiterOrder> {
  const url = new URL(`${BASE}/order`);
  url.searchParams.set("inputMint", p.inputMint);
  url.searchParams.set("outputMint", p.outputMint);
  url.searchParams.set("amount", p.amount);
  url.searchParams.set("taker", p.taker);
  url.searchParams.set("receiver", p.receiver);
  url.searchParams.set("slippageBps", String(p.slippageBps));

  const res = await fetch(url, { headers: headers(), cache: "no-store" });
  const body = (await res.json().catch(() => null)) as RawOrder | null;

  if (!res.ok) {
    throw new JupiterError(
      body?.error ?? body?.message ?? `Jupiter order failed (${res.status})`,
    );
  }
  if (
    !body ||
    typeof body.requestId !== "string" ||
    typeof body.inAmount !== "string" ||
    typeof body.outAmount !== "string"
  ) {
    throw new JupiterError("Jupiter returned an unexpected quote format");
  }
  return {
    requestId: body.requestId,
    inAmount: body.inAmount,
    outAmount: body.outAmount,
    otherAmountThreshold: body.otherAmountThreshold,
    feeBps: typeof body.feeBps === "number" ? body.feeBps : undefined,
    transaction: typeof body.transaction === "string" ? body.transaction : null,
  };
}

export type ExecuteResult = {
  status: "Success" | "Failed";
  signature?: string;
  error?: string;
  code?: number;
};

/** Lands a signed /order transaction. */
export async function executeOrder(
  signedTransaction: string,
  requestId: string,
): Promise<ExecuteResult> {
  const res = await fetch(`${BASE}/execute`, {
    method: "POST",
    headers: { ...headers(), "content-type": "application/json" },
    body: JSON.stringify({ signedTransaction, requestId }),
    cache: "no-store",
  });
  const body = (await res.json().catch(() => null)) as
    | (Partial<ExecuteResult> & { message?: string })
    | null;

  if (!body) throw new JupiterError(`Jupiter execute failed (${res.status})`);
  if (body.status === "Success" || body.status === "Failed") {
    return {
      status: body.status,
      signature: body.signature,
      error: body.error,
      code: body.code,
    };
  }
  throw new JupiterError(
    body.error ?? body.message ?? `Jupiter execute failed (${res.status})`,
  );
}
