import { test } from "node:test";
import assert from "node:assert/strict";
import { issuerLabel } from "../src/issuer.js";
import { rowsFromPrices } from "../src/scan.js";
import { topPool, parseOhlcv } from "../api/history.js";

test("issuerLabel follows symbol conventions", () => {
  assert.equal(issuerLabel("nvdax"), "xStocks");
  assert.equal(issuerLabel("spcxx"), "xStocks");
  assert.equal(issuerLabel("nflxx"), "xStocks");
  assert.equal(issuerLabel("coinx"), "xStocks");
  assert.equal(issuerLabel("nvdaon"), "Ondo");
  assert.equal(issuerLabel("tslaon"), "Ondo");
  assert.equal(issuerLabel("nvda"), "Other");
  assert.equal(issuerLabel(""), "Other");
  assert.equal(issuerLabel(null), "Other");
});

test("outlier rows are flagged, never alert, and sort after real premiums", () => {
  const universe = { assets: [
    { ticker: "SNDK", name: "SanDisk", solanaTokens: [{ symbol: "sndkx", mint: "MintS" }] },
    { ticker: "NVDA", name: "Nvidia", solanaTokens: [{ symbol: "nvdax", mint: "MintN" }] },
  ]};
  const priceData = { data: { attributes: {
    token_prices: { MintS: "12.47", MintN: "132.00" },
    h24_volume_usd: {},
    total_reserve_in_usd: { MintS: "500000", MintN: "500000" },
  }}};
  const reference = new Map([
    ["SNDK", { navPrice: 100, updatedAt: new Date().toISOString() }],
    ["NVDA", { navPrice: 128.47, updatedAt: new Date().toISOString() }],
  ]);
  const rows = rowsFromPrices(universe, priceData, reference);
  const sndk = rows.find((r) => r.ticker === "SNDK");
  assert.equal(sndk.outlier, true);
  assert.equal(sndk.alert, false);
  assert.equal(sndk.issuer, "xStocks");
  assert.equal(rows[0].ticker, "NVDA");
  assert.equal(rows[0].alert, true);
});

test("topPool picks the deepest pool and tolerates junk", () => {
  const payload = { data: [
    { id: "solana_PoolA", attributes: { address: "PoolA", reserve_in_usd: "1000" },
      relationships: { dex: { data: { id: "raydium" } } } },
    { id: "solana_PoolB", attributes: { address: "PoolB", reserve_in_usd: "9000" },
      relationships: { dex: { data: { id: "orca" } } } },
    { attributes: {} },
  ]};
  assert.deepEqual(topPool(payload), { address: "PoolB", reserve: 9000, venue: "orca" });
  assert.equal(topPool({}), null);
  assert.equal(topPool(null), null);
});

test("parseOhlcv extracts sorted closes and skips bad rows", () => {
  const payload = { data: { attributes: { ohlcv_list: [
    [2000, 1, 2, 0.5, 1.5, 10],
    [1000, 1, 2, 0.5, 1.2, 10],
    [3000, 1, 2],
    ["x", 1, 2, 0.5, 1.9, 10],
  ]}}};
  assert.deepEqual(parseOhlcv(payload), [
    { t: 1000, close: 1.2 },
    { t: 2000, close: 1.5 },
  ]);
  assert.deepEqual(parseOhlcv({}), []);
});
