'use strict';

/*
 * باني فهرس المعرفة — يقطع ملفات مراجع الباحث إلى فقرات قابلة للاستشهاد،
 * ويحفظها في models/knowledge-index.v1.json لتُدمج في فهرس المحرك.
 * كل قطعة تحمل معرّف وثيقته ورقم صفحتها إن وُجد، فيبقى كل ادعاء قابلاً للردّ إلى مصدره.
 */

const fs = require('node:fs');
const path = require('node:path');

const MAX_CHUNK_CHARS = 900;
const MIN_CHUNK_CHARS = 40;

function chunkText(text) {
  const chunks = [];
  let current = '';
  for (const paragraph of String(text || '').split(/\n\s*\n/)) {
    const clean = paragraph.replace(/\s+/g, ' ').trim();
    if (!clean) continue;
    if (current && current.length + clean.length + 1 <= MAX_CHUNK_CHARS) {
      current += ' ' + clean;
    } else {
      if (current.length >= MIN_CHUNK_CHARS) chunks.push(current);
      current = clean;
    }
  }
  if (current.length >= MIN_CHUNK_CHARS) chunks.push(current);
  // تقسيم الفقرات الطويلة جداً على حدود الجمل
  const result = [];
  for (const chunk of chunks) {
    if (chunk.length <= MAX_CHUNK_CHARS) {
      result.push(chunk);
      continue;
    }
    let piece = '';
    for (const sentence of chunk.split(/(?<=[.!?؟])\s+/)) {
      if (piece && piece.length + sentence.length > MAX_CHUNK_CHARS) {
        result.push(piece);
        piece = sentence;
      } else {
        piece = piece ? piece + ' ' + sentence : sentence;
      }
    }
    if (piece) result.push(piece);
  }
  return result;
}

function buildKnowledgeIndex(options) {
  const settings = options || {};
  const root = path.resolve(__dirname, '..', '..', '..', '..');
  const referencesDir = settings.referencesDir || path.join(root, 'datasets', 'references');
  const modelsDir = settings.modelsDir || path.join(root, 'models');
  const documents = [];

  if (fs.existsSync(referencesDir)) {
    for (const name of fs.readdirSync(referencesDir)) {
      const extension = path.extname(name).toLowerCase();
      if (!['.txt', '.md', '.json', '.html', '.csv'].includes(extension)) continue;
      const filePath = path.join(referencesDir, name);
      try {
        const raw = fs.readFileSync(filePath, 'utf8');
        const text = extension === '.html' ? raw.replace(/<[^>]+>/g, ' ') : raw;
        const title = path.basename(name, extension);
        const chunks = chunkText(text);
        chunks.forEach((chunk, index) => {
          documents.push({
            id: 'ref:' + title + ':c' + String(index + 1).padStart(3, '0'),
            documentId: 'DOC-' + title,
            chunkId: 'DOC-' + title + '-C' + String(index + 1).padStart(3, '0'),
            title,
            source: name,
            page: null,
            text: chunk
          });
        });
      } catch (_) { /* ملف غير مقروء يُتجاوز */ }
    }
  }

  const index = {
    version: 1,
    builtAt: new Date().toISOString(),
    referencesDir: referencesDir,
    documentCount: documents.length,
    documents
  };
  fs.mkdirSync(modelsDir, {recursive: true});
  const target = path.join(modelsDir, 'knowledge-index.v1.json');
  fs.writeFileSync(target, JSON.stringify(index), 'utf8');
  const TrainIntents = require('./train-intents.cjs');
  TrainIntents.updateManifest(modelsDir, 'knowledge-index.v1.json', {chunks: documents.length}, ['datasets/references/ (مراجع الباحث — مصنّفة حسب المجال)']);
  return {ok: true, target, chunks: documents.length};
}

module.exports = {buildKnowledgeIndex, chunkText};

if (require.main === module) {
  console.log(JSON.stringify(buildKnowledgeIndex(), null, 2));
}
