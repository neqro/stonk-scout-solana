// Tiny local preview server: serves public/ and routes /api/* to the
// Vercel handlers. Usage: COINGECKO_API_KEY=... npm run dev  (port 3000)
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import scanHandler from "../api/scan.js";
import historyHandler from "../api/history.js";

const PORT = Number(process.env.PORT ?? 3000);
const indexHtml = new URL("../public/index.html", import.meta.url);

const server = createServer(async (req, res) => {
  const { pathname } = new URL(req.url, "http://localhost");
  try {
    if (pathname === "/api/scan") return await scanHandler(req, res);
    if (pathname === "/api/history") return await historyHandler(req, res);
    if (pathname === "/" || pathname === "/index.html") {
      res.setHeader("content-type", "text/html; charset=utf-8");
      res.statusCode = 200;
      return res.end(await readFile(indexHtml));
    }
    res.statusCode = 404;
    return res.end("not found");
  } catch (err) {
    res.setHeader("content-type", "application/json");
    res.statusCode = 500;
    return res.end(JSON.stringify({ error: err?.message ?? "server error" }));
  }
});

server.listen(PORT, () => console.log(`Stonk Scout dev server: http://localhost:${PORT}`));
