// Reference (NAV) prices for the underlying stocks.
//
// Source: Coinbase Tokenized Stocks API (keyless, read-only). Its `nav_price`
// is the Chainlink total-return reference per token (underlying x multiplier),
// the same reference Stonk Scout uses on Base. We match by underlying ticker:
// Coinbase lists NVDAc, the underlying ticker is NVDA.
//
// Caveat: multipliers are issuer-specific. Coinbase multipliers sit near 1
// (dividend accrual), and xStocks uses a scaled-UI-amount multiplier with the
// same total-return intent, so per-token prices are comparable. A split on
// either side would break that; the scan flags |premium| outliers instead of
// hiding them.
const URL_ = "https://api.coinbase.com/v1/tokenized-stocks?page_size=1000";

export function underlyingTicker(coinbaseSymbol) {
  return coinbaseSymbol.replace(/c$/i, "").toUpperCase();
}

export function parseReference(tokens) {
  const byTicker = new Map();
  for (const t of tokens ?? []) {
    if (!t?.symbol || typeof t.nav_price !== "number") continue;
    byTicker.set(underlyingTicker(t.symbol), {
      ticker: underlyingTicker(t.symbol),
      navPrice: t.nav_price,
      multiplier: t.multiplier ?? null,
      updatedAt: t.nav_price_updated_at ?? null,
      source: "coinbase-nav",
    });
  }
  return byTicker;
}

export async function fetchReference({ fetchFn = fetch } = {}) {
  const res = await fetchFn(URL_, { headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`Coinbase tokenized-stocks -> HTTP ${res.status}`);
  const data = await res.json();
  return parseReference(data.tokens ?? data);
}
