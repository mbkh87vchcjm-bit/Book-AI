'use strict';

/*
 * جامع التغذية الراجعة (P2 — حلقة التفاعل 2.2) — محلي بالكامل، بلا بيانات شخصية.
 *
 * أربع إشارات كما في الخطة:
 *  - explicit   : تقييم صريح للإجابة (مفيد/غير مفيد) ← زوج (استعلام، مستند، وزن صريح)
 *  - implicit   : فتح مستند من الأدلة أو نسخ اقتباس منه ← وزن ضمني (أقل)
 *  - correction : المستخدم يربط سؤالاً بأداة/مفهوم مختلف ← alias-miner (بشرط التأكيد)
 *  - abstention : امتناع متكرر عن موضوع ← «فجوة معرفية» تُقترح كمرجع يرفعه
 *
 * الخصوصية قاعدة صارمة: كل نص يمر على مُزيل البيانات الشخصية (بريد،
 * أرقام طويلة، روابط اعتماد) قبل أي كتابة على القرص.
 */

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const EVENT_TYPES = Object.freeze(['explicit', 'implicit', 'correction', 'abstention']);
const IMPLICIT_ACTIONS = Object.freeze(['open_document', 'copy_quote', 'follow_citation']);

function defaultDataRoot() {
  return path.resolve(__dirname, '..', '..', '..', '..');
}

function feedbackDir(dataRoot) {
  return path.join(dataRoot || defaultDataRoot(), 'datasets', 'feedback');
}

/* إزالة البيانات الشخصية: بريد، أرقام طويلة (هواتف/سجلات)، روابط باعتماد */
function scrub(text) {
  return String(text == null ? '' : text)
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[redacted-email]')
    .replace(/https?:\/\/[^\s]*:[^\s@]+@/g, '[redacted-cred-url]')
    .replace(/\b\d{7,}\b/g, '[redacted-number]');
}

function hashSession(sessionId) {
  if (!sessionId) return null;
  return crypto.createHash('sha1').update('midad-session:' + String(sessionId)).digest('hex').slice(0, 16);
}

function readEvents(options) {
  const settings = options || {};
  const file = path.join(feedbackDir(settings.dataRoot), 'feedback.jsonl');
  try {
    return fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));
  } catch (_) {
    return [];
  }
}

/**
 * تسجيل حدث تغذية راجعة واحد.
 * الحدث: {type, question, documentId?, rating?|action?, expectedId?, surface?, sessionId?, createdAt?}
 * يُرجع الحدث كما خُزِّن (بعد التزميل) أو يرمي عند تشوّه المدخلات.
 */
function record(event, options) {
  const settings = options || {};
  const input = event || {};
  const type = String(input.type || '');
  if (!EVENT_TYPES.includes(type)) {
    throw new Error('نوع حدث غير مدعوم: ' + type + ' (المدعوم: ' + EVENT_TYPES.join(', ') + ')');
  }
  const question = scrub(input.question);
  if (!question) throw new Error('الحدث بلا سؤال');
  if (type === 'explicit' && !['good', 'bad'].includes(input.rating)) {
    throw new Error('التقييم الصريح يتطلب rating = good أو bad');
  }
  if (type === 'implicit' && !IMPLICIT_ACTIONS.includes(input.action)) {
    throw new Error('الحدث الضمني يتطلب action من: ' + IMPLICIT_ACTIONS.join(', '));
  }
  if (type === 'correction' && !input.expectedId) {
    throw new Error('التصحيح يتطلب expectedId (الأداة/المفهوم المقصود)');
  }
  const stored = {
    type,
    question,
    documentId: input.documentId ? scrub(input.documentId) : null,
    expectedId: input.expectedId ? scrub(input.expectedId) : null,
    surface: input.surface ? scrub(input.surface) : null,
    quote: input.quote ? scrub(input.quote).slice(0, 300) : null,
    rating: type === 'explicit' ? input.rating : null,
    action: type === 'implicit' ? input.action : null,
    sessionHash: hashSession(input.sessionId),
    createdAt: input.createdAt || new Date().toISOString()
  };
  const dir = feedbackDir(settings.dataRoot);
  fs.mkdirSync(dir, {recursive: true});
  fs.appendFileSync(path.join(dir, 'feedback.jsonl'), JSON.stringify(stored) + '\n', 'utf8');
  return stored;
}

