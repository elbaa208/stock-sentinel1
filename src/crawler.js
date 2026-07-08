/* =========================================================================
   زاحف: يبدأ من الصفحة الرئيسية وصفحات الأقسام، يمرّر لتحميل المنتجات،
   ويجمع كل روابط /product-details/{name}/{id} في الموقع.
   ========================================================================= */

const SKIP = /(cart|wishlist|login|sign-?in|register|account|checkout|contact|about|policy|terms|privacy|faq|blog|\.(jpg|jpeg|png|webp|svg|gif|pdf|css|js))/i;

export async function crawlProducts(context, base, cfg, log) {
  const origin = new URL(base).origin;
  const queue = [base + "/en", base + "/"];
  const visited = new Set();
  const products = new Map(); // id -> { id, name, url }

  while (queue.length && visited.size < cfg.crawl.maxPages && products.size < cfg.crawl.maxProducts) {
    const url = queue.shift();
    if (visited.has(url)) continue;
    visited.add(url);

    const page = await context.newPage();
    try {
      await page.route("**/*", (route) => {
        const t = route.request().resourceType();
        if (t === "image" || t === "media" || t === "font") return route.abort();
        return route.continue();
      });
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: cfg.site.navTimeoutMs });
      await page.waitForTimeout(cfg.site.settleMs);

      // تمرير تدريجي لتحميل المنتجات الكسولة
      for (let i = 0; i < 8; i++) {
        await page.evaluate(() => window.scrollBy(0, document.body.scrollHeight));
        await page.waitForTimeout(700);
      }

      const hrefs = await page.$$eval("a[href]", (as) => as.map((a) => a.href));
      let newProducts = 0, newPages = 0;
      for (const h of hrefs) {
        let abs;
        try { abs = new URL(h).href.split("#")[0].split("?")[0]; } catch (e) { continue; }
        try { if (new URL(abs).origin !== origin) continue; } catch (e) { continue; }

        const m = abs.match(/product-details\/([^/]+)\/(\d+)/);
        if (m) {
          if (!products.has(m[2])) {
            products.set(m[2], { id: m[2], name: decodeURIComponent(m[1]).replace(/-/g, " "), url: abs });
            newProducts++;
          }
          continue;
        }
        if (SKIP.test(abs)) continue;
        if (!/\/en(\/|$)/.test(abs)) continue;
        if (!visited.has(abs) && !queue.includes(abs)) { queue.push(abs); newPages++; }
      }
      log(`زحف ${url} → +${newProducts} منتج (إجمالي ${products.size}) · +${newPages} صفحة بالطابور`);
    } catch (e) {
      log(`تعذّر زحف ${url}: ${e.message}`);
    } finally {
      await page.close().catch(() => {});
    }
  }

  return Array.from(products.values());
}
