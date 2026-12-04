'use strict';

// Integration tests for the bundled WebView assets. CHROMIUM_PATH and a local
// playwright-core installation are required. No model or Android device is used.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const {pathToFileURL} = require('node:url');

// حارس التخطي: حزمة playwright-core اختيارية (بيئة اختبار المتصفح فقط) —
// عند غيابها يُسجَّل اختبار مُتخطّى بدل إسقاط الحزمة كاملة.
let chromium;
try {
  ({chromium} = require('playwright-core'));
} catch (error) {
  require('node:test')('browser suite skipped', {skip: 'playwright-core غير مثبّت — بيئة اختبار المتصفح اختيارية'}, () => {});
  module.exports = {};
  return;
}

const web = path.resolve(__dirname, '../app/src/main/assets/web');
const fixture = name => path.resolve(__dirname, 'fixtures', name);
const findChromium = () => {
  if (process.env.CHROMIUM_PATH && fs.existsSync(process.env.CHROMIUM_PATH)) return process.env.CHROMIUM_PATH;
  const candidates = [
    '/home/jules/.cache/ms-playwright/chromium-1208/chrome-linux64/chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome',
    '/opt/google/chrome/chrome'
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return null;
};
const executablePath = findChromium();
const openBrowsers = new Set();
if (!executablePath) throw new Error('Set CHROMIUM_PATH to a local Chromium executable.');

function server() {
  return new Promise(resolve => {
    const instance = http.createServer((req, res) => {
      const requestPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      const file = path.resolve(web, '.' + (requestPath === '/' ? '/index.html' : requestPath));
      if (!file.startsWith(web + path.sep)) { res.writeHead(403).end(); return; }
      fs.readFile(file, (err, data) => {
        if (err) { res.writeHead(404).end(); return; }
        const types = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
          '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.json': 'application/json'};
        res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream'); res.end(data);
      });
    });
    instance.listen(0, '127.0.0.1', () => resolve(instance));
  });
}
async function browserPage(url, init) {
  const browser = await chromium.launch({executablePath, headless: true,
    args: ['--no-sandbox', '--no-zygote', '--disable-dev-shm-usage', '--allow-file-access-from-files']});
  openBrowsers.add(browser);
  const page = await browser.newPage({viewport: {width: 390, height: 844}});
  const errors = [];
  page.on('pageerror', error => errors.push(error.stack || error.message));
  if (init) await page.addInitScript(init);
  await page.goto(url, {waitUntil: 'load'});
  return {browser, page, errors};
}
async function finish(scope, label) {
  assert.deepEqual(scope.errors, [], `${label}: browser errors`);
  await scope.browser.close(); openBrowsers.delete(scope.browser); console.log(`${label}: PASS`);
}
async function upload(page, source, name, timeout = 60000) {
  const input = typeof source === 'string' ? fixture(source) : {name, mimeType: 'application/pdf', buffer: source};
  await page.locator('#file-input').setInputFiles(input);
  await page.waitForFunction(() => document.querySelector('#stop-btn').hidden, null, {timeout});
}
async function closeImportNotice(page) {
  if (await page.locator('#import-ok').count()) {
    const text = await page.locator('.modal').innerText(); await page.locator('#import-ok').click(); return text;
  }
  return '';
}
async function ask(page, question) { await page.locator('#question').fill(question); await page.locator('#send-btn').click(); }

