// Shared scan pipeline for the CLI and the web API: fetch live Solana
// prices for the whole universe (chunked) and join them with the reference.
import { rowsFromPrices, chunk } from "./scan.js";

const CHUNK = 25;

export async function getScanRows({ cg, universe, reference }) {
  const mints = universe.assets.flatMap((a) => a.solanaTokens.map((t) => t.mint));
  const merged = { data: { attributes: { token_prices: {}, h24_volume_usd: {}, total_reserve_in_usd: {} } } };
  for (const part of chunk(mints, CHUNK)) {
    const data = await cg.solanaTokenPrices(part);
    for (const key of Object.keys(merged.data.attributes)) {
      Object.assign(merged.data.attributes[key], data?.data?.attributes?.[key] ?? {});
    }
  }
  return rowsFromPrices(universe, merged, reference);
}
