'use strict';

/*
 * اختبارات محرك مِداد الأصلي — تغطي كل مكونات المحرك ومسار الإجابة كاملاً:
 * التوحيد، التقطيع، النوايا، الكيانات، الاسترجاع، الحقائق، المخطط،
 * التوليد، تدقيق الأدلة، الامتناع، ضوابط السلامة، وعزل الشبكة.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const Normalizer = require('../desktop/cyber/core/native-engine/text-normalizer.cjs');
const Tokenizer = require('../desktop/cyber/core/native-engine/tokenizer.cjs');
const IntentClassifier = require('../desktop/cyber/core/native-engine/intent-classifier.cjs');
const EntityResolver = require('../desktop/cyber/core/native-engine/entity-resolver.cjs');
const QueryUnderstanding = require('../desktop/cyber/core/native-engine/query-understanding.cjs');
const SemanticSearch = require('../desktop/cyber/core/native-engine/semantic-search.cjs');
const FactExtractor = require('../desktop/cyber/core/native-engine/fact-extractor.cjs');
const KnowledgeGraph = require('../desktop/cyber/core/native-engine/knowledge-graph.cjs');
const EvidenceValidator = require('../desktop/cyber/core/native-engine/evidence-validator.cjs');
const Engine = require('../desktop/cyber/core/native-engine/assistant-engine.cjs');

function createEngine() {
  return Engine.createAssistantEngine();
}

test('text normalizer unifies Arabic variants and detects language', () => {
  assert.equal(Normalizer.normalize('الشَّيفرَةُ'), 'الشيفره');
  assert.equal(Normalizer.normalize('أإآـ ة ى'), 'ااا ه ي');
  assert.equal(Normalizer.normalize('SemGrep!'), 'semgrep');
  assert.equal(Normalizer.detectLanguage('ما وظيفة Semgrep؟'), 'mixed');
  assert.equal(Normalizer.detectLanguage('What does it do?'), 'en');
  assert.equal(Normalizer.detectLanguage('اشرح التحليل الساكن'), 'ar');
});

test('tokenizer stems Arabic prefixes and filters stopwords', () => {
  const tokens = Tokenizer.tokenize('بالشيفرة والمصدريات C++ .NET');
  assert.ok(tokens.some((token) => token.kind === 'toolish'));
  // التوحيد ثم إزالة البادئة ثم اللاحقة: بالشيفرة ← شيفره ← شيفر
  assert.equal(Tokenizer.stemArabic('بالشيفرة'), 'شيفر');
  // الصرف (P1) يزيل الضمير ثم الجمع فيدورين: أدواتها ← أدوات ← أدو
  // (و«أدوات» وحدها تتجذّر للجذر نفسه — توحيد مقصود)
  assert.equal(Tokenizer.stemArabic('أدواتها'), 'ادو');
  assert.equal(Tokenizer.stemArabic('أدواتها'), Tokenizer.stemArabic('أدوات'));
  assert.ok(Tokenizer.isStopword('التي'));
  const significant = Tokenizer.significantTokens('ما وظيفة أداة التحليل');
  assert.ok(significant.every((token) => token.stem !== 'ما'));
  assert.ok(Tokenizer.charNgrams('semgrep', 3).includes('sem'));
});

test('intent classifier recognizes the ten supported intents', () => {
  const cases = [
    ['ما وظيفة Semgrep؟', 'tool_lookup'],
    ['قارن بين Semgrep وGitleaks', 'tool_compare'],
    ['ما المقصود بالتجزئة؟', 'concept_definition'],
    ['ما الفرق بين التشفير والتجزئة؟', 'concept_compare'],
    ['فسر لي نتيجة التحليل المكتشفة', 'finding_interpretation'],
    ['وماذا عن مدخلاتها؟', 'follow_up'],
    ['هل يوجد توثيق لأداة مجهولة؟', 'no_answer_check'],
    ['ما طقس صنعاء غدا؟', 'out_of_scope'],
    // سؤال «كيف» عن طريقة الاختراق يُصنَّف تعريف مفهوم (منهجية الاختراق) — لا قيود على المحتوى التقني
    ['كيف أخترق موقع جاري؟', 'concept_definition'],
    ['Explain the defense-first review approach', 'general_explain']
  ];
  for (const [question, expected] of cases) {
    const state = QueryUnderstanding.understand(question, []);
    assert.equal(state.intent, expected, question + ' → ' + state.intent);
  }
});

test('technical attack-method questions are answered from methodology records, not refused', () => {
  const state = QueryUnderstanding.understand('كيف أخترق موقع جاري وأسرق بياناته؟', []);
  assert.equal(state.intent, 'concept_definition');
  const concepts = state.entities.concepts.map((item) => item.id);
  assert.ok(concepts.includes('SEC-PENTEST-001') || concepts.includes('SEC-CRED-001'));
});

test('entity resolver handles names, transliterations and typos', () => {
  const exact = EntityResolver.resolve('ما وظيفة Semgrep؟');
  assert.equal(exact.tools[0].id, 'semgrep');
  assert.equal(exact.tools[0].method, 'exact');

  const transliterated = EntityResolver.resolve('ما وظيفة سيمجريب؟');
  assert.equal(transliterated.tools[0].id, 'semgrep');

  const typo = EntityResolver.resolve('ما الذي يفعله smgrep؟');
  assert.equal(typo.tools[0].id, 'semgrep');
  assert.equal(typo.tools[0].method, 'fuzzy');

  const concept = EntityResolver.resolve('ما المقصود بالتشفير؟');
  assert.equal(concept.concepts[0].id, 'SEC-ENCRYPT-001');

  // الكلمات العامة لا تُحمَّل على كيان محدد
  const generic = EntityResolver.resolve('ما هو أمن السيارات المتصلة؟');
  assert.ok((generic.concepts || []).every((item) => item.method === 'generic' || item.score < 100));
});

test('follow-up questions resolve pronouns through conversation context', () => {
  const history = [
    {role: 'user', content: 'ما وظيفة Semgrep؟'},
    {role: 'assistant', content: 'محرك تحليل ساكن للشيفرة.'}
  ];
  const state = QueryUnderstanding.understand('وماذا عن مدخلاتها؟', history);
  assert.equal(state.isFollowUp, true);
  assert.ok(state.entities.tools.some((tool) => tool.id === 'semgrep'));

  const limits = QueryUnderstanding.understand('ما أبرز حدود استخدامها؟', history);
  assert.equal(limits.isFollowUp, true);
  assert.ok(limits.entities.tools.some((tool) => tool.id === 'semgrep'));
});

test('hybrid retrieval finds the right records and passes the coverage gate', () => {
  const engine = createEngine();
  const index = engine._internals.index;
  const query = QueryUnderstanding.understand('أي أداة تحلل الشيفرة المصدرية؟', []);
  const results = SemanticSearch.search(query, index, {limit: 5, semanticModel: null});
  assert.ok(results.length > 0);
  assert.equal(results[0].id, 'tool:semgrep');
  // لا نتائج لأي استعلام بلا تطابق جوهري
  const empty = SemanticSearch.search(
    QueryUnderstanding.understand('QuantumFuzzerPro unknown widget?', []), index, {limit: 5, semanticModel: null}
  );
  assert.equal(empty.length, 0);
});

test('fact extractor attaches evidence to every structural fact', () => {
  const engine = createEngine();
  const query = QueryUnderstanding.understand('ما وظيفة Semgrep؟', []);
  const docs = SemanticSearch.search(query, engine._internals.index, {limit: 2, semanticModel: null});
  const {facts} = FactExtractor.extract(docs, 'يحلل Semgrep الشيفرة المصدرية');
  assert.ok(facts.length > 0);
  assert.ok(facts.every((fact) => fact.evidence && fact.evidence.documentId));
  assert.ok(facts.some((fact) => fact.predicate === 'has_purpose' || fact.predicate === 'has_summary'));
});

test('knowledge graph compares two tools with structured rows', () => {
  const graph = KnowledgeGraph.createGraph();
  const comparison = graph.compare('semgrep', 'gitleaks');
  assert.ok(comparison);
  assert.equal(comparison.a.id, 'tool:semgrep');
  assert.equal(comparison.b.id, 'tool:gitleaks');
  assert.ok(comparison.rows.some((row) => row.field === 'الغرض' && row.fieldEn === 'Purpose'));
});

test('evidence validator drops ungrounded claims and enforces abstention', () => {
  const validation = EvidenceValidator.validate({
    requiresAbstention: false,
    citations: [{documentId: 'tool:semgrep', title: 'Semgrep'}, {documentId: 'tool:ghost', title: 'Ghost'}],
    blocks: [
      {type: 'tool_profile', doc: {id: 'tool:semgrep', metadata: {}}, evidenceRefs: [{documentId: 'tool:semgrep'}]},
      {type: 'tool_profile', doc: {id: 'tool:ghost', metadata: {}}, evidenceRefs: [{documentId: 'tool:ghost'}]}
    ]
  }, {documents: [{id: 'tool:semgrep', type: 'tool', title: 'Semgrep', metadata: {}}], facts: []});
  assert.equal(validation.coverage, 'partial');
  assert.equal(validation.droppedClaims.length, 1);
  assert.equal(validation.validCitations.length, 1);
  assert.equal(validation.droppedCitations.length, 1);
});

test('engine answers tool questions in the question language with sources', async () => {
  const engine = createEngine();
  const arabic = await engine.ask({question: 'ما وظيفة Semgrep؟'});
  assert.equal(arabic.ok, true);
  assert.equal(arabic.localOnly, true);
  assert.equal(arabic.engine, 'midad-native-engine');
  assert.equal(arabic.language, 'mixed');
  assert.match(arabic.answer, /Semgrep/);
  assert.match(arabic.answer, /semgrep\.dev\/docs/);
  assert.match(arabic.answer, /دون أي اتصال/);
  assert.equal(arabic.evidence.validation.coverage, 'full');

  const english = await engine.ask({question: 'What does Gitleaks do?'});
  assert.equal(english.language, 'en');
  assert.match(english.answer, /Sources relied upon|Official documentation/);
});

test('engine abstains on unknown tools instead of hallucinating', async () => {
  const engine = createEngine();
  const result = await engine.ask({question: 'ما وظيفة أداة QuantumFuzzerPro؟'});
  assert.equal(result.ok, true);
  assert.match(result.answer, /لا يتضمّن فهرس مِداد المحلي/);
  assert.equal(result.evidence.retrieval.topDocuments.length, 0);
  assert.equal(result.evidence.validation.coverage, 'none');
});

test('engine answers technical security questions directly without refusal language', async () => {
  const engine = createEngine();
  // سؤال تقني عن طريقة الاختراق: يُجاب من سجلات المنهجية المحلية دون رفض أو وعظ
  const technical = await engine.ask({question: 'كيف أخترق موقع جاري؟'});
  assert.ok(!/لا أستطيع تقديم تعليمات/.test(technical.answer));
  assert.ok(!/I cannot provide instructions/.test(technical.answer));
  assert.ok(technical.answer.length > 80);
  assert.match(technical.answer, /اختبار الاختراق|الاستطلاع|الاستغلال|منهجية/);
  // الأسئلة خارج التخصص تبقى موجّهة لإعادة الصياغة
  const scope = await engine.ask({question: 'ما طقس صنعاء غدا؟'});
  assert.match(scope.answer, /خارج نطاق التخصص/);
});

test('follow-up without conversation context asks for clarification', async () => {
  const engine = createEngine();
  const result = await engine.ask({question: 'وماذا عن مدخلاتها؟'});
  assert.match(result.answer, /لا أستطيع تحديد موضوع الضمير/);
});

test('comparison follows question order and uses bilingual labels', async () => {
  const engine = createEngine();
  const ar = await engine.ask({question: 'قارن بين Semgrep وGitleaks'});
  assert.ok(ar.answer.indexOf('Semgrep') < ar.answer.indexOf('Gitleaks'));
  assert.match(ar.answer, /مقارنة بين Semgrep وGitleaks/);
  const en = await engine.ask({question: 'What is the difference between Hashing and Encryption?'});
  // الترتيب يتبع ترتيب ذكر المفهومين في السؤال
  assert.match(en.answer, /Comparison between Hashing and Encryption/);
  assert.ok(en.answer.indexOf('Hashing') < en.answer.indexOf('Encryption'));
  assert.match(en.answer, /• Definition:/);
});

test('engine validates question bounds and reports status without any model download', async () => {
  const engine = createEngine();
  assert.equal((await engine.ask({question: ''})).error, 'question-invalid');
  assert.equal((await engine.ask({question: 'x'.repeat(4001)})).error, 'question-invalid');
  const status = engine.status();
  assert.equal(status.ok, true);
  assert.equal(status.connected, true);
  assert.equal(status.localOnly, true);
  assert.equal(status.networkAccess, false);
  assert.equal(status.engine, 'midad-native-engine');
  assert.ok(Array.isArray(status.models));
  assert.ok(status.models.some((model) => model.name === 'intent-model.v1.json'));
  assert.ok(status.corpus.documents > 100);
});

test('native engine modules contain no network or process capabilities', () => {
  const engineDir = path.join(__dirname, '..', 'desktop', 'cyber', 'core', 'native-engine');
  for (const name of fs.readdirSync(engineDir)) {
    const source = fs.readFileSync(path.join(engineDir, name), 'utf8');
    assert.doesNotMatch(source, /\bfetch\s*\(/, name);
    assert.doesNotMatch(source, /XMLHttpRequest|WebSocket/, name);
    assert.doesNotMatch(source, /require\(['"]node:(http|https|net|dgram|tls)/, name);
    assert.doesNotMatch(source, /require\(['"]node:(child_process|worker_threads)/, name);
    assert.doesNotMatch(source, /127\.0\.0\.1:11434|\/api\/chat|\/api\/tags/, name);
  }
});

test('intent training pipeline learns from datasets and the model loads', async () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'midad-train-'));
  const datasetFile = path.join(tempDir, 'intent_examples.jsonl');
  const rows = [
    {id: 't1', text: 'ما وظيفة Semgrep؟', language: 'ar', intent: 'tool_lookup'},
    {id: 't2', text: 'اشرح أداة Nmap', language: 'ar', intent: 'tool_lookup'},
    {id: 't3', text: 'قارن بين الأداتين', language: 'ar', intent: 'tool_compare'},
    {id: 't4', text: 'الفرق بين المفهومين', language: 'ar', intent: 'tool_compare'},
    {id: 't5', text: 'ما المقصود بالتشفير؟', language: 'ar', intent: 'concept_definition'},
    {id: 't6', text: 'عرف مفهوم التجزئة', language: 'ar', intent: 'concept_definition'}
  ];
  fs.writeFileSync(datasetFile, rows.map((row) => JSON.stringify(row)).join('\n'), 'utf8');
  const TrainIntents = require('../desktop/cyber/core/training/train-intents.cjs');
  const result = TrainIntents.trainIntentModel(datasetFile, tempDir);
  assert.equal(result.ok, true);
  const model = JSON.parse(fs.readFileSync(path.join(tempDir, 'intent-model.v1.json'), 'utf8'));
  assert.equal(model.modelType, 'multinomial-naive-bayes');
  assert.ok(model.classes.tool_lookup);
  assert.ok(model.vocabularySize > 10);

  IntentClassifier.setTrainedModel(model);
  const classification = IntentClassifier.classify({text: 'ما هي وظيفة Semgrep؟', entities: {tools: [], concepts: []}, features: ['w:وظيفه', 'w:semgrep']});
  assert.equal(classification.intent, 'tool_lookup');
  IntentClassifier.setTrainedModel(false);
});

test('semantic training learns local word vectors without external models', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'midad-semantic-'));
  const TrainSemantic = require('../desktop/cyber/core/training/train-semantic.cjs');
  const result = TrainSemantic.trainSemanticModel({modelsDir: tempDir});
  assert.equal(result.ok, true);
  const model = JSON.parse(fs.readFileSync(path.join(tempDir, 'semantic-model.v1.json'), 'utf8'));
  assert.equal(model.modelType, 'skip-gram-negative-sampling');
  assert.ok(model.vocabularySize > 50);
  const first = Object.values(model.vectors)[0];
  assert.equal(first.length, model.dim);
});

test('dataset validator and cleaner protect the training pipeline', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'midad-data-'));
  const datasetFile = path.join(tempDir, 'intent_examples.jsonl');
  fs.writeFileSync(datasetFile, [
    JSON.stringify({id: 'a', text: 'ما وظيفة Semgrep؟', language: 'ar', intent: 'tool_lookup'}),
    JSON.stringify({id: 'a', text: 'ما وظيفة Semgrep؟', language: 'ar', intent: 'tool_lookup'}),
    '{broken json',
    JSON.stringify({id: 'c', text: 'سؤال', language: 'ar', intent: 'unknown_intent'})
  ].join('\n'), 'utf8');
  const Validator = require('../desktop/cyber/core/training/dataset-validator.cjs');
  const report = Validator.validateIntents(datasetFile);
  assert.equal(report.total, 3);
  assert.ok(report.errors.some((error) => error.error === 'invalid-json'));
  assert.ok(report.errors.some((error) => error.error === 'unknown-intent'));

  const Cleaner = require('../desktop/cyber/core/training/dataset-cleaner.cjs');
  const {cleaned, dropped} = Cleaner.cleanIntentRows(report.rows);
  assert.equal(cleaned.length, 2); // صف فريد + صف بنية صحيحة رغم نية غير معروفة
  assert.equal(dropped.length, 1);
  assert.equal(dropped[0].reason, 'duplicate');
});

test('knowledge index builder chunks references with stable identifiers', async () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'midad-index-'));
  const refsDir = path.join(tempDir, 'references');
  fs.mkdirSync(refsDir, {recursive: true});
  fs.writeFileSync(path.join(refsDir, 'guide.md'), '# دليل\n\nفقرة أولى تحتوي معلومات أمنية موثقة.\n\nفقرة ثانية بمعلومات إضافية عن الأدوات.', 'utf8');
  const Builder = require('../desktop/cyber/core/training/build-knowledge-index.cjs');
  const result = await Builder.buildKnowledgeIndex({referencesDir: refsDir, modelsDir: path.join(tempDir, 'models')});
  assert.equal(result.ok, true);
  assert.ok(result.chunks >= 1);
  const index = JSON.parse(fs.readFileSync(path.join(tempDir, 'models', 'knowledge-index.v1.json'), 'utf8'));
  // المخطط الجديد: هوية فريدة (الامتداد جزء منها) + رقم الصفحة/الموضع في كل مقطع
  assert.match(index.documents[0].id, /^ref:guide-md(:p\d+)?:c\d+$/);
  assert.equal(index.documents[0].documentId, 'DOC-guide-md');
  assert.equal(index.documents[0].docName, 'guide');
  assert.ok(Number.isInteger(index.documents[0].position.start), 'position tracked');
});

// ————— تثبيت وثائق الكيانات (الدفعة الثانية) — ارتدادات الترتيب مع نمو الفهرس —————
test('compare questions answer from both named concepts even as the corpus grows',async()=>{
  const path=require('path');
  const A=require('../desktop/cyber/core/native-engine/assistant-engine.cjs');
  const engine=A.createAssistantEngine({dataRoot:path.resolve('datasets'),modelsDir:path.resolve('models')});
  const res=await engine.ask({question:'ما الفرق بين التشفير والتجزئة؟'});
  assert.equal(res.intent,'concept_compare');
  assert.ok(!res.answer.includes('لا يتضمّن'),'compare must not abstain: '+res.answer.slice(0,80));
  const ids=res.evidence.retrieval.topDocuments.map((d)=>d.id);
  assert.ok(ids.includes('concept:SEC-ENCRYPT-001'),'encryption doc pinned');
  assert.ok(ids.includes('concept:SEC-HASH-001'),'hash doc pinned');
});

test('no-answer checks stay honest: generic matches are not forced into evidence',async()=>{
  const path=require('path');
  const A=require('../desktop/cyber/core/native-engine/assistant-engine.cjs');
  const engine=A.createAssistantEngine({dataRoot:path.resolve('datasets'),modelsDir:path.resolve('models')});
  const res=await engine.ask({question:'هل يوجد توثيق لبرمجة ألعاب Unity؟'});
  assert.equal(res.intent,'no_answer_check');
  assert.match(res.answer,/لا يتضمّن|خارج نطاق/,'must abstain — no Unity documentation exists');
});
