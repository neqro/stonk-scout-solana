// Issuer label from token symbol convention:
//   *x   -> xStocks (Backed), e.g. nvdax, spcxx, nflxx, coinx
//   *on  -> Ondo Global Markets, e.g. nvdaon, tslaon
//   else -> Other (Backpack Securities and others use the plain ticker;
//           plain duplicates exist, so we do not guess further)
export function issuerLabel(symbol) {
  const s = String(symbol ?? "").toLowerCase();
  if (s.endsWith("on")) return "Ondo";
  if (s.endsWith("x")) return "xStocks";
  return "Other";
}
