'use strict';

/*
 * موحّد النصوص — الطبقة الأولى من محرك مِداد الأصلي.
 * يوحّد الكتابة العربية (الهمزات، الألف المقصورة، التاء المربوطة، التشكيل، التطويل)
 * والكتابة الإنجليزية (الأحرف الكبيرة، الترقيم) قبل التحليل،
 * حتى لا يفوّت المحرك مطابقة بسبب اختلافات كتابية فقط.
 */

const ARABIC_DIACRITICS = /[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
const ARABIC_LETTER = /[\u0621-\u064A\u066E-\u06D3]/;
const LATIN_LETTER = /[A-Za-z]/;

/**
 * توحيد قوي للنص لغرض المطابقة والبحث:
 * NFKC + أحرف صغيرة + إزالة التشكيل والتطويل + توحيد الهمزات والألف والتاء.
 */
function normalize(value) {
  let text = String(value == null ? '' : value);
  try { text = text.normalize('NFKC'); } catch (_) {}
  return text
    .toLowerCase()
    .replace(ARABIC_DIACRITICS, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/[ؤئ]/g, '')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}+#./_-]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * توحيد خفيف يحافظ على الترقيم (لعرض الجمل والاقتباسات).
 */
function normalizeSoft(value) {
  let text = String(value == null ? '' : value);
  try { text = text.normalize('NFKC'); } catch (_) {}
  return text
    .replace(ARABIC_DIACRITICS, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * تقسيم النص إلى جمل بسيطة (نقطة، علامة تعجب/استفهام، سطر جديد).
 */
function splitSentences(value) {
  return String(value == null ? '' : value)
    .split(/[.!?\u061F\n\r]+|(?:\.\s)/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

/**
 * كشف لغة السؤال: ar أو en أو mixed بحسب نسبة الحروف.
 */
function detectLanguage(value) {
  const text = String(value == null ? '' : value);
  let arabic = 0;
  let latin = 0;
  for (const ch of text) {
    if (ARABIC_LETTER.test(ch)) arabic += 1;
    else if (LATIN_LETTER.test(ch)) latin += 1;
  }
  const total = arabic + latin;
  if (!total) return 'en';
  const ratio = arabic / total;
  if (ratio >= 0.6) return 'ar';
  if (ratio <= 0.25) return 'en';
  return 'mixed';
}

/** هل النص عربي في معظمه؟ */
function isArabic(value) {
  return detectLanguage(value) === 'ar';
}

module.exports = {normalize, normalizeSoft, splitSentences, detectLanguage, isArabic, ARABIC_DIACRITICS};
