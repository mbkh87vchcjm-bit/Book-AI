'use strict';

/*
 * جلب نموذج التضمينات محلياً (P1) — multilingual-e5-small كمّي Q8.
 *
 * يُشغَّل مرة واحدة وقت التنصيب/التطوير (وليس أثناء التشغيل العادي):
 * ينزّل ملفات النموذج إلى models/embeddings/ ويتحقق من بصماتها، وبعدها
 * يعمل المحرك دون أي اتصال (الوضع الطيران). الترخيص: MIT (intfloat/e5).
 *
 * الاستخدام: node desktop/cyber/core/training/fetch-embeddings-model.cjs [--check]
 */

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const https = require('node:https');

const ROOT = path.resolve(__dirname, '..', '..', '..', '..');
const TARGET_DIR = path.join(ROOT, 'models', 'embeddings');
const MANIFEST_PATH = path.join(TARGET_DIR, 'fetch-manifest.json');

// المصدر: Xenova/multilingual-e5-small (تصدير ONNX للنموذج MIT الأصلي intfloat/multilingual-e5-small)
const BASE_URL = 'https://huggingface.co/Xenova/multilingual-e5-small/resolve/main/';
const FILES = [
  {name: 'onnx/model_quantized.onnx', url: BASE_URL + 'onnx/model_quantized.onnx', note: 'النموذج كمّي Q8 (~120MB) — تحت onnx/ كتخطيط المحمل'},
  {name: 'tokenizer.json', url: BASE_URL + 'tokenizer.json', note: 'مُجزّئ SentencePiece (XLM-R)'},
  {name: 'config.json', url: BASE_URL + 'config.json', note: 'إعدادات النموذج'},
  {name: 'tokenizer_config.json', url: BASE_URL + 'tokenizer_config.json', note: 'إعدادات التجزئة'}
];

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function download(url, destination) {
  return new Promise((resolve, reject) => {
    const request = (target, redirects) => {
      https.get(target, (response) => {
        if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
          if (redirects <= 0) return reject(new Error('تجاوز عدد التحويلات'));
          // التحويل قد يكون مساراً نسبياً — يُحلّ مقابل الرابط الحالي
          return request(new URL(response.headers.location, target).toString(), redirects - 1);
        }
        if (response.statusCode !== 200) {
          return reject(new Error('HTTP ' + response.statusCode + ' لـ ' + target));
        }
        const total = Number(response.headers['content-length'] || 0);
        let received = 0;
        let lastPercent = -1;
        const out = fs.createWriteStream(destination);
        response.on('data', (chunk) => {
          received += chunk.length;
          if (total > 1024 * 1024) {
            const percent = Math.floor((received / total) * 100);
            if (percent >= lastPercent + 10) {
              lastPercent = percent;
              process.stdout.write('  ' + percent + '% (' + Math.floor(received / 1048576) + 'MB)\n');
            }
          }
        });
        response.pipe(out);
        out.on('finish', () => out.close(() => resolve(received)));
        out.on('error', reject);
      }).on('error', reject);
    };
    request(url, 5);
  });
}

async function main() {
  const checkOnly = process.argv.includes('--check');
  fs.mkdirSync(TARGET_DIR, {recursive: true});
  const previous = fs.existsSync(MANIFEST_PATH) ? JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8')) : {files: []};
  const byName = new Map((previous.files || []).map((item) => [item.name, item]));
  const manifest = {model: 'Xenova/multilingual-e5-small (Q8, MIT)', fetchedAt: new Date().toISOString(), files: []};

  for (const file of FILES) {
    const destination = path.join(TARGET_DIR, file.name);
    fs.mkdirSync(path.dirname(destination), {recursive: true});
    const existing = byName.get(file.name);
    if (fs.existsSync(destination)) {
      const hash = sha256File(destination);
      if (existing && existing.sha256 === hash) {
        console.log('✓ ' + file.name + ' موجود وبصمته سليمة');
        manifest.files.push({name: file.name, sha256: hash, bytes: fs.statSync(destination).size, note: file.note, url: file.url});
        continue;
      }
    }
    if (checkOnly) {
      console.log('✗ ' + file.name + ' ناقص أو بصمته مختلفة');
      continue;
    }
    console.log('↓ تنزيل ' + file.name + ' …');
    const bytes = await download(file.url, destination);
    const hash = sha256File(destination);
    console.log('✓ ' + file.name + ' (' + Math.floor(bytes / 1048576) + 'MB) sha256=' + hash.slice(0, 16) + '…');
    manifest.files.push({name: file.name, sha256: hash, bytes, note: file.note, url: file.url});
  }

  if (!checkOnly) {
    fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2), 'utf8');
    console.log('اكتمل الجلب — الملفات في ' + TARGET_DIR);
  }
  console.log('الترخيص: MIT (intfloat/multilingual-e5-small عبر Xenova/… ONNX). لا يتطلب التشغيل أي اتصال.');
}

main().catch((error) => {
  console.error('فشل الجلب: ' + error.message);
  process.exitCode = 1;
});
