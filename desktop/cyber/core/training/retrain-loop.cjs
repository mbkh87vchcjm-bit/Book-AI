'use strict';

/*
 * دورة التدريب الذاتي المجدولة (P2) — تجمع خيوط حلقة التفاعل وتُشغّلها
 * خلف بوابة التقييم (صفر تراجع). تُشغَّل أسبوعياً أو عند حدّ معين من
 * الإشارات، وكلها محلياً بلا أي اتصال.
 *
 * خطوات الدورة (الخطة 2.2):
 *  1. اشتقاق أزواج الملاءمة من التغذية الراجعة ← datasets/retrieval/
 *  2. منجم المرادفات: مرشحون بحالة pending فقط (التأكيد البشري شرط)
 *  3. إعادة ترجيح أوزان BM25F وفق الملاءمة (بحث شبكي على وزن العنوان)
 *  4. أزواج النيات الجديدة (مع منع التلوّث بأسئلة التقييم) ← إعادة تدريب NB
 *  5. تدريب تدريجي للـSkip-gram (دورات إضافية على المفردات الجديدة)
 *  6. بوابة التقييم: تفعيل + تسجيل في السجل، أو تراجع + أرشفة السبب
 *
 * الأمان: قبل أي تدريب تُؤخذ نسخة سريعة في السجل (snapshot)، وعند
 * رفض البوابة تُستعاد فوراً — «بقاء النموذج الحالي كما هو» مضمون.
 */

const fs = require('node:fs');
const path = require('node:path');

const Feedback = require('../self-training/feedback-collector.cjs');
const AliasMiner = require('../self-training/alias-miner.cjs');
const EvalGate = require('../self-training/eval-gate.cjs');
const ModelRegistry = require('../self-training/model-registry.cjs');
const Semantic = require('../native-engine/semantic-search.cjs');
const Tokenizer = require('../native-engine/tokenizer.cjs');
const Normalizer = require('../native-engine/text-normalizer.cjs');
const {trainIntentModel} = require('./train-intents.cjs');
const {trainSemanticModel} = require('./train-semantic.cjs');

function defaultRoot() {
  return path.resolve(__dirname, '..', '..', '..', '..');
}

/* ——— منع التلوّث: أي سؤال يطابق سؤال تقييم يُستبعد من التدريب ——— */
function loadEvalQuestionSet(root) {
  const set = new Set();
  for (const name of ['evaluation_questions.jsonl', 'tool_question_suite.jsonl']) {
    try {
      const file = path.join(root, 'datasets', 'evaluation', name);
      for (const line of fs.readFileSync(file, 'utf8').split('\n').filter(Boolean)) {
        const row = JSON.parse(line);
        const text = row.question || row.text || '';
        if (text) set.add(Normalizer.normalize(text));
      }
    } catch (_) { /* ملف غير موجود */ }
  }
  return set;
}

function isEvalQuestion(question, evalSet) {
  return evalSet.has(Normalizer.normalize(question));
}

/* ——— اشتقاق أزواج النيات من الإشارات ——— */
function deriveIntentPairs(events, evalSet) {
  const pairs = [];
  for (const event of events) {
    const docId = event.documentId || event.expectedId;
    if (!docId) continue;
    let intent = null;
    let entityType = null;
    if (/^tool:|^tool-/.test(docId) || (event.expectedId && !/^concept:|^SEC-|^AI-/.test(event.expectedId))) {
      intent = 'tool_lookup'; entityType = 'tool';
    } else {
      intent = 'concept_definition'; entityType = 'concept';
    }
    if (/^concept:/.test(docId)) { intent = 'concept_definition'; entityType = 'concept'; }
    if (isEvalQuestion(event.question, evalSet)) continue; // منع التلوّث
    pairs.push({
      text: event.question,
      language: Normalizer.detectLanguage(event.question),
      intent,
      entities: [{type: entityType, id: docId.replace(/^(tool:|concept:)/, '')}]
    });
  }
  return pairs;
}

