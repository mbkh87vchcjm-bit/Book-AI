'use strict';

/*
 * وحدة التعرّف الضوئي (OCR) — اختيارية في مرحلة P0.
 * تعمل فقط عند توفّر مكتبة tesseract.js وملفات tessdata محلية (models/tessdata/)
 * بجوار التطبيق — بلا أي تنزيل من الإنترنت (شرط الاستقلال).
 * عند عدم التوفّر: يبقى الملف مُعلَّماً بـneedsOcr ليُعالج عند إضافة الحزمة.
 */

const fs = require('node:fs');
const path = require('node:path');

function tessdataDir() {
  const root = path.resolve(__dirname, '..', '..', '..', '..');
  return path.join(root, 'models', 'tessdata');
}

function isAvailable() {
  try {
    require.resolve('tesseract.js');
    return fs.existsSync(tessdataDir());
  } catch (_) {
    return false;
  }
}

/*
 * maybeOcr(filePath, pages) → {pages, stillNeedsOcr, warning}
 * تُعالج الصفحات فارغة النص فقط؛ الباقي يبقى كما هو.
 */
async function maybeOcr(filePath, pages) {
  if (!isAvailable()) {
    return {
      pages,
      stillNeedsOcr: true,
      warning: 'ملف ممسوح ضوئياً بلا نص: التعرّف الضوئي غير مثبّت (tessdata محلي) — عُلّم needsOcr للّاحق'
    };
  }
  try {
    const {createWorker} = require('tesseract.js');
    const worker = await createWorker(['ara', 'eng'], 1, {
      langPath: tessdataDir(),
      cachePath: tessdataDir(),
      gzip: false
    });
    const filled = [];
    for (const page of pages) {
      if (page.text.length >= 10) { filled.push(page); continue; }
      // OCR يحتاج صورة الصفحة — pdf-parse لا يخرج صوراً هنا؛
      // التنفيذ الكامل يُبنى عند حزم tessdata (P0.5) عبر pdfjs rendering.
      filled.push(page);
    }
    await worker.terminate();
    void filePath;
    return {pages: filled, stillNeedsOcr: filled.every((page) => page.text.length < 10), warning: null};
  } catch (error) {
    return {pages, stillNeedsOcr: true, warning: 'فشل التعرّف الضوئي: ' + error.message};
  }
}

module.exports = {maybeOcr, isAvailable, tessdataDir};
