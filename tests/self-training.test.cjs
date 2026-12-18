// اختبارات P2 — التعلم الذاتي: التغذية الراجعة، المرادفات بتأكيد بشري،
// بوابة التقييم (صفر تراجع)، وسجل النماذج (إصدارات + تراجع).
// كلها ببيئات مؤقتة ومحاكيات — بلا شبكة وبلا مساس بمجموعات الاختبار.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const Feedback = require('../desktop/cyber/core/self-training/feedback-collector.cjs');
const AliasMiner = require('../desktop/cyber/core/self-training/alias-miner.cjs');
const EvalGate = require('../desktop/cyber/core/self-training/eval-gate.cjs');
const ModelRegistry = require('../desktop/cyber/core/self-training/model-registry.cjs');
const EntityResolver = require('../desktop/cyber/core/native-engine/entity-resolver.cjs');
const Semantic = require('../desktop/cyber/core/native-engine/semantic-search.cjs');

function tempRoot() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'midad-p2-'));
}

// ————— جامع التغذية الراجعة —————

test('الجامع: التحقق من المدخلات وحفظ الأنواع الأربعة', () => {
  const root = tempRoot();
  assert.throws(() => Feedback.record({type: 'bad-type', question: 'x'}, {dataRoot: root}), /غير مدعوم/);
  assert.throws(() => Feedback.record({type: 'explicit', question: 'x'}, {dataRoot: root}), /good أو bad/);
  assert.throws(() => Feedback.record({type: 'correction', question: 'x'}, {dataRoot: root}), /expectedId/);
  Feedback.record({type: 'explicit', question: 'ما وظيفة Semgrep؟', documentId: 'tool:semgrep', rating: 'good'}, {dataRoot: root});
  Feedback.record({type: 'implicit', question: 'ما وظيفة Semgrep؟', documentId: 'tool:semgrep', action: 'copy_quote'}, {dataRoot: root});
  Feedback.record({type: 'correction', question: 'أقصد أداة Bandit', expectedId: 'tool:bandit', surface: 'Bandit'}, {dataRoot: root});
  Feedback.record({type: 'abstention', question: 'هل تعرف نظام X الغامض؟'}, {dataRoot: root});
  const events = Feedback.readEvents({dataRoot: root});
  assert.equal(events.length, 4);
  fs.rmSync(root, {recursive: true, force: true});
});

test('الجامع: الخصوصية — بريد وأرقام طويلة تُزال قبل القرص', () => {
  const root = tempRoot();
  const stored = Feedback.record({
    type: 'explicit', question: 'راسلني على user@secret.com أو 0771234567',
    documentId: 'tool:x', rating: 'good', sessionId: 'session-42'
  }, {dataRoot: root});
  assert.ok(!stored.question.includes('secret.com'), 'البريد مُزال');
  assert.ok(!stored.question.includes('771234567') && !/\d{7,}/.test(stored.question), 'الأرقام مُزالة');
  assert.equal(stored.sessionHash.length, 16, 'معرّف الجلسة مُجزَّأ لا مخزَّن');
  fs.rmSync(root, {recursive: true, force: true});
});

test('الجامع: اشتقاق أزواج الملاءمة بالوزن الصحيح (ضمن قيود المدقّق)', () => {
  const events = [
    {type: 'explicit', question: 'س1', documentId: 'tool:a', rating: 'good', quote: 'اقتباس موثّق'},
    {type: 'explicit', question: 'س1ب', documentId: 'tool:a', rating: 'good'},
    {type: 'explicit', question: 'س2', documentId: 'tool:b', rating: 'bad'},
    {type: 'implicit', question: 'س3', documentId: 'tool:c', action: 'open_document'},
    {type: 'implicit', question: 'س4', documentId: 'tool:d', action: 'copy_quote', quote: 'نص منسوخ'},
    {type: 'abstention', question: 'س5'}
  ];
  const pairs = Feedback.deriveRelevancePairs(events);
  assert.equal(pairs.length, 5);
  assert.equal(pairs.find((p) => p.question === 'س1').relevance, 3, 'صريح مع اقتباس ← 3');
  assert.equal(pairs.find((p) => p.question === 'س1').supporting_quote, 'اقتباس موثّق');
  assert.equal(pairs.find((p) => p.question === 'س1ب').relevance, 2, 'صريح بلا اقتباس ← 2');
  assert.equal(pairs.find((p) => p.question === 'س2').relevance, 0);
  assert.equal(pairs.find((p) => p.question === 'س3').relevance, 1, 'فتح ضمني ← 1');
  assert.equal(pairs.find((p) => p.question === 'س4').relevance, 2, 'نسخ اقتباس ← 2');
  for (const pair of pairs) assert.ok([0, 1, 2, 3].includes(pair.relevance), 'الوزن ضمن المسموح');
});

