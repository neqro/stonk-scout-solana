# Stonk Scout — Solana edition

Premium/discount scanner for tokenized stocks trading on Solana. It compares
the live onchain price of each tokenized stock (xStocks, Ondo, Backpack and
other issuers) against the underlying stock's reference (NAV) price, and flags
tokens trading away from fair value, with pool liquidity and volume next to
every number so thin markets are visible, not hidden.

Built for the CoinGecko × Superteam **Long Tail** hackathon (Trading &
Financial Markets track), December 2026.

**Live demo:** https://stonk-scout-solana.vercel.app

## The named user and the real job

Stonk Scout is run by [@neqro_61](https://x.com/neqro_61), who publishes a
daily premium/discount scan of tokenized stocks as a build-in-public series.
The Base edition of the scan covers Coinbase-listed tokens; this Solana
edition extends the same daily job to the Solana universe, where most
tokenized-stock liquidity now sits. The tool is the scan: universe, live
prices, reference, premium, liquidity, alerts.

## How CoinGecko API is used

CoinGecko is the core data layer (Analyst plan):

- `GET /rwas/markets?asset_type=stock` — the tokenized-stock universe with
  aggregated tokenized market data (price, market cap, volume).
- `GET /rwas/{id}?tokens=true` — every issuer token tracking an asset, with
  chain → contract mapping; we take the Solana mint per issuer. Mint
  addresses are the only identity trusted (same-ticker fakes exist).
- `GET /onchain/simple/networks/solana/token_price/{mints}` — live Solana
  pool prices in bulk, with 24h volume and total reserve per mint.
- `GET /onchain/networks/solana/tokens/{mint}/pools` — venue-level liquidity
  for risk display.

Data powered by CoinGecko. On-chain data powered by GeckoTerminal.

## How Solana is used

Solana is where the scanned market lives: tokenized stocks from xStocks
(Backed), Ondo Global Markets, Backpack Securities and others trade in
Raydium, Orca and Meteora pools. The scanner reads those pools' live prices
and reserves through CoinGecko's onchain endpoints, keyed by Solana mint
address, and evaluates each issuer's token separately — the same underlying
can trade at different premiums per issuer.

## Reference price

CoinGecko's RWA data is the tokenized market itself, not the underlying spot.
The reference (NAV) comes from the Coinbase Tokenized Stocks API `nav_price`
(Chainlink total-return reference per token, keyless), matched by underlying
ticker — the same reference the Base edition of Stonk Scout uses. The feed
runs 24/5 and holds the last close over weekends, so the UI marks stale
references and alerts only fire on a fresh reference.

## Run it

```bash
cp .env.example .env   # add your CoinGecko Analyst key
npm run build-universe # writes data/universe.json (Solana-trading universe)
npm run scan           # premium table, sorted by |premium|
npm test
```

Node >= 20, zero dependencies.

## Web UI

Single-file frontend (`public/index.html`, no build step, no external assets)
backed by two serverless endpoints:

- `GET /api/scan` — the full premium scan as JSON (60s edge cache).
- `GET /api/history?mint=<mint>&nav=<nav>` — 7 days of hourly closes from the
  token's deepest Solana pool (CoinGecko onchain OHLCV), for the detail chart
  with the latest NAV as a dashed reference line.

The table shows tradable markets only (pool reserve >= $10k); thin/dust
markets hide behind a toggle. Rows flag alerts (|premium| >= 1% on a fresh
reference), missing references, stale references, and reference mismatches
(|premium| > 20%, a multiplier/split disagreement that never alerts). Each
row links to Jupiter for trading.

Run locally:

```bash
COINGECKO_API_KEY=... npm run dev   # http://localhost:3000
```

Deploy on Vercel: import the repo, set `COINGECKO_API_KEY` in the project's
environment variables, deploy. `public/` is served statically and `api/`
becomes serverless functions; the key never reaches the browser.

## What was built during the hackathon

This repository was created during the Long Tail build window (from
2026-12-11): CoinGecko RWA/onchain data layer, Solana universe builder,
reference-price join, premium/alert engine, CLI scan and tests. It reuses the
premium methodology of the earlier Base-only Stonk Scout, but the Solana
universe, CoinGecko integration and this codebase are new.
