import http from "http";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { CONFIG, SITES } from "../config.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PAGE = fs.readFileSync(path.join(__dirname, "..", "public", "index.html"), "utf8");

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export function startServer(api) {
  const port = CONFIG.statusPort;

  const server = http.createServer(async (req, res) => {
    const u = new URL(req.url, "http://x");

    if (req.method === "OPTIONS") { res.writeHead(204, CORS); res.end(); return; }

    if (u.pathname === "/api/sites") {
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", ...CORS });
      res.end(JSON.stringify({ sites: SITES }));
      return;
    }

    if (u.pathname === "/api/scan" && req.method === "POST") {
      let body = "";
      req.on("data", (c) => (body += c));
      req.on("end", () => {
        let site = "";
        try { site = JSON.parse(body || "{}").site; } catch (e) {}
        const r = api.scan(site);
        res.writeHead(r ? 202 : 400, { "Content-Type": "application/json; charset=utf-8", ...CORS });
        res.end(JSON.stringify(r || { error: "موقع غير صالح (مسموح فقط بمواقع aljazeeraperfumes.com)" }));
      });
      return;
    }

    if (u.pathname === "/api/status") {
      const host = u.searchParams.get("host") || "";
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", ...CORS });
      res.end(JSON.stringify(api.status(host)));
      return;
    }

    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(PAGE);
  });

  server.listen(port, () => console.log(`الخادم يعمل على المنفذ ${port}`));
}
