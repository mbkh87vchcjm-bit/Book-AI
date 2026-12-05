'use strict';

/*
 * الاتساق الذاتي (P3 — آلية التأمل 3): N مسارات استدلال مستقلة ←
 * تصويت على الإجابة الاستخراجية؛ الأغلبية تفوز، وإلا امتناع.
 *
 * المسارات تتنوع بتغيير ترتيب كتل الأدلة وترجيحاتها (وبذور مختلفة
 * عند توفّر النموذج التوليدي) — لا مسار يخترع معرفة؛ الجميع مقيد
 * بالأدلة نفسها، والاختلاف بينهم يكشف هشاشة الإجابة فيُرفض.
 */

const Normalizer = require('./text-normalizer.cjs');

const DEFAULT_PATHS = 3;

/** تطبيع «الخلاصة» للتصويت: بلا تشكيل ولا علامات ولا فروق كتابية. */
function normalizeConclusion(text) {
  return Normalizer.normalize(String(text || '')).replace(/\s+/g, ' ').trim();
}

/**
 * تشغيل N مسارات: pathFn(variantIndex) → {conclusion, steps?, claims?}.
 * التنويعات: ترتيب كتل أدلة معكوس/مُتباعد — تُمرَّر لـpathFn.
 */
function runPaths(pathFn, options) {
  const settings = options || {};
  const count = Math.max(2, Math.min(settings.paths || DEFAULT_PATHS, 7));
  const variants = [];
  for (let i = 0; i < count; i += 1) variants.push({index: i, order: i % 2 === 0 ? 'forward' : 'reversed', shift: i});
  return variants.map((variant) => {
    try {
      const result = pathFn(variant) || {};
      return {variant, conclusion: normalizeConclusion(result.conclusion), raw: result};
    } catch (error) {
      return {variant, conclusion: '', raw: {error: error.message}};
    }
  });
}

/**
 * التصويت: الأغلبية المطلقة على خلاصة واحدة (تطابق مُطبَّع) تفوز.
 * يُرجع: {winner, agreement, consistent, counts}
 * consistent = false ← المسار العام يُصرّح بالتباين ويُفضّل الامتناع.
 */
function vote(pathResults) {
  const counts = new Map();
  for (const result of pathResults || []) {
    const key = result.conclusion || '';
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const total = (pathResults || []).length;
  let winner = null;
  let winnerCount = 0;
  for (const [key, count] of counts) {
    if (!key) continue;
    if (count > winnerCount) { winner = key; winnerCount = count; }
  }
  const agreement = total ? winnerCount / total : 0;
  return {
    winner,
    agreement: Math.round(agreement * 100) / 100,
    consistent: total > 0 && winnerCount > total / 2,
    counts: Array.from(counts.entries()).map(([conclusion, count]) => ({conclusion, count})),
    paths: total
  };
}

module.exports = {runPaths, vote, normalizeConclusion, DEFAULT_PATHS};
