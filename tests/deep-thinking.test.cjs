'use strict';

/*
 * اختبارات التفكير العميق (P3) — كل آلية تأمل على حدة، ثم التكامل
 * عبر محرك مِداد بوضع deep، ثم ضمانة الانحدار الصفرية: الوضع الافتراضي
 * (lite) لم يتغيّر إطلاقاً. الضمانات 3.3 مُختبَرة هنا:
 * الاستدلال مقيّد بالأدلة، غير المسند يُحذف، التباين ← امتناع،
 * التناقضات تُصرَّح بها لا تُحسم تعسفاً.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const QueryDecomposer = require('../desktop/cyber/core/native-engine/query-decomposer.cjs');
const EvidenceValidator = require('../desktop/cyber/core/native-engine/evidence-validator.cjs');
const Reasoner = require('../desktop/cyber/core/native-engine/reasoner.cjs');
const SelfConsistency = require('../desktop/cyber/core/native-engine/self-consistency.cjs');
const Reflection = require('../desktop/cyber/core/native-engine/reflection.cjs');
const LlmProvider = require('../desktop/cyber/core/native-engine/llm-provider.cjs');
const Engine = require('../desktop/cyber/core/native-engine/assistant-engine.cjs');

const DOCS = [
  {id: 'tool:nmap', title: 'Nmap', text: 'Nmap أداة مسح منافذ وشبكات. تعمل عبر الشبكة لاستكشاف المضيفين والخدمات. تدعم السكريبتات للفحص المتقدم.', metadata: {page: 3}},
  {id: 'tool:gitleaks', title: 'Gitleaks', text: 'Gitleaks أداة فحص أسرار داخل المستودعات. تحلل تاريخ Git بحثاً عن مفاتيح وكلمات مرور. تعمل دون إنترنت على المستودع المحلي.', metadata: {page: 7}}
];

/* ————— 1) التفكيك الرمزي ————— */
test('query decomposer splits comparison and sequence questions', () => {
  const comparison = QueryDecomposer.decompose('ما الفرق بين nmap و gitleaks؟', {
    entities: {tools: [{id: 'nmap', name: 'Nmap'}, {id: 'gitleaks', name: 'Gitleaks'}], concepts: []}
  });
  assert.equal(comparison.kind, 'compare');
  assert.ok(comparison.subQueries.length >= 2);
  assert.ok(QueryDecomposer.isComplex(comparison));

  const sequence = QueryDecomposer.decompose('ما هي خطوات تحليل البرمجيات الخبيثة؟');
  assert.equal(sequence.kind, 'sequence');
  assert.ok(sequence.subQueries.length >= 2);

  const simple = QueryDecomposer.decompose('ما هو مفهوم التشفير؟');
  assert.equal(simple.kind, 'simple');
  assert.ok(simple.subQueries.length >= 1);
  assert.ok(!QueryDecomposer.isComplex(simple));
});

/* ————— 2) تصنيف سند الادعاء ————— */
test('classify claim support grades direct, derived, and unverified', () => {
  const evidence = DOCS[0].text;
  assert.equal(EvidenceValidator.classifyClaimSupport('Nmap أداة مسح منافذ وشبكات', [evidence]).support_type, 'direct');
  assert.equal(EvidenceValidator.classifyClaimSupport('شيفرة غير موجودة إطلاقاً في الأدلة هنا', [evidence]).support_type, 'unverified');
  const derived = EvidenceValidator.classifyClaimSupport('Nmap أداة مسح منافذ', [evidence]);
  assert.ok(derived.support_type === 'direct' || derived.support_type === 'derived');
});

