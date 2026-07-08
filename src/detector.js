/* =========================================================================
   الكشف يعتمد على زرّ المنتج الرئيسي فقط (المرتبط بعنوان المنتج والسعر)،
   لا على كامل نصّ الصفحة — تفاديًا لتأثير المنتجات المقترحة والفوتر والسكربتات.
   ========================================================================= */

// تُنفَّذ داخل المتصفّح (page.evaluate). دالّة مستقلّة بلا مراجع خارجية.
export function extractFn(sel) {
  const isVisible = (el) => { if (!el) return false; const r = el.getClientRects(); return r && r.length > 0; };
  const low = (el) => ((el.innerText || el.textContent || "").trim().toLowerCase());
  const PRICE = /(\d[\d.,]*)\s*(usd|qar|aed|sar|﷼|ر\.?ق|ر\.?س|د\.?إ)/i;
  const CTA = ["add to cart","add to bag","add to basket","buy now","order now",
    "notify me","out of stock","sold out","unavailable",
    "أضف","اشتري","اطلب","أبلغني","اعلمني","نفد","السلة","العربة","عربة","السلّة"];
  const REL = /related|similar|recommend|you-?may|also-?like|carousel|slider|upsell|cross-?sell|suggest|more-?products|other-?products/i;

  const inRelated = (el) => {
    let n = el, hops = 0;
    while (n && hops < 10) {
      const s = ((n.className && n.className.toString ? n.className.toString() : "") + " " + (n.id || "")).toLowerCase();
      if (REL.test(s)) return true;
      n = n.parentElement; hops++;
    }
    return false;
  };

  // مرساة: عنوان المنتج
  const h1 = document.querySelector("h1");
  const h1Top = h1 && isVisible(h1) ? h1.getBoundingClientRect().top : 0;

  // السعر الرئيسي: أقرب سعر ظاهر إلى العنوان
  let mainPriceTop = h1Top, priceText = null, bestPriceDist = Infinity;
  const all = document.querySelectorAll("*");
  for (const e of all) {
    if (e.childElementCount !== 0) continue;
    const txt = (e.textContent || "").trim();
    if (txt.length > 40 || !PRICE.test(txt)) continue;
    if (!isVisible(e) || inRelated(e)) continue;
    const top = e.getBoundingClientRect().top;
    const d = Math.abs(top - h1Top);
    if (d < bestPriceDist) { bestPriceDist = d; mainPriceTop = top; priceText = txt; }
  }
  const anchor = priceText ? mainPriceTop : h1Top;

  // زرّ الإجراء الرئيسي: أقرب زرّ CTA ظاهر (خارج المقترحات) إلى المرساة
  const candidates = Array.from(document.querySelectorAll("button,[role=button],a"));
  let primary = null, bestBtnDist = Infinity, fallback = null, fbDist = Infinity;
  for (const b of candidates) {
    const label = low(b);
    if (!label || label.length > 40) continue;
    if (!CTA.some((w) => label.includes(w))) continue;
    if (!isVisible(b)) continue;
    const disabled = b.disabled === true || b.getAttribute("disabled") != null ||
      b.getAttribute("aria-disabled") === "true" ||
      /disabled|sold-?out|out-?of-?stock/i.test(((b.className || "") + " " + (b.id || "")));
    const top = b.getBoundingClientRect().top;
    const d = Math.abs(top - anchor);
    const item = { text: (b.innerText || b.textContent || "").trim().slice(0, 60), disabled };
    if (!inRelated(b)) { if (d < bestBtnDist) { bestBtnDist = d; primary = item; } }
    if (d < fbDist) { fbDist = d; fallback = item; }
  }
  if (!primary) primary = fallback; // لو كل الأزرار بدت ضمن أقسام، نأخذ الأقرب

  // شارة نفاد ظاهرة قرب المنتج الرئيسي (خارج المقترحات)
  let badgeOOS = false;
  for (const e of all) {
    if (e.childElementCount !== 0) continue;
    const t = (e.textContent || "").trim().toLowerCase();
    if (t !== "out of stock" && t !== "sold out" && t !== "نفد" && t !== "نفدت الكمية") continue;
    if (!isVisible(e) || inRelated(e)) continue;
    if (e.getBoundingClientRect().top <= anchor + 120) { badgeOOS = true; break; }
  }

  // محدّدات CSS اختيارية — تُفحص خارج أقسام المقترحات فقط
  const anyVisible = (arr) => (arr || []).some((s) => { try { return Array.from(document.querySelectorAll(s)).some((el) => isVisible(el) && !inRelated(el)); } catch (e) { return false; } });
  let cartEnabled = false, cartDisabled = false;
  (sel.cart || []).forEach((s) => { try { document.querySelectorAll(s).forEach((el) => {
    if (inRelated(el)) return; // تجاهل أزرار المنتجات المقترحة
    const off = el.disabled === true || el.getAttribute("disabled") != null || /disabled|sold-?out/i.test((el.className || "") + " " + (el.id || ""));
    if (off) cartDisabled = true; else if (isVisible(el)) cartEnabled = true;
  }); } catch (e) {} });

  return {
    heading: h1 ? h1.innerText.trim().slice(0, 120) : null,
    price: priceText,
    primary,       // { text, disabled } لزرّ المنتج الرئيسي
    badgeOOS,      // شارة نفاد ظاهرة قرب المنتج
    sel: { oos: anyVisible(sel.oos), instock: anyVisible(sel.ins), cartEnabled, cartDisabled },
  };
}

