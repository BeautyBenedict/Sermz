const CG = "https://www.coingecko.com/en/api/?utm_source=sermz&utm_medium=referral";
const GT = "https://www.geckoterminal.com/?utm_source=sermz&utm_medium=referral";

/** CoinGecko's attribution guide wording: "Powered by CoinGecko API", linked. */
export function CoinGeckoCredit() {
  return (
    <a href={CG} target="_blank" rel="noreferrer" className="credit">
      Powered by CoinGecko API
    </a>
  );
}

/** On-chain token data comes from GeckoTerminal; the guide asks for its own credit. */
export function GeckoTerminalCredit() {
  return (
    <a href={GT} target="_blank" rel="noreferrer" className="credit">
      On-chain data provided by GeckoTerminal
    </a>
  );
}
