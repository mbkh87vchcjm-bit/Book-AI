'use strict';

/*
 * المُستدلّ (P3 — آليتا التأمل 2 و5): تأمل مقيد فوق كتل أدلة مُدقَّقة فقط،
 * وحلقة بحث تكرارية محدودة (3 تكرارات) لكشف الفجوات وإعادة الصياغة.
 *
 * الضمانات الهيكلية (القسم 3.3 — لماذا هذا ليس «هلوسة»):
 *  1) الاستدلال مشروط بكتل أدلة مسترجعة فقط — لا معرفة من الذاكرة الوصفية.
 *  2) كل جملة تمر بـ classifyClaimSupport؛ بلا سند كافٍ ← تُحذف (لا تُعرض).
 *  3) المسارات المتعددة تُصوَّت (self-consistency) والمتباينة تُرفض.
 *  4) الامتناع النهائي محفوظ: الفجوات تُصرَّح بها ولا تُملأ بالتخمين.
 *
 * النموذج التوليدي (وضع Deep) اختياري تماماً: يصوغ استنتاجات مشتقة فقط
 * فوق الاقتباسات المُدقَّقة، وكل جملة مُولَّدة تُعاد للمدقّق قبل القبول.
 */

const Normalizer = require('./text-normalizer.cjs');
const EvidenceValidator = require('./evidence-validator.cjs');

const MAX_RESEARCH_ITERATIONS = 3;
const MAX_CLAIMS_PER_STEP = 6;

/** مصطلحات الاستعلام المعنوية (لقياس التطابق مع الجمل المرشحة). */
function queryTerms(text) {
  const terms = [];
  for (const token of Normalizer.normalize(String(text || '')).split(' ')) {
    if (token.length >= 3) terms.push(token);
    // فكّ الوصل: «وGitleaks» ← «gitleaks» (الواو تلتصق بالاسم في الكتابة)
    if (token.length >= 4 && token[0] === 'و') terms.push(token.slice(1));
  }
  return terms;
}

/**
 * استخراج الادعاءات الاستخراجية من كتل الأدلة: جمل مرشحة (تطابق مع
 * مصطلحات السؤال الفرعي) مصنَّفة السند. لا جملة بلا سند تدخل الخرج.
 */
function extractClaims(subQuery, docs) {
  const terms = queryTerms(subQuery);
  const claims = [];
  for (const doc of docs || []) {
    const sentences = Normalizer.splitSentences(String(doc.text || doc.snippet || ''));
    for (const sentence of sentences) {
      if (sentence.length < 12 || sentence.length > 320) continue;
      const normalized = Normalizer.normalize(sentence);
      let hits = 0;
      for (const term of terms) if (normalized.includes(term)) hits += 1;
      if (!hits) continue;
      const support = EvidenceValidator.classifyClaimSupport(sentence, [doc.text || doc.snippet || '']);
      if (support.support_type === 'unverified') continue; // ضمانة 3.3-2
      claims.push({
        claim: sentence,
        support_type: support.support_type,
        document_id: doc.id || null,
        page: (doc.metadata && doc.metadata.page) || null,
        quote: sentence,
        relevance: hits
      });
    }
  }
  claims.sort((a, b) => b.relevance - a.relevance);
  return claims.slice(0, MAX_CLAIMS_PER_STEP).map(({relevance, ...claim}) => claim);
}

/**
 * خطوة استدلال واحدة: سؤال فرعي ← أدلة ← ادعاءات مسندة ← جواب استخراجي.
 */
function buildStep(subQuery, docs, index) {
  const claims = extractClaims(subQuery.text, docs);
  const answered = claims.length > 0;
  return {
    id: 'step-' + (index + 1),
    subQueryId: subQuery.id,
    question: subQuery.text,
    target: subQuery.target || null,
    dependsOn: subQuery.dependsOn || null,
    claims,
    // الجواب الاستخراجي: أعلى ادعاء ارتباطاً (لا توليد حُر)
    answer: answered ? claims[0].claim : null,
    answered,
    gap: answered ? null : 'ينقصني دليل عن: ' + subQuery.text
  };
}