test('الجامع: الفجوات المعرفية تُشتق من الامتناع المتكرر', () => {
  const events = [
    {type: 'abstention', question: 'كيف أحمي بروتوكول MODBUS في الصناعات؟'},
    {type: 'abstention', question: 'ما مخاطر بروتوكول MODBUS؟'},
    {type: 'abstention', question: 'سؤال عن شيء آخر تماماً ومختلف'}
  ];
  const gaps = Feedback.deriveGaps(events);
  const modbus = gaps.find((gap) => gap.topic.startsWith('بروتو'));
  assert.ok(modbus, 'فجوة MODBUS مكتشفة');
  assert.ok(modbus.occurrences >= 2);
});

// ————— المنقّب عن المرادفات + التأكيد البشري —————

test('المنقّب: مرشح pending ثم تأكيد بشري يُفعّله — والملغى لا يُعاد', () => {
  const root = tempRoot();
  const mined = AliasMiner.mine([
    {type: 'correction', question: 'أقصد أداة التشيفر Bandit', expectedId: 'tool:bandit', surface: 'التشيفر'}
  ], {dataRoot: root});
  assert.equal(mined.length, 1);
  assert.equal(mined[0].status, 'pending');
  // لا يُعاد اقتراح نفس المرشح
  assert.equal(AliasMiner.mine([{type: 'correction', question: 'أقصد التشيفر', expectedId: 'tool:bandit', surface: 'التشيفر'}], {dataRoot: root}).length, 0);

  const confirmed = AliasMiner.confirm(mined[0].candidateId, 'approve', {dataRoot: root, reviewer: 'test'});
  assert.equal(confirmed.status, 'approved');
  const applied = AliasMiner.loadConfirmed(root);
  assert.equal(applied.count, 1);
  assert.deepEqual(applied.entityAliases[0], {surface: 'التشيفر', target: 'tool:bandit'});
  fs.rmSync(root, {recursive: true, force: true});
});

test('المنقّب: الرفض نهائي ولا يدخل aliases.confirmed', () => {
  const root = tempRoot();
  const mined = AliasMiner.mine([
    {type: 'correction', question: 'مرشح سيئ', expectedId: 'tool:x', surface: 'سطح-سيئ'}
  ], {dataRoot: root});
  AliasMiner.confirm(mined[0].candidateId, 'reject', {dataRoot: root});
  assert.throws(() => AliasMiner.confirm(mined[0].candidateId, 'approve', {dataRoot: root}), /ليس معلّقاً/);
  assert.equal(AliasMiner.loadConfirmed(root).count || 0, 0);
  fs.rmSync(root, {recursive: true, force: true});
});

test('التكامل: مرادف مُؤكَّد يربط السؤال بالأداة المقصودة في حل الكيانات', () => {
  EntityResolver.registerDynamicAliases([{surface: 'الشيفرة-الخبيثة', target: 'tool:semgrep'}]);
  const result = EntityResolver.resolve('كيف أستخدم الشيفرة-الخبيثة هنا؟');
  const hit = result.tools.find((tool) => tool.id === 'semgrep');
  assert.ok(hit, 'الأداة المقصودة موصولة بالسطح المؤكد');
  assert.equal(hit.method, 'alias-confirmed');
  EntityResolver.registerDynamicAliases([]); // إعادة الضبط
});