function norm(s) {
  return (s || "").toLowerCase()
    .replace(/[\u0617-\u061A\u064B-\u0652\u0670\u0640]/g, "")
    .replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي")
    .replace(/\s+/g, " ").trim();
}
const OOS = ["notify me","out of stock","sold out","unavailable","currently unavailable",
  "ابلغني","اعلمني","نفد","نفذ","غير متوفر","غير متاح","rupture","epuise","épuisé","indisponible"];
const BUY = ["add to cart","add to bag","add to basket","buy now","order now",
  "اضف الي السله","اضف للسله","اشتري","اطلب","اضف الي العربه","ajouter au panier","acheter"];
const oos = (signal) => ({ state: "out_of_stock", signal });
const inStock = (signal) => ({ state: "in_stock", signal });

export function analyze(ex, product, siteCfg) {
  // 1) محدّدات CSS يدوية إن ضُبطت (أعلى أولوية لأنها صريحة)
  if (siteCfg && siteCfg.selectors) {
    const s = siteCfg.selectors;
    const hasSel = (s.outOfStock && s.outOfStock.length) || (s.inStock && s.inStock.length) || (s.addToCart && s.addToCart.length);
    if (hasSel) {
      if (ex.sel.cartEnabled || ex.sel.instock) return inStock("محدّد التوفّر فعّال (CSS)");
      if (ex.sel.oos || ex.sel.cartDisabled) return oos("محدّد النفاد ظاهر (CSS)");
    }
  }

  // 2) الحكم من زرّ المنتج الرئيسي فقط
  if (ex.primary && ex.primary.text) {
    const t = norm(ex.primary.text);
    if (ex.primary.disabled) return oos('زرّ المنتج معطّل: "' + ex.primary.text + '"');
    if (OOS.some((p) => t.includes(norm(p)))) return oos('زرّ المنتج: "' + ex.primary.text + '"');
    if (BUY.some((p) => t.includes(norm(p)))) return inStock('زرّ المنتج: "' + ex.primary.text + '"');
  }

  // 3) شارة نفاد ظاهرة قرب المنتج (احتياطي)
  if (ex.badgeOOS) return oos("شارة «Out Of Stock» ظاهرة على المنتج");

  return { state: "unknown", signal: "تعذّر تحديد زرّ المنتج الرئيسي — قد يحتاج ضبط محدّد CSS" };
}

export function stateLabel(s) {
  return ({ in_stock: "متوفّر", out_of_stock: "نفد المخزون", unknown: "غير محدّد", error: "خطأ" })[s] || s;
}