/* ————— 3) المُستدلّ: استدلال مقيّد بالأدلة ————— */
test('reasoner builds extractive claims only from evidence and declares gaps', () => {
  const result = Reasoner.reason({
    subQueries: [
      {id: 'q1', text: 'ما هي خصائص nmap؟', target: 'nmap'},
      {id: 'q2', text: 'ما هي خصائص أداة غير موجودة xyz؟', target: 'xyz'}
    ],
    retrieve: (text) => (text.includes('nmap') ? [DOCS[0]] : [])
  });
  assert.equal(result.steps.length, 2);
  // الخطوة ذات الدليل: ادعاءاتها استخراجية من نص الوثيقة حرفياً
  const answered = result.steps[0];
  assert.ok(answered.answered);
  for (const claim of answered.claims) {
    assert.ok(DOCS[0].text.includes(claim.quote), 'كل ادعاء يجب أن يكون اقتباساً من الدليل');
    assert.ok(claim.support_type === 'direct' || claim.support_type === 'derived');
    assert.equal(claim.document_id, 'tool:nmap');
  }
  // الخطوة بلا دليل: فجوة مُعلنة لا إجابة مُخترعة
  assert.ok(!result.steps[1].answered);
  assert.match(result.steps[1].gap, /ينقصني دليل عن/);
  assert.equal(result.steps[1].answer, null);
});

test('research loop stops at the iteration cap and converges with evidence', () => {
  const decomposition = QueryDecomposer.decompose('قارن بين nmap و gitleaks', {
    entities: {tools: [{id: 'nmap', name: 'Nmap'}, {id: 'gitleaks', name: 'Gitleaks'}], concepts: []}
  });
  let calls = 0;
  const loop = Reasoner.researchLoop({
    decomposition,
    retrieve: (text) => { calls += 1; return text.toLowerCase().includes('gitleaks') ? [DOCS[1]] : [DOCS[0]]; },
    maxIterations: 3
  });
  assert.ok(loop.iterations <= Reasoner.MAX_RESEARCH_ITERATIONS);
  assert.ok(loop.converged, 'أدلة كافية ← تقارب قبل سقف التكرارات');
  assert.equal(calls, loop.decomposition.subQueries.length, 'كل استعلام فرعي يُسترجع مرة واحدة فقط عند التقارب');
});

/* ————— 4) الاتساق الذاتي ————— */
test('self-consistency majority wins and split votes abstain', () => {
  const majority = SelfConsistency.vote([
    {conclusion: 'الجواب أ'}, {conclusion: 'الجواب أ'}, {conclusion: 'الجواب ب'}
  ]);
  assert.equal(majority.winner, 'الجواب أ');
  assert.ok(majority.consistent);
  assert.equal(majority.agreement, 0.67);

  const split = SelfConsistency.vote([
    {conclusion: 'أ'}, {conclusion: 'ب'}, {conclusion: 'ج'}
  ]);
  assert.ok(!split.consistent, 'بلا أغلبية ← التباين يُصرَّح به والامتناع محفوظ');

  const paths = SelfConsistency.runPaths(
    (variant) => ({conclusion: variant.order === 'reversed' ? 'ب' : 'أ'}),
    {paths: 3}
  );
  assert.equal(paths.length, 3);
  assert.ok(SelfConsistency.vote(paths).consistent, 'مساران أماميان ضد معكوس ← الأغلبية للأمامي');
});

/* ————— 5) التحقق الانعكاسي ————— */
test('reflection flags cross-document contradictions and keeps same-source claims', () => {
  const claims = [
    {claim: 'Gitleaks تعمل دون إنترنت على المستودع المحلي', document_id: 'doc:1', quote: 'Gitleaks تعمل دون إنترنت على المستودع المحلي'},
    {claim: 'Gitleaks يتطلب اتصالاً بالإنترنت دائماً', document_id: 'doc:2', quote: 'Gitleaks يتطلب اتصالاً بالإنترنت دائماً'}
  ];
  const contradictions = Reflection.detectContradictions(claims);
  assert.equal(contradictions.length, 1);
  assert.equal(contradictions[0].verdict, 'conflicting');
  assert.equal(contradictions[0].documents.length, 2);

  // ادعاءان من المصدر نفسه ← تطابق داخلي لا تناقض بين المصادر
  const sameSource = Reflection.detectContradictions([
    {claim: 'أ تعمل دون إنترنت', document_id: 'doc:1', quote: 'أ تعمل دون إنترنت'},
    {claim: 'أ يتطلب إنترنت', document_id: 'doc:1', quote: 'أ يتطلب إنترنت'}
  ]);
  assert.equal(sameSource.length, 0);

  const reflection = Reflection.reflect([{claims}]);
  assert.equal(reflection.contradictions.length, 1);
  assert.ok(reflection.keptClaims.every((claim) => claim.support_type === 'conflicting' || claim.support_type));
});

