// GET /api/scan -> { generatedAt, rows }
// Vercel serverless handler; also routed by src/dev-server.js locally.
import { readFile } from "node:fs/promises";
import { createClient } from "../src/coingecko.js";
import { fetchReference } from "../src/reference.js";
import { getScanRows } from "../src/scan-data.js";

let universeCache = null;
async function loadUniverse() {
  if (!universeCache) {
    universeCache = JSON.parse(
      await readFile(new URL("../data/universe.json", import.meta.url), "utf8"),
    );
  }
  return universeCache;
}

export default async function handler(req, res) {
  try {
    const [universe, reference] = await Promise.all([loadUniverse(), fetchReference()]);
    const rows = await getScanRows({ cg: createClient(), universe, reference });
    res.setHeader("content-type", "application/json");
    res.setHeader("cache-control", "public, s-maxage=60, stale-while-revalidate=120");
    res.statusCode = 200;
    res.end(JSON.stringify({ generatedAt: new Date().toISOString(), rows }));
  } catch (err) {
    res.setHeader("content-type", "application/json");
    res.statusCode = 500;
    res.end(JSON.stringify({ error: err?.message ?? "scan failed" }));
  }
}
