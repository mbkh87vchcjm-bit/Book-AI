'use strict';

/*
 * حلقة البيانات التركيبية (P4 — §2.3 Self-play): النموذج يولّد تدريبه بنفسه.
 *
 * المراحل الأربع (مضبوطة على نص الخطة):
 *  1) توليد الأسئلة: من كل مقطع مُدقَّق (أداة/مفهوم/مرجع) بقوالب صياغة
 *     عربية («ما وظيفة X؟»، «متى يُستخدم Y؟»، «ما الفرق بين X وZ؟»،
 *     «ماذا يقول المرجع عن …؟») + توليد نموذجي اختياري مقيد بنص المقطع.
 *  2) بوابة التحقق الاستخراجية: يُقبل السؤال فقط إذا أرجع المحرك الحالي
 *     المقطع الأصلي ضمن أعلى 5 (Recall@5 على نفسه) — فحص جودة ذاتي بلا بشر.
 *  3) التصنيف: نيات ← intent_examples؛ مقارنات ← relation_examples؛
 *     أمثلة إجابة (استخراجية مسندة) ← answer_examples؛ أوزان ← retrieval_relevance.
 *  4) منع التلوّث: أي سؤال يطابق (تطابقاً مطبَّعاً) سؤال تقييم/بطارية يُستبعد
 *     فوراً؛ ولا سؤال يُكتب مرتين (معرف ثابت بصمة sha1 للمحتوى).
 *
 * كل الصفوف المكتوبة تحمل إسناداً (وثيقة/صفحة/اقتباس) — لا صف بلا سند.
 */

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const Normalizer = require('../native-engine/text-normalizer.cjs');
const SemanticSearch = require('../native-engine/semantic-search.cjs');
const Reasoner = require('../native-engine/reasoner.cjs');
const Registry = require('../tool-registry.cjs');
const RetrainLoop = require('../training/retrain-loop.cjs');

function defaultRoot() {
  // self-training/ أربعة مستويات تحت جذر المستودع
  return path.resolve(__dirname, '..', '..', '..', '..');
}

/* ————— 1) قوالب التوليد ————— */

/** عنوان الكيان المسمّى في الوثيقة (أداة أو مفهوم). */
function entityOf(doc) {
  if (doc.type === 'tool') {
    return {type: 'tool', id: (doc.metadata && doc.metadata.toolId) || String(doc.id || '').replace(/^tool:/, ''), label: (doc.metadata && doc.metadata.name) || doc.title};
  }
  if (doc.type === 'concept') {
    return {type: 'concept', id: (doc.metadata && doc.metadata.conceptId) || String(doc.id || '').replace(/^concept:/, ''), label: (doc.metadata && doc.metadata.term) || doc.title};
  }
  return null;
}

/**
 * توليد المرشحين من وثيقة واحدة. siblings = وثائق من نفس الفئة/المجال
 * (لأزواج المقارنة). يُرجع [{question, intent, kind, entities, source, compareWith}]
 */
function generateCandidates(doc, options) {
  const settings = options || {};
  const candidates = [];
  const entity = entityOf(doc);

  if (entity) {
    const label = entity.label;
    const isTool = entity.type === 'tool';
    // القالب 1: التعريف/الوظيفة
    candidates.push({
      question: isTool ? 'ما وظيفة ' + label + '؟' : 'ما هو مفهوم ' + label + '؟',
      intent: isTool ? 'tool_lookup' : 'concept_definition',
      kind: 'simple',
      entities: [entity]
    });
    // القالب 2: الاستخدام
    candidates.push({
      question: 'متى يُستخدم ' + label + '؟',
      intent: isTool ? 'tool_lookup' : 'concept_definition',
      kind: 'simple',
      entities: [entity]
    });
    // القالب 3: المقارنة — بزوج من نفس النوع (أداة/أداة أو مفهوم/مفهوم)
    const sibling = (settings.siblings || [])[0];
    if (sibling && sibling.id !== entity.id) {
      candidates.push({
        question: 'ما الفرق بين ' + label + ' و' + sibling.label + '؟',
        intent: isTool ? 'tool_compare' : 'concept_compare',
        kind: 'compare',
        entities: [entity, sibling],
        compareWith: sibling
      });
    }
  }

  // قوالب المراجع: سؤال مصدر عن موضوع القسم/المقطع
  if (doc.type === 'reference') {
    const topic = (doc.metadata && doc.metadata.sectionTitle) || doc.title || '';
    if (topic) {
      candidates.push({
        question: 'ماذا يذكر ' + (doc.metadata && (doc.metadata.docName || doc.metadata.source) || doc.title) + ' عن ' + topic + '؟',
        intent: 'source_question',
        kind: 'simple',
        entities: []
      });
    }
  }

  // توليد نموذجي اختياري (Deep): مقيد بنص المقطع — «لا تضف أي معلومة»
  // يُضاف فوق سقف القوالب (الإضافة لا التنافس)
  const limited = candidates.slice(0, settings.perDocLimit === undefined ? 3 : Math.max(0, settings.perDocLimit));
  if (settings.llm && typeof settings.llm.question === 'function' && doc.text) {
    limited.push({
      question: null, // يُملأ لاحقاً بشكل غير متزامن
      intent: 'general_explain',
      kind: 'simple',
      entities: entity ? [entity] : [],
      llmChunk: doc.text
    });
  }
  return limited;
}

