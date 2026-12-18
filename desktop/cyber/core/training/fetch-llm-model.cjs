'use strict';

/*
 * جلب نموذج LLM محلي (GGUF) للعمل التوليدي — اختياري تماماً.
 *
 * المسارات (القسم 3.2):
 *   --target lite  : Qwen2.5-0.5B-Instruct Q4_K_M  (~350MB) — الوضع الخفيف
 *   --target full  : Qwen2.5-1.5B-Instruct Q4_K_M  (~1GB) — الوضع العميق
 * الرخصة: Apache-2.0 (تُسجَّل في manifest.json مع sha256 والمنبع).
 *
 * الاستعمال (خارج الأتمتة، شرط اعتماد: نتيجة تُسلَّم يدوياً):
 *   node fetch-llm-model.cjs --target lite [--model-dir ../models/llm]
 *
 * ملاحظة: الملفات الكبيرة محليّة فقط (gitignore) — يُشغَّل مرة على جهاز
 * البناء أو مع حزمة تثبيت ويندوز، لا أثناء العمل العادي.
 */

const fs = require('fs');
const path = require('path');
const https = require('https');
const crypto = require('crypto');

const DEFAULT_MODEL_DIR = path.join(__dirname, '..', '..', '..', '..', 'models', 'llm');
const DEFAULT_ENDPOINT = process.env.HF_ENDPOINT || 'https://huggingface.co';

const TARGETS = Object.freeze({
  lite: {
    repo: 'Qwen/Qwen2.5-0.5B-Instruct-GGUF',
    file: 'qwen2.5-0.5b-instruct-q4_k_m.gguf',
    modelId: 'Qwen/Qwen2.5-0.5B-Instruct-GGUF@q4_k_m',
    approxMB: 350
  },
  full: {
    repo: 'Qwen/Qwen2.5-1.5B-Instruct-GGUF',
    file: 'qwen2.5-1.5b-instruct-q4_k_m.gguf',
    modelId: 'Qwen/Qwen2.5-1.5B-Instruct-GGUF@q4_k_m',
    approxMB: 1000
  }
});

function request(url, redirects) {
  return new Promise((resolve, reject) => {
    https.get(url, (response) => {
      if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location && redirects < 8) {
        response.resume();
        resolve(request(new URL(response.headers.location, url).toString(), redirects + 1));
        return;
      }
      if (response.statusCode !== 200) {
        reject(new Error('HTTP ' + response.statusCode + ' لـ ' + url));
        response.resume();
        return;
      }
      resolve(response);
    }).on('error', reject);
  });
}

async function download(url, destination) {
  const response = await request(url, 0);
  const hash = crypto.createHash('sha256');
  let received = 0;
  let lastReport = 0;
  await new Promise((resolve, reject) => {
    const out = fs.createWriteStream(destination);
    response.on('data', (chunk) => {
      hash.update(chunk);
      received += chunk.length;
      if (received - lastReport > 100 * 1024 * 1024) {
        lastReport = received;
        console.log('  … ' + Math.round(received / (1024 * 1024)) + 'MB');
      }
    });
    response.pipe(out);
    out.on('finish', resolve);
    out.on('error', reject);
    response.on('error', reject);
  });
  return {sha256: hash.digest('hex'), size: received};
}

async function main() {
  const args = process.argv.slice(2);
  const targetKey = args.includes('--target') ? args[args.indexOf('--target') + 1] : 'lite';
  const modelDir = args.includes('--model-dir')
    ? path.resolve(args[args.indexOf('--model-dir') + 1])
    : DEFAULT_MODEL_DIR;
  const target = TARGETS[targetKey];
  if (!target) {
    console.error('هدف غير معروف: ' + targetKey + ' (استعمل --target lite|full)');
    process.exitCode = 1;
    return;
  }
  fs.mkdirSync(modelDir, {recursive: true});
  // gitignore: الملفات الكبيرة محليّة فقط
  fs.writeFileSync(path.join(modelDir, '.gitignore'), '*.gguf\n*.bin\n', 'utf8');
  const destination = path.join(modelDir, target.file);
  const url = DEFAULT_ENDPOINT + '/' + target.repo + '/resolve/main/' + target.file;
  console.log('جلب ' + target.modelId + ' (~' + target.approxMB + 'MB) ← ' + url);
  try {
    const result = await download(url, destination);
    console.log('تم الجلب. sha256=' + result.sha256);
    const manifest = {
      modelId: target.modelId,
      repo: 'https://huggingface.co/' + target.repo,
      file: target.file,
      size: result.size,
      sha256: result.sha256,
      quantization: 'Q4_K_M',
      params: targetKey === 'full' ? '1.5B' : '0.5B',
      license: 'Apache-2.0',
      licenseDoc: 'docs/model-licenses/Qwen2.5/LICENSE',
      runtime: 'node-llama-cpp (MIT)',
      mode: targetKey === 'full' ? 'deep' : 'lite-generative',
      fetchedAt: new Date().toISOString()
    };
    fs.writeFileSync(path.join(modelDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
    console.log('كُتب manifest.json. النموذج جاهز للاستعمال عبر llm-provider.');
  } catch (error) {
    console.error('فشل الجلب: ' + error.message);
    process.exitCode = 1;
  }
}

if (require.main === module) main();

module.exports = {TARGETS, DEFAULT_MODEL_DIR};
