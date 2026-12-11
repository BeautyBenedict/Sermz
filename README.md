# Sermz

Solana payment links priced in NGN. Customers pay with any token, merchants settle in USDC. Powered by CoinGecko API data.

Built for the CoinGecko API x Superteam **Long Tail** hackathon (Consumer Apps track).

> Status: early build. Everything below describes the target; this README is updated as features land.

## What it does

1. A merchant enters a price in naira and a Solana wallet, and gets a shareable payment link.
2. The customer opens the link, connects a wallet and sees which of their tokens can pay the invoice.
3. A safety check blocks tokens with thin liquidity or a price that disagrees with CoinGecko's market price.
4. The customer signs once. The swap to USDC and the transfer to the merchant happen in one transaction.
5. A receipt shows the NGN amount, the rate used and the transaction link.

## Safety policy

The check protects the payer from a bad fill. The merchant is covered separately: the swap output is floored, and the quote route refuses any quote that cannot guarantee the invoice amount in USDC. The thresholds below are our own choices, not CoinGecko or Jupiter rules (see `lib/safety.ts`).

| Check | Warn | Block |
| --- | --- | --- |
| Pool liquidity (CoinGecko) | under $100,000 | under max($10,000, 100x the payment), or no data |
| Swap cost vs CoinGecko price | over 2% apart | over 5% apart (either direction) |
| Token flags (CoinGecko) | live mint or freeze authority, top 10 holders over 80% | flagged honeypot |
| Wallet | | under 0.01 SOL left for network fees |

A blocked payment never receives a transaction from the server, so it cannot be signed.

## Known limits

- The payment link is not signed, so its amount can be edited in the URL. The payer sees the amount and the merchant wallet before signing.
- Jupiter Swap V2 supports exact-in only, so the payer's input includes a 3% allowance and the merchant may receive slightly more than the invoice.
- Paying with USDC directly is not supported yet.
- The NGN rate is CoinGecko's market rate, not the official CBN rate.
- On 10 Dec 2026 the Jupiter wallet flagged sermz.vercel.app as a malicious site when connecting and on the approval screen. Solflare showed no warning when connecting. I do not know why it was flagged. The payment itself went through and is on Solscan.

## Setup

```bash
npm install
cp .env.example .env.local   # then fill in your keys
npm run dev
```

Open http://localhost:3000.

Required environment variables are listed in `.env.example`. Never commit real keys.

## How CoinGecko API is used

- NGN conversion: the NGN rate for USDC from the simple price endpoint.
- Token pricing: onchain token prices by Solana mint address.
- Safety checks: total pool liquidity (`include_total_reserve_in_usd`), token info (honeypot flag, mint and freeze authority, top-10 holder share), and a price-gap guard that compares the real swap cost against CoinGecko's onchain price.

CoinGecko API data is attributed in the app, following CoinGecko's attribution guide.

## How Solana is used

- The customer connects a Solana wallet and signs the payment transaction.
- The payment is a token-to-USDC swap that delivers USDC straight to the merchant's wallet.
- Token holdings and pool data are read from Solana mainnet.

## Screenshots

Taken from the demo recording of a real mainnet payment: ₦200 paid in SOL, 0.154731 USDC received by the merchant.

![Home](docs/screenshots/01-home.png)
![Safety check before signing](docs/screenshots/02-safety-check.png)
![Payment sent](docs/screenshots/03-payment-sent.png)
![The swap on Solscan](docs/screenshots/04-solscan-swap.png)

## Attribution

Market data is credited with "Powered by CoinGecko API" and on-chain data with "On-chain data provided by GeckoTerminal", both linked, following CoinGecko's attribution guide.

## License

MIT
