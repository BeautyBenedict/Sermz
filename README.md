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
- Safety checks (in progress): pool liquidity, token info and top holders, plus a price-gap guard that compares the swap quote against CoinGecko's onchain price.

CoinGecko API data is attributed in the app, following CoinGecko's attribution guide.

## How Solana is used

- The customer connects a Solana wallet and signs the payment transaction.
- The payment is a token-to-USDC swap that delivers USDC straight to the merchant's wallet.
- Token holdings and pool data are read from Solana mainnet.

## Screenshots

Coming soon.

## License

MIT
