'use strict';

/*
 * التحقق الانعكاسي (P3 — آلية التأمل 4): كل ادعاء يُعاد فحصه ضد الأدلة،
 * والتناقض بين المصادر يُكشف ويُصرَّح به ولا يُحسم تعسفاً (ضمانة 3.3-2/4).
 *
 * قواعد كشف التناقض (رمزية، محافظة):
 *  - ادعاءان يشتركان في موضوع (مصطلحان فأكثر) من مستندين مختلفين،
 *    أحدهما منفي والآخر مثبت ← تناقض.
 *  - حكمان متعاكسان على الخاصية نفسها (يعمل دون إنترنت / يتطلب إنترنت)
 *    لنفس الأداة ← تناقض قيمي.
 * الخرج يحمل support_type='conflicting' للادعاءين ويُبقيهما ظاهرين.
 */

const Normalizer = require('./text-normalizer.cjs');
const Tokenizer = require('./tokenizer.cjs');
const EvidenceValidator = require('./evidence-validator.cjs');

/* أزواج العلامات المتعاكسة: (علامة في ادعاء، علامة في ادعاء مضاد) */
const OPPOSING_PAIRS = Object.freeze([
  ['دون', 'يتطلب'], ['دون', 'يحتاج'], ['دون', 'يلزم'], ['بلا', 'يتطلب'],
  ['لا يدعم', 'يدعم'], ['لا يعمل', 'يعمل'], ['لا تدعم', 'تدعم'],
  ['مفتوح المصدر', 'مغلق المصدر'], ['مجاني', 'غير مجاني'],
  ['يعمل دون انترنت', 'يتطلب انترنت'], ['يعمل دون اتصال', 'يتطلب اتصال']
]);

/* علامات النفي/الافتقار (تُعامَل كنفي في قاعدة النفي/الإثبات) */
const NEGATION_MARKERS = Object.freeze(['لا ', 'ليس ', 'ليست ', 'غير ', 'بلا ', 'من غير', 'دون', 'لايعمل', 'لايدعم', 'لا تدعم']);

function termsOf(text) {
  // مصطلحات مُجذَّرة: «بالإنترنت» و«الإنترنت» مصطلح واحد عند المقارنة
  return new Set(
    String(text || '').split(/\s+/)
      .filter((term) => term.length >= 3)
      .map((term) => Tokenizer.stemArabic(Normalizer.normalize(term)))
      .filter((term) => term.length >= 3)
  );
}

function isNegated(text) {
  const normalized = ' ' + Normalizer.normalize(String(text || '')) + ' ';
  return NEGATION_MARKERS.some((marker) => normalized.includes(' ' + marker.trim() + ' ') || normalized.includes(marker));
}

/**
 * كشف التناقض بين ادعاءات مسندة.
 * يُرجع: [{claimA, claimB, documents: [idA, idB], reason}]
 */
function detectContradictions(claims) {
  const list = claims || [];
  const contradictions = [];
  for (let i = 0; i < list.length; i += 1) {
    for (let j = i + 1; j < list.length; j += 1) {
      const a = list[i];
      const b = list[j];
      if (a.document_id && a.document_id === b.document_id) continue; // التناقض بين مصادر مختلفة
      const termsA = termsOf(a.claim);
      const termsB = termsOf(b.claim);
      let shared = 0;
      for (const term of termsA) if (termsB.has(term)) shared += 1;
      if (shared < 2) continue;
      let reason = null;
      // قاعدة النفي/الإثبات
      if (isNegated(a.claim) !== isNegated(b.claim)) reason = 'نفي/إثبات';
      // قاعدة الزوج المتعاكس
      const normalizedA = Normalizer.normalize(a.claim);
      const normalizedB = Normalizer.normalize(b.claim);
      for (const [left, right] of OPPOSING_PAIRS) {
        const aLeft = normalizedA.includes(left), aRight = normalizedA.includes(right);
        const bLeft = normalizedB.includes(left), bRight = normalizedB.includes(right);
        if ((aLeft && bRight) || (aRight && bLeft)) { reason = 'حكمان متعاكسان على الخاصية نفسها'; break; }
      }
      if (!reason) continue;
      contradictions.push({
        claimA: a.claim,
        claimB: b.claim,
        documents: [a.document_id, b.document_id],
        reason,
        verdict: 'conflicting'
      });
    }
  }
  return contradictions;
}

/**
 * التحقق الانعكاسي الكامل على خطوات الاستدلال:
 * 1) إعادة تصنيف كل ادعاء (السند) وحذف غير المسندة.
 * 2) كشف التناقضات ووسم الادعاءين بـ conflicting.
 * يُرجع: {passed, keptClaims, dropped, contradictions}
 */
function reflect(steps) {
  const claims = (steps || []).flatMap((step) => step.claims || []);
  const kept = [];
  const dropped = [];
  for (const claim of claims) {
    const support = EvidenceValidator.classifyClaimSupport(claim.claim, [claim.quote || claim.claim]);
    if (claim.support_type === 'unverified' || support.support_type === 'unverified') {
      dropped.push(claim);
      continue;
    }
    kept.push(claim);
  }
  const contradictions = detectContradictions(kept);
  for (const contradiction of contradictions) {
    for (const claim of kept) {
      if (claim.claim === contradiction.claimA || claim.claim === contradiction.claimB) {
        claim.support_type = 'conflicting';
      }
    }
  }
  return {
    // نجاح التحقق يعني: لا ادعاءات عارية؛ والتناقضات مُعلنة لا مُخفية
    passed: dropped.length === 0,
    keptClaims: kept,
    dropped,
    contradictions
  };
}

module.exports = {reflect, detectContradictions, OPPOSING_PAIRS};