function appendIntentPairs(pairs, root) {
  const file = path.join(root, 'datasets', 'intents', 'intent_examples.jsonl');
  const existing = new Set();
  try {
    for (const line of fs.readFileSync(file, 'utf8').split('\n').filter(Boolean)) {
      const row = JSON.parse(line);
      existing.add(Normalizer.normalize(row.text || '') + '||' + row.intent);
    }
  } catch (_) { /* ملف جديد */ }
  let appended = 0;
  let nextId = existing.size + 1;
  const lines = [];
  for (const pair of pairs) {
    const key = Normalizer.normalize(pair.text) + '||' + pair.intent;
    if (existing.has(key)) continue;
    existing.add(key);
    lines.push(JSON.stringify(Object.assign({id: 'qf' + String(nextId).padStart(3, '0'), language: null}, pair)));
    nextId += 1;
    appended += 1;
  }
  if (lines.length) {
    fs.mkdirSync(path.dirname(file), {recursive: true});
    fs.appendFileSync(file, lines.join('\n') + '\n', 'utf8');
  }
  return appended;
}

/* ——— الخطوة 3: إعادة ترجيح أوزان BM25F وفق أزواج الملاءمة ——— */
function readRelevanceRows(root) {
  try {
    const file = path.join(root, 'datasets', 'retrieval', 'retrieval_relevance.jsonl');
    return fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));
  } catch (_) {
    return [];
  }
}

function optimizeFieldWeights(options) {
  const settings = options || {};
  const root = settings.root || defaultRoot();
  const modelsDir = settings.modelsDir || path.join(root, 'models');
  const rows = readRelevanceRows(root).filter((row) => Number(row.relevance) >= 2 && row.question && row.document_id);
  const byQuestion = new Map();
  for (const row of rows) {
    if (!byQuestion.has(row.question)) byQuestion.set(row.question, new Set());
    byQuestion.get(row.question).add(row.document_id);
  }
  const groups = Array.from(byQuestion.entries());
  if (groups.length < (settings.minPairs || 8)) {
    return {optimized: false, reason: 'أزواج ملاءمة غير كافية (' + groups.length + '/' + (settings.minPairs || 8) + ')'};
  }
  const index = settings.index || Semantic.buildIndex({modelsDir});
  const candidates = settings.candidates || [1, 1.6, 2.4, 3.2];
  const evaluate = (titleWeight) => {
    index.bm25fFields = {title: {weight: titleWeight, b: 0.4}, body: {weight: 1, b: 0.75}};
    let reciprocal = 0;
    for (const [question, targets] of groups) {
      const queryState = {text: question, focus: Tokenizer.significantTokens(question)};
      const results = Semantic.search(queryState, index, {limit: 20, semanticModel: null});
      const rank = results.findIndex((result) => targets.has(result.id));
      if (rank >= 0) reciprocal += 1 / (rank + 1);
    }
    return reciprocal / groups.length;
  };
  let best = {titleWeight: 2.4, mrr: evaluate(2.4)};
  for (const titleWeight of candidates) {
    const mrr = evaluate(titleWeight);
    if (mrr > best.mrr + 1e-9) best = {titleWeight, mrr};
  }
  const current = (index.bm25fFields && index.bm25fFields.title && index.bm25fFields.title.weight) || 2.4;
  const currentMrr = evaluate(current);
  if (best.mrr <= currentMrr + 1e-9) {
    return {optimized: false, reason: 'لا تحسن على الأوزان الحالية', best, currentMrr};
  }
  const payload = {
    optimizedAt: new Date().toISOString(),
    pairs: groups.length,
    mrr: Math.round(best.mrr * 1000) / 1000,
    previousMrr: Math.round(currentMrr * 1000) / 1000,
    fields: {
      title: {weight: best.titleWeight, b: 0.4},
      body: {weight: 1, b: 0.75}
    }
  };
  fs.mkdirSync(modelsDir, {recursive: true});
  fs.writeFileSync(path.join(modelsDir, 'retrieval-weights.v1.json'), JSON.stringify(payload, null, 2), 'utf8');
  return {optimized: true, payload};
}

