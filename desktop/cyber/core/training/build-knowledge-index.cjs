'use strict';

/*
 * باني فهرس المعرفة — يقطع ملفات مراجع الباحث إلى فقرات قابلة للاستشهاد،
 * ويحفظها في models/knowledge-index.v1.json لتُدمج في فهرس المحرك.
 * كل قطعة تحمل إسنادها الكامل (اسم الوثيقة، الإصدار، التصنيف، الصيغة، رقم الصفحة،
 * العنوان، موضع النص) فيبقى كل ادعاء قابلاً للردّ إلى مصدره الدقيق.
 * التحليل والتقطيع يمر عبر وحدة knowledge-ingest (PDF/DOCX/MD/HTML/TXT/JSON/CSV).
 */

const fs = require('node:fs');
const path = require('node:path');

const {ingestReferences} = require('../knowledge-ingest/ingest.cjs');
const {chunkPages, paragraphsOf, MAX_CHUNK_CHARS, MIN_CHUNK_CHARS} = require('../knowledge-ingest/chunker.cjs');

/* توافق خلفي: مُقسِّم النص السابق (تستخدمه الاختبارات القديمة) */
function chunkText(text) {
  return chunkPages(
    [{page: null, title: null, text: String(text || ''), position: {start: 0, end: String(text || '').length}}],
    {docName: 'adhoc'}
  ).map((item) => item.text);
}
void paragraphsOf; void MAX_CHUNK_CHARS; void MIN_CHUNK_CHARS;

async function buildKnowledgeIndex(options) {
  const settings = options || {};
  const root = path.resolve(__dirname, '..', '..', '..', '..');
  const referencesDir = settings.referencesDir || path.join(root, 'datasets', 'references');
  const modelsDir = settings.modelsDir || path.join(root, 'models');

  const ingest = await ingestReferences({referencesDir, outDir: path.join(referencesDir, 'index')});
  const documents = (ingest.chunksList || []).map((chunk) => ({
    id: chunk.id,
    documentId: chunk.documentId,
    chunkId: chunk.chunkId,
    docName: chunk.docName,
    docVersion: chunk.docVersion || null,
    category: chunk.category || null,
    format: chunk.format || null,
    title: chunk.docName + (chunk.title ? ' — ' + chunk.title : ''),
    sectionTitle: chunk.title || null,
    source: chunk.docName + (chunk.format ? '.' + chunk.format : ''),
    page: chunk.page || null,
    position: chunk.position || null,
    needsOcr: Boolean(chunk.needsOcr),
    text: chunk.text
  }));

  const index = {
    version: 1,
    builtAt: new Date().toISOString(),
    referencesDir: referencesDir,
    documentCount: documents.length,
    ingestedFiles: ingest.documents,
    warnings: ingest.warnings || [],
    documents
  };
  fs.mkdirSync(modelsDir, {recursive: true});
  const target = path.join(modelsDir, 'knowledge-index.v1.json');
  fs.writeFileSync(target, JSON.stringify(index), 'utf8');
  const TrainIntents = require('./train-intents.cjs');
  TrainIntents.updateManifest(modelsDir, 'knowledge-index.v1.json', {chunks: documents.length}, ['datasets/references/ (مراجع الباحث — مصنّفة حسب المجال)']);
  return {ok: true, target, chunks: documents.length, files: ingest.documents, warnings: ingest.warnings || []};
}

module.exports = {buildKnowledgeIndex, chunkText};

if (require.main === module) {
  buildKnowledgeIndex().then((result) => {
    console.log(JSON.stringify({ok: result.ok, target: result.target, chunks: result.chunks, files: result.files, warnings: result.warnings}, null, 2));
  }).catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
