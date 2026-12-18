'use strict';

/*
 * محرك البحث الدلالي — استرجاع هجين محلي ثلاثي المصادر:
 *  1) BM25 لترتيب الفقرات حسب تكرار المصطلحات الموزون.
 *  2) TF-IDF بقياس جيب التشابه للتمثيل المتعدد المقادير.
 *  3) توسعة دلالية: قاموس مرادفات + نموذج متجهات مدرّب محلياً (Skip-gram) إن وُجد.
 * الفهرس يُبنى من سجل الأدوات وقاعدة المفاهيم، ويُدمج فهرس المراجع
 * المدرّب (models/knowledge-index.v1.json) عند توفره.
 */

const Normalizer = require('./text-normalizer.cjs');
const Tokenizer = require('./tokenizer.cjs');
const Registry = require('../tool-registry.cjs');
const Knowledge = require('../cyber-knowledge.js');
const fs = require('node:fs');
const path = require('node:path');

const BM25_K1 = 1.5;
const BM25_B = 0.75;
const SEMANTIC_THRESHOLD = 0.45;
// الحد الأدنى لتغطية مصطلحات الاستعلام: دونه يُعتبر السجل غير مطابق ويُستبعد
// (يضمن الامتناع عند عدم وجود مصطلح جوهري مشترك، بدل إرجاع سجل عشوائي).
const IDF_COVERAGE_THRESHOLD = 0.28;

// عائلات المرادفات الدلالية — تعمل ثنائية الاتجاه (عربي ↔ إنجليزي)
// وتُستخدم في توسيع الاستعلام ومطابقة التغطية، فـ«الكود» تجد «المصدر» و«code».
const SYNONYM_FAMILIES = Object.freeze([
  ['كود', 'الكود', 'شيفرة', 'الشيفرة', 'برمجي', 'برمجية', 'code', 'source', 'sourcecode', 'مصدر', 'المصدر'],
  ['تحليل', 'التحليل', 'تحاليل', 'تحلل', 'يحلل', 'analysis', 'analyze', 'review', 'audit', 'مراجعة'],
  ['فحص', 'الفحص', 'فحوص', 'تفحص', 'افحص', 'مسح', 'scan', 'scanning', 'scanner'],
  ['ثغرة', 'الثغرة', 'ثغرات', 'weakness', 'vulnerability', 'vulnerabilities', 'flaw'],
  ['امان', 'امن', 'الامن', 'security', 'secure', 'safety'],
  ['شبكة', 'الشبكة', 'شبكات', 'network', 'traffic'],
  ['منفذ', 'المنفذ', 'منافذ', 'ports', 'port'],
  ['اندرويد', 'هاتف', 'mobile', 'android', 'apk'],
  ['تطبيق', 'التطبيق', 'application', 'app'],
  ['ذاكرة', 'الذاكرة', 'memory', 'dump'],
  ['تبعيات', 'اعتماديات', 'حزم', 'dependency', 'dependencies', 'packages', 'sbom'],
  ['سجل', 'السجل', 'سجلات', 'logs', 'log', 'events'],
  ['ملف', 'الملف', 'ملفات', 'file', 'files', 'repository', 'مستودع'],
  ['جنائي', 'جنائية', 'forensics', 'forensic', 'تحقيق'],
  ['حاويات', 'containers', 'docker', 'kubernetes'],
  ['سحابة', 'cloud', 'aws', 'azure', 'gcp'],
  ['لاسلكي', 'واي', 'wifi', 'wireless'],
  ['كلمات', 'مرور', 'password', 'hash', 'credential', 'credentials'],
  ['تشفير', 'التشفير', 'encryption', 'encrypt', 'cipher'],
  ['تجزئة', 'التجزئة', 'hashing', 'digest'],
  ['مصادقة', 'المصادقة', 'authentication', 'authn', 'login', 'identity'],
  ['صلاحيات', 'الصلاحيات', 'تفويض', 'authorization', 'authz', 'access', 'permissions'],
  ['استطلاع', 'الاستطلاع', 'recon', 'osint', 'reconnaissance'],
  ['اسرار', 'الاسرار', 'أسرار', 'secrets', 'secret', 'keys', 'مفاتيح', 'مفتاح'],
  ['بصمة', 'fingerprint', 'digest'],
  ['استخبارات', 'threat', 'intelligence', 'ioc']
]);

