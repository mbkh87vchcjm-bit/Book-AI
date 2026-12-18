'use strict';

/*
 * مخطّط الإجابة — يقرر محتوى الإجابة وترتيب أجزائها قبل صياغتها:
 *  - أي الحقول تستحق العرض (الغرض، المدخلات، المخرجات، القيود...).
 *  - متى نقارن ومتى نعرّف ومتى نفسّر نتيجة.
 *  - متى نصرّح بعدم كفاية الدليل بدل التخمين (الامتناع المعرفي).
 *  - حصر النطاق في تخصص الأمن السيبراني (لا قيود على المحتوى التقني —
 *    المحرك مخصص للباحثين والخبراء ويجيب عن أسئلة الاختبار والاستغلال).
 * المخطط يُخرج كتلًا يحققها مولّد الإجابة، وكل كتلة تحمل مراجع دليلها.
 */

const Normalizer = require('./text-normalizer.cjs');

const PLAN_KINDS = Object.freeze({
  TOOL_PROFILE: 'tool_profile',
  TOOL_FIELD: 'tool_field',
  CONCEPT_PROFILE: 'concept_profile',
  COMPARISON: 'comparison',
  FINDING_GUIDANCE: 'finding_guidance',
  NO_ANSWER: 'no_answer',
  NEEDS_CONTEXT: 'needs_context',
  OUT_OF_SCOPE: 'out_of_scope',
  SAFETY_REFUSAL: 'safety_refusal',
  INSUFFICIENT: 'insufficient_evidence',
  SOURCE_QUOTE: 'source_quote',
  DEEP_ANALYSIS: 'deep_analysis'
});

/** هل النية تحتاج دليلاً معرفياً؟ */
function isKnowledgeIntent(intent) {
  return ['tool_lookup', 'tool_compare', 'concept_definition', 'concept_compare', 'source_question', 'no_answer_check'].includes(intent);
}

/**
 * بناء المخطط.
 * يُدخل: understanding (فهم السؤال) + pack {documents, facts, graph, relations}
 * يُخرج: {kind, intent, language, blocks, citations, requiresAbstention}
 */
