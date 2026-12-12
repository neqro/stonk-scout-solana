// GET /api/history?mint=<mint>&nav=<number, optional>
// -> { mint, pool, venue, points: [{ t, close }], nav }
// Hourly closes (7 days) from the token's deepest Solana pool, via
// CoinGecko onchain OHLCV. `nav` is echoed back for the chart's
// "latest NAV" line; reference history does not exist upstream.
import { createClient } from "../src/coingecko.js";

function send(res, status, body) {
  res.setHeader("content-type", "application/json");
  res.statusCode = status;
  res.end(JSON.stringify(body));
}

// Defensive pool pick: tolerate shape drift in the pools payload.
export function topPool(poolsPayload) {
  const pools = Array.isArray(poolsPayload?.data) ? poolsPayload.data : [];
  let best = null;
  for (const pool of pools) {
    const attrs = pool?.attributes ?? {};
    const address = attrs.address ?? pool?.id?.split("_").pop() ?? null;
    if (!address) continue;
    const reserve = Number(attrs.reserve_in_usd) || 0;
    if (!best || reserve > best.reserve) {
      best = {
        address,
        reserve,
        venue: pool?.relationships?.dex?.data?.id ?? attrs.name ?? null,
      };
    }
  }
  return best;
}

// ohlcv_list rows are [timestamp, open, high, low, close, volume].
export function parseOhlcv(payload) {
  const list = payload?.data?.attributes?.ohlcv_list;
  if (!Array.isArray(list)) return [];
  const points = [];
  for (const row of list) {
    if (!Array.isArray(row) || row.length < 5) continue;
    const t = Number(row[0]);
    const close = Number(row[4]);
    if (Number.isFinite(t) && Number.isFinite(close) && close > 0) {
      points.push({ t, close });
    }
  }
  return points.sort((a, b) => a.t - b.t);
}

export default async function handler(req, res) {
  try {
    const url = new URL(req.url, "http://localhost");
    const mint = url.searchParams.get("mint");
    const navParam = Number(url.searchParams.get("nav"));
    const nav = Number.isFinite(navParam) && navParam > 0 ? navParam : null;
    if (!mint) return send(res, 400, { error: "mint query parameter is required" });

    const cg = createClient();
    const pool = topPool(await cg.solanaTokenPools(mint));
    if (!pool) return send(res, 404, { error: "no Solana pool found for this mint" });

    const ohlcv = await cg.get(
      `/onchain/networks/solana/pools/${pool.address}/ohlcv/hour`,
      { aggregate: 1, limit: 168, currency: "usd" },
    );
    res.setHeader("cache-control", "public, s-maxage=300, stale-while-revalidate=600");
    return send(res, 200, {
      mint,
      pool: pool.address,
      venue: pool.venue,
      points: parseOhlcv(ohlcv),
      nav,
    });
  } catch (err) {
    return send(res, 500, { error: err?.message ?? "history failed" });
  }
}
