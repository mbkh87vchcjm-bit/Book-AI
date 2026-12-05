'use strict';

/*
 * مدقّق الأدلة — الخطوة الأخيرة قبل التسليم:
 *  1) يتحقق من أن كل ادعاء جوهري في المخطط مرتبط بدليل مسجّل.
 *  2) يحذف أو يخفّض الادعاءات غير المسندة؛ فالادعاء بلا دليل لا يُنشر.
 *  3) يحسب تغطية الأدلة (full/partial/none) ويفرض الامتناع عند الانعدام.
 *  4) يتحقق من صحة المصادر المُستشهد بها (موجودة في حزمة الاسترجاع).
 */

const {PLAN_KINDS} = require('./answer-planner.cjs');

const CONTENT_BLOCK_TYPES = new Set([
  PLAN_KINDS.TOOL_PROFILE, PLAN_KINDS.TOOL_FIELD, PLAN_KINDS.CONCEPT_PROFILE,
  PLAN_KINDS.COMPARISON, PLAN_KINDS.FINDING_GUIDANCE, PLAN_KINDS.SOURCE_QUOTE
]);

/**
 * تدقيق المخطط ضد حزمة الدليل.
 * يُدخل: planResult + pack {documents, facts}
 * يُخرج: {validBlocks, droppedClaims, validCitations, coverage, abstentionEnforced}
 */
function validate(planResult, pack) {
  const documents = (pack && pack.documents) || [];
  const knownDocs = new Set(documents.map((doc) => doc.id));
  const validCitations = [];
  const droppedCitations = [];
  for (const citation of planResult.citations || []) {
    if (knownDocs.has(citation.documentId)) validCitations.push(citation);
    else droppedCitations.push(citation);
  }

  const validBlocks = [];
  const droppedClaims = [];
  for (const block of planResult.blocks || []) {
    if (!CONTENT_BLOCK_TYPES.has(block.type)) {
      validBlocks.push(block); // كتل إجرائية (رفض/امتناع/نطاق) لا تحتاج دليلاً
      continue;
    }
    const refs = block.evidenceRefs || (block.evidenceRef ? [block.evidenceRef] : []);
    const resolvable = refs.filter((ref) => ref && knownDocs.has(ref.documentId));
    const blockDocs = block.docs || (block.doc ? [block.doc] : []);
    const blockDocOk = blockDocs.every((doc) => knownDocs.has(doc.id));
    if (resolvable.length > 0 && blockDocOk) {
      validBlocks.push(block);
    } else {
      droppedClaims.push({type: block.type, reason: 'unresolved-evidence', refs});
    }
  }

  const contentBlocks = validBlocks.filter((block) => CONTENT_BLOCK_TYPES.has(block.type));
  const totalContentBlocks = (planResult.blocks || []).filter((block) => CONTENT_BLOCK_TYPES.has(block.type)).length;
  let coverage = 'none';
  if (totalContentBlocks > 0 && contentBlocks.length === totalContentBlocks) coverage = 'full';
  else if (contentBlocks.length > 0) coverage = 'partial';

  let abstentionEnforced = false;
  if (planResult.requiresAbstention === true) {
    coverage = 'none';
    abstentionEnforced = true;
  }
  // ضمان: أي إجابة معرفية بلا محتوى مسنّد تتحول إلى امتناع
  if (coverage === 'none' && !planResult.requiresAbstention &&
      !(planResult.blocks || []).some((block) => block.type === PLAN_KINDS.NO_ANSWER)) {
    abstentionEnforced = true;
  }

  return {
    validBlocks,
    droppedClaims,
    validCitations,
    droppedCitations,
    coverage,
    abstentionEnforced
  };
}

/**
 * فحص ادعاء نصي ضد قائمة الحقائق: هل كل رقم معلومة في النص له سند؟
 * (تُستخدم في التقييم الآلي لجودة الربط.)
 */
function checkClaimSupport(claim, facts) {
  const normalized = String(claim || '').trim();
  if (!normalized) return {supported: false, reason: 'empty-claim'};
  const support = (facts || []).find((fact) => {
    const factText = String(fact.claim || '');
    return factText && (normalized.includes(factText) || factText.includes(normalized));
  });
  return support
    ? {supported: true, factId: support.id, evidence: support.evidence}
    : {supported: false, reason: 'no-matching-fact'};
}

/**
 * تصنيف سند الادعاء (مخطط الخطة الأصلي — P3، ضمانة 3.3-2):
 *  - direct    : أغلب مصطلحات الادعاء حرفياً ضمن كتلة أدلة (اقتباس/تغطية ≥ 0.8)
 *  - derived   : استنتاج مشتق (تغطية ≥ 0.4) — يبقى لكن يُوسم «مشتق»
 *  - unverified: بلا سند كافٍ — يُحذف أو يتحول امتناعاً، ولا يُعرض أبداً كحقيقة
 * التصنيف حتمي (تغطية مصطلحات) — والتناقض يُلحقه reflection بحقل conflicting.
 */
function classifyClaimSupport(claim, evidenceTexts) {
  const Normalizer = require('./text-normalizer.cjs');
  const normalizedClaim = Normalizer.normalize(String(claim || ''));
  const claimTerms = normalizedClaim.split(' ').filter((term) => term.length >= 3);
  if (!claimTerms.length) return {support_type: 'unverified', coverage: 0, bestEvidenceIndex: -1};
  const texts = (evidenceTexts || []).map((text) => Normalizer.normalize(String(text || '')));
  let best = {coverage: 0, index: -1};
  texts.forEach((text, index) => {
    if (!text) return;
    let hits = 0;
    for (const term of claimTerms) if (text.includes(term)) hits += 1;
    const coverage = hits / claimTerms.length;
    if (coverage > best.coverage) best = {coverage, index};
  });
  const support_type = best.coverage >= 0.8 ? 'direct' : (best.coverage >= 0.4 ? 'derived' : 'unverified');
  return {
    support_type,
    coverage: Math.round(best.coverage * 100) / 100,
    bestEvidenceIndex: best.index
  };
}

module.exports = {validate, checkClaimSupport, classifyClaimSupport, CONTENT_BLOCK_TYPES};
