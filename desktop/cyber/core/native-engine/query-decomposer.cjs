'use strict';

/*
 * مُفكِّك الاستعلام (P3 — آلية التأمل 1) — تفكيك رمزي بقواعد عربية.
 *
 * سؤال مركّب ← أسئلة فرعية مرتبطة ← استرجاع لكل خطوة ← دمج عبر
 * شبكة المعرفة. التفكيك رمزي بالكامل (Lite) والتوليد الاختياري لاحقاً
 * يصوغ فقط ولا يقرّر. الخرج يوجّه حلقة البحث (3 تكرارات كحد أقصى).
 */

const Normalizer = require('./text-normalizer.cjs');

const MAX_SUB_QUERIES = 5;

/* أدوات الفصل بين أجزاء السؤال المركّب */
const CLAUSE_SPLIT = /\s*(?:،|,|ثم|وبعدها|بعد ذلك|أخيراً|اخيرا|ثانياً|ثانيا|ثالثاً|ثالثا|أولاً|اولا|كذلك|أيضاً|ايضا|بالإضافة إلى ذلك)\s*/;

/* أنماط المقارنة */
const COMPARE_PATTERNS = [
  /ما\s+(?:الفرق|الفروق|الفرق\s+الجوهري)\s+بين\s+(.+?)\s+(?:و|أو)\s+(.+?)(?:\?|$)/,
  /قارن\s+بين\s+(.+?)\s+(?:و|أو)\s+(.+?)(?:\?|$)/,
  /(?:الفرق|مقارنة)\s+(.+?)\s+(?:مع|عن|و)\s+(.+?)(?:\?|$)/
];

/* أنماط التسلسل (خطوات) */
const SEQUENCE_HINTS = /خطوات|مراحل|تسلسل|كيف\s+أبدأ|كيف\s+أقوم|كيف\s+أفعل|طريقة\s+التنفيذ/;

function decompose(question, context) {
  const settings = context || {};
  const raw = String(question == null ? '' : question).trim();
  const normalized = Normalizer.normalize(raw);
  const entities = settings.entities || {tools: [], concepts: []};
  const named = [
    ...((entities.tools || []).map((tool) => ({type: 'tool', id: tool.id, name: tool.surface || tool.name || tool.id}))),
    ...((entities.concepts || []).map((concept) => ({type: 'concept', id: concept.id, name: concept.surface || concept.name || concept.id})))
  ];

  // 1) المقارنة: كيانان مسمّيان أو نمط «الفرق بين»
  for (const pattern of COMPARE_PATTERNS) {
    const match = raw.match(pattern);
    if (match || (named.length >= 2 && /قارن|الفرق|أفضل|افضل|مقابل/.test(normalized))) {
      const pair = named.slice(0, 2);
      if (pair.length >= 2) {
        return {
          kind: 'compare',
          main: raw,
          subQueries: [
            {id: 'sq1', text: 'ما هي ' + pair[0].name + '؟', target: pair[0], dependsOn: null},
            {id: 'sq2', text: 'ما هي ' + pair[1].name + '؟', target: pair[1], dependsOn: null},
            {id: 'sq3', text: 'ما الفرق بين ' + pair[0].name + ' و' + pair[1].name + '؟', target: null, dependsOn: ['sq1', 'sq2'], role: 'synthesis'}
          ],
          maxIterations: 3
        };
      }
    }
  }

  // 2) التسلسل: نمط خطوات أو أجزاء مفصولة بروابط ترتيبية
  const clauses = raw.split(CLAUSE_SPLIT).map((part) => part.trim().replace(/[؟?]$/, '')).filter((part) => part.length >= 8);
  if (clauses.length >= 2 && clauses.length <= MAX_SUB_QUERIES && SEQUENCE_HINTS.test(normalized)) {
    return {
      kind: 'sequence',
      main: raw,
      subQueries: clauses.map((clause, index) => ({
        id: 'sq' + (index + 1),
        text: clause + '؟',
        target: named[index] || null,
        dependsOn: index > 0 ? ['sq' + index] : null
      })),
      maxIterations: 3
    };
  }
  // سؤال «خطوات/مراحل» أحادي العبارة ← خطوتان: المتطلبات ثم التنفيذ
  if (SEQUENCE_HINTS.test(normalized)) {
    const topic = raw.replace(/[؟?]$/, '').trim();
    return {
      kind: 'sequence',
      main: raw,
      subQueries: [
        {id: 'sq1', text: 'ما هي مراحل ' + topic + '؟', target: named[0] || null, dependsOn: null},
        {id: 'sq2', text: 'ما الترتيب والتبعيات المطلوبة في ' + topic + '؟', target: named[0] || null, dependsOn: ['sq1']}
      ],
      maxIterations: 3
    };
  }

  // 3) أجزاء متعددة: أكثر من علامة استفهام أو ربط استفساري
  const questionMarks = (raw.match(/[؟?]/g) || []).length;
  if (questionMarks >= 2 && clauses.length >= 2) {
    return {
      kind: 'multi',
      main: raw,
      subQueries: clauses.slice(0, MAX_SUB_QUERIES).map((clause, index) => ({
        id: 'sq' + (index + 1),
        text: clause + '؟',
        target: named[index] || null,
        dependsOn: null
      })),
      maxIterations: 3
    };
  }

  // 4) سؤال بسيط — خطوة واحدة بلا عبء إضافي
  return {
    kind: 'simple',
    main: raw,
    subQueries: [{id: 'sq1', text: raw, target: named[0] || null, dependsOn: null}],
    maxIterations: 3
  };
}

/** هل يستحق هذا السؤال مسار التفكير العميق (أكثر من خطوة)؟ */
function isComplex(decomposition) {
  return decomposition.subQueries.length > 1 || decomposition.kind === 'research';
}

module.exports = {decompose, isComplex, MAX_SUB_QUERIES};