/* ————— 2) بوابة التحقق الاستخراجية (Recall@5) ————— */

/**
 * المُسترجِع الافتراضي: نفس ذراع الاسترجاع الهجين في المحرك (BM25F +
 * الدلالة + إشارات سجل الأدوات)، بلا تضمينات (اختيارية في المحرك أصلاً).
 */
function createDefaultRetrieve(modelsDir, index) {
  return function retrieve(question) {
    const hintToolIds = {};
    try {
      for (const hit of Registry.searchTools(question, 'all', 5).results || []) {
        if (hit.relevanceScore >= 15) hintToolIds[hit.id] = Math.round(Math.min(hit.relevanceScore, 40) / 2);
      }
    } catch (_) { /* الإشارات اختيارية */ }
    return SemanticSearch.search({text: question, entities: {tools: [], concepts: []}, intent: 'general_explain'}, index, {
      limit: 5,
      modelsDir,
      hintToolIds
    });
  };
}

/** يُقبل السؤال فقط إذا ظهر مقطعه الأصلي ضمن أعلى 5. */
function recallGate(question, sourceDocId, retrieve) {
  const hits = retrieve(question) || [];
  return hits.slice(0, 5).some((doc) => doc.id === sourceDocId);
}

/* ————— 3) التصنيف والكتابة ————— */

function stableId(prefix, question, docId) {
  const digest = crypto.createHash('sha1').update(Normalizer.normalize(question) + '|' + docId).digest('hex').slice(0, 10);
  return prefix + '-sp-' + digest;
}

/**
 * بناء صفوف المكوّنات الأربعة من مرشح مقبول + ادعاء استخراجي مسنَد.
 * كل صف يحمل sourceId للإسناد؛ الصف بلا ادعاء يُرفض (لا بيانات عارية).
 */
function buildRows(candidate, claim, doc) {
  const question = candidate.question;
  const language = Normalizer.detectLanguage(question);
  const page = (doc.metadata && doc.metadata.page) || null;
  const evidence = {document_id: doc.id, page, quote: claim.quote};
  const rows = {
    intents: [{
      id: stableId('i', question, doc.id),
      text: question,
      language,
      intent: candidate.intent,
      entities: candidate.entities.map((entity) => ({type: entity.type, id: entity.id}))
    }],
    answers: [{
      id: stableId('a', question, doc.id),
      question,
      answer: claim.claim,
      language,
      evidence
    }],
    retrieval: [{
      id: stableId('r', question, doc.id),
      question,
      language,
      document_id: doc.id,
      page,
      chunk_id: (doc.metadata && doc.metadata.chunkId) || doc.id,
      relevance: 3,
      supporting_quote: claim.quote,
      answerable: true
    }],
    relations: []
  };
  if (candidate.kind === 'compare' && candidate.compareWith) {
    rows.relations.push({
      id: stableId('rel', question, doc.id),
      text: 'تُقارن ' + candidate.entities[0].label + ' مع ' + candidate.compareWith.label + '.',
      language,
      subject: {id: candidate.entities[0].id, type: candidate.entities[0].type},
      predicate: 'compared_with',
      object: {id: candidate.compareWith.id, type: candidate.compareWith.type},
      evidence: {document_id: doc.id, page}
    });
  }
  return rows;
}

