// Builds data/universe.json: tokenized stocks that actually trade on Solana.
//
// Flow: CoinGecko /rwas/markets (asset_type=stock) ranks the universe, then
// /rwas/{id}?tokens=true resolves each issuer token's Solana mint. Mint
// addresses are the only identity we trust; same-ticker fakes exist.
import { mkdir, writeFile } from "node:fs/promises";
import { createClient } from "./coingecko.js";

const TOP_N = Number(process.env.UNIVERSE_TOP_N ?? 60);

export function solanaTokens(rwaDetail) {
  const out = [];
  for (const t of rwaDetail?.tokens ?? []) {
    const mint = t?.platforms?.solana;
    if (mint) out.push({ symbol: t.symbol, mint });
  }
  return out;
}

async function main() {
  const cg = createClient();
  const markets = await cg.rwaMarkets({ perPage: 250 });
  const ranked = [...markets]
    .sort((a, b) => (b.tokenized_market_data?.total_volume ?? 0) - (a.tokenized_market_data?.total_volume ?? 0))
    .slice(0, TOP_N);

  const universe = [];
  for (const asset of ranked) {
    const detail = await cg.rwaTokens(asset.id);
    const tokens = solanaTokens(detail);
    if (tokens.length === 0) continue;
    universe.push({
      id: asset.id,
      ticker: asset.symbol.toUpperCase(),
      name: asset.name,
      image: asset.image ?? null,
      aggregatedPrice: asset.tokenized_market_data?.current_price ?? null,
      aggregatedVolume24h: asset.tokenized_market_data?.total_volume ?? null,
      solanaTokens: tokens,
    });
    console.log(`${asset.symbol.toUpperCase()}: ${tokens.map((t) => t.symbol).join(", ")}`);
  }

  await mkdir(new URL("../data", import.meta.url), { recursive: true });
  const file = new URL("../data/universe.json", import.meta.url);
  await writeFile(file, JSON.stringify({ builtAt: new Date().toISOString(), assets: universe }, null, 2));
  console.log(`\nWrote ${universe.length} assets with Solana tokens to data/universe.json`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => { console.error(err.message); process.exit(1); });
}