function plan(understanding, pack) {
  const intent = understanding.intent;
  const language = understanding.language === 'en' ? 'en' : 'ar';
  const blocks = [];
  const citations = [];
  const documents = (pack && pack.documents) || [];
  const facts = (pack && pack.facts) || [];
  const graph = pack && pack.graph;

  const cite = (doc) => {
    if (!doc) return null;
    const meta = doc.metadata || {};
    const ref = {
      documentId: doc.id,
      title: doc.title,
      source: (meta.documentation || meta.source) || null,
      // إسناد الدقة (P0): الصفحة والموضع ورقم المقطع — كل ادعاء يعود لموقعه الدقيق
      page: meta.page || null,
      position: meta.position || null,
      chunkId: meta.chunkId || null,
      docName: meta.docName || null,
      sectionTitle: meta.sectionTitle || null
    };
    if (!citations.some((item) => item.documentId === ref.documentId)) citations.push(ref);
    return ref;
  };

  const factsOf = (docId) => facts.filter((fact) => fact.evidence && fact.evidence.documentId === docId);

  // 1) حصر النطاق في التخصص — الأسئلة خارج الأمن السيبراني تُوجَّه لإعادة الصياغة
  //    (ملاحظة: لا قيود سلامة على المحتوى التقني؛ المحرك مخصص للباحثين والخبراء
  //    ويجيب عن أسئلة الاختبار والاستغلال من معرفته المحلية)
  if (intent === 'out_of_scope') {
    return {
      kind: PLAN_KINDS.OUT_OF_SCOPE,
      intent, language,
      blocks: [{type: PLAN_KINDS.OUT_OF_SCOPE}],
      citations: [],
      requiresAbstention: true
    };
  }

  // 2) متابعة بلا سياق: ضمير لا يُفهم دون محادثة سابقة — طلب توضيح لا امتناع معرفي.
  //    يُفضَّل على أي تطابق لغوي عابر (فـ«مدخلاتها» وحدها لا تحدّد أداة).
  const carriedCount = understanding.carried
    ? understanding.carried.tools.length + understanding.carried.concepts.length : 0;
  const entityCount = understanding.entities.tools.length + understanding.entities.concepts.length;
  if (intent === 'follow_up' && !entityCount && !carriedCount) {
    return {
      kind: PLAN_KINDS.NEEDS_CONTEXT,
      intent, language,
      blocks: [{type: PLAN_KINDS.NEEDS_CONTEXT}],
      citations: [],
      requiresAbstention: true
    };
  }

  // 3) لا دليل إطلاقاً
  if (!documents.length) {
    return {
      kind: PLAN_KINDS.NO_ANSWER,
      intent, language,
      blocks: [{type: PLAN_KINDS.NO_ANSWER, query: understanding.text}],
      citations: [],
      requiresAbstention: true
    };
  }

  switch (intent) {
    case 'no_answer_check': {
      // أسئلة التحقق من الوجود («هل يوجد توثيق لـ...؟»): تُجاب إيجاباً فقط مع كيان
      // محدد بالاسم أو دليل معرفي حقيقي مطابق للموضوع؛ فرط المطابقة اللغوية الضعيفة
      // (درجات أقل من عتبة الجودة) والمطابقات العامة العابرة لا تفتح البوابة —
      // الامتناع الصريح أصدق من إجابة مبنية على ضوضاء.
      const strongEntities = understanding.entities.tools
        .concat(understanding.entities.concepts)
        .filter((item) => item.method && item.method !== 'generic');
      const hasEntity = strongEntities.length > 0;
      const top = documents[0];
      const MIN_EVIDENCE_SCORE = 30;
      if (!hasEntity && (!top || (top.score || 0) < MIN_EVIDENCE_SCORE)) {
        return {
          kind: PLAN_KINDS.NO_ANSWER,
          intent, language,
          blocks: [{type: PLAN_KINDS.NO_ANSWER, query: understanding.text}],
          citations: [],
          requiresAbstention: true
        };
      }
      // دليل كافٍ أو كيان محدد — يُعالج كطلب تعريف أداتي أدناه
    }
    // fall through
    case 'tool_lookup': {
      const toolDocs = documents.filter((doc) => doc.type === 'tool');
      const primary = toolDocs[0] || documents[0];
      const ref = cite(primary);
      if (primary.type === 'tool') {
        blocks.push({type: PLAN_KINDS.TOOL_PROFILE, doc: primary, facts: factsOf(primary.id), evidenceRef: ref});
      } else if (primary.type === 'concept') {
        blocks.push({type: PLAN_KINDS.CONCEPT_PROFILE, doc: primary, facts: factsOf(primary.id), evidenceRef: ref});
      } else {
        blocks.push({type: PLAN_KINDS.SOURCE_QUOTE, doc: primary, facts: factsOf(primary.id), evidenceRef: ref});
      }
      // أدوات ذات صلة مقترحة — فقط عند السؤال عن مهمة وليس عن أداة محددة بالاسم
      if (!(understanding.entities && understanding.entities.tools && understanding.entities.tools.length)) {
        for (const relatedDoc of toolDocs.slice(1, 3)) {
          blocks.push({type: PLAN_KINDS.TOOL_FIELD, doc: relatedDoc, facts: factsOf(relatedDoc.id), evidenceRef: cite(relatedDoc), field: 'brief'});
        }
      }
      break;
    }
    case 'concept_definition': {
      const conceptDocs = documents.filter((doc) => doc.type === 'concept');
      const primary = conceptDocs[0] || documents[0];
      blocks.push({type: PLAN_KINDS.CONCEPT_PROFILE, doc: primary, facts: factsOf(primary.id), evidenceRef: cite(primary)});
      break;
    }
    case 'tool_compare':
    case 'concept_compare': {
      const wanted = pickComparePair(understanding, documents);
      if (wanted.length >= 2) {
        const pair = wanted.slice(0, 2);
        const comparison = graph ? graph.compare(stripPrefix(pair[0].id), stripPrefix(pair[1].id)) : null;
        blocks.push({
          type: PLAN_KINDS.COMPARISON,
          docs: pair,
          comparison,
          facts: pair.flatMap((doc) => factsOf(doc.id)),
          evidenceRefs: pair.map((doc) => cite(doc))
        });
      } else {
        blocks.push({
          type: PLAN_KINDS.INSUFFICIENT,
          found: wanted.length,
          need: 2,
          evidenceRefs: wanted.map((doc) => cite(doc))
        });
      }
      break;
    }
    case 'finding_interpretation': {
      const relevantConcepts = documents.filter((doc) => doc.type === 'concept').slice(0, 3);
      const relevantTools = documents.filter((doc) => doc.type === 'tool').slice(0, 2);
      blocks.push({
        type: PLAN_KINDS.FINDING_GUIDANCE,
        concepts: relevantConcepts,
        tools: relevantTools,
        evidenceRefs: relevantConcepts.concat(relevantTools).map((doc) => cite(doc))
      });
      break;
    }
    case 'source_question': {
      // سؤال «ماذا يذكر المرجع…» يجب أن يُقتبس من وثيقة مرجعية (مكتبة الباحث)
      // لا من سجل أداة/مفهوم — وإلا فالوثيقة الأولى كما هي.
      const primary = documents.find((doc) => doc.type === 'reference') || documents[0];
      blocks.push({type: PLAN_KINDS.SOURCE_QUOTE, doc: primary, facts: factsOf(primary.id), evidenceRef: cite(primary)});
      break;
    }
    case 'follow_up':
    case 'general_explain':
    default: {
      // إجابة تركيبية: أهم وثيقين + ما يناسبهما من حقول
      const primary = documents[0];
      const secondary = documents[1];
      if (primary.type === 'tool') {
        blocks.push({type: PLAN_KINDS.TOOL_PROFILE, doc: primary, facts: factsOf(primary.id), evidenceRef: cite(primary)});
      } else if (primary.type === 'concept') {
        blocks.push({type: PLAN_KINDS.CONCEPT_PROFILE, doc: primary, facts: factsOf(primary.id), evidenceRef: cite(primary)});
      } else {
        blocks.push({type: PLAN_KINDS.SOURCE_QUOTE, doc: primary, facts: factsOf(primary.id), evidenceRef: cite(primary)});
      }
      if (secondary && secondary.id !== primary.id) {
        blocks.push({type: PLAN_KINDS.TOOL_FIELD, doc: secondary, facts: factsOf(secondary.id), evidenceRef: cite(secondary), field: 'brief'});
      }
      break;
    }
  }

  return {
    kind: blocks[0] ? blocks[0].type : PLAN_KINDS.NO_ANSWER,
    intent, language,
    blocks,
    citations,
    requiresAbstention: false
  };
}

