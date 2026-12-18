// اختبارات استيعاب المراجع (P0) — التحليل، التقطيع بإسناد دقيق، والموقع الدقيق في الإجابة
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const Parser = require('../desktop/cyber/core/knowledge-ingest/parser.cjs');
const {chunkPages} = require('../desktop/cyber/core/knowledge-ingest/chunker.cjs');
const {ingestReferences} = require('../desktop/cyber/core/knowledge-ingest/ingest.cjs');
const Ocr = require('../desktop/cyber/core/knowledge-ingest/ocr.cjs');
const {buildKnowledgeIndex, chunkText} = require('../desktop/cyber/core/training/build-knowledge-index.cjs');

const FIXTURES = path.join(__dirname, 'fixtures', 'knowledge-ingest');

test('المحلل: md يقسم حسب العناوين ويحفظ المواقع', async () => {
  const {pages} = await Parser.parseFile(path.join(FIXTURES, 'sample.md'));
  assert.equal(pages.length, 3);
  assert.equal(pages[0].title, 'دليل الاستجابة للحوادث');
  assert.equal(pages[1].title, 'الاحتواء');
  assert.match(pages[1].text, /يعزل النظام المصاب/);
  assert.ok(pages[1].position.start > 0 && pages[1].position.end > pages[1].position.start);
});

test('المحلل: html يعتمد h1/h2 كعناوين', async () => {
  const {pages} = await Parser.parseFile(path.join(FIXTURES, 'sample.html'));
  assert.equal(pages.length, 2);
  assert.equal(pages[0].title, 'أساسيات التشفير');
  assert.match(pages[0].text, /مفتاحاً واحداً/);
  assert.equal(pages[1].title, 'المفاتيح');
});

test('المحلل: json و csv يستخرجان العنوان والنص', async () => {
  const json = await Parser.parseFile(path.join(FIXTURES, 'sample.json'));
  assert.equal(json.pages.length, 2);
  assert.equal(json.pages[0].title, 'التجزئة');
  const csv = await Parser.parseFile(path.join(FIXTURES, 'sample.csv'));
  assert.equal(csv.pages.length, 2);
  assert.equal(csv.pages[1].title, 'التقنين');
});

test('المحلل: pdf يعيد الصفحات بأرقامها الصحيحة', async () => {
  const {pages, needsOcr} = await Parser.parseFile(path.join(FIXTURES, 'sample.pdf'));
  assert.equal(pages.length, 2);
  assert.equal(pages[0].page, 1);
  assert.equal(pages[1].page, 2);
  assert.match(pages[0].text, /Alpha network sensor/);
  assert.match(pages[1].text, /Beta incident response/);
  assert.equal(needsOcr, false);
});

test('المحلل: docx يعتمد عناوين Heading ويستخرج النص', async () => {
  const {pages} = await Parser.parseFile(path.join(FIXTURES, 'sample.docx'));
  assert.equal(pages.length, 2);
  assert.equal(pages[0].title, 'قواعد التقوية');
  assert.match(pages[1].text, /قواعد CIS الموثقة/);
});

test('المحلل: صيغة غير مدعومة تُرفض صراحة', async () => {
  await assert.rejects(() => Parser.parseFile(path.join(FIXTURES, 'sample.md'), {format: '.exe'}), /غير مدعومة/);
});

test('المقطِّع: كل مقطع يحمل إسناداً كاملاً وموضعاً متسقاً', async () => {
  const {pages} = await Parser.parseFile(path.join(FIXTURES, 'sample.md'));
  const chunks = chunkPages(pages, {docName: 'sample', category: 'digital_forensics', format: 'md'});
  assert.ok(chunks.length >= 3);
  for (const chunk of chunks) {
    assert.equal(chunk.docName, 'sample');
    assert.equal(chunk.category, 'digital_forensics');
    assert.equal(chunk.format, 'md');
    assert.ok(chunk.chunkId && chunk.documentId);
    assert.ok(Number.isInteger(chunk.position.start));
  }
  // الموضع يشير فعلاً إلى بداية نص المقطع داخل الصفحة
  const target = chunks.find((c) => /يعزل النظام المصاب/.test(c.text));
  assert.ok(target, 'مقطع الاحتواء موجود');
  const page = pages.find((p) => p.title === 'الاحتواء');
  const slice = page.text.slice(target.position.start, target.position.end);
  assert.ok(slice.includes('يعزل') || target.text.startsWith(slice.slice(0, 20)), 'الموضع يقابل النص');
});