/* ————— أدوات الملفات ————— */

function readJsonlRows(filePath) {
  try {
    return fs.readFileSync(filePath, 'utf8').split(/\r?\n/).filter((line) => line.trim()).map((line) => JSON.parse(line));
  } catch (_) {
    return [];
  }
}

function appendJsonl(filePath, rows) {
  if (!rows.length) return 0;
  fs.mkdirSync(path.dirname(filePath), {recursive: true});
  fs.appendFileSync(filePath, rows.map((row) => JSON.stringify(row)).join('\n') + '\n', 'utf8');
  return rows.length;
}

/* ————— 4) الحلقة الكاملة ————— */

/**
 * تشغيل Self-play. الخيارات:
 *  root: جذر المستودع (datasets/ + مجموعات التقييم لمنع التلوّث)
 *  modelsDir: مجلد النماذج (بناء الفهرس)
 *  maxQuestions: سقف المرشحين (افتراضي 40)؛ perDocLimit: لكل وثيقة (افتراضي 2)
 *  llm: {question(chunkText)} اختياري؛ retrieve/index: للحقن في الاختبارات
 *  dryRun: تقرير بلا كتابة
 * يُرجع: {generated, accepted, rejected{recall, contamination, duplicate, noEvidence}, routed{intents, relations, answers, retrieval}}
 */
