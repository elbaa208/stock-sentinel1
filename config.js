import { fileURLToPath } from "url";
import path from "path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const num = (v, d) => { const n = Number(v); return Number.isFinite(n) ? n : d; };

// المواقع الإقليمية المعروفة (يمكن كتابة أي موقع جزيرة آخر يدويًا)
export const SITES = [
  { id: "qatar", label: "قطر", base: "https://qatar.aljazeeraperfumes.com" },
  { id: "ksa", label: "السعودية", base: "https://ksa.aljazeeraperfumes.com" },
  { id: "uae", label: "الإمارات", base: "https://uae.aljazeeraperfumes.com" },
  { id: "europe", label: "أوروبا", base: "https://europe.aljazeeraperfumes.com" },
  { id: "global", label: "عالمي", base: "https://global.aljazeeraperfumes.com" },
];

export const CONFIG = {
  // المسح مقصور على نطاق الجزيرة (أمانًا). غيّره إن أردت توسيعه.
  allowedHostSuffix: process.env.ALLOWED_HOST_SUFFIX || "aljazeeraperfumes.com",

  scanIntervalMinutes: num(process.env.SCAN_INTERVAL_MINUTES, 60),
  retries: num(process.env.RETRIES, 1),
  perProductDelayMs: num(process.env.PER_PRODUCT_DELAY_MS, 500),
  userAgent: process.env.USER_AGENT ||
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  statusPort: num(process.env.PORT || process.env.STATUS_PORT, 8080),

  crawl: {
    maxPages: num(process.env.CRAWL_MAX_PAGES, 40),
    maxProducts: num(process.env.CRAWL_MAX_PRODUCTS, 800),
    concurrency: num(process.env.CONCURRENCY, 3),
  },

  // تيليجرام اختياري (يبقى فارغًا = معطّل)
  telegram: {
    token: process.env.TELEGRAM_BOT_TOKEN || "",
    chatId: process.env.TELEGRAM_CHAT_ID || "",
  },

  // إعدادات الكشف المشتركة بين كل مواقع الجزيرة (نفس المنصّة)
  site: {
    navTimeoutMs: num(process.env.NAV_TIMEOUT_MS, 45000),
    waitForSelector: process.env.WAIT_FOR_SELECTOR || null,
    waitTimeoutMs: num(process.env.WAIT_TIMEOUT_MS, 15000),
    settleMs: num(process.env.SETTLE_MS, 4000),
    // الحكم يعتمد على زرّ المنتج الرئيسي تلقائيًا.
    // محدّدات مثبّتة من DOM الموقع الفعلي (مكوّن Angular: app-add-cart-button):
    selectors: {
      outOfStock: [],
      inStock: [],
      addToCart: [
        "app-add-cart-button button",
        "button.add-cart",
        'button[aria-label="Add to cart"]',
      ],
    },
  },
};

// يحوّل ما يكتبه المستخدم (قطر / qatar / رابط كامل) إلى { base, host }
export function resolveSite(input) {
  if (!input) return null;
  let s = String(input).trim();

  const preset = SITES.find((x) => x.id === s.toLowerCase() || x.label === s);
  if (preset) return { base: preset.base, host: new URL(preset.base).host };

  if (/^[a-z]+$/i.test(s)) s = `https://${s.toLowerCase()}.aljazeeraperfumes.com`;
  if (!/^https?:\/\//i.test(s)) s = "https://" + s;

  let u;
  try { u = new URL(s); } catch (e) { return null; }
  if (!u.host.endsWith(CONFIG.allowedHostSuffix)) return null; // مقصور على مواقع الجزيرة
  return { base: `${u.protocol}//${u.host}`, host: u.host };
}