/**
 * اشتقاق أزواج الملاءمة (استعلام ← مستند ← وزن) كما في جدول 2.2 —
 * ضمن قيود المدقّق (relevance ∈ {0,1,2,3} والدرجة 3 تتطلب اقتباساً):
 *  - صريح good + اقتباس ← 3 ؛ صريح good بلا اقتباس ← 2 ؛ صريح bad ← 0
 *  - ضمني نسخ اقتباس ← 2 (مع الاقتباس) ؛ ضمني فتح مستند ← 1
 * يُرجع صفوفاً بصيغة datasets/retrieval/retrieval_relevance.jsonl.
 */
function deriveRelevancePairs(events) {
  const pairs = [];
  const languageOf = (text) => require('../native-engine/text-normalizer.cjs').detectLanguage(String(text || ''));
  for (const event of events) {
    if (!event.documentId) continue;
    let relevance = null;
    let source = null;
    let quote = event.quote || null;
    if (event.type === 'explicit') {
      if (event.rating === 'good') {
        relevance = quote ? 3 : 2;
        source = 'feedback-explicit';
      } else {
        relevance = 0;
        source = 'feedback-explicit';
      }
    } else if (event.type === 'implicit') {
      if (event.action === 'copy_quote' && quote) {
        relevance = 2;
        source = 'feedback-implicit';
      } else if (event.action === 'copy_quote') {
        relevance = 1;
        source = 'feedback-implicit';
      } else {
        relevance = 1;
        source = 'feedback-implicit';
      }
    }
    if (relevance === null) continue;
    pairs.push({
      question: event.question,
      document_id: event.documentId,
      chunk_id: event.documentId,
      page: null,
      relevance,
      language: languageOf(event.question),
      supporting_quote: quote,
      source
    });
  }
  return pairs;
}

/** كتابة أزواج الملاءمة إلى مجموعة بيانات المكوّن (append مع منع التكرار). */
function appendRelevancePairs(pairs, options) {
  const settings = options || {};
  const file = path.join(settings.dataRoot || defaultDataRoot(), 'datasets', 'retrieval', 'retrieval_relevance.jsonl');
  const existing = new Set();
  try {
    for (const line of fs.readFileSync(file, 'utf8').split('\n').filter(Boolean)) {
      const row = JSON.parse(line);
      existing.add(row.question + '||' + row.document_id);
    }
  } catch (_) { /* ملف جديد */ }
  let appended = 0;
  let nextId = existing.size + 1;
  const lines = [];
  for (const pair of pairs) {
    const key = pair.question + '||' + pair.document_id;
    if (existing.has(key)) continue;
    existing.add(key);
    lines.push(JSON.stringify(Object.assign({id: 'rf' + String(nextId).padStart(3, '0')}, pair)));
    nextId += 1;
    appended += 1;
  }
  if (lines.length) {
    fs.mkdirSync(path.dirname(file), {recursive: true});
    fs.appendFileSync(file, lines.join('\n') + '\n', 'utf8');
  }
  return appended;
}

/**
 * اشتقاق الفجوات المعرفية: امتناعان فأكثر عن «نفس الموضوع» (جذر كلمة
 * محورية مشترك) يفتحان فجوة تُقترح على المستخدم كمرجع يرفعه.
 */
function deriveGaps(events) {
  const byTopic = new Map();
  for (const event of events) {
    if (event.type !== 'abstention') continue;
    const words = String(event.question).split(/\s+/).filter((w) => w.length >= 4).map((w) => w.slice(0, 5));
    for (const word of words.slice(0, 6)) {
      if (!byTopic.has(word)) byTopic.set(word, []);
      byTopic.get(word).push(event.question);
    }
  }
  const gaps = [];
  for (const [topic, questions] of byTopic) {
    const unique = Array.from(new Set(questions));
    if (unique.length >= 2) {
      gaps.push({topic, occurrences: unique.length, sampleQuestions: unique.slice(0, 3),
        suggestion: 'ارفع مرجعاً يغطي هذا الموضوع ليتحول الامتناع إلى إجابة مسندة.'});
    }
  }
  gaps.sort((a, b) => b.occurrences - a.occurrences);
  return gaps;
}

function writeGaps(gaps, options) {
  const settings = options || {};
  const file = path.join(feedbackDir(settings.dataRoot), 'knowledge-gaps.jsonl');
  fs.mkdirSync(path.dirname(file), {recursive: true});
  fs.writeFileSync(file, gaps.map((gap) => JSON.stringify(gap)).join('\n') + (gaps.length ? '\n' : ''), 'utf8');
  return file;
}

module.exports = {record, readEvents, deriveRelevancePairs, appendRelevancePairs, deriveGaps, writeGaps, scrub, hashSession, feedbackDir, EVENT_TYPES, IMPLICIT_ACTIONS};
