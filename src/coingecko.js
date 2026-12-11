// CoinGecko Pro API client (Analyst plan). Key stays server-side via env.
const BASE = "https://pro-api.coingecko.com/api/v3";

export function createClient({ apiKey = process.env.COINGECKO_API_KEY, fetchFn = fetch } = {}) {
  if (!apiKey) throw new Error("COINGECKO_API_KEY is not set (see .env.example)");

  async function get(path, params = {}) {
    const url = new URL(BASE + path);
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
    }
    const res = await fetchFn(url, {
      headers: { accept: "application/json", "x-cg-pro-api-key": apiKey },
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`CoinGecko ${path} -> HTTP ${res.status} ${body.slice(0, 200)}`);
    }
    return res.json();
  }

  return {
    get,
    // Tokenized-stock universe with aggregated tokenized market data.
    rwaMarkets: ({ perPage = 250, page = 1 } = {}) =>
      get("/rwas/markets", { asset_type: "stock", per_page: perPage, page }),
    // All tokens tracking one asset, with chain -> contract mapping.
    rwaTokens: (id) => get(`/rwas/${encodeURIComponent(id)}`, { tokens: true }),
    // Live Solana pool prices for up to ~30 mints per call.
    solanaTokenPrices: (mints) =>
      get(`/onchain/simple/networks/solana/token_price/${mints.join(",")}`, {
        include_24hr_vol: true,
        include_total_reserve_in_usd: true,
      }),
    // Top pools for one Solana mint (venue + liquidity, for risk display).
    solanaTokenPools: (mint) =>
      get(`/onchain/networks/solana/tokens/${mint}/pools`),
  };
}