test('الاستيعاب: يعالج كل الصيغ ويكتب السجل والمقاطع', async () => {
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'midad-ingest-'));
  const referencesDir = path.join(workDir, 'references');
  fs.mkdirSync(path.join(referencesDir, 'digital_forensics'), {recursive: true});
  for (const file of fs.readdirSync(FIXTURES)) {
    const targetDir = file.endsWith('.md') || file.endsWith('.pdf')
      ? path.join(referencesDir, 'digital_forensics')
      : referencesDir;
    fs.mkdirSync(targetDir, {recursive: true});
    fs.copyFileSync(path.join(FIXTURES, file), path.join(targetDir, file));
  }
  const result = await ingestReferences({referencesDir});
  assert.equal(result.ok, true);
  assert.equal(result.documents, 7, 'سبعة ملفات مستوعبة');
  assert.ok(result.chunks >= 10, 'مقاطع كافية');
  const manifest = JSON.parse(fs.readFileSync(result.manifestPath, 'utf8'));
  assert.equal(manifest.documents.length, 7);
  const mdEntry = manifest.documents.find((d) => d.docName === 'sample' && d.format === 'md');
  void mdEntry;
  const chunks = result.chunksList;
  const categorized = chunks.filter((c) => c.category === 'digital_forensics');
  assert.ok(categorized.length > 0, 'التصنيف من اسم المجلد');
  const pdfChunks = chunks.filter((c) => c.format === 'pdf');
  assert.ok(pdfChunks.some((c) => c.page === 1) && pdfChunks.some((c) => c.page === 2), 'أرقام صفحات PDF محفوظة');
  fs.rmSync(workDir, {recursive: true, force: true});
});

test('القبول P0: سؤال عن فقرة مرجع يقود لموقعها الدقيق (صفحة/موضع)', async () => {
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'midad-p0-'));
  const referencesDir = path.join(workDir, 'references');
  const modelsDir = path.join(workDir, 'models');
  fs.mkdirSync(path.join(referencesDir, 'cryptography'), {recursive: true});
  fs.copyFileSync(path.join(FIXTURES, 'sample.md'), path.join(referencesDir, 'cryptography', 'incident-guide.md'));
  fs.copyFileSync(path.join(FIXTURES, 'sample.pdf'), path.join(referencesDir, 'cryptography', 'sensor-guide.pdf'));
  // نسخ نماذج المحرك المدرّبة ثم بناء فهرس المعرفة فوقها
  fs.cpSync(path.join(__dirname, '..', 'models'), modelsDir, {recursive: true});
  // تجاهل متجهات المكتبة الرئيسية: متجهات فهرس مؤقت يجب أن تُبنى له أو تُغبَر
  // (وإلا رجّحت أدوات المكتبة مقاطع المراجع الجديدة في الترتيب)
  try { fs.rmSync(path.join(modelsDir, 'knowledge-embeddings.v1.json')); } catch (_) { /* غير موجود */ }
  const built = await buildKnowledgeIndex({referencesDir, modelsDir});
  assert.equal(built.ok, true);
  assert.ok(built.chunks >= 3);

  const Engine = require('../desktop/cyber/core/native-engine/assistant-engine.cjs');
  const engine = Engine.createAssistantEngine({dataRoot: path.join(__dirname, '..', 'datasets'), modelsDir});
  const result = await engine.ask({question:'ماذا يذكر المرجع عن الاحتواء الأولي للنظام المصاب؟'});
  // معيار القبول: يصل إلى الموقع الدقيق (وثيقة/صفحة/قسم/موضع) — في الإثبات والإجابة
  const top = (result.evidence.retrieval.topDocuments || []).find((d) => d.type === 'reference' && d.metadata);
  assert.ok(top, 'المقطع المرجعي حاضر في الإثبات');
  assert.match(top.text, /يعزل النظام المصاب/, 'المقطع الصحيح مسترجع');
  assert.equal(top.metadata.docName, 'incident-guide');
  assert.equal(top.metadata.category, 'cryptography');
  assert.equal(top.metadata.sectionTitle, 'الاحتواء');
  assert.ok(Number.isInteger(top.metadata.position.start), 'الموضع الرقمي محفوظ');
  // الإجابة تعرض الموقع الدقيق (المخطط يقتبس من المرجع في نيّة المصدر)
  assert.match(result.answer, /الموضع \d+/, 'الإجابة تحمل موضع النص');
  assert.match(result.answer, /الاحتواء/, 'الإجابة تحمل عنوان القسم');

  // صفحة PDF كذلك
  const resultPdf = await engine.ask({question:'What does the reference say about Beta incident response checklist?'});
  const topPdf = (resultPdf.evidence.retrieval.topDocuments || []).find((d) => d.type === 'reference' && d.metadata);
  assert.ok(topPdf, 'دليل PDF مسترجع');
  assert.equal(topPdf.metadata.page, 2, 'رقم الصفحة الدقيق');
  assert.equal(topPdf.metadata.docName, 'sensor-guide');
  assert.match(resultPdf.answer, /page 2|صفحة 2/, 'الإجابة تعرض رقم الصفحة');
  fs.rmSync(workDir, {recursive: true, force: true});
});

test('OCR: يتصرف بليونة عند عدم توفّر الحزمة ويعمل الملف needsOcr', async () => {
  if (!Ocr.isAvailable()) {
    const result = await Ocr.maybeOcr('x.pdf', [{page: 1, title: null, text: '', position: {start: 0, end: 0}}]);
    assert.equal(result.stillNeedsOcr, true);
    assert.match(result.warning, /غير مثبّت/);
  }
  assert.ok(typeof Ocr.tessdataDir() === 'string');
});

test('التوافق الخلفي: chunkText ما يزال يعمل', () => {
  const chunks = chunkText('فقرة أولى كافية الطول للاختبار هنا.\n\nفقرة ثانية مختلفة تماماً عن الأولى.');
  assert.ok(chunks.length >= 1);
  assert.match(chunks[0], /فقرة أولى/);
});
