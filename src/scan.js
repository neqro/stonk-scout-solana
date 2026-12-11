// CLI scan: Solana onchain price vs underlying reference, sorted by |premium|.
import { readFile } from "node:fs/promises";
import { createClient } from "./coingecko.js";
import { fetchReference } from "./reference.js";
import { evaluate } from "./premium.js";

const CHUNK = 25;
export const MIN_RESERVE_USD = 10_000;

export function chunk(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

export function rowsFromPrices(universe, priceData, reference) {
  const prices = priceData?.data?.attributes?.token_prices ?? {};
  const volumes = priceData?.data?.attributes?.h24_volume_usd ?? {};
  const reserves = priceData?.data?.attributes?.total_reserve_in_usd ?? {};
  const rows = [];
  for (const asset of universe.assets) {
    const ref = reference.get(asset.ticker) ?? null;
    for (const token of asset.solanaTokens) {
      const price = Number(prices[token.mint]);
      if (!Number.isFinite(price)) continue;
      const ev = evaluate({ onchainPrice: price, reference: ref });
      const reserveUsd = Number(reserves[token.mint]) || null;
      // Many issuer tokens have dust pools quoting ~$0. A token only counts
      // as a real market with meaningful reserve behind the price; the rest
      // stay visible but never alert.
      const tradable = reserveUsd !== null && reserveUsd >= MIN_RESERVE_USD;
      rows.push({
        ticker: asset.ticker,
        token: token.symbol,
        mint: token.mint,
        price,
        referencePrice: ref?.navPrice ?? null,
        premiumPct: ev.premiumPct,
        referenceStale: ev.referenceStale,
        tradable,
        alert: ev.alert && tradable,
        volume24h: Number(volumes[token.mint]) || null,
        reserveUsd,
      });
    }
  }
  return rows.sort((a, b) =>
    Number(b.tradable) - Number(a.tradable) ||
    Math.abs(b.premiumPct ?? 0) - Math.abs(a.premiumPct ?? 0));
}

async function main() {
  const universe = JSON.parse(await readFile(new URL("../data/universe.json", import.meta.url), "utf8"));
  const cg = createClient();
  const reference = await fetchReference();
  const mints = universe.assets.flatMap((a) => a.solanaTokens.map((t) => t.mint));

  const merged = { data: { attributes: { token_prices: {}, h24_volume_usd: {}, total_reserve_in_usd: {} } } };
  for (const part of chunk(mints, CHUNK)) {
    const data = await cg.solanaTokenPrices(part);
    for (const key of Object.keys(merged.data.attributes)) {
      Object.assign(merged.data.attributes[key], data?.data?.attributes?.[key] ?? {});
    }
  }

  const allRows = rowsFromPrices(universe, merged, reference);
  const rows = allRows.filter((r) => r.tradable);
  console.log(`Tradable markets (reserve >= $${MIN_RESERVE_USD.toLocaleString()}): ${rows.length} of ${allRows.length} tokens`);
  console.log("ticker  token     price      ref        premium   reserve      vol24h");
  for (const r of rows) {
    const pct = r.premiumPct === null ? "    n/a" : `${r.premiumPct >= 0 ? "+" : ""}${r.premiumPct.toFixed(2)}%`;
    console.log(
      `${r.ticker.padEnd(7)} ${r.token.padEnd(9)} ${r.price.toFixed(2).padStart(9)} ` +
      `${(r.referencePrice?.toFixed(2) ?? "n/a").padStart(9)} ${pct.padStart(9)} ` +
      `${(r.reserveUsd ? "$" + Math.round(r.reserveUsd).toLocaleString() : "n/a").padStart(11)} ` +
      `${(r.volume24h ? "$" + Math.round(r.volume24h).toLocaleString() : "n/a").padStart(11)}` +
      `${r.alert ? "  ALERT" : ""}${r.referenceStale ? "  (ref stale)" : ""}`,
    );
  }
  console.log("\nData powered by CoinGecko. On-chain data powered by GeckoTerminal.");
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => { console.error(err.message); process.exit(1); });
}