// قاموس مسطح مشتق من العائلات (للتوافق وتوسيع سريع ثنائي الاتجاه)
// يُفهرس أيضاً تحت الجذور الصرفية (P1) حتى تلتقي «الشبكات» بـ«شبكة» و«network».
const BASE_SYNONYMS = Object.freeze((() => {
  const map = {};
  const add = (key, values) => {
    if (!key) return;
    if (!map[key]) map[key] = [];
    for (const value of values) {
      if (value && value !== key && !map[key].includes(value)) map[key].push(value);
    }
  };
  for (const family of SYNONYM_FAMILIES) {
    const forms = new Set();
    for (const member of family) {
      const normalized = Normalizer.normalize(member);
      if (!normalized) continue;
      forms.add(normalized);
      const stem = Tokenizer.stemArabic(normalized);
      if (stem) forms.add(stem);
    }
    for (const key of forms) add(key, Array.from(forms));
  }
  return map;
})());

function cosineSimilarity(a, b) {
  if (!a || !b || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (!normA || !normB) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * فهرس البحث: يُبنى مرة واحدة عند تشغيل المحرك.
 */
function buildIndex(options) {
  const settings = options || {};
  const documents = [];

  // أداة السجل غير المراجَع: لا نفهرس نصوص القوالب الجاهزة لأنها ضجيج استرجاع؛
  // يكفي الاسم والاسم البديل والتصنيف حتى لا تطابق «توثيق» القالبية كل سؤال.
  for (const tool of Registry.TOOLS) {
    const reviewed = tool.knowledgeStatus === 'reviewed-summary';
    const titleText = [
      tool.name, tool.id, (tool.aliases || []).join(' '),
      tool.categoryName, tool.categoryEnglish
    ].join(' ');
    const bodyText = reviewed
      ? [
          tool.summary, tool.purpose || '',
          (tool.inputs || []).join(' '), (tool.outputs || []).join(' '),
          tool.offline || '', tool.network || '', tool.risk || '', tool.limits || ''
        ].join(' ')
      : '';
    const text = (titleText + ' ' + bodyText).trim();
    documents.push({
      id: 'tool:' + tool.id,
      type: 'tool',
      title: tool.name,
      text,
      titleText,
      bodyText,
      metadata: {
        toolId: tool.id, name: tool.name, knowledgeStatus: tool.knowledgeStatus,
        documentation: tool.documentation, category: tool.categoryName,
        summary: tool.summary, purpose: tool.purpose, inputs: tool.inputs || [],
        outputs: tool.outputs || [], offline: tool.offline, network: tool.network,
        risk: tool.risk, limits: tool.limits
      }
    });
  }

  // ثانياً: مفاهيم الأمن السيبراني
  for (const concept of Knowledge.concepts) {
    const titleText = [
      concept.term, concept.ar, (concept.aliases || []).join(' ')
    ].join(' ');
    const bodyText = [
      concept.domain, concept.definition, concept.distinction, concept.example,
      // حقول التوسعة: تُفهرس لتحسين الاسترجاع ودعم إجابات أعمق
      (concept.types || []).map((t) => t.name + ' ' + t.note).join(' '),
      concept.mechanism, (concept.uses || []).join(' '),
      (concept.similarTerms || []).map((s) => s.term + ' ' + s.difference).join(' '),
      (concept.limits || []).join(' ')
    ].join(' ');
    const text = (titleText + ' ' + bodyText).trim();
    documents.push({
      id: 'concept:' + concept.id,
      type: 'concept',
      title: concept.term + ' — ' + concept.ar,
      text,
      titleText,
      bodyText,
      metadata: {
        conceptId: concept.id, term: concept.term, arabic: concept.ar,
        definition: concept.definition, distinction: concept.distinction,
        example: concept.example, domain: concept.domain,
        contrastsWith: concept.contrastsWith || [], related: concept.related || [],
        types: concept.types || [], mechanism: concept.mechanism || '',
        uses: concept.uses || [], similarTerms: concept.similarTerms || [],
        limits: concept.limits || [], sources: concept.sources || [],
        references: Knowledge.getReferences(concept)
      }
    });
  }

  // ثالثاً: فهرس المراجع المدرّب إن وُجد (قطع من ملفات الباحث)
  const externalIndex = settings.knowledgeIndex || loadKnowledgeIndex(settings.modelsDir);
  if (externalIndex && Array.isArray(externalIndex.documents)) {
    for (const doc of externalIndex.documents) {
      const titleText = [
        String(doc.title || 'مرجع'), String(doc.sectionTitle || ''), String(doc.docName || '')
      ].join(' ');
      documents.push({
        id: String(doc.id || ('ref:' + documents.length)),
        type: 'reference',
        title: String(doc.title || 'مرجع'),
        text: String(doc.text || ''),
        titleText,
        bodyText: String(doc.text || ''),
        metadata: {
          documentId: String(doc.documentId || doc.id || ''),
          page: doc.page || null, chunkId: doc.chunkId || null,
          source: doc.source || null,
          sourceId: doc.sourceId || null,
          relativePath: doc.relativePath || null,
          attachmentId: doc.attachmentId || null,
          docName: doc.docName || null, docVersion: doc.docVersion || null,
          category: doc.category || null, format: doc.format || null,
          sectionTitle: doc.sectionTitle || null, position: doc.position || null
        }
      });
    }
  }

  // احتساب إحصاءات BM25F و TF-IDF — مع إحصاءات حقلية (عنوان/متن) للترجيح
  const docFrequencies = new Map();
  const fieldLengths = {title: [], body: []};
  // أسماء الخصائص الحقلية: العنوان/المتن في الوثيقة عنوانان مختلفان عن حقل العرض title
  const FIELD_PROPS = {title: 'titleText', body: 'bodyText'};
  const tokenized = documents.map((doc) => {
    const tokens = indexTokens(doc.text);
    const counts = new Map();
    for (const token of tokens) counts.set(token, (counts.get(token) || 0) + 1);
    for (const token of counts.keys()) docFrequencies.set(token, (docFrequencies.get(token) || 0) + 1);
    const length = tokens.length;
    const fields = {};
    for (const fieldName of ['title', 'body']) {
      const fieldTokens = indexTokens(doc[FIELD_PROPS[fieldName]] || '');
      const fieldCounts = new Map();
      for (const token of fieldTokens) fieldCounts.set(token, (fieldCounts.get(token) || 0) + 1);
      fields[fieldName] = {tokens: fieldCounts, length: fieldTokens.length};
      fieldLengths[fieldName].push(fieldTokens.length);
    }
    return {doc, tokens: counts, length, fields};
  });
  const totalDocs = documents.length || 1;
  const averageLength = tokenized.reduce((sum, item) => sum + item.length, 0) / totalDocs || 1;
  const averageFieldLength = {
    title: (fieldLengths.title.reduce((sum, n) => sum + n, 0) / totalDocs) || 1,
    body: (fieldLengths.body.reduce((sum, n) => sum + n, 0) / totalDocs) || 1
  };
  const idf = new Map();
  for (const [token, df] of docFrequencies) {
    idf.set(token, Math.log(1 + (totalDocs - df + 0.5) / (df + 0.5)));
  }
  return {
    documents: tokenized, idf, totalDocs, averageLength, averageFieldLength, docFrequencies,
    // أوزان الحقول الفعّالة: المُعاد ترجيحها (P2) أو الافتراضية (P1)
    bm25fFields: settings.retrievalWeights || loadRetrievalWeights(settings.modelsDir) || BM25F_FIELDS
  };
}

function indexTokens(text) {
  const seen = [];
  for (const token of Tokenizer.tokenize(text)) {
    if (Tokenizer.isStopword(token.normalized)) continue;
    seen.push(token.normalized);
    if (token.script === 'ar') {
      const stem = Tokenizer.stemArabic(token.normalized);
      if (stem !== token.normalized) seen.push(stem);
    }
  }
  return seen;
}

function loadKnowledgeIndex(modelsDir) {
  const target = modelsDir
    ? path.join(modelsDir, 'knowledge-index.v1.json')
    : path.join(__dirname, '..', '..', '..', '..', 'models', 'knowledge-index.v1.json');
  try {
    return JSON.parse(fs.readFileSync(target, 'utf8'));
  } catch (_) {
    return null;
  }
}

/** تحميل نموذج المتجهات الدلالية المدرّب محلياً إن وُجد. */
function loadSemanticModel(modelsDir) {
  const target = modelsDir
    ? path.join(modelsDir, 'semantic-model.v1.json')
    : path.join(__dirname, '..', '..', '..', '..', 'models', 'semantic-model.v1.json');
  try {
    return JSON.parse(fs.readFileSync(target, 'utf8'));
  } catch (_) {
    return null;
  }
}

/**
 * توسيع الاستعلام بمترادفات + أقرب الكلمات من المتجهات المدرّبة.
 * extraSynonyms (اختياري): مرادفات مُؤكَّدة من alias-miner (P2) تُدمج مع القاموس.
 */
function expandQuery(tokens, semanticModel, extraSynonyms) {
  const expanded = new Map(); // كلمة ← وزن
  // مفاتيح المرادفات الإضافية تُطبَّع دائماً (مثل مفاتيح القاموس الأساسي)
  const extraFor = (key) => (extraSynonyms && (extraSynonyms[key] || extraSynonyms[Normalizer.normalize(key)])) || [];
  const synonymsFor = (key) => (BASE_SYNONYMS[key] || []).concat(extraFor(key));
  for (const token of tokens) {
    expanded.set(token.stem, 1);
    // الشكل الأصلي المجرّد (مثل: بتشفير) بوزن أخف حتى لا يثقل المقام
    if (token.term !== token.stem && !expanded.has(token.term)) expanded.set(token.term, 0.4);
    for (const synonym of synonymsFor(token.term).concat(synonymsFor(token.stem))) {
      const key = Normalizer.normalize(synonym);
      if (!expanded.has(key)) expanded.set(key, 0.6);
    }
  }
  if (semanticModel && semanticModel.vectors) {
    const vectors = semanticModel.vectors;
    for (const token of tokens) {
      const vector = vectors[token.stem] || vectors[token.term];
      if (!vector) continue;
      const nearest = [];
      for (const [word, other] of Object.entries(vectors)) {
        if (word === token.stem || word === token.term) continue;
        const similarity = cosineSimilarity(vector, other);
        if (similarity >= SEMANTIC_THRESHOLD) nearest.push({word, similarity});
      }
      nearest.sort((a, b) => b.similarity - a.similarity);
      for (const {word, similarity} of nearest.slice(0, 3)) {
        if (!expanded.has(word)) expanded.set(word, similarity * 0.7);
      }
    }
  }
  return expanded;
}

// أوزان الحقول في BM25F (P1): العنوان (الاسم/المرادفات/عنوان القسم) أثقل
// من المتن، وطول كل حقل يُطبَّع مستقلاً بمعامل تسطيح خاص به.
// يمكن إعادة ترجيحها من models/retrieval-weights.v1.json (P2 — دورة التدريب
// الذاتي تُحسِّنها وفق أزواج الملاءمة من تغذية المستخدم).
const BM25F_FIELDS = Object.freeze({
  title: {weight: 2.4, b: 0.4},
  body: {weight: 1, b: 0.75}
});

function loadRetrievalWeights(modelsDir) {
  const target = modelsDir
    ? path.join(modelsDir, 'retrieval-weights.v1.json')
    : path.join(__dirname, '..', '..', '..', '..', 'models', 'retrieval-weights.v1.json');
  try {
    const data = JSON.parse(fs.readFileSync(target, 'utf8'));
    return data && data.fields ? data.fields : null;
  } catch (_) {
    return null;
  }
}

function bm25fScore(entry, queryWeights, index) {
  const fields = (index && index.bm25fFields) || BM25F_FIELDS;
  let score = 0;
  for (const [term, weight] of queryWeights) {
    let pseudoTf = 0;
    for (const [fieldName, fieldOptions] of Object.entries(fields)) {
      const field = entry.fields && entry.fields[fieldName];
      if (!field) continue;
      const tf = field.tokens.get(term);
      if (!tf) continue;
      const avgField = (index.averageFieldLength && index.averageFieldLength[fieldName]) || 1;
      pseudoTf += fieldOptions.weight * tf * (BM25_K1 + 1) /
        (tf + BM25_K1 * (1 - fieldOptions.b + fieldOptions.b * field.length / avgField));
    }
    if (!pseudoTf) continue;
    const idf = index.idf.get(term) || 0;
    score += weight * idf * pseudoTf;
  }
  return score;
}

function tfidfVector(tokens, index) {
  const vector = new Map();
  for (const term of tokens) {
    const idf = index.idf.get(term);
    if (idf) vector.set(term, (vector.get(term) || 0) + idf);
  }
  return vector;
}

function cosineMap(a, b) {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const [, value] of a) normA += value * value;
  for (const [, value] of b) normB += value * value;
  for (const [term, value] of a) {
    const other = b.get(term);
    if (other) dot += value * other;
  }
  if (!normA || !normB) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * البحث الهجين في الفهرس.
 * يُدخل: تمثيل السؤال (query) + خيارات {limit, types}
 * يُخرج: [{id, type, title, score, matchedTerms, snippet, metadata, breakdown}]
 */
function search(queryState, index, options) {
  const settings = options || {};
  const limit = Number.isSafeInteger(settings.limit) ? Math.max(1, Math.min(settings.limit, 20)) : 5;
  const semanticModel = settings.semanticModel !== undefined ? settings.semanticModel : loadSemanticModel(settings.modelsDir);
  const focus = queryState.focus && queryState.focus.length
    ? queryState.focus
    : Tokenizer.significantTokens(queryState.text || '');
  const queryWeights = expandQuery(focus, semanticModel, settings.extraSynonyms);
  const queryTokenList = Array.from(queryWeights.keys());
  const queryVector = tfidfVector(queryTokenList, index);

  const results = [];
  // نواة الاستعلام: الجذور الأصلية فقط — التوسيع يساعد المطابقة ولا يثقل المقام
  const coreTerms = [];
  for (const token of focus) {
    const family = new Set([token.stem, token.term]);
    for (const related of (BASE_SYNONYMS[token.stem] || BASE_SYNONYMS[token.term] || [])
        .concat((settings.extraSynonyms && (settings.extraSynonyms[token.stem] || settings.extraSynonyms[token.term])) || [])) {
      family.add(related);
    }
    coreTerms.push({stem: token.stem, family});
  }
  let queryIdfTotal = 0;
  for (const {stem} of coreTerms) {
    queryIdfTotal += (index.idf.get(stem) || Math.log(1 + index.totalDocs));
  }
  // عتبة مشددة للاستفسارات المعرفية بلا كيان محدد: مرادفات عامة لا تكفي وحدها
  const hasNamedEntity = ((queryState.entities && queryState.entities.tools) || []).length +
    ((queryState.entities && queryState.entities.concepts) || []).length > 0;
  const strictIntent = queryState.intent === 'tool_lookup' || queryState.intent === 'concept_definition';
  const coverageThreshold = (strictIntent && !hasNamedEntity) ? 0.45 : IDF_COVERAGE_THRESHOLD;
  for (const entry of index.documents) {
    if (settings.types && !settings.types.includes(entry.doc.type)) continue;
    const bm25 = bm25fScore(entry, queryWeights, index);
    const entryVector = tfidfVector(entry.tokens.keys(), index);
    const cosine = cosineMap(queryVector, entryVector);
    const metadata = entry.doc.metadata || {};
    const normalized = Normalizer.normalize(queryState.text || '');
    let nameBoost = 0;
    // دفعة المطابقة التامة للاسم (بحدود كلمات كاملة لتجنب تطابقات مثل dig داخل digital)
    const padded = ' ' + normalized + ' ';
    const titleKey = Normalizer.normalize(entry.doc.title);
    if (titleKey && titleKey.length >= 3 &&
        (padded.includes(' ' + titleKey + ' ') || normalized === titleKey ||
         (titleKey.length >= 4 && normalized.includes(titleKey)))) {
      nameBoost = 40;
    }
    let entityBoost = 0;
    // ذراع التضمينات الدلالية (P1): تشابه المتجهات الكمي مع e5 — يُضاف فقط
    // عند توفّر موفّر ومتجهات؛ غيابه تدهور رشيق بلا أثر على بقية الذراعين.
    let vectorScore = 0;
    if (settings.queryEmbedding && settings.docEmbeddings) {
      const docVector = typeof settings.docEmbeddings.get === 'function'
        ? settings.docEmbeddings.get(entry.doc.id)
        : settings.docEmbeddings[entry.doc.id];
      if (docVector) {
        const similarity = cosineSimilarity(settings.queryEmbedding, docVector);
        vectorScore = Math.max(0, similarity) * (settings.vectorWeight != null ? settings.vectorWeight : 15);
      }
    }
    // دفعة الكيان بحسب يقين المطابقة: التامة على اسم محدد قوية،
    // والسياقية والضبابية على أسماء مقبولة، أما الكلمات العامة فإشارة ضعيفة.
    const entityBoostFor = (entity) => {
      if (entity.method === 'exact') return 32;
      if (entity.method === 'alias-confirmed') return 28; // مرادف مُؤكَّد بشرياً (P2)
      if (entity.method === 'conversation-context') return 22;
      if (entity.method === 'fuzzy') return 20;
      return 8; // generic
    };
    for (const entity of (queryState.entities && queryState.entities.tools) || []) {
      if (entry.doc.id === 'tool:' + entity.id) entityBoost += entityBoostFor(entity);
    }
    for (const entity of (queryState.entities && queryState.entities.concepts) || []) {
      if (entry.doc.id === 'concept:' + entity.id) entityBoost += entityBoostFor(entity);
    }
    // إشارات سجل الأدوات المُعدّ يدوياً (قواعد النوايا المعرفية في tool-registry)
    if (settings.hintToolIds && entry.doc.type === 'tool' && settings.hintToolIds[entry.doc.id.replace('tool:', '')]) {
      entityBoost += settings.hintToolIds[entry.doc.id.replace('tool:', '')];
    }

    // تغطية IDF: كم من جذور الاستعلام ممثلة في هذه الوثيقة (بما فيها مرادفاتها)؟
    let matchedIdf = 0;
    for (const {stem, family} of coreTerms) {
      let matched = false;
      for (const variant of family) {
        if (entry.tokens.has(variant)) { matched = true; break; }
      }
      if (matched) matchedIdf += (index.idf.get(stem) || Math.log(1 + index.totalDocs));
    }
    const idfCoverage = queryIdfTotal > 0 ? matchedIdf / queryIdfTotal : 0;
    // البوابة: مطابقة اسم/كيان صريحة قوية (>=20)، أو تغطية كافية لمصطلحات الاستعلام
    const strongEntityPin = entityBoost >= 20;
    if (!nameBoost && !strongEntityPin && idfCoverage < coverageThreshold) continue;

    // دفعة نوعية بحسب النية — لا تمنح وحدها نقاطاً لسجل بلا أي تطابق
    let typeBoost = 0;
    const lexicalScore = bm25 + cosine * 8 + nameBoost + entityBoost + vectorScore;
    if (lexicalScore <= 0.01) continue;
    if (queryState.intent === 'tool_lookup' && entry.doc.type === 'tool') typeBoost = 6;
    if (queryState.intent === 'concept_definition' && entry.doc.type === 'concept') typeBoost = 6;
    // سؤال المصدر صريح عن وثيقة المستخدم — المقطع المرجعي أحرى بالصدارة
    if (queryState.intent === 'source_question' && entry.doc.type === 'reference') typeBoost = 10;

    const score = lexicalScore + typeBoost;
    if (score <= 0.01) continue;

    const matchedTerms = queryTokenList.filter((term) => entry.tokens.has(term));
    results.push({
      id: entry.doc.id,
      type: entry.doc.type,
      title: entry.doc.title,
      score: Math.round(score * 1000) / 1000,
      matchedTerms: matchedTerms.slice(0, 12),
      snippet: bestSnippet(entry.doc.text, matchedTerms),
      metadata,
      breakdown: {
        bm25: Math.round(bm25 * 1000) / 1000,
        cosine: Math.round(cosine * 1000) / 1000,
        vector: Math.round(vectorScore * 1000) / 1000,
        nameBoost, entityBoost, typeBoost,
        idfCoverage: Math.round(idfCoverage * 1000) / 1000
      }
    });
  }
  results.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  return results.slice(0, limit);
}

function bestSnippet(text, terms) {
  const sentences = Normalizer.splitSentences(text);
  let best = sentences[0] || '';
  let bestCount = -1;
  for (const sentence of sentences) {
    const normalized = Normalizer.normalize(sentence);
    let count = 0;
    for (const term of terms) {
      if (term && term.length >= 2 && normalized.includes(term)) count += 1;
    }
    if (count > bestCount) { bestCount = count; best = sentence; }
  }
  return String(best || '').slice(0, 320);
}

module.exports = {buildIndex, search, expandQuery, loadSemanticModel, loadKnowledgeIndex, cosineSimilarity, BASE_SYNONYMS};
