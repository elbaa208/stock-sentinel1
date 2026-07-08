import "dotenv/config";
import { chromium } from "playwright";
import { CONFIG, resolveSite } from "./config.js";
import { loadSites, saveSites } from "./src/store.js";
import { notify } from "./src/notifier.js";
import { checkProduct } from "./src/monitor.js";
import { crawlProducts } from "./src/crawler.js";
import { startServer } from "./src/server.js";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ts = () => new Date().toLocaleString("ar-MA", { hour12: false });
const log = (m) => console.log(`[${ts()}] ${m}`);

let browser = null;
let sites = {}; // host -> { base, catalog:{}, scanMeta:{} }

async function ensureBrowser() {
  if (browser && browser.isConnected()) return browser;
  browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
  });
  return browser;
}

async function withRetry(fn, retries) {
  let last;
  for (let i = 0; i <= retries; i++) {
    try { return await fn(); } catch (e) { last = e; if (i < retries) await sleep(1500); }
  }
  throw last;
}

async function runPool(items, n, worker, onTick) {
  let idx = 0, active = 0, done = 0;
  return new Promise((resolve) => {
    const next = () => {
      if (idx >= items.length && active === 0) return resolve();
      while (active < n && idx < items.length) {
        const it = items[idx++]; active++;
        Promise.resolve(worker(it)).catch(() => {}).finally(() => {
          active--; done++; if (onTick) onTick(done); next();
        });
      }
    };
    next();
  });
}

async function scanSite(base, host) {
  let site = sites[host];
  if (!site) site = sites[host] = { base, catalog: {}, scanMeta: {} };
  if (site.scanMeta.running) { log(`مسح ${host} جارٍ بالفعل`); return; }
  site.scanMeta = { running: true, discovered: 0, checked: 0, lastScanStart: Date.now(), lastScanEnd: site.scanMeta.lastScanEnd || 0 };
  log(`بدء مسح ${host}…`);

  let context;
  try {
    const b = await ensureBrowser();
    context = await b.newContext({ userAgent: CONFIG.userAgent, locale: "en-US", viewport: { width: 1280, height: 900 } });

    const products = await crawlProducts(context, base, CONFIG, log);
    site.scanMeta.discovered = products.length;
    log(`${host}: اكتُشف ${products.length} منتج — فحص بتزامن ${CONFIG.crawl.concurrency}`);

    await runPool(products, CONFIG.crawl.concurrency, async (p) => {
      const key = p.id || p.url;
      try {
        const res = await withRetry(() => checkProduct(context, p, CONFIG.site), CONFIG.retries);
        const prev = site.catalog[key] ? site.catalog[key].status : null;
        site.catalog[key] = {
          id: p.id, name: res.title || p.name, url: p.url,
          status: res.state, price: res.price || null, signal: res.signal, lastChecked: Date.now(),
        };
        if (CONFIG.telegram.token && prev && prev !== "out_of_stock" && res.state === "out_of_stock") {
          notify(`🔴 نفد المخزون (${host})\n\n🧴 ${site.catalog[key].name}\n🔗 ${p.url}`);
        }
      } catch (e) {
        site.catalog[key] = { id: p.id, name: p.name, url: p.url, status: "error", price: null, signal: "خطأ: " + (e.message || e), lastChecked: Date.now() };
      }
      await sleep(CONFIG.perProductDelayMs);
    }, (n) => { site.scanMeta.checked = n; });
  } catch (e) {
    log(`فشل مسح ${host}: ${e.message}`);
  } finally {
    if (context) await context.close().catch(() => {});
    site.scanMeta.running = false;
    site.scanMeta.lastScanEnd = Date.now();
    const out = Object.values(site.catalog).filter((x) => x.status === "out_of_stock").length;
    log(`اكتمل مسح ${host}: ${Object.keys(site.catalog).length} منتج · ${out} نافد`);
    saveSites(sites);
  }
}

// واجهة API التي يستعملها الخادم
const api = {
  scan(input) {
    const r = resolveSite(input);
    if (!r) return null;
    scanSite(r.base, r.host).catch((e) => log("خطأ مسح: " + e.message));
    return { host: r.host, base: r.base };
  },
  status(host) {
    const site = sites[host];
    if (!site) return { scan: {}, products: [] };
    const rank = (s) => (s === "out_of_stock" ? 0 : s === "unknown" ? 1 : s === "error" ? 2 : 3);
    const products = Object.values(site.catalog).sort((a, b) => rank(a.status) - rank(b.status) || (a.name || "").localeCompare(b.name || ""));
    return { scan: site.scanMeta, base: site.base, products };
  },
};

async function main() {
  sites = loadSites();
  // إيقاف أي علامة "جارٍ" عالقة من جلسة سابقة
  for (const h of Object.keys(sites)) if (sites[h].scanMeta) sites[h].scanMeta.running = false;

  startServer(api);
  log(`اللوحة/الـ API جاهزان على المنفذ ${CONFIG.statusPort}`);

  // إعادة مسح دورية للمواقع التي سبق مسحها
  setInterval(() => {
    for (const h of Object.keys(sites)) {
      if (!sites[h].scanMeta.running) scanSite(sites[h].base, h).catch(() => {});
    }
  }, CONFIG.scanIntervalMinutes * 60 * 1000);
}

async function shutdown() { log("إيقاف…"); try { if (browser) await browser.close(); } catch (e) {} process.exit(0); }
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

main().catch((e) => { console.error("فشل التشغيل:", e); process.exit(1); });
