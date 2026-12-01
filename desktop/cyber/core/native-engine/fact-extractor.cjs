'use strict';

/*
 * مستخرج الحقائق — يحوّل السجلات المسترجعة إلى حقائق موثّقة يمكن البناء عليها:
 *  - حقائق بنيوية من سجلات الأدوات (الغرض، المدخلات، المخرجات، العمل المحلي...).
 *  - حقائق بنيوية من مفاهيم الأمن (التعريف، التمييز، المثال، التناقضات).
 *  - علاقات لغوية من الجمل العربية والإنجليزية (يحلل/يكتشف/يحمي...).
 * كل حقيقة تحمل دليها: معرّف الوثيقة ومصدرها وحقلها، فلا تظهر معلومة بلا سند.
 */

const Normalizer = require('./text-normalizer.cjs');

const RELATION_PATTERNS = Object.freeze([
  {predicate: 'analyzes', ar: [/(?:يحلل|يفحص|يمسح)\s+([^\s]+)\s+([^\.,؛]+)/], en: [/\b([A-Za-z0-9 +._-]{2,30})\s+(?:analyzes|scans|reviews)\s+([^\.,;]+)/i]},
  {predicate: 'detects', ar: [/(?:يكتشف|يكشف)\s+([^\s]+)\s+([^\.,؛]+)/], en: [/\b([A-Za-z0-9 +._-]{2,30})\s+(?:detects|discovers|finds)\s+([^\.,;]+)/i]},
  {predicate: 'protects', ar: [/(?:يحمي|يؤمّن|يؤمن)\s+([^\s]+)\s+([^\.,؛]+)/], en: [/\b([A-Za-z0-9 +._-]{2,30})\s+(?:protects|secures|hardens)\s+([^\.,;]+)/i]},
  {predicate: 'uses', ar: [/(?:يستخدم|يعتمد على)\s+([^\s]+)\s+([^\.,؛]+)/], en: [/\b([A-Za-z0-9 +._-]{2,30})\s+(?:uses|relies on|requires)\s+([^\.,;]+)/i]},
  {predicate: 'produces', ar: [/(?:ينتج|يُنتج|يخرج)\s+([^\s]+)\s+([^\.,؛]+)/], en: [/\b([A-Za-z0-9 +._-]{2,30})\s+(?:produces|generates|emits)\s+([^\.,;]+)/i]},
  {predicate: 'supports', ar: [/(?:يدعم|يقبل|يعمل مع)\s+([^\s]+)\s+([^\.,؛]+)/], en: [/\b([A-Za-z0-9 +._-]{2,30})\s+(?:supports|handles|accepts)\s+([^\.,;]+)/i]}
]);

let factCounter = 0;
function nextFactId() {
  factCounter += 1;
  return 'f' + String(factCounter).padStart(3, '0');
}

function makeFact(subject, predicate, object, claim, evidence) {
  return {
    id: nextFactId(),
    subject: typeof subject === 'string' ? {id: subject, name: subject} : subject,
    predicate,
    object: typeof object === 'string' ? {id: object, name: object} : object,
    claim,
    evidence
  };
}

/**
 * استخراج الحقائق البنيوية من وثيقة مسترجعة (أداة أو مفهوم).
 */
