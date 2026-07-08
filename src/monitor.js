import { extractFn, analyze } from "./detector.js";

export async function checkProduct(context, product, siteCfg) {
  const page = await context.newPage();
  try {
    // حظر الصور/الخطوط/الوسائط لتسريع التحميل وتقليل الاستهلاك (نُبقي JS وXHR)
    await page.route("**/*", (route) => {
      const t = route.request().resourceType();
      if (t === "image" || t === "media" || t === "font") return route.abort();
      return route.continue();
    });

    await page.goto(product.url, { waitUntil: "domcontentloaded", timeout: siteCfg.navTimeoutMs });

    // ننتظر بناء JavaScript للصفحة
    if (siteCfg.waitForSelector) {
      await page.waitForSelector(siteCfg.waitForSelector, { timeout: siteCfg.waitTimeoutMs }).catch(() => {});
    }
    await page.waitForTimeout(siteCfg.settleMs);

    const extract = await page.evaluate(extractFn, {
      oos: siteCfg.selectors.outOfStock,
      ins: siteCfg.selectors.inStock,
      cart: siteCfg.selectors.addToCart,
    });

    const res = analyze(extract, product, siteCfg);
    return { ...res, price: extract.price || null, title: extract.heading || null };
  } finally {
    await page.close().catch(() => {});
  }
}
