# Stock Sentinel — مراقب مخزون مواقع الجزيرة للعطور

أداة عامّة: تكتب أي موقع جزيرة (qatar · ksa · uae · europe · global أو رابطًا كاملًا)،
فتزحفه، تكتشف **كل** منتجاته، تفحص مخزونها في متصفّح حقيقي (الموقع SPA يعتمد JavaScript)،
وتعرض **النافدة** في لوحة بالمتصفّح.

## المعمارية (مهمّ)
يتكوّن المشروع من جزأين:
- **اللوحة** (`public/`) — ملفات ثابتة، تُستضاف على **Netlify**.
- **الماسح** (Node + Playwright + API) — يحتاج متصفّحًا حقيقيًا يعمل باستمرار، فلا يصلح
  لوظائف Netlify. يُنشر على **Render / Railway / Fly.io / VPS** عبر Dockerfile المرفق.

> لماذا لا يعمل الماسح على Netlify؟ وظائفه بلا حالة، قصيرة العمر، وحجمها لا يسع متصفّح Chromium.

---

## الخيار الأبسط: كل شيء على خادم واحد
انشر الماسح على Render (أو أي خادم Docker)، وافتح رابطه مباشرة — اللوحة مُقدَّمة من نفس الخادم
وتتّصل بالـ API تلقائيًا. لا تحتاج Netlify إطلاقًا.

### تشغيل محلي
```bash
npm install
npm run install-browser
npm start          # ثم افتح http://localhost:8080
```

### نشر على Render (Docker)
1. ارفع المجلّد إلى مستودع GitHub.
2. Render → New → Web Service → اختر المستودع → Environment: **Docker**.
3. انتظر البناء، ثم افتح رابط الخدمة. اكتب `qatar` واضغط «امسح».

(Railway/Fly.io بنفس الفكرة: خدمة من Dockerfile.)

---

## الخيار الكامل: اللوحة على Netlify + الماسح على Render
1. **انشر الماسح** على Render كما أعلاه، واحصل على رابطه (مثل `https://xxx.onrender.com`).
2. **انشر اللوحة** على Netlify:
   - Netlify → Add new site → اربط المستودع، واضبط **Base directory = `public`**، **Publish directory = `public`**.
   - أو اسحب مجلّد `public/` يدويًا إلى Netlify Drop.
3. افتح موقع Netlify → **⚙ الإعدادات** → ألصق رابط الماسح في «عنوان خادم الماسح» → احفظ.
4. اكتب موقعًا (qatar…) واضغط «امسح».

> الماسح يرسل ترويسات CORS، فاللوحة على نطاق Netlify تتّصل به بلا مشاكل.

---

## الاستعمال
- اكتب `qatar` أو `ksa` أو `uae` أو `europe` أو `global`، أو رابطًا كاملًا لأي نطاق `*.aljazeeraperfumes.com`.
- أو اضغط أحد الأزرار الجاهزة.
- اللوحة تعرض النافدة أولًا، مع عدّادات وشريط تقدّم، وتبويبات وتحديث تلقائي.

## ملاحظات
- المسح مقصور على نطاق `aljazeeraperfumes.com` (للأمان). عدّل `ALLOWED_HOST_SUFFIX` لتوسيعه.
- قاعدة الكشف مضبوطة على منصّة الجزيرة في `config.js` (Out Of Stock / Notify Me / Add To Cart).
- تيليجرام اختياري تمامًا (اتركه فارغًا). إن ملأته، تصلك تنبيهات إضافية عند تحوّل منتج إلى نافد.
- النتائج تُحفظ في `data/sites.json`.

## البنية
```
public/index.html   اللوحة (Netlify)
public/netlify.toml
index.js            الماسح: زحف + فحص + جدولة + API
config.js           المواقع + الإعدادات + علامات الكشف
src/crawler.js      اكتشاف كل المنتجات
src/monitor.js      فتح صفحة منتج بالمتصفّح
src/detector.js     قراءة الحالة + السعر + الاسم
src/server.js       API + تقديم اللوحة
src/store.js        حفظ نتائج المواقع
Dockerfile          للماسح (Render/Railway/Fly/VPS)
```
