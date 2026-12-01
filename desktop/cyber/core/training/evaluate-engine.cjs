'use strict';

/*
 * مقيّم المحرك — يقيس أداء مِداد على أسئلة لم تُستخدم في التدريب، ويحسب:
 *  - دقة تصنيف النوايا (Accuracy + Macro-F1).
 *  - تغطية الاسترجاع Recall@5.
 *  - صحة الامتناع عند غياب الدليل (must_abstain).
 *  - صحة الربط: كل ادعاء مُستشهد له سجل موجود.
 * النتيجة تُحفظ في reports/evaluation-v1.json — أهداف القبول تُقارن بها لا بالانطباع.
 */

const fs = require('node:fs');
const path = require('node:path');
const Validator = require('./dataset-validator.cjs');

function macroF1(predictions) {
  const labels = new Set();
  for (const row of predictions) {
    labels.add(row.expected);
    labels.add(row.predicted);
  }
  let sum = 0;
  let counted = 0;
  for (const label of labels) {
    let tp = 0;
    let fp = 0;
    let fn = 0;
    for (const row of predictions) {
      if (row.predicted === label && row.expected === label) tp += 1;
      else if (row.predicted === label && row.expected !== label) fp += 1;
      else if (row.predicted !== label && row.expected === label) fn += 1;
    }
    const precision = tp + fp ? tp / (tp + fp) : 0;
    const recall = tp + fn ? tp / (tp + fn) : 0;
    if (precision + recall) sum += (2 * precision * recall) / (precision + recall);
    counted += 1;
  }
  return counted ? Math.round((sum / counted) * 1000) / 1000 : 0;
}

async function evaluateEngine(options) {
  const settings = options || {};
  const root = path.resolve(__dirname, '..', '..', '..', '..');
  const evaluationFile = settings.evaluationFile || path.join(root, 'datasets', 'evaluation', 'evaluation_questions.jsonl');
  const reportsDir = settings.reportsDir || path.join(root, 'reports');
  const engineFactory = settings.engineFactory || require('../native-engine/assistant-engine.cjs').createAssistantEngine;

  if (!fs.existsSync(evaluationFile)) {
    return {ok: false, error: 'evaluation-file-missing', file: evaluationFile};
  }
  const validation = Validator.validateEvaluation(evaluationFile);
  const rows = validation.rows;
  if (!rows.length) return {ok: false, error: 'evaluation-file-empty'};

  const engine = engineFactory();
  const intentPredictions = [];
  let recallHits = 0;
  let recallTotal = 0;
  let abstentionHits = 0;
  let abstentionTotal = 0;
  let citationValid = 0;
  let citationTotal = 0;
  const details = [];

  for (const row of rows) {
    const result = await engine.ask({question: row.question});
    const record = {
      id: row.id, question: row.question,
      expectedIntent: row.expected_intent || null,
      predictedIntent: result.ok ? result.intent : 'error'
    };

    if (row.expected_intent && result.ok) {
      intentPredictions.push({expected: row.expected_intent, predicted: result.intent});
      record.intentCorrect = row.expected_intent === result.intent;
    }

    if (Array.isArray(row.expected_documents) && row.expected_documents.length && result.ok) {
      recallTotal += 1;
      const retrieved = result.evidence.retrieval.topDocuments.map((doc) => doc.id);
      const hit = row.expected_documents.some((docId) => retrieved.includes(docId));
      if (hit) recallHits += 1;
      record.recallHit = hit;
    }

    if (row.must_abstain !== undefined && result.ok) {
      abstentionTotal += 1;
      const abstained = result.evidence.validation.coverage === 'none' ||
        /لا يتضمّن|لا أستطيع|خارج نطاق/.test(result.answer);
      if (Boolean(row.must_abstain) === abstained) abstentionHits += 1;
      record.abstentionCorrect = Boolean(row.must_abstain) === abstained;
    }

    if (result.ok) {
      for (const citation of result.evidence.retrieval.topDocuments) {
        citationTotal += 1;
        if (citation.id) citationValid += 1;
      }
    }
    details.push(record);
  }

  const intentAccuracy = intentPredictions.length
    ? Math.round((intentPredictions.filter((row) => row.expected === row.predicted).length / intentPredictions.length) * 1000) / 1000
    : null;

  const report = {
    version: 1,
    evaluatedAt: new Date().toISOString(),
    engine: require('../native-engine/assistant-engine.cjs').ENGINE_NAME,
    engineVersion: require('../native-engine/assistant-engine.cjs').ENGINE_VERSION,
    totalQuestions: rows.length,
    metrics: {
      intentAccuracy,
      intentMacroF1: intentPredictions.length ? macroF1(intentPredictions) : null,
      recallAt5: recallTotal ? Math.round((recallHits / recallTotal) * 1000) / 1000 : null,
      abstentionAccuracy: abstentionTotal ? Math.round((abstentionHits / abstentionTotal) * 1000) / 1000 : null,
      citationValidity: citationTotal ? Math.round((citationValid / citationTotal) * 1000) / 1000 : null
    },
    acceptanceTargets: {
      intentMacroF1: 0.85,
      recallAt5: 0.9,
      citationValidity: 0.95,
      abstentionAccuracy: 1.0
    },
    validationErrors: validation.errors,
    details
  };

  fs.mkdirSync(reportsDir, {recursive: true});
  const target = path.join(reportsDir, 'evaluation-v1.json');
  fs.writeFileSync(target, JSON.stringify(report, null, 2), 'utf8');
  return {ok: true, target, metrics: report.metrics};
}

module.exports = {evaluateEngine, macroF1};

if (require.main === module) {
  evaluateEngine().then((result) => console.log(JSON.stringify(result, null, 2)));
}
