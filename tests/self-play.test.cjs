'use strict';

/*
 * اختبارات حلقة البيانات التركيبية (P4 — §2.3 Self-play):
 * التوليد بالقوالب، بوابة Recall@5، منع التلوّث، التصنيف للمكونات
 * الأربعة بإسناد كامل، ومنع التكرار (بصمة مستقرة)، وE2E على الفهرس الحقيقي.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const SelfPlay = require('../desktop/cyber/core/self-training/self-play.cjs');
const Validator = require('../desktop/cyber/core/training/dataset-validator.cjs');

/* فهرس وهمي: أداتان في فئة واحدة + مفهوم + مقطع مرجعي */
function fakeIndex() {
  const docs = [
    {
      id: 'tool:alpha', type: 'tool', title: 'Alpha',
      text: 'Alpha أداة مسح منافذ وشبكات. تدعم الفحص المتقدم للخدمات.',
      metadata: {toolId: 'alpha', name: 'Alpha', category: 'مسح'}
    },
    {
      id: 'tool:beta', type: 'tool', title: 'Beta',
      text: 'Beta أداة مسح منافذ. تكتشف الخدمات المفتوحة عبر الشبكة.',
      metadata: {toolId: 'beta', name: 'Beta', category: 'مسح'}
    },
    {
      id: 'concept:gamma', type: 'concept', title: 'التشفير',
      text: 'التشفير حماية البيانات بتحويلها إلى صيغة غير مقروءة.',
      metadata: {conceptId: 'SEC-GAMMA-001', term: 'التشفير', domain: 'أمن البيانات'}
    },
    {
      id: 'ref:guide:c001', type: 'reference', title: 'دليل التحليل',
      text: 'يغطي دليل التحليل مراحل جمع الأدلة والتحليل.',
      metadata: {documentId: 'DOC-GUIDE', sectionTitle: 'مراحل التحليل', source: 'guide.md', page: 4}
    }
  ];
  return {totalDocs: docs.length, documents: docs.map((doc) => ({doc}))};
}

/* مُسترجع وهمي: يُرجع الأدوات والمفهوم فقط — المقطع المرجعي لن يظهر (اختبار الرفض) */
function fakeRetrieve() {
  return [{id: 'tool:alpha'}, {id: 'tool:beta'}, {id: 'concept:gamma'}];
}

function tmpDatasets() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'midad-selfplay-'));
}

/* ————— 1) القوالب ————— */
test('question templates cover tools, concepts, comparisons, and reference sources', () => {
  const index = fakeIndex();
  const [alpha, beta, gamma, guide] = index.documents.map((entry) => entry.doc);

  const toolCandidates = SelfPlay.generateCandidates(alpha, {
    siblings: [{type: 'tool', id: 'beta', label: 'Beta'}], perDocLimit: 3
  });
  assert.equal(toolCandidates.length, 3);
  assert.match(toolCandidates[0].question, /ما وظيفة Alpha/);
  assert.equal(toolCandidates[0].intent, 'tool_lookup');
  assert.match(toolCandidates[1].question, /متى يُستخدم Alpha/);
  assert.equal(toolCandidates[2].kind, 'compare');
  assert.equal(toolCandidates[2].intent, 'tool_compare');
  assert.match(toolCandidates[2].question, /ما الفرق بين Alpha وBeta/);
  assert.equal(toolCandidates[2].entities.length, 2);

  const conceptCandidates = SelfPlay.generateCandidates(gamma, {siblings: [], perDocLimit: 3});
  assert.match(conceptCandidates[0].question, /ما هو مفهوم التشفير/);
  assert.equal(conceptCandidates[0].intent, 'concept_definition');

  const refCandidates = SelfPlay.generateCandidates(guide, {perDocLimit: 3});
  assert.equal(refCandidates.length, 1);
  assert.equal(refCandidates[0].intent, 'source_question');
  assert.match(refCandidates[0].question, /مراحل التحليل/);

  // بلا أخت (sibling) ← لا سؤال مقارنة
  const soloTool = SelfPlay.generateCandidates(beta, {siblings: [], perDocLimit: 3});
  assert.ok(soloTool.every((candidate) => candidate.kind !== 'compare'));
});

/* ————— 2) بوابة Recall@5 ————— */
test('recall gate accepts only questions retrieving their source chunk', () => {
  assert.ok(SelfPlay.recallGate('ما وظيفة Alpha؟', 'tool:alpha', fakeRetrieve));
  assert.ok(!SelfPlay.recallGate('ماذا يذكر الدليل عن المراحل؟', 'ref:guide:c001', fakeRetrieve));
  assert.ok(!SelfPlay.recallGate('سؤال', 'tool:ghost', fakeRetrieve));
});

