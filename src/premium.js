// Premium/discount math. Pure functions, unit-tested.
//
// premiumPct = (onchainPrice - referencePrice) / referencePrice * 100
// Positive = token trades at a premium to the underlying reference.

export const DEFAULT_ALERT_THRESHOLD_PCT = 1;
// Reference feed runs 24/5 and holds the last close over weekends (~65h).
export const MAX_REFERENCE_AGE_MS = 72 * 60 * 60 * 1000;

export function premiumPct(onchainPrice, referencePrice) {
  if (!Number.isFinite(onchainPrice) || !Number.isFinite(referencePrice) || referencePrice <= 0) {
    return null;
  }
  return ((onchainPrice - referencePrice) / referencePrice) * 100;
}

export function isReferenceStale(updatedAt, now = Date.now()) {
  if (!updatedAt) return true;
  const t = Date.parse(updatedAt);
  if (Number.isNaN(t)) return true;
  return now - t > MAX_REFERENCE_AGE_MS;
}

export function evaluate({ onchainPrice, reference, thresholdPct = DEFAULT_ALERT_THRESHOLD_PCT, now = Date.now() }) {
  const pct = reference ? premiumPct(onchainPrice, reference.navPrice) : null;
  const stale = reference ? isReferenceStale(reference.updatedAt, now) : true;
  return {
    premiumPct: pct,
    referenceStale: stale,
    // Alerts only fire on a fresh reference; a stale one inflates premiums
    // while the token keeps trading 24/7.
    alert: pct !== null && !stale && Math.abs(pct) >= thresholdPct,
  };
}