// Make a real, image-only, multi-page PDF from JPEGs. There is no text layer:
// a result requires PDF.js rendering followed by the local image reader.
function imagePdf(images) {
  const objects = new Map();
  const str = x => Buffer.from(x, 'binary');
  objects.set(1, str('<< /Type /Catalog /Pages 2 0 R >>'));
  objects.set(2, str(`<< /Type /Pages /Count ${images.length} /Kids [${images.map((_, i) => `${3 + 3*i} 0 R`).join(' ')}] >>`));
  images.forEach((jpeg, i) => {
    const p = 3 + 3*i, stream = str('q\n600 0 0 800 0 0 cm\n/Im0 Do\nQ\n');
    objects.set(p, str(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources << /XObject << /Im0 ${p+2} 0 R >> >> /Contents ${p+1} 0 R >>`));
    objects.set(p+1, Buffer.concat([str(`<< /Length ${stream.length} >>\nstream\n`), stream, str('endstream')]));
    objects.set(p+2, Buffer.concat([str(`<< /Type /XObject /Subtype /Image /Width 1200 /Height 1600 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`), jpeg, str('\nendstream')]));
  });
  let chunks = [str('%PDF-1.4\n%\xff\xff\xff\xff\n')], offsets = [0], position = chunks[0].length;
  for (let i = 1; i <= objects.size; i++) {
    const object = Buffer.concat([str(`${i} 0 obj\n`), objects.get(i), str('\nendobj\n')]);
    offsets[i] = position; chunks.push(object); position += object.length;
  }
  const xref = ['xref', `0 ${offsets.length}`, '0000000000 65535 f ', ...offsets.slice(1).map(x => `${String(x).padStart(10, '0')} 00000 n `),
    `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>`, `startxref\n${position}\n%%EOF\n`].join('\n');
  chunks.push(str(xref)); return Buffer.concat(chunks);
}


function mixedImageTextPdf(jpeg, nativeText) {
  const escapePdf = value => String(value).replace(/([\\()])/g, '\\$1');
  const content = Buffer.from('q\n600 0 0 800 0 0 cm\n/Im0 Do\nQ\nBT /F1 10 Tf 20 760 Td (' + escapePdf(nativeText) + ') Tj ET\n', 'ascii');
  const objects = new Map();
  objects.set(1, Buffer.from('<< /Type /Catalog /Pages 2 0 R >>', 'ascii'));
  objects.set(2, Buffer.from('<< /Type /Pages /Count 1 /Kids [3 0 R] >>', 'ascii'));
  objects.set(3, Buffer.from('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources << /XObject << /Im0 5 0 R >> /Font << /F1 6 0 R >> >> /Contents 4 0 R >>', 'ascii'));
  objects.set(4, Buffer.concat([Buffer.from('<< /Length ' + content.length + ' >>\nstream\n', 'ascii'), content, Buffer.from('endstream', 'ascii')]));
  objects.set(5, Buffer.concat([Buffer.from('<< /Type /XObject /Subtype /Image /Width 1200 /Height 1600 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpeg.length + ' >>\nstream\n', 'ascii'), jpeg, Buffer.from('\nendstream', 'ascii')]));
  objects.set(6, Buffer.from('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', 'ascii'));
  const chunks = [Buffer.from('%PDF-1.4\n', 'ascii')], offsets = [0];
  let position = chunks[0].length;
  for (let id = 1; id <= 6; id += 1) {
    const object = Buffer.concat([Buffer.from(id + ' 0 obj\n', 'ascii'), objects.get(id), Buffer.from('\nendobj\n', 'ascii')]);
    offsets[id] = position; chunks.push(object); position += object.length;
  }
  const xref = ['xref', '0 7', '0000000000 65535 f ',
    ...offsets.slice(1).map(offset => String(offset).padStart(10, '0') + ' 00000 n '),
    'trailer\n<< /Size 7 /Root 1 0 R >>', 'startxref\n' + position + '\n%%EOF\n'].join('\n');
  chunks.push(Buffer.from(xref, 'ascii'));
  return Buffer.concat(chunks);
}

function textPdf(pageCount) {
  const objects = new Map();
  const pageIds = Array.from({length: pageCount}, (_, index) => 5 + index);
  const content = Buffer.from('BT /F1 12 Tf 20 20 Td (X) Tj ET', 'ascii');
  objects.set(1, Buffer.from('<< /Type /Catalog /Pages 2 0 R >>', 'ascii'));
  objects.set(2, Buffer.from('<< /Type /Pages /Count ' + pageCount + ' /Kids [' +
    pageIds.map(id => id + ' 0 R').join(' ') + '] >>', 'ascii'));
  objects.set(3, Buffer.from('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', 'ascii'));
  objects.set(4, Buffer.concat([
    Buffer.from('<< /Length ' + content.length + ' >>\nstream\n', 'ascii'),
    content, Buffer.from('\nendstream', 'ascii')
  ]));
  pageIds.forEach(id => objects.set(id, Buffer.from(
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents 4 0 R >>',
    'ascii')));
  const chunks = [Buffer.from('%PDF-1.4\n', 'ascii')], offsets = [0];
  let position = chunks[0].length;
  for (let id = 1; id <= pageCount + 4; id += 1) {
    const object = Buffer.concat([
      Buffer.from(id + ' 0 obj\n', 'ascii'),
      objects.get(id),
      Buffer.from('\nendobj\n', 'ascii')
    ]);
    offsets[id] = position;
    chunks.push(object);
    position += object.length;
  }
  const xref = [
    'xref',
    '0 ' + offsets.length,
    '0000000000 65535 f ',
    ...offsets.slice(1).map(offset => String(offset).padStart(10, '0') + ' 00000 n '),
    'trailer\n<< /Size ' + offsets.length + ' /Root 1 0 R >>',
    'startxref\n' + position + '\n%%EOF\n'
  ].join('\n');
  chunks.push(Buffer.from(xref, 'ascii'));
  return Buffer.concat(chunks);
}

async function createScannedPdf(page) {
  const images = await page.evaluate(async () => {
    await document.fonts.load('48px OcrNaskh', 'الجاذبية');
    return ['الطاقة هي القدرة على بذل شغل', 'الجاذبية هي قوة تجذب الأجسام نحو الأرض'].map(text => {
      const c = document.createElement('canvas'); c.width = 1200; c.height = 1600;
      const ctx = c.getContext('2d'); ctx.fillStyle = '#faf9f4'; ctx.fillRect(0, 0, c.width, c.height);
      ctx.font = '48px OcrNaskh'; ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.fillStyle = '#171717';
      ctx.fillText(text, 1120, 210);
      return c.toDataURL('image/jpeg', .86).split(',')[1];
    });
  });
  return imagePdf(images.map(x => Buffer.from(x, 'base64')));
}



async function createMixedRasterImage(page) {
  const encoded = await page.evaluate(async () => {
    await document.fonts.load('48px OcrNaskh', 'الطاقة هي القدرة على بذل شغل');
    const canvas = document.createElement('canvas');
    canvas.width = 1200; canvas.height = 1600;
    const context = canvas.getContext('2d');
    context.fillStyle = '#faf9f4'; context.fillRect(0, 0, canvas.width, canvas.height);
    context.font = '48px OcrNaskh'; context.direction = 'rtl';
    context.textAlign = 'right'; context.fillStyle = '#171717';
    context.fillText('الطاقة هي القدرة على بذل شغل', 1120, 210);
    return canvas.toDataURL('image/jpeg', .86).split(',')[1];
  });
  return Buffer.from(encoded, 'base64');
}

async function createStandaloneImage(page) {
  const encoded = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1200; canvas.height = 900;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#111'; ctx.direction = 'rtl'; ctx.textAlign = 'right';
    ctx.font = '64px OcrNaskh';
    ctx.fillText('التحليل الأمني للمراجع', 1120, 220);
    ctx.font = '42px OcrNaskh';
    ctx.fillText('يجب مراجعة النص مع الصورة الأصلية', 1120, 310);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  return Buffer.from(encoded, 'base64');
}

(async () => {
  const localServer = await server();
  const url = `http://127.0.0.1:${localServer.address().port}/`;
  try {
    {
      const scope = await browserPage(url), page = scope.page;
      const image = await createMixedRasterImage(page);
      const nativeText = 'Native searchable text layer must not prevent raster OCR detection. '.repeat(18);
      await upload(page, mixedImageTextPdf(image, nativeText), 'mixed-text-and-image.pdf');
      await closeImportNotice(page);
      const result = await page.evaluate(() => {
        const state = JSON.parse(localStorage.getItem('midad-state-v1'));
        const session = state.sessions.find(item => item.id === state.activeId);
        const record = session.documents[session.documents.length - 1];
        const firstPage = record.pages[0];
        return {
          imagePages: record.extraction.imagePages,
          textLayerPages: record.extraction.textLayerPages,
          ocrAttemptedPages: record.extraction.ocrAttemptedPages,
          extractionMethod: firstPage.extractionMethod,
          nativeTextLayer: firstPage.textLayerText || ''
        };
      });
      assert.equal(result.imagePages, 1);
      assert.equal(result.textLayerPages, 1);
      assert.equal(result.ocrAttemptedPages, 1);
      assert.equal(result.extractionMethod, 'text-layer+ocr');
      assert.match(result.nativeTextLayer, /Native searchable text layer/);
      await finish(scope, 'Mixed PDF text-layer plus raster-image OCR detection');
    }
    {
      const scope = await browserPage(url), page = scope.page;
      await upload(page, textPdf(1001), '1001-page-reference.pdf', 180000);
      await closeImportNotice(page);
      const result = await page.evaluate(() => {
        const state = JSON.parse(localStorage.getItem('midad-state-v1'));
        const session = state.sessions.find(item => item.id === state.activeId);
        const record = session.documents[session.documents.length - 1];
        return {
          totalPages: record.extraction.totalPages,
          processedPages: record.extraction.processedPages,
          pageLimitReached: record.extraction.pageLimitReached,
          textLimitReached: record.extraction.textLimitReached
        };
      });
      assert.equal(result.totalPages, 1001);
      assert.equal(result.processedPages, 1000);
      assert.equal(result.pageLimitReached, true);
      assert.equal(result.textLimitReached, false);
      await finish(scope, 'PDF.js 1000-page text extraction limit');
    }
    {
      const scope = await browserPage(url), page = scope.page;
      const image = await createStandaloneImage(page);
      await page.locator('#file-input').setInputFiles({name:'standalone-reference.png',mimeType:'image/png',buffer:image});
      await page.waitForFunction(() => document.querySelector('#stop-btn').hidden, null, {timeout:60000});
      await closeImportNotice(page);
      assert.equal(await page.locator('.source-item').count(),1);
      assert.match(await page.locator('.source-item').innerText(),/صورة مفردة/);
      await page.locator('#mobile-sources').click();
      await page.locator('.source-item-copy').click();
      assert.equal(await page.locator('.ocr-preview').count(),1);
      await page.locator('#edit-page').click();
      await page.locator('#page-edit').fill('التحليل الأمني للمراجع يتطلب مقارنة النص بالصورة الأصلية.');
      await page.locator('#edit-save').click();
      assert.match(await page.locator('.excerpt-text').innerText(),/التحليل الأمني للمراجع/);
      const stateBytes = await page.evaluate(() => new Blob([localStorage.getItem('midad-state-v1') || '']).size);
      assert.ok(stateBytes < 5 * 1024 * 1024, 'image previews must stay within browser storage quota');
      await finish(scope,'Standalone image import, local OCR preview and manual text correction');
    }

    for (const [label, address] of [['HTTP', url], ['file URL', pathToFileURL(path.join(web, 'index.html')).href]]) {
      const scope = await browserPage(address), page = scope.page;
      await upload(page, 'physics.pdf');
      assert.equal(await page.locator('.source-item').count(), 1);
      await ask(page, 'What is osmosis?');
      await page.waitForSelector('.reference-card');
      const answer = await page.locator('.message.assistant').innerText();
      assert.match(answer, /Osmosis/); assert.match(answer, /صفحة (2|٢)/);
      assert.equal(await page.locator('[data-feedback]').count(), 2);
      await page.locator('[data-feedback="positive"]').click();
      assert.equal(await page.locator('[data-feedback="positive"]').getAttribute('aria-pressed'), 'true');
      await page.reload();
      assert.equal(await page.locator('[data-feedback="positive"]').getAttribute('aria-pressed'), 'true');
      await page.locator('[data-feedback="negative"]').click();
      assert.equal(await page.locator('[data-feedback="positive"]').getAttribute('aria-pressed'), 'false');
      assert.equal(await page.locator('[data-feedback="negative"]').getAttribute('aria-pressed'), 'true');
      await page.reload();
      assert.equal(await page.locator('[data-feedback="negative"]').getAttribute('aria-pressed'), 'true');

      // Learning is notebook-scoped: rating the same question in another notebook
      // must create independent experience records and independent term weights.
      const firstSessionId = await page.evaluate(() => JSON.parse(localStorage.getItem('midad-state-v1')).activeId);
      const firstLearning = await page.evaluate(() => {
        const state = JSON.parse(localStorage.getItem('midad-state-v1'));
        return state.sessions.find(session => session.id === state.activeId).learningData;
      });
      const learnedTerms = Object.keys(firstLearning.termWeights);
      assert.ok(learnedTerms.length > 0, 'first notebook should persist learned question terms');

      await page.locator('#menu-btn').click();
      await page.locator('#new-session').click();
      await upload(page, 'physics.pdf');
      await ask(page, 'What is osmosis?');
      await page.waitForSelector('.reference-card');
      assert.equal(await page.locator('[data-feedback]').count(), 2);
      assert.equal(await page.locator('[data-feedback="positive"]').getAttribute('aria-pressed'), 'false');
      assert.equal(await page.locator('[data-feedback="negative"]').getAttribute('aria-pressed'), 'false');
      const secondSessionId = await page.evaluate(() => JSON.parse(localStorage.getItem('midad-state-v1')).activeId);
      await page.locator('[data-feedback="positive"]').click();

      const scopedLearning = await page.evaluate(firstId => {
        const state = JSON.parse(localStorage.getItem('midad-state-v1'));
        return {
          first: state.sessions.find(session => session.id === firstId).learningData,
          second: state.sessions.find(session => session.id === state.activeId).learningData
        };
      }, firstSessionId);
      assert.equal(scopedLearning.first.experience[0].userRating, 'negative');
      assert.equal(scopedLearning.second.experience[0].userRating, 'positive');
      learnedTerms.forEach(term => {
        assert.notEqual(scopedLearning.first.termWeights[term], scopedLearning.second.termWeights[term],
          'term weight must remain independent for ' + term);
      });

      await page.locator('#menu-btn').click();
      await page.locator('[data-session="' + firstSessionId + '"]').click();
      assert.equal(await page.locator('[data-feedback="negative"]').getAttribute('aria-pressed'), 'true');
      await page.locator('#menu-btn').click();
      await page.locator('[data-session="' + secondSessionId + '"]').click();
      assert.equal(await page.locator('[data-feedback="positive"]').getAttribute('aria-pressed'), 'true');
      await page.reload();
      assert.equal(await page.locator('[data-feedback="positive"]').getAttribute('aria-pressed'), 'true');

      await page.locator('.reference-card').click();
      assert.match(await page.locator('.modal').innerText(), /semipermeable/);
      await page.locator('#open-full-page').click();
      assert.match(await page.locator('.modal').innerText(), /Osmosis/);
      await page.reload(); assert.equal(await page.locator('.message.assistant').count(), 1);
      await page.locator('#menu-btn').click(); await page.locator('#new-session').click();
      assert.equal(await page.locator('.message').count(), 0); assert.equal(await page.locator('.source-item').count(), 0);
      await finish(scope, `${label}: text PDF, page citation, persistence and isolated notebook`);
    }

    for (const [label, address] of [['HTTP', url], ['file URL', pathToFileURL(path.join(web, 'index.html')).href]]) {
      const scope = await browserPage(address), page = scope.page;
      const pdf = await createScannedPdf(page);
      await upload(page, pdf, 'scanned-arabic.pdf');
      assert.match(await closeImportNotice(page), /تجريبية/);
      assert.equal(await page.locator('.source-item').count(), 1);
      await ask(page, 'ما هي الجاذبية؟');
      await page.waitForSelector('.reference-card');
      const answer = await page.locator('.message.assistant').last().innerText();
      assert.match(answer, /الجاذبية/); assert.match(answer, /صفحة (2|٢)/); assert.match(answer, /من صورة/);
      await page.locator('.reference-card').last().click();
      assert.match(await page.locator('.modal').innerText(), /غير دقيق/);
      await page.locator('#open-full-page').click();
      assert.equal(await page.locator('.ocr-preview').count(), 1);
      assert.match(await page.locator('.excerpt-text').innerText(), /الجاذبية/);
      await page.locator('#edit-page').click();
      assert.equal(await page.locator('.ocr-preview').count(), 1);
      await page.locator('#page-edit').fill('الجاذبية قوة تجذب الأجسام نحو الأرض. هذا نص مصحح يدويًا.');
      await page.locator('#edit-save').click();
      await page.locator('#modal-close').click();
      await ask(page, 'ما هي الجاذبية؟');
      assert.match(await page.locator('.message.assistant').last().innerText(), /الجاذبية قوة تجذب/);
      await page.reload();
      assert.match(await page.locator('.message.assistant').last().innerText(), /الجاذبية قوة تجذب/);
      await finish(scope, `${label}: image-only PDF OCR, page provenance, preview and correction`);
    }

    {
      const scope = await browserPage(url), page = scope.page;
      const results = await page.evaluate(async () => {
        const text = 'الجاذبية هي قوة تجذب الأجسام نحو الأرض', out = [];
        for (const font of ['Plex', 'OcrNaskh', 'OcrAmiri', 'OcrDejaVu']) for (const size of [28, 36, 48, 64]) {
          await document.fonts.load(size + 'px ' + font, text);
          const c = document.createElement('canvas'); c.width = 1300; c.height = 230;
          const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
          ctx.fillStyle = '#000'; ctx.font = size + 'px ' + font; ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.fillText(text, 1200, 100);
          out.push([font, size, await MidadOcr.recognize(c)]);
        }
        return out;
      });
      const expected = 'الجاذبية هي قوة تجذب الأجسام نحو الأرض'.split(' ');
      for (const [font, size, result] of results) {
        const actual = result.text.split(' ');
        assert.ok(Math.abs(actual.length - expected.length) <= 1, `${font} ${size}: word count within bound`);
        const correct = actual.filter(w => expected.includes(w)).length;
        assert.ok(correct >= 4, `${font} ${size}: minimum correct words (${correct})`);
        assert.ok(actual.every(w => expected.includes(w) || w === '□' || w === 'ا'), `${font} ${size}: no incorrect guess in this sample`);
      }
      const unknown = await page.evaluate(async () => {
        const c = document.createElement('canvas'); c.width = 1300; c.height = 230;
        const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
        ctx.font = '48px OcrNaskh'; ctx.textAlign = 'right'; ctx.direction = 'rtl'; ctx.fillStyle = '#000';
        ctx.fillText('سفسطةتخمينيةزغرغوطية', 1200, 100);
        return MidadOcr.recognize(c);
      });
      assert.equal(unknown.text, '□');
      await finish(scope, 'Four clean Arabic fonts and four sizes; unrecognized word marked');
    }

    {
      const scope = await browserPage(url), page = scope.page;
      await upload(page, 'arabic-reference.pdf'); await ask(page, 'ما هي الجاذبية؟');
      await page.waitForSelector('.reference-card'); assert.match(await page.locator('.message.assistant').innerText(), /الجاذبية/);
      await page.locator('.reference-card').click(); assert.match(await page.locator('.modal').innerText(), /الأرض/);
      await finish(scope, 'Fragmented Arabic text PDF search and excerpt');
    }

    {
      const scope = await browserPage(url), page = scope.page;
      await upload(page, 'encrypted.pdf'); assert.match(await closeImportNotice(page), /كلمة مرور/);
      assert.equal(await page.locator('.source-item').count(), 0);
      await upload(page, 'scanned.pdf'); assert.match(await closeImportNotice(page), /تجريبية/);
      assert.equal(await page.locator('.source-item').count(), 1);
      await finish(scope, 'Protected PDF is rejected; existing image PDF is imported with a warning');
    }

    {
      const scope = await browserPage(url), page = scope.page;
      const legacyState = {
        version: 1,
        activeId: 'legacy-a',
        sessions: [
          {id: 'legacy-a', title: 'دفتر قديم أ', created: 1, documents: [], messages: [
            {id: 'legacy-message-a', role: 'assistant', text: 'إجابة قديمة أ', origin: 'source', references: [], experienceId: 'legacy-exp-a'}
          ]},
          {id: 'legacy-b', title: 'دفتر قديم ب', created: 2, documents: [], messages: [
            {id: 'legacy-message-b', role: 'assistant', text: 'إجابة قديمة ب', origin: 'source', references: [], experienceId: 'legacy-exp-b'}
          ]}
        ],
        settings: {},
        learningData: {
          version: 2,
          experience: [
            {id: 'legacy-exp-a', messageId: 'legacy-message-a', question: 'DNS', answerText: 'A', userRating: 'positive', references: []},
            {id: 'legacy-exp-b', messageId: 'legacy-message-b', question: 'routing', answerText: 'B', userRating: 'negative', references: []},
            {id: 'legacy-exp-orphan', messageId: 'deleted-message', question: 'orphan', answerText: 'C', userRating: null, references: []}
          ],
          corrections: [{id: 'legacy-correction', original: 'old', corrected: 'new', status: 'user-confirmed'}],
          termWeights: {dns: 1.2},
          candidates: [{id: 'legacy-candidate', term: 'Legacy'}]
        }
      };
      await page.evaluate(value => localStorage.setItem('midad-state-v1', JSON.stringify(value)), legacyState);
      await page.reload();
      assert.equal(await page.locator('[data-feedback="positive"]').getAttribute('aria-pressed'), 'true');
      await page.locator('#menu-btn').click();
      await page.locator('[data-session="legacy-b"]').click();
      assert.equal(await page.locator('[data-feedback="negative"]').getAttribute('aria-pressed'), 'true');
      const migrated = await page.evaluate(() => JSON.parse(localStorage.getItem('midad-state-v1')));
      assert.equal(Object.prototype.hasOwnProperty.call(migrated, 'learningData'), false);
      const notebookA = migrated.sessions.find(session => session.id === 'legacy-a').learningData;
      const notebookB = migrated.sessions.find(session => session.id === 'legacy-b').learningData;
      assert.deepEqual(notebookA.experience.map(item => item.id).sort(), ['legacy-exp-a', 'legacy-exp-orphan']);
      assert.deepEqual(notebookB.experience.map(item => item.id), ['legacy-exp-b']);
      assert.equal(notebookA.termWeights.dns, 1.2);
      assert.deepEqual(notebookB.termWeights, {});
      assert.equal(notebookA.corrections.length, 1);
      assert.equal(notebookB.corrections.length, 0);
      await finish(scope, 'Legacy global learning data migrates without losing ratings or mixing notebooks');
    }

    {
      const scope = await browserPage(url), page = scope.page;
      await ask(page, 'احسب 12 × 5');
      let answer = await page.locator('.message.assistant').last().innerText();
      assert.match(answer, /60/); assert.match(answer, /ليس من مرجع/);
      assert.equal(await page.locator('.message.assistant').last().locator('.reference-card').count(), 0);
      await page.locator('#mode-shortcut').click(); await page.locator('#strict-mode').locator('..').click(); await page.locator('#save-settings').click();
      await ask(page, 'احسب 12 × 5'); assert.match(await page.locator('.message.assistant').last().innerText(), /أضف مرجعًا/);
      await page.locator('#mode-shortcut').click(); await page.locator('#strict-mode').locator('..').click();
      await page.locator('#allow-math').locator('..').click(); await page.locator('#ocr-enabled').locator('..').click(); await page.locator('#save-settings').click();
      await ask(page, 'احسب 12 × 5'); assert.match(await page.locator('.message.assistant').last().innerText(), /لم أجد/);
      await upload(page, 'scanned.pdf'); assert.match(await closeImportNotice(page), /فعّل قراءة الصور/);
      assert.equal(await page.locator('.source-item').count(), 1);
      await page.locator('#mobile-sources').click();
      await page.locator('.source-item-copy').click();
      assert.equal(await page.locator('.ocr-preview').count(), 1);
      assert.match(await page.locator('.modal').innerText(), /لم تتم محاولة OCR/);
      await page.locator('#edit-page').click();
      await page.locator('#page-edit').fill('نص يدوي بعد مراجعة صورة الصفحة.');
      await page.locator('#edit-save').click();
      assert.match(await page.locator('.excerpt-text').innerText(), /نص يدوي بعد مراجعة صورة الصفحة/);
      await finish(scope, 'Local calculation, OCR settings and retaining skipped image pages for manual review');
    }

    {
      const scope = await browserPage(url), page = scope.page;
      const pdf = await createScannedPdf(page);
      await page.evaluate(() => {
        const original = window.MidadOcr.recognize;
        window.MidadOcr.recognize = async function (...args) { await new Promise(r => setTimeout(r, 400)); return original(...args); };
      });
      await page.locator('#file-input').setInputFiles({name: 'cancel.pdf', mimeType: 'application/pdf', buffer: pdf});
      await page.waitForSelector('#stop-btn:not([hidden])'); await page.locator('#stop-btn').click();
      await page.waitForSelector('#import-ok', {timeout: 30000});
      assert.match(await page.locator('.modal').innerText(), /أُ?وقفت/);
      assert.equal(await page.locator('.source-item').count(), 0);
      await finish(scope, 'Cancellation does not save a partially read PDF');
    }

    for (const badState of ['{', '{"sessions":[]}']) {
      const scope = await browserPage(url, () => {
        window.__saveCount = 0;
        window.NativeBridge = {getState() { return window.__badState; }, saveState() { window.__saveCount++; return true; }};
      });
      await scope.page.addInitScript(value => { window.__badState = value; }, badState); await scope.page.reload();
      await ask(scope.page, 'سؤال'); assert.equal(await scope.page.evaluate(() => window.__saveCount), 0);
      assert.match(await scope.page.locator('#toast').innerText(), /الحفظ متوقف/);
      await finish(scope, 'Unreadable saved data is not overwritten');
    }
  } finally {
    await Promise.all([...openBrowsers].map(browser => browser.close().catch(() => {})));
    await new Promise(resolve => localServer.close(resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