test('التكامل: مرادف مؤكد يوسّع تطابق الاسترجاع', () => {
  const index = Semantic.buildIndex({modelsDir: 'models'});
  const Tokenizer = require('../desktop/cyber/core/native-engine/tokenizer.cjs');
  const Normalizer = require('../desktop/cyber/core/native-engine/text-normalizer.cjs');
  const queryState = {text: 'الشيفرةالخبيثة', intent: 'tool_lookup', focus: Tokenizer.significantTokens('الشيفرةالخبيثة')};
  const extraSynonyms = {[Normalizer.normalize('الشيفرةالخبيثة')]: ['semgrep']};
  const withAlias = Semantic.search(queryState, index, {limit: 5, semanticModel: null, extraSynonyms, types: ['tool']});
  assert.ok(withAlias.some((r) => r.id === 'tool:semgrep'), 'المرادف المؤكد يجلب الأداة');
});

// ————— بوابة التقييم —————

test('البوابة: صفر تراجع — تحسن يمرّ وتراجع يُرفض', () => {
  const root = tempRoot();
  EvalGate.acceptBaseline({battery: {passed: 88, total: 88}, evaluation: {recallAt5: 1, intentAccuracy: 1}}, {root, reviewer: 'test'});
  const pass = EvalGate.runGate({root, runner: () => ({
    evaluation: {recallAt5: 1, intentAccuracy: 1},
    battery: {passed: 88, total: 88}
  })});
  assert.equal(pass.passed, true);
  const better = EvalGate.runGate({root, runner: () => ({
    evaluation: {recallAt5: 1, intentAccuracy: 1},
    battery: {passed: 89, total: 89}
  })});
  assert.equal(better.passed, true, 'الأفضل من خط الأساس مقبول');
  const worse = EvalGate.runGate({root, runner: () => ({
    evaluation: {recallAt5: 0.9, intentAccuracy: 1},
    battery: {passed: 85, total: 88}
  })});
  assert.equal(worse.passed, false);
  assert.equal(worse.regressions.length, 2, 'كل تراجع مُعلَّن');
  fs.rmSync(root, {recursive: true, force: true});
});

test('البوابة: بلا خط أساس تُرفض — والرفض يُؤرشف', () => {
  const root = tempRoot();
  const gate = EvalGate.runGate({root, runner: () => ({evaluation: {}, battery: {passed: 88, total: 88}})});
  assert.equal(gate.passed, false);
  const file = EvalGate.archiveRejection(gate, {root, note: 'اختبار'});
  const rows = fs.readFileSync(file, 'utf8').trim().split('\n').map((line) => JSON.parse(line));
  assert.equal(rows.length, 1);
  assert.ok(rows[0].regressions.length >= 1);
  fs.rmSync(root, {recursive: true, force: true});
});

// ————— سجل النماذج —————

test('السجل: تسجيل ← تفعيل ← تراجع بخطوة واحدة', () => {
  const root = tempRoot();
  const modelsDir = path.join(root, 'models');
  fs.mkdirSync(modelsDir, {recursive: true});
  fs.writeFileSync(path.join(modelsDir, 'intent-model.v1.json'), '{"v":1}', 'utf8');
  const first = ModelRegistry.register({modelsDir, id: 'v-test-1', metrics: {recallAt5: 1}, note: 'الأول'});
  fs.writeFileSync(path.join(modelsDir, 'intent-model.v1.json'), '{"v":2}', 'utf8');
  const second = ModelRegistry.register({modelsDir, id: 'v-test-2', metrics: {recallAt5: 1}, note: 'الثاني'});
  assert.equal(first.artifacts['intent-model.v1.json'].sha256 !== second.artifacts['intent-model.v1.json'].sha256, true, 'بصمات مختلفة لمحتوى مختلف');

  ModelRegistry.activate('v-test-2', {modelsDir});
  assert.equal(JSON.parse(fs.readFileSync(path.join(modelsDir, 'intent-model.v1.json'), 'utf8')).v, 2);
  assert.equal(ModelRegistry.activeVersion({modelsDir}).id, 'v-test-2');

  ModelRegistry.rollback({modelsDir});
  assert.equal(JSON.parse(fs.readFileSync(path.join(modelsDir, 'intent-model.v1.json'), 'utf8')).v, 1, 'التراجع يستعيد السابق');
  assert.equal(ModelRegistry.activeVersion({modelsDir}).id, 'v-test-1');
  assert.equal(ModelRegistry.findVersion(modelsDir, 'v-test-2').status, 'superseded');
  fs.rmSync(root, {recursive: true, force: true});
});