function stripPrefix(docId) {
  return String(docId || '').replace(/^(tool|concept):/, '');
}

/** اختيار زوج المقارنة بترتيب ذكرهما في السؤال، وإلا الأولان في النتائج. */
function pickComparePair(understanding, documents) {
  const orderedEntityIds = [
    ...(understanding.entities && understanding.entities.tools ? understanding.entities.tools.map((tool) => 'tool:' + tool.id) : []),
    ...(understanding.entities && understanding.entities.concepts ? understanding.entities.concepts.map((concept) => 'concept:' + concept.id) : [])
  ];
  const entityIds = new Set(orderedEntityIds);
  // ترتيب الوثائق يتبع ترتيب ذكر الكيانات في السؤال نفسه
  const picked = [];
  for (const entityId of orderedEntityIds) {
    const doc = documents.find((item) => item.id === entityId);
    if (doc && !picked.some((item) => item.id === doc.id)) picked.push(doc);
  }
  for (const doc of documents) {
    if (picked.length >= 2) break;
    if (entityIds.has(doc.id) && !picked.some((item) => item.id === doc.id)) picked.push(doc);
    else if (!entityIds.size && !picked.some((item) => item.id === doc.id)) picked.push(doc);
  }
  return picked;
}

module.exports = {plan, PLAN_KINDS, isKnowledgeIntent};