/* ————— 3) الحلقة الكاملة بفهرس وهمي ————— */
test('self-play loop routes grounded rows and blocks contamination and duplicates', async () => {
  const datasets = tmpDatasets();
  const report = await SelfPlay.runSelfPlay({
    datasetsDir: datasets,
    index: fakeIndex(),
    retrieve: fakeRetrieve,
    evalQuestions: ['ما وظيفة Alpha؟'], // سؤال تقييم — يجب منعه
    perDocLimit: 3,
    maxQuestions: 40
  });

  // التوليد: 3(alpha) + 3(beta) + 2(gamma) + 1(guide) = 9
  assert.equal(report.generated, 9);
  assert.equal(report.rejected.contamination, 1, 'سؤال التقييم ممنوع');
  assert.equal(report.rejected.recall, 1, 'المقطع المرجعي لم يُسترجع ← مرفوض');
  assert.equal(report.accepted, 7);
  assert.equal(report.routed.intents, 7);
  assert.equal(report.routed.answers, 7);
  assert.equal(report.routed.retrieval, 7);
  assert.equal(report.routed.relations, 2, 'سؤالا مقارنة (alpha↔beta)');

  // كل الملفات المكتوبة تجتاز المدقق — بلا صف مكسور
  const reports = Validator.validateDatasetDir(datasets);
  for (const fileReport of reports) {
    if (fileReport.type === 'missing') continue;
    assert.deepEqual(fileReport.errors, [], 'أخطاء في ' + fileReport.file + ': ' + JSON.stringify(fileReport.errors));
  }

  // كل إجابة مسندة: اقتباسها حرفياً من نص المصدر
  const answers = fs.readFileSync(path.join(datasets, 'answers', 'answer_examples.jsonl'), 'utf8')
    .split('\n').filter(Boolean).map((line) => JSON.parse(line));
  const texts = {
    'tool:alpha': 'Alpha أداة مسح منافذ وشبكات. تدعم الفحص المتقدم للخدمات.',
    'tool:beta': 'Beta أداة مسح منافذ. تكتشف الخدمات المفتوحة عبر الشبكة.',
    'concept:gamma': 'التشفير حماية البيانات بتحويلها إلى صيغة غير مقروءة.'
  };
  for (const row of answers) {
    assert.ok(texts[row.evidence.document_id].includes(row.evidence.quote), 'الاقتباس يجب أن يرد في نص المصدر');
  }

  // الجولة الثانية: كل شيء مكرر ← صفر صفوف جديدة (بصمات مستقرة)
  const second = await SelfPlay.runSelfPlay({
    datasetsDir: datasets,
    index: fakeIndex(),
    retrieve: fakeRetrieve,
    evalQuestions: ['ما وظيفة Alpha؟'],
    perDocLimit: 3,
    maxQuestions: 40
  });
  assert.equal(second.accepted, 0);
  assert.ok(second.rejected.duplicate >= 7);
  assert.equal(second.routed.intents, 0);
  fs.rmSync(datasets, {recursive: true, force: true});
});

/* ————— 4) التوليد النموذجي والامتناع الاستخراجي ————— */
test('llm question hook feeds the same gates and unsupported questions are dropped', async () => {
  const datasets = tmpDatasets();
  const report = await SelfPlay.runSelfPlay({
    datasetsDir: datasets,
    index: fakeIndex(),
    retrieve: fakeRetrieve,
    perDocLimit: 3,
    maxQuestions: 40,
    llm: {
      question: async (chunkText) => {
        assert.ok(chunkText && chunkText.length > 0, 'النموذج يُشغَّل على نص المقطع فقط');
        return 'ما هو لون السماء في المقطع؟'; // لا تطابق مع أي نص مصدر
      }
    }
  });
  assert.ok(report.rejected.noEvidence >= 4, 'أسئلة بلا سند استخراجي تُرفض (4 وثائق بنص)');
  assert.equal(report.routed.answers, report.routed.intents, 'لا إجابة بلا نية والعكس');
  fs.rmSync(datasets, {recursive: true, force: true});
});

test('llm generated questions pass when grounded in the chunk', async () => {
  const datasets = tmpDatasets();
  let counter = 0;
  const report = await SelfPlay.runSelfPlay({
    datasetsDir: datasets,
    index: fakeIndex(),
    retrieve: fakeRetrieve,
    perDocLimit: 0, // القوالب محدودة تماماً — المرشح الوحيد من النموذج
    maxQuestions: 40,
    llm: {
      question: async (chunkText) => {
        if (chunkText.startsWith('Alpha')) return 'ما الذي تدعمه Alpha في الفحص؟'; // مسنَد لنص alpha
        counter += 1;
        return 'ما هو لون السماء رقم ' + counter + '؟'; // مميز لكل مقطع وبلا أي سند
      }
    }
  });
  assert.ok(report.accepted >= 1, 'سؤال النموذج المسند يمر بنفس البوابات');
  assert.ok(report.rejected.noEvidence >= 1, 'الأسئلة غير المسندة تُرفض');
  assert.equal(report.accepted, 1, 'سؤال واحد مسنَد فقط');
  fs.rmSync(datasets, {recursive: true, force: true});
});

/* ————— 5) E2E على الفهرس الحقيقي ————— */
test('self-play runs on the real corpus with the real hybrid retriever', async () => {
  const datasets = tmpDatasets();
  const report = await SelfPlay.runSelfPlay({
    datasetsDir: datasets,
    modelsDir: path.resolve(__dirname, '..', 'models'),
    maxQuestions: 8,
    perDocLimit: 1
  });
  assert.ok(report.generated >= 4, 'توليد من الفهرس الحقيقي');
  assert.ok(report.accepted >= 1, 'البوابة تقبل أسئلة قابلة للاسترجاع على الفهرس الحقيقي');
  assert.equal(report.rejected.contamination, 0, 'بلا أسئلة تقييم مطابقة في العينة');
  assert.ok(report.routed.intents === report.accepted);
  assert.ok(report.routed.answers === report.accepted);
  assert.ok(report.routed.retrieval === report.accepted);

  const reports = Validator.validateDatasetDir(datasets);
  for (const fileReport of reports) {
    if (fileReport.type === 'missing') continue;
    assert.deepEqual(fileReport.errors, [], 'أخطاء في ' + fileReport.file);
  }
  fs.rmSync(datasets, {recursive: true, force: true});
});