test('السجل: التراجع بلا إصدار سابق يُصرَّح بالفشل', () => {
  const root = tempRoot();
  const modelsDir = path.join(root, 'models');
  fs.mkdirSync(modelsDir, {recursive: true});
  ModelRegistry.register({modelsDir, id: 'v-only', status: 'active'});
  assert.throws(() => ModelRegistry.rollback({modelsDir}), /لا يوجد إصدار سابق/);
  fs.rmSync(root, {recursive: true, force: true});
});

// ————— دورة التدريب الذاتي —————

test('الدورة: dry-run يجمع البيانات دون تدريب — والمنع التلقائي لأسئلة التقييم', () => {
  const root = tempRoot();
  fs.mkdirSync(path.join(root, 'datasets', 'evaluation'), {recursive: true});
  fs.mkdirSync(path.join(root, 'datasets', 'intents'), {recursive: true});
  fs.mkdirSync(path.join(root, 'datasets', 'retrieval'), {recursive: true});
  fs.writeFileSync(path.join(root, 'datasets', 'evaluation', 'evaluation_questions.jsonl'),
    JSON.stringify({id: 'eval-1', question: 'ما وظيفة Semgrep؟'}) + '\n', 'utf8');
  Feedback.record({type: 'explicit', question: 'ما وظيفة Semgrep؟', documentId: 'tool:semgrep', rating: 'good'}, {dataRoot: root});
  Feedback.record({type: 'explicit', question: 'كيف أشغّل Bandit على مستودعي؟', documentId: 'tool:bandit', rating: 'good'}, {dataRoot: root});

  const Retrain = require('../desktop/cyber/core/training/retrain-loop.cjs');
  const dry = Retrain.runCycle({root, modelsDir: path.join(root, 'models'), dryRun: true});
  assert.equal(dry.outcome, 'dry-run');
  assert.equal(dry.steps.relevanceAppended, 2, 'زوجا ملاءمة مُشتقّان');

  // منع التلوّث: سؤال التقييم لا يدخل أزواج النيات
  const pairs = Retrain.deriveIntentPairs(
    Feedback.readEvents({dataRoot: root}),
    Retrain.loadEvalQuestionSet(root)
  );
  assert.equal(pairs.length, 1);
  assert.equal(pairs[0].text, 'كيف أشغّل Bandit على مستودعي؟');
  fs.rmSync(root, {recursive: true, force: true});
});

test('الدورة: بوابة مُحقونة — تمرير يُفعِّل إصداراً ورفض يُستعيد النموذج', () => {
  const root = tempRoot();
  const modelsDir = path.join(root, 'models');
  fs.mkdirSync(modelsDir, {recursive: true});
  fs.writeFileSync(path.join(modelsDir, 'intent-model.v1.json'), '{"v":"before"}', 'utf8');
  EvalGate.acceptBaseline({battery: {passed: 88, total: 88}, evaluation: {intentAccuracy: 1}}, {root});
  Feedback.record({type: 'explicit', question: 'سؤال جديد للتدريب', documentId: 'tool:x', rating: 'good'}, {dataRoot: root});
  Feedback.record({type: 'correction', question: 'أقصد التشيفر', expectedId: 'tool:bandit', surface: 'التشيفر'}, {dataRoot: root});

  const Retrain = require('../desktop/cyber/core/training/retrain-loop.cjs');
  const good = Retrain.runCycle({
    root, modelsDir, skipSemantic: true,
    gateRunner: () => ({evaluation: {intentAccuracy: 1}, battery: {passed: 88, total: 88}})
  });
  assert.equal(good.outcome, 'activated');
  assert.ok(good.versionId);
  assert.equal(good.steps.aliasesMined, 1, 'التصحيح يُنتج مرشحاً معلّقاً');

  const bad = Retrain.runCycle({
    root, modelsDir, skipSemantic: true,
    gateRunner: () => ({evaluation: {intentAccuracy: 0.5}, battery: {passed: 70, total: 88}})
  });
  assert.equal(bad.outcome, 'rolled-back');
  assert.ok(bad.snapshotRestored, 'النسخة السريعة أُعيدت');
  fs.rmSync(root, {recursive: true, force: true});
});
