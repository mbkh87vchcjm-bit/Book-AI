'use strict';

/*
 * محرك مِداد الأصلي (Midad Native Engine) — النموذج اللغوي المحلي المتكامل.
 * يحلّ محل النموذج الجاهز (Ollama) ويتفوق عليه في المهام المخصصة:
 *  - يعمل كاملاً دون أي اتصال شبكة أو خدمة سحابية أو نموذج خارجي.
 *  - كل إجابة مركّبة من سجلات موثّقة، وكل ادعاء قابل للردّ إلى مصدره.
 *  - يمتنع صراحةً عند غياب الدليل بدل التخمين.
 *  - يفهم العربية والإنجليزية والصياغات العامية والمرادفات.
 * المسار: فهم السؤال ← استرجاع هجين ← استخراج الحقائق ← شبكة المعرفة
 *        ← مخطط الإجابة ← تدقيق الأدلة ← التوليد الموثّق.
 */

const path = require('node:path');
const fs = require('node:fs');
const Normalizer = require('./text-normalizer.cjs');
const QueryUnderstanding = require('./query-understanding.cjs');
const SemanticSearch = require('./semantic-search.cjs');
const FactExtractor = require('./fact-extractor.cjs');
const KnowledgeGraph = require('./knowledge-graph.cjs');
const AnswerPlanner = require('./answer-planner.cjs');
const AnswerGenerator = require('./answer-generator.cjs');
const EvidenceValidator = require('./evidence-validator.cjs');
const ConversationMemory = require('../conversation-memory.cjs');
const Registry = require('../tool-registry.cjs');

const ENGINE_NAME = 'midad-native-engine';
const ENGINE_VERSION = '1.0.0';
const MAX_QUESTION_CHARS = 4000;

/** سياسة التشغيل الثابتة: تشغيل محلي فقط دون اتصال. */
const RUNTIME_POLICY = Object.freeze({
  localOnly: true,
  networkAccess: false,
  note: AnswerGenerator.SAFETY_POLICY.noNetwork + '؛ ' + AnswerGenerator.SAFETY_POLICY.noFabrication
});

function defaultModelsDir() {
  return path.join(__dirname, '..', '..', '..', '..', 'models');
}

