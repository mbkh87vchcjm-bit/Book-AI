'use strict';

/*
 * مدقّق مجموعات البيانات — يفحص ملفات التدريب قبل اعتمادها:
 * البنية (JSONL/CSV)، والحقول المطلوبة، وقيم التصنيفات، وترقيم الأدلة.
 * يمنع دخول بيانات مكسورة أو مكررة إلى خط التدريب.
 */

const fs = require('node:fs');
const path = require('node:path');
const IntentClassifier = require('../native-engine/intent-classifier.cjs');

const INTENT_VALUES = new Set(IntentClassifier.INTENTS);
const RELEVANCE_VALUES = new Set(['0', '1', '2', '3']);

function readJsonl(filePath) {
  const rows = [];
  const errors = [];
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  lines.forEach((line, index) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      rows.push(JSON.parse(trimmed));
    } catch (_) {
      errors.push({line: index + 1, error: 'invalid-json'});
    }
  });
  return {rows, errors};
}

/** تحقق من ملف أمثلة النوايا. */
function validateIntents(filePath) {
  const {rows, errors} = readJsonl(filePath);
  const seenIds = new Set();
  rows.forEach((row, index) => {
    const line = index + 1;
    if (!row.id || typeof row.id !== 'string') errors.push({line, error: 'missing-id'});
    else if (seenIds.has(row.id)) errors.push({line, error: 'duplicate-id', id: row.id});
    else seenIds.add(row.id);
    if (!row.text || typeof row.text !== 'string' || row.text.length > 4000) errors.push({line, error: 'invalid-text'});
    if (!['ar', 'en', 'mixed'].includes(row.language)) errors.push({line, error: 'invalid-language'});
    if (!INTENT_VALUES.has(row.intent)) errors.push({line, error: 'unknown-intent', intent: row.intent});
    if (row.entities !== undefined && !Array.isArray(row.entities)) errors.push({line, error: 'entities-not-array'});
    for (const entity of row.entities || []) {
      if (!entity.type || !entity.id) errors.push({line, error: 'entity-missing-fields'});
    }
  });
  return {file: path.basename(filePath), type: 'intents', total: rows.length, errors, rows};
}

/** تحقق من ملف أمثلة الإجابة (إجابات استخراجية مسندة — P4). */
function validateAnswers(filePath) {
  const {rows, errors} = readJsonl(filePath);
  const seenIds = new Set();
  rows.forEach((row, index) => {
    const line = index + 1;
    if (!row.id || typeof row.id !== 'string') errors.push({line, error: 'missing-id'});
    else if (seenIds.has(row.id)) errors.push({line, error: 'duplicate-id', id: row.id});
    else seenIds.add(row.id);
    if (!row.question || typeof row.question !== 'string') errors.push({line, error: 'missing-question'});
    if (!row.answer || typeof row.answer !== 'string') errors.push({line, error: 'missing-answer'});
    if (!['ar', 'en', 'mixed'].includes(row.language)) errors.push({line, error: 'invalid-language'});
    if (!row.evidence || !row.evidence.document_id) errors.push({line, error: 'evidence-missing-document'});
    // الضمانة: كل إجابة تحمل اقتباساً مسنداً — بلا اقتباس لا صف
    if (!row.evidence || !row.evidence.quote) errors.push({line, error: 'evidence-missing-quote'});
  });
  return {file: path.basename(filePath), type: 'answers', total: rows.length, errors, rows};
}

/** تحقق من ملف مجموعات الاسترجاع. */
function validateRetrieval(filePath) {
  const {rows, errors} = readJsonl(filePath);
  rows.forEach((row, index) => {
    const line = index + 1;
    if (!row.id || !row.question || !row.document_id) errors.push({line, error: 'missing-required-field'});
    if (row.relevance !== undefined && !RELEVANCE_VALUES.has(String(row.relevance))) {
      errors.push({line, error: 'invalid-relevance', relevance: row.relevance});
    }
    if (row.relevance !== undefined && String(row.relevance) === '3' && !row.supporting_quote) {
      errors.push({line, error: 'direct-relevance-needs-quote'});
    }
  });
  return {file: path.basename(filePath), type: 'retrieval', total: rows.length, errors, rows};
}

/** تحقق من ملف العلاقات. */
function validateRelations(filePath) {
  const {rows, errors} = readJsonl(filePath);
  rows.forEach((row, index) => {
    const line = index + 1;
    if (!row.id || !row.text || !row.subject || !row.predicate || !row.object) {
      errors.push({line, error: 'missing-required-field'});
    }
    if (row.evidence && !row.evidence.document_id) errors.push({line, error: 'evidence-missing-document'});
  });
  return {file: path.basename(filePath), type: 'relations', total: rows.length, errors, rows};
}

/** تحقق من ملف أسئلة التقييم (معزول عن التدريب). */
function validateEvaluation(filePath) {
  const {rows, errors} = readJsonl(filePath);
  rows.forEach((row, index) => {
    const line = index + 1;
    if (!row.id || !row.question) errors.push({line, error: 'missing-required-field'});
    if (row.expected_intent && !INTENT_VALUES.has(row.expected_intent)) errors.push({line, error: 'unknown-intent'});
    if (row.expected_documents && !Array.isArray(row.expected_documents)) errors.push({line, error: 'expected-documents-not-array'});
  });
  return {file: path.basename(filePath), type: 'evaluation', total: rows.length, errors, rows};
}

/** تحقق من ملف المرادفات CSV. */
function validateAliases(filePath) {
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/).filter((line) => line.trim());
  const errors = [];
  if (!lines.length || !lines[0].startsWith('canonical_term')) {
    errors.push({line: 1, error: 'missing-header'});
  }
  const seen = new Set();
  lines.slice(1).forEach((line, index) => {
    const parts = line.split(',').map((part) => part.trim());
    if (parts.length < 3 || !parts[0] || !parts[1] || !parts[2]) {
      errors.push({line: index + 2, error: 'invalid-row'});
      return;
    }
    const key = parts[1].toLowerCase();
    if (seen.has(key)) errors.push({line: index + 2, error: 'duplicate-alias'});
    seen.add(key);
  });
  return {file: path.basename(filePath), type: 'aliases', total: Math.max(0, lines.length - 1), errors};
}

/** تحقق من مجموعة ملفات مجلد البيانات. */
function validateDatasetDir(datasetsDir) {
  const reports = [];
  const checkers = [
    ['intents/intent_examples.jsonl', validateIntents],
    ['retrieval/retrieval_relevance.jsonl', validateRetrieval],
    ['relations/relation_examples.jsonl', validateRelations],
    ['answers/answer_examples.jsonl', validateAnswers],
    ['evaluation/evaluation_questions.jsonl', validateEvaluation],
    ['aliases/aliases.csv', validateAliases]
  ];
  for (const [relative, checker] of checkers) {
    const target = path.join(datasetsDir, relative);
    if (!fs.existsSync(target)) {
      reports.push({file: relative, type: 'missing', total: 0, errors: []});
      continue;
    }
    reports.push(checker(target));
  }
  return reports;
}

module.exports = {
  validateIntents, validateRetrieval, validateRelations, validateAnswers,
  validateEvaluation, validateAliases, validateDatasetDir, readJsonl
};
