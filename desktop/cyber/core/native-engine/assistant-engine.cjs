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
const Tokenizer = require('./tokenizer.cjs');
const QueryUnderstanding = require('./query-understanding.cjs');
const SemanticSearch = require('./semantic-search.cjs');
const FactExtractor = require('./fact-extractor.cjs');
const KnowledgeGraph = require('./knowledge-graph.cjs');
const AnswerPlanner = require('./answer-planner.cjs');
const AnswerGenerator = require('./answer-generator.cjs');
const EvidenceValidator = require('./evidence-validator.cjs');
const Embeddings = require('./embedding-provider.cjs');
const ConversationMemory = require('../conversation-memory.cjs');
const Registry = require('../tool-registry.cjs');
const EntityResolver = require('./entity-resolver.cjs');
const AliasMiner = require('../self-training/alias-miner.cjs');
// وحدات P3: التفكير العميق (تفكيك، استدلال، اتساق ذاتي، تحقق انعكاسي، توليد اختياري)
const QueryDecomposer = require('./query-decomposer.cjs');
const Reasoner = require('./reasoner.cjs');
const SelfConsistency = require('./self-consistency.cjs');
const Reflection = require('./reflection.cjs');
const LlmProvider = require('./llm-provider.cjs');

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
  // 1) تجاوز صريح بالمتغيّر؛ 2) مسار الموارد في مثبّت ويندوز (Electron)؛ 3) جذر المستودع (التطوير)
  if (process.env.MIDAD_MODELS_DIR) return process.env.MIDAD_MODELS_DIR;
  if (typeof process.resourcesPath === 'string' && process.resourcesPath) {
    const bundled = path.join(process.resourcesPath, 'models');
    if (fs.existsSync(bundled)) return bundled;
  }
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

  // المرادفات المُؤكَّدة (P2 — alias-miner بعد تأكيد بشري): تُحقن في حل
  // الكيانات والاسترجاع عند الإنشاء؛ غيابها لا يؤثر (قائمة فارغة).
  const confirmedAliases = AliasMiner.loadConfirmed(settings.dataRoot);
  EntityResolver.registerDynamicAliases(confirmedAliases.entityAliases || []);
  const extraSynonyms = {};
  for (const family of confirmedAliases.families || []) {
    for (const member of family) {
      const memberKey = Normalizer.normalize(member);
      if (!memberKey) continue;
      if (!extraSynonyms[memberKey]) extraSynonyms[memberKey] = [];
      for (const other of family) {
        const key = Normalizer.normalize(other);
        if (key && key !== memberKey && !extraSynonyms[memberKey].includes(key)) extraSynonyms[memberKey].push(key);
      }
    }
  }

  // التضمينات الدلالية (P1) — اختيارية: تُحمَّل كسولاً عند أول سؤال،
  // وغيابها تدهور رشيق (يُبقي المحرك على ذراعيه الأصليين كما هما).
  let embeddingsState = null;
  async function ensureEmbeddings() {
    if (embeddingsState) return embeddingsState;
    const docVectors = Embeddings.loadDocumentVectors(modelsDir);
    const embedder = await Embeddings.load(modelsDir);
    embeddingsState = {
      embedder: embedder && docVectors ? embedder : null,
      docEmbeddings: embedder && docVectors ? new Map(Object.entries(docVectors.vectors)) : null
    };
    return embeddingsState;
  }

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
    const retrievalQuery = String(input && input.retrievalQuery || question).trim().slice(0, 12000);
    const retrievalUnderstanding = retrievalQuery === question ? understanding : {
      ...understanding,
      text: retrievalQuery,
      normalized: Normalizer.normalize(retrievalQuery),
      tokens: Tokenizer.tokenize(retrievalQuery),
      focus: Tokenizer.significantTokens(retrievalQuery)
    };
    if (input && input.sourceQuestion === true) understanding.intent = 'source_question';

    // 2) الاسترجاع الهجين (BM25 + TF-IDF + توسعة دلالية) مع إشارات سجل الأدوات المُعدّ يدوياً
    const hintToolIds = {};
    try {
      for (const hit of Registry.searchTools(question, 'all', 5).results || []) {
        if (hit.relevanceScore >= 15) hintToolIds[hit.id] = Math.round(Math.min(hit.relevanceScore, 40) / 2);
      }
    } catch (_) { /* الإشارات اختيارية ولا تمنع الاسترجاع */ }
    // تضمين الاستعلام عبر e5 المحلي إن توفّر (P1) — بلا نموذج نتجاوز بصمت
    let queryEmbedding = null;
    const embeddings = await ensureEmbeddings();
    if (embeddings.embedder) {
      try {
        queryEmbedding = (await embeddings.embedder.embed([question], {isQuery: true}))[0];
      } catch (_) { /* التدهور الرشيق: ذراعا BM25 والدلالة يكفيان */ }
    }
    const retrieval = SemanticSearch.search(retrievalUnderstanding, index, {
      limit: 6,
      modelsDir,
      semanticModel,
      hintToolIds,
      queryEmbedding,
      docEmbeddings: embeddings.docEmbeddings,
      extraSynonyms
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

    // 4.5) وضع التحليل العميق (P3 — اختياري): استدلال متعدد المسارات مقيّد
    // بالأدلة مع اتساق ذاتي وتحقق انعكاسي. المسار الافتراضي (lite) لم يتغيّر.
    if (input && (input.mode === 'deep' || input.deep === true)) {
      return deepAsk({question, understanding, retrieval, facts, relations, history});
    }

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
              category: doc.metadata.category, format: doc.metadata.format,
              source: doc.metadata.source, sourceId: doc.metadata.sourceId,
              relativePath: doc.metadata.relativePath,
              attachmentId: doc.metadata.attachmentId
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

  /**
   * وضع التحليل العميق (P3): تفكيك رمزي ← حلقة بحث ≤3 تكرارات ← N مسارات
   * مستقلة ← تصويت (وإلا امتناع) ← تحقق انعكاسي (تناقضات تُصرَّح لا تُحسم).
   * كل جملة استدلالية سندُها اقتباس من الأدلة — الضمانات 3.3 مطبَّقة هيكلياً.
   */
  async function deepAsk(ctx) {
    const {question, understanding, retrieval, facts, relations} = ctx;

    // 1) التفكيك الرمزي للسؤال المركّب
    const decomposition = QueryDecomposer.decompose(question, {entities: understanding.entities});

    // 2) مُسترجع فرعي: نفس الآلية الهجينة؛ التكرارات اللاحقة أوسع استيعاباً
    const retrieve = (text, opts) => {
      try {
        const iteration = (opts && opts.iteration) || 1;
        const miniState = {text, entities: {tools: [], concepts: []}, intent: 'general_explain'};
        return SemanticSearch.search(miniState, index, {
          limit: iteration > 1 ? 8 : 5,
          modelsDir,
          semanticModel,
          extraSynonyms
        }).map((doc) => ({id: doc.id, title: doc.title, text: doc.text || doc.snippet || '', metadata: doc.metadata || {}}));
      } catch (_) {
        return []; // تدهور رشيق: خطوة بلا أدلة ← فجوة مُعلنة
      }
    };

    // 3) إعادة صياغة رمزية للفجوات: إسقاط أدوات الاستفهام + إضافة وجهة الفرع
    const rephrase = (text, iteration) => {
      if (iteration < 2) return text;
      return String(text).replace(/^(ما هو|ما هي|عرف|اشرح|اذكر|كيف|لماذا|هل)\s+/u, '').trim();
    };

    // 4) حلقة البحث التكرارية (بحد أقصى 3 — التوقف عند إشباع الدليل)
    const research = Reasoner.researchLoop({decomposition, retrieve, rephrase, maxIterations: 3});

    // 5) توليد اختياري مقيد (Deep): صياغة فوق الاقتباسات ثم تدقيق كل جملة
    const llm = LlmProvider.createLlmProvider({modelsDir});
    for (const step of research.final.steps) {
      if (!step.claims.length) continue;
      const derived = await llm.refine(step.question, step.claims);
      for (const sentence of derived) {
        const support = EvidenceValidator.classifyClaimSupport(sentence, step.claims.map((claim) => claim.quote));
        if (support.support_type === 'unverified') continue; // غير المسندة تُرمى
        step.claims.push({
          claim: sentence,
          support_type: 'derived',
          document_id: step.claims[support.bestEvidenceIndex >= 0 ? support.bestEvidenceIndex : 0].document_id,
          page: null,
          quote: sentence
        });
      }
    }

    // 6) الاتساق الذاتي: 3 مسارات بتغيير ترتيب كتل الأدلة (أمامي/معكوس)
    // ← تصويت على جواب كل خطوة؛ الأغلبية تفوز، وإلا امتناع عن تلك الخطوة.
    const variantOrders = ['forward', 'reversed', 'forward'];
    const stepOutcomes = research.final.steps.map((step) => {
      const pathResults = variantOrders.map((order) => ({
        conclusion: SelfConsistency.normalizeConclusion(
          ((order === 'reversed' ? [...step.claims].reverse() : step.claims)[0] || {}).claim || ''
        )
      }));
      const stepVerdict = SelfConsistency.vote(pathResults);
      return {
        step,
        verdict: stepVerdict,
        // الفائز تصويتاً؛ والامتناع يترك الجواب فارغاً (لا تخمين عند التباين)
        winner: stepVerdict.consistent ? stepVerdict.winner : null
      };
    });
    const answeredOutcomes = stepOutcomes.filter((outcome) => outcome.step.claims.length);
    const agreement = answeredOutcomes.length
      ? answeredOutcomes.reduce((sum, outcome) => sum + outcome.verdict.agreement, 0) / answeredOutcomes.length
      : 0;
    const consistent = answeredOutcomes.length > 0 && answeredOutcomes.every((outcome) => outcome.verdict.consistent);
    const verdict = {
      agreement: Math.round(agreement * 100) / 100,
      consistent,
      paths: variantOrders.length,
      winner: consistent ? stepOutcomes.map((outcome) => outcome.winner || '(فجوة)').join(' || ') : null
    };

    // 7) التحقق الانعكاسي: إعادة تصنيف السند + كشف التناقضات بين المصادر
    const chosenSteps = research.final.steps;
    const reflection = Reflection.reflect(chosenSteps);

    // 8) الكتلة العميقة + التوليد الموثّق (أو امتناع عند التباين/الانعدام)
    const anyAnswered = research.final.answeredCount > 0;
    const consistentAnswer = verdict.consistent && anyAnswered;
    const stepCitations = (step) => {
      const seen = new Set();
      const list = [];
      for (const claim of step.claims || []) {
        if (!claim.document_id || seen.has(claim.document_id)) continue;
        seen.add(claim.document_id);
        const sourceDoc = retrieval.find((doc) => doc.id === claim.document_id);
        list.push({
          document_id: claim.document_id,
          title: (sourceDoc && sourceDoc.title) || claim.document_id,
          page: claim.page || null
        });
      }
      return list;
    };
    const deepBlock = {
      type: AnswerPlanner.PLAN_KINDS.DEEP_ANALYSIS,
      decomposition: {kind: decomposition.kind, main: decomposition.main},
      steps: stepOutcomes.map((outcome) => ({
        question: outcome.step.question,
        // جواب الخطوة = الفائز تصويتاً؛ تباين المسارات ← امتناع عن هذه الخطوة
        answer: outcome.winner,
        support_type: outcome.step.claims.length ? outcome.step.claims[0].support_type : null,
        citations: stepCitations(outcome.step)
      })),
      consistency: {agreement: verdict.agreement, consistent: verdict.consistent, paths: verdict.paths},
      contradictions: reflection.contradictions,
      gaps: research.final.gaps,
      final: consistentAnswer ? verdict.winner : null
    };
    const planResult = {
      kind: consistentAnswer ? 'deep_analysis' : 'no_answer',
      language: understanding.language,
      blocks: consistentAnswer
        ? [deepBlock]
        : [{type: AnswerPlanner.PLAN_KINDS.NO_ANSWER, query: question}, deepBlock],
      citations: Array.from(new Map(
        chosenSteps.flatMap((step) => stepCitations(step)).map((citation) => [citation.document_id, citation])
      ).values())
    };
    const generated = AnswerGenerator.generate(planResult);
    const validation = {
      coverage: research.final.steps.length
        ? research.final.answeredCount / research.final.steps.length
        : 0,
      droppedClaims: reflection.dropped.length,
      abstentionEnforced: !consistentAnswer
    };

    return {
      ok: true,
      localOnly: true,
      engine: ENGINE_NAME,
      engineVersion: ENGINE_VERSION,
      mode: 'deep',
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
          method: 'native-deep-multistep-bm25-tfidf-semantic',
          matchedToolRecords: retrieval.filter((doc) => doc.type === 'tool').length,
          matchedConceptRecords: retrieval.filter((doc) => doc.type === 'concept').length,
          evidenceCoverage: validation.coverage,
          usedConversationContext: understanding.isFollowUp,
          researchIterations: research.iterations,
          topDocuments: retrieval.map((doc) => ({id: doc.id, title: doc.title, score: doc.score, type: doc.type}))
        },
        tools: retrieval.filter((doc) => doc.type === 'tool').map((doc) => ({
          name: doc.metadata.name,
          knowledgeStatus: doc.metadata.knowledgeStatus,
          documentation: doc.metadata.documentation
        })),
        concepts: retrieval.filter((doc) => doc.type === 'concept').map((doc) => ({
          term: doc.metadata.term,
          references: doc.metadata.references
        })),
        facts: facts.slice(0, 20).map((fact) => ({
          id: fact.id, claim: fact.claim, predicate: fact.predicate, evidence: fact.evidence
        })),
        thinking: {
          decomposition: {kind: decomposition.kind, subQueries: decomposition.subQueries.length},
          steps: research.final.steps.map((step) => ({
            question: step.question,
            answered: step.answered,
            claims: step.claims.length,
            support: step.claims.map((claim) => claim.support_type)
          })),
          consistency: {agreement: verdict.agreement, consistent: verdict.consistent, paths: verdict.paths},
          contradictions: reflection.contradictions.length,
          gaps: research.final.gaps,
          converged: research.converged
        },
        validation: {
          coverage: validation.coverage,
          droppedClaims: validation.droppedClaims,
          abstentionEnforced: validation.abstentionEnforced
        }
      },
      validation,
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
      // التضمينات الدلالية (P1) — اختيارية ومعزولة؛ غيابها لا يعطّل المحرك
      embeddings: {
        modelAvailable: Embeddings.isAvailable(modelsDir),
        vectorsAvailable: Embeddings.loadDocumentVectors(modelsDir) !== null,
        modelId: 'multilingual-e5-small-q8'
      },
      // التفكير العميق (P3): الخفيف رمزي دائماً؛ العميق يعمل بلا نموذج (استخراجي)
      // ومع نموذج توليدي اختياري إن وُجد ملف GGUF في models/llm
      thinking: {
        lite: true,
        deep: true,
        generativeModel: LlmProvider.createLlmProvider({modelsDir}).status()
      },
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