function createAssistantEngine(options) {
  const settings = options || {};
  const modelsDir = settings.modelsDir || defaultModelsDir();
  const index = SemanticSearch.buildIndex({modelsDir, knowledgeIndex: settings.knowledgeIndex});
  const graph = KnowledgeGraph.createGraph();
  const semanticModel = settings.semanticModel !== undefined
    ? settings.semanticModel
    : SemanticSearch.loadSemanticModel(modelsDir);

  /**
   * السؤال إلى المحرك.
   * العقد المطابق للواجهة السابقة: {question, context?, history?}
   * النتيجة: {ok, localOnly, engine, answer, intent, language, evidence, validation, createdAt}
   */
  async function ask(input) {
    const question = String(input && input.question || '').trim();
    if (!question || question.length > MAX_QUESTION_CHARS) {
      return {ok: false, error: 'question-invalid'};
    }
    const history = ConversationMemory.cleanMessages(input && input.history);

    // 1) فهم السؤال (اللغة، النية، الكيانات، المتابعة)
    const understanding = QueryUnderstanding.understand(question, history, {modelsDir});

    // 2) الاسترجاع الهجين (BM25 + TF-IDF + توسعة دلالية) مع إشارات سجل الأدوات المُعدّ يدوياً
    const hintToolIds = {};
    try {
      for (const hit of Registry.searchTools(question, 'all', 5).results || []) {
        if (hit.relevanceScore >= 15) hintToolIds[hit.id] = Math.round(Math.min(hit.relevanceScore, 40) / 2);
      }
    } catch (_) { /* الإشارات اختيارية ولا تمنع الاسترجاع */ }
    const retrieval = SemanticSearch.search(understanding, index, {
      limit: 6,
      modelsDir,
      semanticModel,
      hintToolIds
    });
    // تثبيت وثائق الكيانات المذكورة صراحةً في السؤال داخل الإثبات: نمو الفهرس
    // قد يزيح وثيقة مفهوم أو أداة محدَّدة عن أعلى النتائج، والمطلوب حضورها دائماً
    // كدليل مقصود (خاصة في المقارنات التي تحتاج الوثيقتين معاً).
    // الاستثناء: أسئلة «هل يوجد؟» وخارج النطاق — المطابقات العامة فيها ضجيج
    // ولا تُجبَر على الحضور (وإلا لأجبنا عن Unity بمفهوم XSS مثلاً).
    const pinnableIntents = new Set([
      'tool_lookup', 'tool_compare', 'concept_definition', 'concept_compare',
      'source_question', 'general_explain', 'finding_interpretation', 'follow_up'
    ]);
    // التثبيت: كل مطابقة صريحة (exact/fuzzy/alias/محادثة) تُثبَّت؛ والمطابقة العامة (generic)
    // تُثبَّت فقط إذا ظهر سطحها حرفياً في السؤال — فالمطابقات العامة غير المباشرة ضجيج
    // (مثل ربط «النظام المصاب» بمفهوم CVSS) بينما «عرف مفهوم التشفير» ذكر صريح يستحق التثبيت.
    const qLower = String(question || '').toLowerCase();
    const strong = (entity) => {
      if (!entity.method) return false;
      if (entity.method !== 'generic') return true;
      return Boolean(entity.surface) && qLower.includes(String(entity.surface).toLowerCase());
    };
    const wantedEntityIds = pinnableIntents.has(understanding.intent) ? [
      ...understanding.entities.tools.filter(strong).map((tool) => 'tool:' + tool.id),
      ...understanding.entities.concepts.filter(strong).map((concept) => 'concept:' + concept.id)
    ] : [];
    const seenDocIds = new Set(retrieval.map((doc) => doc.id));
    for (const wantedId of wantedEntityIds) {
      if (seenDocIds.has(wantedId)) continue;
      const entry = (index.documents || []).find((item) => item.doc && item.doc.id === wantedId);
      if (entry) {
        retrieval.push(Object.assign({}, entry.doc, {score: 0, pinnedEntityDoc: true}));
        seenDocIds.add(wantedId);
      }
    }

    // 3) استخراج الحقائق والعلاقات من الوثائق المسترجعة
    const {facts, relations} = FactExtractor.extract(retrieval, question);

    // 4) تحديث شبكة المعرفة بالعلاقات المستخرجة
    graph.ingestRelations(relations);

    // 5) مخطط الإجابة حسب النية
    const pack = {documents: retrieval, facts, graph, relations};
    const planResult = AnswerPlanner.plan(understanding, pack);

    // 6) تدقيق الأدلة: حذف غير المسند وإلزام الامتناع عند الانعدام
    const validation = EvidenceValidator.validate(planResult, pack);
    const enforcedPlan = validation.abstentionEnforced && planResult.kind !== 'no_answer' &&
      planResult.kind !== 'needs_context' && planResult.kind !== 'out_of_scope'
      ? {...planResult, blocks: [{type: 'no_answer', query: question}], citations: [], requiresAbstention: true}
      : {...planResult, blocks: validation.validBlocks, citations: validation.validCitations};

    // 7) التوليد الموثّق
    const generated = AnswerGenerator.generate(enforcedPlan);

    const toolRecords = retrieval.filter((doc) => doc.type === 'tool').map((doc) => ({
      name: doc.metadata.name,
      knowledgeStatus: doc.metadata.knowledgeStatus,
      documentation: doc.metadata.documentation
    }));
    const conceptRecords = retrieval.filter((doc) => doc.type === 'concept').map((doc) => ({
      term: doc.metadata.term,
      references: doc.metadata.references
    }));

    return {
      ok: true,
      localOnly: true,
      engine: ENGINE_NAME,
      engineVersion: ENGINE_VERSION,
      answer: generated.answer,
      language: understanding.language,
      intent: understanding.intent,
      intentConfidence: understanding.intentConfidence,
      entities: {
        tools: understanding.entities.tools.map((tool) => ({id: tool.id, name: tool.name, method: tool.method})),
        concepts: understanding.entities.concepts.map((concept) => ({id: concept.id, term: concept.term, method: concept.method}))
      },
      evidence: {
        retrieval: {
          method: 'native-hybrid-bm25-tfidf-semantic',
          matchedToolRecords: toolRecords.length,
          matchedConceptRecords: conceptRecords.length,
          evidenceCoverage: validation.coverage,
          usedConversationContext: understanding.isFollowUp,
          topDocuments: retrieval.map((doc) => ({
            id: doc.id, title: doc.title, score: doc.score, pinned: doc.pinnedEntityDoc === true,
            // موقع المصدر الدقيق (P0): القارئ يرى أين يوجد الدليل بالضبط
            type: doc.type,
            text: doc.type === 'reference' ? String(doc.snippet || '').slice(0, 160) : undefined,
            metadata: doc.type === 'reference' && doc.metadata ? {
              documentId: doc.metadata.documentId, docName: doc.metadata.docName,
              page: doc.metadata.page, sectionTitle: doc.metadata.sectionTitle,
              position: doc.metadata.position, chunkId: doc.metadata.chunkId,
              category: doc.metadata.category, format: doc.metadata.format
            } : undefined
          }))
        },
        tools: toolRecords,
        concepts: conceptRecords,
        facts: facts.slice(0, 20).map((fact) => ({
          id: fact.id, claim: fact.claim, predicate: fact.predicate, evidence: fact.evidence
        })),
        validation: {
          coverage: validation.coverage,
          droppedClaims: validation.droppedClaims.length,
          abstentionEnforced: validation.abstentionEnforced
        }
      },
      createdAt: new Date().toISOString()
    };
  }

  /** حالة المحرك — بديل اكتشاف النماذج القديم؛ لا يحتاج المستخدم لتنزيل أي نموذج.
   *  تكشف النسخة المدرَّبة الحيّة فعلياً (manifest + تاريخ التدريب ومصادر البيانات). */
  function status() {
    let manifest = null;
    try { manifest = JSON.parse(fs.readFileSync(path.join(modelsDir, 'manifest.json'), 'utf8')); } catch (_) { /* بلا manifest */ }
    const artifacts = [];
    for (const name of ['intent-model.v1.json', 'semantic-model.v1.json', 'knowledge-index.v1.json']) {
      try {
        const stat = fs.statSync(path.join(modelsDir, name));
        const entry = (manifest && manifest.artifacts && manifest.artifacts[name]) || {};
        artifacts.push({
          name, trained: true, bytes: stat.size,
          trainedAt: entry.trainedAt || null,
          stats: entry.stats || null,
          datasetSources: entry.datasetSources || []
        });
      } catch (_) {
        artifacts.push({name, trained: false, bytes: 0, trainedAt: null, stats: null, datasetSources: []});
      }
    }
    return {
      ok: true,
      connected: true,
      engine: ENGINE_NAME,
      engineVersion: ENGINE_VERSION,
      localOnly: true,
      networkAccess: false,
      runtimePolicy: RUNTIME_POLICY,
      models: artifacts,
      manifestUpdatedAt: (manifest && manifest.updatedAt) || null,
      corpus: {
        documents: index.totalDocs,
        tools: index.documents.filter((entry) => entry.doc.type === 'tool').length,
        concepts: index.documents.filter((entry) => entry.doc.type === 'concept').length,
        references: index.documents.filter((entry) => entry.doc.type === 'reference').length
      }
    };
  }

  return Object.freeze({ask, status, ENGINE_NAME, ENGINE_VERSION, RUNTIME_POLICY, _internals: {index, graph, semanticModel}});
}

module.exports = {createAssistantEngine, ENGINE_NAME, ENGINE_VERSION, RUNTIME_POLICY, MAX_QUESTION_CHARS};
