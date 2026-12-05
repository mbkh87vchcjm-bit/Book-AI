'use strict';

/*
 * بناء متجهات الوثائق للتضمينات (P1) — تعمل بعد build-knowledge-index.
 *
 * تُضمَّن كل وثيقة في الفهرس (أدوات/مفاهيم/مراجع) إلى متجه 384-بُعداً
 * وتُحفظ في models/knowledge-embeddings.v1.json مع بصمة المحتوى، بحيث
 * يُعاد تمثيل وثيقة عند تغيّر نصها فقط. بلا نموذج محلي تنتهي برسالة واضحة.
 *
 * الاستخدام: node desktop/cyber/core/training/build-embeddings.cjs
 */

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = path.resolve(__dirname, '..', '..', '..', '..');
const Embeddings = require('../native-engine/embedding-provider.cjs');
const Semantic = require('../native-engine/semantic-search.cjs');

const OUTPUT = path.join(ROOT, 'models', 'knowledge-embeddings.v1.json');
const MAX_CHARS = 600; // يكفي لتمثيل الوثيقة دون تجاوز نافذة e5

function hashText(text) {
  return crypto.createHash('sha1').update(text).digest('hex').slice(0, 12);
}

async function main() {
  const modelsDir = path.join(ROOT, 'models');
  const embedder = await Embeddings.load(modelsDir);
  if (!embedder) {
    console.error('لا يوجد نموذج تضمينات محلي. شغّل أولاً: node desktop/cyber/core/training/fetch-embeddings-model.cjs');
    process.exitCode = 1;
    return;
  }

  const index = Semantic.buildIndex({modelsDir});
  const previous = Embeddings.loadDocumentVectors(modelsDir);
  const previousVectors = (previous && previous.vectors) || {};
  const previousHashes = (previous && previous.hashes) || {};

  const pending = [];
  const vectors = {};
  const hashes = {};
  for (const entry of index.documents) {
    const id = entry.doc.id;
    const content = String(entry.doc.text || '').slice(0, MAX_CHARS);
    const hash = hashText(content);
    hashes[id] = hash;
    if (previousHashes[id] === hash && previousVectors[id]) {
      vectors[id] = previousVectors[id]; // استيعاب تدريجي: بلا تغيير بلا إعادة
      continue;
    }
    pending.push({id, content});
  }

  console.log('الوثائق: ' + index.documents.length + ' | للمعالجة: ' + pending.length + ' | محفوظة: ' + (index.documents.length - pending.length));
  const BATCH = 16;
  for (let i = 0; i < pending.length; i += BATCH) {
    const batch = pending.slice(i, i + BATCH);
    const rows = await embedder.embed(batch.map((item) => item.content), {isQuery: false});
    batch.forEach((item, j) => {
      vectors[item.id] = rows[j].map((value) => Math.round(value * 10000) / 10000);
    });
    process.stdout.write('  ' + Math.min(i + BATCH, pending.length) + '/' + pending.length + '\n');
  }

  fs.mkdirSync(path.dirname(OUTPUT), {recursive: true});
  fs.writeFileSync(OUTPUT, JSON.stringify({
    model: embedder.modelId,
    dimension: embedder.dimension,
    builtAt: new Date().toISOString(),
    hashes,
    vectors
  }), 'utf8');
  console.log('كُتب ' + OUTPUT + ' (' + Object.keys(vectors).length + ' متجهاً)');
}

main().catch((error) => {
  console.error('فشل البناء: ' + error.message);
  process.exitCode = 1;
});