function extractFromDocument(doc) {
  const facts = [];
  const meta = doc.metadata || {};
  const evidence = {
    documentId: doc.id,
    title: doc.title,
    source: meta.documentation || meta.source || 'سجل مِداد المحلي',
    field: null
  };

  if (doc.type === 'tool') {
    const subject = {id: meta.toolId, name: meta.name, type: 'tool'};
    const add = (predicate, object, claim, field) => {
      if (!object || (Array.isArray(object) && !object.length)) return;
      facts.push(makeFact(subject, predicate, typeof object === 'string' ? {id: object, name: object} : {id: Array.isArray(object) ? object.join('|') : object, name: Array.isArray(object) ? object.join('، ') : object}, claim, {...evidence, field}));
    };
    add('has_summary', meta.summary, meta.summary, 'summary');
    add('has_purpose', meta.purpose, meta.purpose, 'purpose');
    add('accepts_input', meta.inputs, 'المدخلات: ' + (meta.inputs || []).join('، '), 'inputs');
    add('produces_output', meta.outputs, 'المخرجات: ' + (meta.outputs || []).join('، '), 'outputs');
    add('offline_status', meta.offline, meta.offline, 'offline');
    add('network_requirement', meta.network, meta.network, 'network');
    add('risk_note', meta.risk, meta.risk, 'risk');
    add('limits_note', meta.limits, meta.limits, 'limits');
    if (meta.documentation) {
      facts.push(makeFact(subject, 'has_documentation', {id: meta.documentation, name: meta.documentation}, 'التوثيق الرسمي: ' + meta.documentation, {...evidence, field: 'documentation', source: meta.documentation}));
    }
  } else if (doc.type === 'concept') {
    const subject = {id: meta.conceptId, name: meta.term, type: 'concept'};
    const add = (predicate, object, claim, field) => {
      if (!object || (Array.isArray(object) && !object.length)) return;
      facts.push(makeFact(subject, predicate, {id: String(object), name: Array.isArray(object) ? object.join('، ') : String(object)}, claim, {...evidence, field}));
    };
    add('defines', meta.definition, meta.definition, 'definition');
    add('distinguished_from', meta.distinction, meta.distinction, 'distinction');
    add('example_is', meta.example, meta.example, 'example');
    for (const contrast of meta.contrastsWith || []) {
      facts.push(makeFact(subject, 'contrasts_with', {id: contrast, name: contrast}, 'يتنافى مع المفهوم ' + contrast, {...evidence, field: 'contrastsWith'}));
    }
    for (const ref of meta.references || []) {
      facts.push(makeFact(subject, 'cited_by', {id: ref.id || ref.title, name: (ref.title || '') + ' (' + (ref.version || '') + ')'}, 'مرجع: ' + (ref.title || ''), {...evidence, field: 'sources', source: ref.id || ref.title}));
    }
  } else if (doc.type === 'reference') {
    facts.push(makeFact(
      {id: meta.documentId || doc.id, name: doc.title, type: 'reference'},
      'states', {id: doc.id, name: doc.snippet || doc.title},
      Normalizer.splitSentences(doc.text)[0] || doc.title,
      {documentId: meta.documentId || doc.id, title: doc.title, source: meta.source || doc.title, field: 'chunk', page: meta.page || null}
    ));
  }
  return facts;
}

/**
 * استخراج علاقات لغوية من جملة (عربية أو إنجليزية).
 * يُرجع: [{subject, predicate, object}] — كيانات مجرّدة، ويربطها لاحقاً محلّل الكيانات.
 */
function extractRelationsFromSentence(sentence) {
  const relations = [];
  const text = String(sentence == null ? '' : sentence);
  for (const pattern of RELATION_PATTERNS) {
    for (const regex of pattern.ar) {
      const match = text.match(regex);
      if (match) {
        relations.push({subject: match[1].trim(), predicate: pattern.predicate, object: match[2].trim(), language: 'ar'});
      }
    }
    for (const regex of pattern.en) {
      const match = text.match(regex);
      if (match) {
        relations.push({subject: match[1].trim(), predicate: pattern.predicate, object: match[2].trim(), language: 'en'});
      }
    }
  }
  return relations;
}

/**
 * استخراج كل الحقائق من حزمة وثائق مسترجعة.
 * يُدخل: [docs] (مخرجات البحث) + استعلام (اختياري للعلاقات)
 * يُخرج: {facts, relations}
 */
function extract(documents, question) {
  const facts = [];
  const relations = [];
  for (const doc of documents || []) {
    facts.push(...extractFromDocument(doc));
  }
  if (question) {
    for (const sentence of Normalizer.splitSentences(question)) {
      relations.push(...extractRelationsFromSentence(sentence));
    }
    // علاقات من الجمل الأولى للوثائق (أهم جملة في كل وثيقة)
    for (const doc of (documents || []).slice(0, 4)) {
      const first = Normalizer.splitSentences(doc.snippet || doc.text || '')[0];
      if (first) {
        for (const relation of extractRelationsFromSentence(first)) {
          relations.push({...relation, evidence: {documentId: doc.id, title: doc.title}});
        }
      }
    }
  }
  return {facts, relations};
}

module.exports = {extract, extractFromDocument, extractRelationsFromSentence, RELATION_PATTERNS};