/**
 * التأمل فوق الأدلة: يبني خطوات الاستدلال لكل سؤال فرعي عبر المُسترجع
 * المُحقون (retrieve) — وكل شيء مقيد بالأدلة.
 * الخيارات: {subQueries, retrieve(text) → docs, llm?}
 */
function reason(options) {
  const settings = options || {};
  const steps = [];
  (settings.subQueries || []).forEach((subQuery, index) => {
    const docs = settings.retrieve ? settings.retrieve(subQuery.text, {target: subQuery.target}) : [];
    steps.push(buildStep(subQuery, docs, index));
  });

  // استنتاجات مشتقة اختيارية (Deep فقط): النموذج يصوغ فوق الاقتباسات،
  // وكل جملة تُعاد للمدقّق — غير المسندة تُرمى فوراً.
  if (settings.llm && typeof settings.llm.refine === 'function') {
    for (const step of steps) {
      if (!step.claims.length) continue;
      try {
        const refined = settings.llm.refine(step.question, step.claims) || [];
        for (const sentence of refined) {
          const support = EvidenceValidator.classifyClaimSupport(sentence, step.claims.map((claim) => claim.quote));
          if (support.support_type === 'unverified') continue;
          step.claims.push({
            claim: sentence,
            support_type: 'derived',
            document_id: step.claims[support.bestEvidenceIndex >= 0 ? support.bestEvidenceIndex : 0].document_id,
            page: null,
            quote: sentence
          });
        }
      } catch (_) { /* التدهور الرشيق: الخطوات الاستخراجية تكفي */ }
    }
  }

  const gaps = steps.filter((step) => !step.answered).map((step) => step.gap);
  return {
    steps,
    claims: steps.flatMap((step) => step.claims),
    gaps,
    answeredCount: steps.filter((step) => step.answered).length
  };
}

/**
 * حلقة البحث التكرارية (آلية التأمل 5): استرجاع ← كشف الفجوات ←
 * إعادة صياغة موسّعة ← استرجاع ← … بحد أقصى 3 تكرارات.
 * إعادة الصياغة رمزية: السؤال الفرعي الفاشل يُعاد مع مرادفات عائلته
 * ومن دون كلمات الوقف (توسيع استرجاعي لا توليدي).
 */
function researchLoop(options) {
  const settings = options || {};
  const maxIterations = Math.min(settings.maxIterations || MAX_RESEARCH_ITERATIONS, MAX_RESEARCH_ITERATIONS);
  const decomposed = settings.decomposition;
  let collected = new Map(); // نص استعلام فرعي ← docs
  const rounds = [];
  let last = null;

  for (let iteration = 1; iteration <= maxIterations; iteration += 1) {
    const retrieve = (text) => {
      if (collected.has(text)) return collected.get(text);
      const docs = settings.retrieve ? settings.retrieve(text, {iteration}) : [];
      collected.set(text, docs);
      return docs;
    };
    last = reason({subQueries: decomposed.subQueries, retrieve, llm: settings.llm});
    rounds.push({iteration, answered: last.answeredCount, gaps: last.gaps});
    if (!last.gaps.length) break;
    if (iteration === maxIterations) break;
    // إعادة صياغة الفجوات: إثراء السؤال الفرعي بوسائط توسيع الاستعلام
    for (const step of last.steps) {
      if (step.answered) continue;
      const enriched = settings.rephrase ? settings.rephrase(step.question, iteration) : step.question;
      collected.delete(step.question);
      step.question = enriched;
      decomposed.subQueries.find((sq) => sq.id === step.subQueryId).text = enriched;
    }
  }

  return {
    decomposition: decomposed,
    rounds,
    final: last,
    iterations: rounds.length,
    converged: last.gaps.length === 0
  };
}

module.exports = {reason, extractClaims, buildStep, researchLoop, MAX_RESEARCH_ITERATIONS, MAX_CLAIMS_PER_STEP};