async function runSelfPlay(options) {
  const settings = options || {};
  const root = settings.root || defaultRoot();
  const datasetsDir = settings.datasetsDir || path.join(root, 'datasets');
  const modelsDir = settings.modelsDir || path.join(root, 'models');
  const maxQuestions = settings.maxQuestions || 40;
  const perDocLimit = settings.perDocLimit === undefined ? 3 : settings.perDocLimit;

  const index = settings.index || SemanticSearch.buildIndex({modelsDir});
  const retrieve = settings.retrieve || createDefaultRetrieve(modelsDir, index);

  // منع التلوّث: أسئلة التقييم والبطارية (تطابق مُطبَّع صارم)
  const evalSet = settings.evalQuestions
    ? new Set([...settings.evalQuestions].map((text) => Normalizer.normalize(text)))
    : RetrainLoop.loadEvalQuestionSet(root);

  // أسماء sibling للمقارنات: الأدوات حسب الفئة، المفاهيم حسب المجال
  const byCategory = new Map();
  const byDomain = new Map();
  for (const entry of index.documents) {
    const doc = entry.doc;
    const entity = entityOf(doc);
    if (!entity) continue;
    const bucket = entity.type === 'tool'
      ? (doc.metadata && doc.metadata.category) || 'عام'
      : (doc.metadata && doc.metadata.domain) || 'عام';
    const map = entity.type === 'tool' ? byCategory : byDomain;
    if (!map.has(bucket)) map.set(bucket, []);
    map.get(bucket).push({doc, entity});
  }
  const siblingsFor = (doc, entity) => {
    const map = entity.type === 'tool' ? byCategory : byDomain;
    const bucket = entity.type === 'tool'
      ? (doc.metadata && doc.metadata.category) || 'عام'
      : (doc.metadata && doc.metadata.domain) || 'عام';
    return (map.get(bucket) || []).map((item) => item.entity).filter((sibling) => sibling.id !== entity.id);
  };

  // حالات التكرار: معرفات ونصوص مكتوبة سابقاً في كل ملف وجهة
  const targets = {
    intents: path.join(datasetsDir, 'intents', 'intent_examples.jsonl'),
    answers: path.join(datasetsDir, 'answers', 'answer_examples.jsonl'),
    retrieval: path.join(datasetsDir, 'retrieval', 'retrieval_relevance.jsonl'),
    relations: path.join(datasetsDir, 'relations', 'relation_examples.jsonl')
  };
  const seenIds = new Set();
  const seenQuestions = new Set();
  for (const file of Object.values(targets)) {
    for (const row of readJsonlRows(file)) {
      if (row.id) seenIds.add(row.id);
      const text = row.text || row.question;
      if (text) seenQuestions.add(Normalizer.normalize(text));
    }
  }

  const report = {
    startedAt: new Date().toISOString(),
    generated: 0,
    accepted: 0,
    rejected: {recall: 0, contamination: 0, duplicate: 0, noEvidence: 0},
    routed: {intents: 0, relations: 0, answers: 0, retrieval: 0},
    acceptedSamples: []
  };
  const pending = {intents: [], answers: [], retrieval: [], relations: []};

  for (const entry of index.documents) {
    if (report.generated >= maxQuestions) break;
    const doc = entry.doc;
    const entity = entityOf(doc);
    const siblings = entity ? siblingsFor(doc, entity) : [];
    const candidates = generateCandidates(doc, {siblings, perDocLimit, llm: settings.llm});

    for (const candidate of candidates) {
      if (report.generated >= maxQuestions) break;
      // توليد نموذجي اختياري: يُصاغ هنا (غير متزامن) فوق نص المقطع فقط
      if (candidate.question === null && settings.llm) {
        try {
          candidate.question = await settings.llm.question(candidate.llmChunk);
        } catch (_) { candidate.question = null; }
        if (!candidate.question) continue;
      }
      report.generated += 1;
      const normalized = Normalizer.normalize(candidate.question);

      // 4) منع التلوّث + التكرار
      if (evalSet.has(normalized)) { report.rejected.contamination += 1; continue; }
      if (seenQuestions.has(normalized)) { report.rejected.duplicate += 1; continue; }

      // ادعاء استخراجي مسنَد من المقطع نفسه — شرط لكل صف
      const claims = Reasoner.extractClaims(candidate.question, [{
        id: doc.id,
        text: doc.text || '',
        metadata: doc.metadata || {}
      }]);
      if (!claims.length) { report.rejected.noEvidence += 1; continue; }

      // 2) بوابة Recall@5 على المقطع الأصلي
      if (!recallGate(candidate.question, doc.id, retrieve)) { report.rejected.recall += 1; continue; }

      const rows = buildRows(candidate, claims[0], doc);
      let anyNew = false;
      for (const [kind, list] of Object.entries(rows)) {
        for (const row of list) {
          if (seenIds.has(row.id)) continue;
          seenIds.add(row.id);
          pending[kind].push(row);
          anyNew = true;
        }
      }
      if (!anyNew) { report.rejected.duplicate += 1; continue; }
      seenQuestions.add(normalized);
      report.accepted += 1;
      if (report.acceptedSamples.length < 5) {
        report.acceptedSamples.push({question: candidate.question, intent: candidate.intent, document: doc.id});
      }
    }
  }

  // الكتابة (أو تقرير فقط)
  if (!settings.dryRun) {
    report.routed.intents = appendJsonl(targets.intents, pending.intents);
    report.routed.answers = appendJsonl(targets.answers, pending.answers);
    report.routed.retrieval = appendJsonl(targets.retrieval, pending.retrieval);
    report.routed.relations = appendJsonl(targets.relations, pending.relations);
    report.writtenFiles = Object.values(targets);
  } else {
    report.routed = {
      intents: pending.intents.length,
      relations: pending.relations.length,
      answers: pending.answers.length,
      retrieval: pending.retrieval.length
    };
  }
  report.finishedAt = new Date().toISOString();
  return report;
}

/* ————— الواجهة التنفيذية ————— */

async function main() {
  const args = process.argv.slice(2);
  const numArg = (flag, fallback) => {
    const index = args.indexOf(flag);
    return index >= 0 ? Number(args[index + 1]) : fallback;
  };
  const root = args.includes('--root') ? path.resolve(args[args.indexOf('--root') + 1]) : defaultRoot();
  const report = await runSelfPlay({
    root,
    maxQuestions: numArg('--max', 40),
    perDocLimit: numArg('--per-doc', 3),
    dryRun: args.includes('--dry-run')
  });
  console.log(JSON.stringify(report, null, 2));
}

if (require.main === module) {
  main().catch((error) => {
    console.error('فشل Self-play: ' + error.message);
    process.exitCode = 1;
  });
}

module.exports = {
  generateCandidates,
  recallGate,
  buildRows,
  runSelfPlay,
  createDefaultRetrieve,
  stableId,
  defaultRoot
};
