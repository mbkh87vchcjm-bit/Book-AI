'use strict';

/*
 * مستوعب مراجع الباحث (P0) — الدورة الكاملة:
 * مسح datasets/references/<التصنيف>/ ← تحليل كل صيغة ← تقطيع بإسناد دقيق
 * ← سجل وثائق + ملف مقاطع (reference_chunks.jsonl) ← جاهز لفهرسة المحرك.
 * كل مقطع يحمل (اسم الوثيقة، الإصدار، التصنيف، الصيغة، الصفحة، العنوان، الموضع).
 * الاستخدام: node ingest.cjs  — أو require-ingestReferences.
 */

const fs = require('node:fs');
const path = require('node:path');

const {parseFile, SUPPORTED} = require('./parser.cjs');
const {chunkPages, slug} = require('./chunker.cjs');
const {loadManifest, saveManifest, hashFile, upsertDocument} = require('./manifest.cjs');
const {maybeOcr} = require('./ocr.cjs');

const CATEGORIES = [
  'networking', 'web_security', 'application_security', 'digital_forensics',
  'malware_analysis', 'cryptography', 'operating_systems', 'cloud_security', 'standards'
];

function collectFiles(referencesDir) {
  const files = [];
  const entries = fs.readdirSync(referencesDir, {withFileTypes: true});
  for (const entry of entries) {
    if (entry.name === 'index' || entry.name.startsWith('.')) continue;
    const fullPath = path.join(referencesDir, entry.name);
    if (entry.isDirectory()) {
      // التصنيف = اسم المجلد الأول (يوافق تصنيفات الخطة التسعة أو أي مجلد آخر)
      for (const file of collectFiles(fullPath)) {
        files.push({...file, category: file.category || entry.name});
      }
    } else if (SUPPORTED.includes(path.extname(entry.name).toLowerCase())) {
      files.push({path: fullPath, name: entry.name, category: null});
    }
  }
  return files;
}

async function ingestReferences(options) {
  const settings = options || {};
  const root = path.resolve(__dirname, '..', '..', '..', '..');
  const referencesDir = settings.referencesDir || path.join(root, 'datasets', 'references');
  const outDir = settings.outDir || path.join(referencesDir, 'index');
  const manifest = loadManifest(outDir);
  const chunks = [];
  const documents = [];
  const warnings = [];

  if (!fs.existsSync(referencesDir)) {
    return {ok: true, documents: 0, chunks: 0, chunksPath: null, warnings: ['مجلد المراجع غير موجود: ' + referencesDir]};
  }

  const files = collectFiles(referencesDir);
  for (const file of files) {
    const extension = path.extname(file.name).toLowerCase();
    // الهوية تشمل المسار النسبي كاملاً (التصنيف + الاسم + الامتداد) حتى لا تتصادم ملفات بنفس الاسم
    const documentId = 'DOC-' + slug(path.relative(referencesDir, file.path).split(path.sep).join('-').replace(/\./g, '-'));
    const hash = hashFile(file.path);
    const previous = manifest.documents.find((item) => item.documentId === documentId);
    let parsed;
    try {
      parsed = await parseFile(file.path, {format: extension});
    } catch (error) {
      warnings.push('تعذّر تحليل ' + file.name + ': ' + error.message);
      continue;
    }
    let pages = parsed.pages;
    let needsOcr = parsed.needsOcr;
    if (needsOcr) {
      const ocrResult = await maybeOcr(file.path, pages);
      if (ocrResult.pages) pages = ocrResult.pages;
      if (ocrResult.warning) warnings.push(file.name + ': ' + ocrResult.warning);
      needsOcr = ocrResult.stillNeedsOcr;
    }
    const fileChunks = chunkPages(pages, {
      docName: path.basename(file.name, extension),
      documentId,
      docVersion: previous && previous.hash === hash ? previous.docVersion : null,
      category: file.category || 'uncategorized',
      format: extension.slice(1)
    });
    chunks.push(...fileChunks);
    const entry = {
      documentId,
      docName: path.basename(file.name, extension),
      docVersion: null,
      category: file.category || 'uncategorized',
      format: extension.slice(1),
      file: path.relative(referencesDir, file.path),
      sha256: hash,
      pages: pages.length,
      chunks: fileChunks.length,
      needsOcr: Boolean(needsOcr),
      ingestedAt: new Date().toISOString()
    };
    upsertDocument(manifest, entry);
    documents.push(entry);
  }

  // كتابة ملف المقاطع (استبدال كامل — المصدر هو الملفات على القرص)
  fs.mkdirSync(outDir, {recursive: true});
  const chunksPath = path.join(outDir, 'reference_chunks.jsonl');
  fs.writeFileSync(chunksPath, chunks.map((chunk) => JSON.stringify(chunk)).join('\n') + (chunks.length ? '\n' : ''), 'utf8');
  saveManifest(outDir, manifest);

  return {
    ok: true,
    documents: documents.length,
    chunks: chunks.length,
    chunksPath,
    manifestPath: path.join(outDir, 'documents.json'),
    warnings,
    chunksList: chunks
  };
}

module.exports = {ingestReferences, collectFiles, CATEGORIES};

if (require.main === module) {
  ingestReferences().then((result) => {
    const {chunksList, ...summary} = result;
    void chunksList;
    console.log(JSON.stringify(summary, null, 2));
  }).catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
