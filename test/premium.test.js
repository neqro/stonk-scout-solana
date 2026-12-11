import { test } from "node:test";
import assert from "node:assert/strict";
import { premiumPct, isReferenceStale, evaluate } from "../src/premium.js";

test("premiumPct sign and scale", () => {
  assert.ok(Math.abs(premiumPct(128.66, 128.47) - 0.148) < 0.01);
  assert.ok(premiumPct(90, 100) === -10);
  assert.equal(premiumPct(100, 0), null);
  assert.equal(premiumPct(Number.NaN, 100), null);
});

test("stale reference detection", () => {
  const now = Date.parse("2026-12-11T19:00:00Z");
  assert.equal(isReferenceStale("2026-12-11T18:33:23Z", now), false);
  assert.equal(isReferenceStale("2026-12-07T18:33:23Z", now), true);
  assert.equal(isReferenceStale(null, now), true);
});

test("alert fires only past threshold on fresh reference", () => {
  const now = Date.parse("2026-12-11T19:00:00Z");
  const fresh = { navPrice: 100, updatedAt: "2026-12-11T18:00:00Z" };
  const stale = { navPrice: 100, updatedAt: "2026-12-01T18:00:00Z" };
  assert.equal(evaluate({ onchainPrice: 101.5, reference: fresh, now }).alert, true);
  assert.equal(evaluate({ onchainPrice: 100.5, reference: fresh, now }).alert, false);
  assert.equal(evaluate({ onchainPrice: 105, reference: stale, now }).alert, false);
  assert.equal(evaluate({ onchainPrice: 105, reference: null, now }).premiumPct, null);
});
