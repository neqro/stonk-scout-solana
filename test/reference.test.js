import { test } from "node:test";
import assert from "node:assert/strict";
import { parseReference, underlyingTicker } from "../src/reference.js";
import { solanaTokens } from "../src/build-universe.js";
import { rowsFromPrices } from "../src/scan.js";

test("underlying ticker strips Coinbase c suffix", () => {
  assert.equal(underlyingTicker("NVDAc"), "NVDA");
  assert.equal(underlyingTicker("SPYc"), "SPY");
});

test("parseReference keeps only tokens with nav", () => {
  const map = parseReference([
    { symbol: "NVDAc", nav_price: 128.47, multiplier: 1.0005, nav_price_updated_at: "2026-12-11T18:33:23Z" },
    { symbol: "XXXXc", nav_price: null },
  ]);
  assert.equal(map.size, 1);
  assert.equal(map.get("NVDA").navPrice, 128.47);
});

test("solanaTokens picks only Solana mints", () => {
  const detail = { tokens: [
    { symbol: "nvdax", platforms: { solana: "MintA", ethereum: "0x1" } },
    { symbol: "nvdab", platforms: { "binance-smart-chain": "0x2" } },
  ]};
  assert.deepEqual(solanaTokens(detail), [{ symbol: "nvdax", mint: "MintA" }]);
});

test("rowsFromPrices joins prices, reference and sorts by |premium|", () => {
  const universe = { assets: [
    { ticker: "NVDA", solanaTokens: [{ symbol: "nvdax", mint: "MintA" }] },
    { ticker: "AAPL", solanaTokens: [{ symbol: "aaplx", mint: "MintB" }] },
  ]};
  const priceData = { data: { attributes: {
    token_prices: { MintA: "128.66", MintB: "350.00" },
    h24_volume_usd: { MintA: "1000", MintB: "2000" },
    total_reserve_in_usd: { MintA: "30000", MintB: "40000" },
  }}};
  const reference = new Map([
    ["NVDA", { navPrice: 128.47, updatedAt: new Date().toISOString() }],
    ["AAPL", { navPrice: 341.38, updatedAt: new Date().toISOString() }],
  ]);
  const rows = rowsFromPrices(universe, priceData, reference);
  assert.equal(rows[0].ticker, "AAPL");
  assert.equal(rows[0].alert, true);
  assert.equal(rows[1].alert, false);
});

test("dust pools never alert and sort last", () => {
  const universe = { assets: [
    { ticker: "NVDA", solanaTokens: [{ symbol: "nvda", mint: "Dust" }, { symbol: "nvdax", mint: "Real" }] },
  ]};
  const priceData = { data: { attributes: {
    token_prices: { Dust: "0.0001", Real: "128.66" },
    h24_volume_usd: {}, total_reserve_in_usd: { Dust: "12", Real: "3968532" },
  }}};
  const reference = new Map([["NVDA", { navPrice: 128.47, updatedAt: new Date().toISOString() }]]);
  const rows = rowsFromPrices(universe, priceData, reference);
  assert.equal(rows[0].mint, "Real");
  assert.equal(rows[1].tradable, false);
  assert.equal(rows[1].alert, false);
});