/* ————— 6) مزوّد النموذج التوليدي: تدهور رشيق ————— */
test('llm provider degrades gracefully without a bundled model', async () => {
  const emptyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'midad-llm-'));
  const provider = LlmProvider.createLlmProvider({modelDir: emptyDir});
  assert.equal(await provider.generate('أي نص'), '');
  assert.deepEqual(await provider.refine('سؤال', [{quote: 'دليل'}]), []);
  assert.equal(provider.status().ready, false);
  assert.ok(provider.status().error, 'غياب النموذج معلومة حالة لا استثناء');
  fs.rmSync(emptyDir, {recursive: true, force: true});
});

/* ————— 7) التكامل عبر المحرك (E2E) ————— */
test('deep mode answers comparison through multi-step grounded analysis', async () => {
  const engine = Engine.createAssistantEngine();
  const result = await engine.ask({question: 'قارن بين Semgrep وGitleaks', mode: 'deep'});
  assert.equal(result.ok, true);
  assert.equal(result.mode, 'deep');
  assert.equal(result.localOnly, true);
  const thinking = result.evidence.thinking;
  assert.ok(thinking, 'حقل التفكير العميق حاضر في وضع deep');
  assert.ok(['compare', 'multi', 'sequence', 'simple'].includes(thinking.decomposition.kind));
  assert.ok(thinking.steps.length >= 2, 'سؤال المقارنة يتفكك إلى خطوتين فأكثر');
  assert.ok(thinking.consistency.paths === 3);
  assert.ok(thinking.converged, 'الأدلة متاحة في الفهرس ← التقارب قبل سقف التكرارات');
  assert.ok(thinking.researchIterations === undefined || thinking.researchIterations <= 3);
  // كل خطوة مُجابة: جوابها اقتباس مسنَد (سند مباشر أو مشتق)
  for (const step of thinking.steps) {
    if (!step.answered) continue;
    assert.ok(step.claims >= 1);
    assert.ok(step.support.every((kind) => kind === 'direct' || kind === 'derived' || kind === 'conflicting'));
  }
  assert.ok(typeof result.answer === 'string' && result.answer.length > 0);
  assert.ok(result.validation.abstentionEnforced === false || result.validation.abstentionEnforced === true);
});

test('deep mode abstains self-consistently on empty-evidence questions', async () => {
  const engine = Engine.createAssistantEngine();
  const result = await engine.ask({question: 'قارن بين أداة وهمية zqxwv وأداة أخرى klmnb', mode: 'deep'});
  assert.equal(result.ok, true);
  assert.equal(result.mode, 'deep');
  // بلا أدلة: خطوات بلا إجابة ← الامتناع النهائي مفعّل (لا تخمين)
  assert.equal(result.validation.abstentionEnforced, true);
  assert.ok(result.evidence.thinking.gaps.length >= 1);
});

/* ————— 8) ضمانة الانحدار الصفرية ————— */
test('default lite mode is unchanged: no deep-thinking surface leaks', async () => {
  const engine = Engine.createAssistantEngine();
  const result = await engine.ask({question: 'قارن بين Semgrep وGitleaks'});
  assert.equal(result.ok, true);
  assert.notEqual(result.mode, 'deep');
  assert.equal(result.evidence.thinking, undefined, 'لا حقل تفكير عميق في المسار الافتراضي');
  assert.equal(result.evidence.retrieval.method, 'native-hybrid-bm25-tfidf-semantic');
  const status = await engine.status();
  assert.equal(status.thinking.lite, true);
  assert.equal(status.thinking.deep, true);
  assert.equal(status.thinking.generativeModel.ready, false, 'النموذج التوليدي اختياري وغير مُحمَّل افتراضياً');
});