/* ——— الدورة الكاملة ——— */
function runCycle(options) {
  const settings = options || {};
  const root = settings.root || defaultRoot();
  const modelsDir = settings.modelsDir || path.join(root, 'models');
  const report = {startedAt: new Date().toISOString(), steps: {}, outcome: null};

  // 1) أزواج الملاءمة
  const events = Feedback.readEvents({dataRoot: root});
  const relevancePairs = Feedback.deriveRelevancePairs(events);
  report.steps.relevanceAppended = Feedback.appendRelevancePairs(relevancePairs, {dataRoot: root});

  // 2) مرشحات المرادفات (pending — التأكيد البشري لاحق)
  report.steps.aliasesMined = AliasMiner.mine(events.filter((event) => event.type === 'correction'), {dataRoot: root}).length;

  if (settings.dryRun) {
    report.outcome = 'dry-run';
    return report;
  }

  // 3) إعادة ترجيح أوزان BM25F
  report.steps.weights = optimizeFieldWeights({root, modelsDir, index: settings.index});

  // نسخة سريعة قبل أي تدريب — ضمان «بقاء النموذج الحالي» عند الرفض
  const snapshot = ModelRegistry.register({
    modelsDir, id: 'snapshot-' + Date.now(), status: 'snapshot',
    note: 'نسخة ما قبل دورة التدريب الذاتي', metrics: null, datasetSources: []
  });

  // 4) أزواج النيات + إعادة تدريب Naive Bayes
  const evalSet = loadEvalQuestionSet(root);
  const intentPairs = deriveIntentPairs(events, evalSet);
  report.steps.intentRowsAppended = appendIntentPairs(intentPairs, root);
  if (report.steps.intentRowsAppended > 0) {
    const trained = trainIntentModel(path.join(root, 'datasets', 'intents', 'intent_examples.jsonl'), modelsDir);
    report.steps.intentTrained = {ok: trained && trained.ok, rows: trained && trained.rows};
  }

  // 5) تدريب تدريجي للـSkip-gram (دورات إضافية على الجديد) — قابل للتخطي في الاختبارات
  const extraSentences = relevancePairs.map((pair) => pair.question);
  if (extraSentences.length && !settings.skipSemantic) {
    const semantic = trainSemanticModel({modelsDir, extraSentences, epochs: 7});
    report.steps.semanticTrained = {ok: semantic.ok, vocabularySize: semantic.vocabularySize};
  }

  // 6) بوابة التقييم — صفر تراجع (runner قابل للحقن للاختبارات)
  const gate = EvalGate.runGate({root, runner: settings.gateRunner});
  report.gate = {passed: gate.passed, regressions: gate.regressions, measured: gate.measured};
  if (gate.passed) {
    const version = ModelRegistry.register({
      modelsDir,
      metrics: gate.measured,
      datasetSources: ['datasets/intents/intent_examples.jsonl', 'datasets/retrieval/retrieval_relevance.jsonl', 'datasets/aliases/aliases.confirmed.json'],
      note: settings.note || 'دورة تدريب ذاتي'
    });
    ModelRegistry.activate(version.id, {modelsDir});
    report.outcome = 'activated';
    report.versionId = version.id;
  } else {
    EvalGate.archiveRejection(gate, {root, note: settings.note || 'دورة تدريب ذاتي'});
    ModelRegistry.activate(snapshot.id, {modelsDir}); // استعادة فورية للنموذج السابق
    report.outcome = 'rolled-back';
    report.snapshotRestored = snapshot.id;
  }
  report.finishedAt = new Date().toISOString();
  return report;
}

module.exports = {runCycle, optimizeFieldWeights, deriveIntentPairs, loadEvalQuestionSet, isEvalQuestion, readRelevanceRows};

if (require.main === module) {
  const dryRun = process.argv.includes('--dry-run');
  const report = runCycle({dryRun});
  console.log(JSON.stringify(report, null, 2));
}
