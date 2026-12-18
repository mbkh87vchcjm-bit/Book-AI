'use strict';

/*
 * الصرافة العربية (P1) — محلل صرفي خفيف بجداول مبنية محلياً.
 *
 * الفلسفة: المحافظة أولاً. نزيل ما هو مؤكد من أدوات التعريف والجمع
 * والضمائر، ونترك للمصطلح المتخصص جذره. التحليل إرشادي للاسترجاع
 * (يُطبَّق على الطرفين: الوثيقة والاستعلام بنفس القواعد) وليس تصحيحاً لغوياً.
 *
 * القرارات المُجرَّبة (اختبارات الوحدة توثقها):
 *  - السوابق الأحادية «و/ف» فقط؛ «ب/ك/ل» تُعامل مع ال(التعريف) في المركّبات
 *    (بال/كال/لل) لأن وصلها المفرد نادر ويبتلع جذوراً حقيقية («برمجة»).
 *  - اللواحق تُزال الأطول أولاً وبحد أدنى للجذر 3، ودورتان فقط (جمع + ضمير).
 *  - الهمزتان المزدوجتان (ؤ/ئ) تُحذفان في التوحيد فتتوحّد مقاعد الهمزة
 *    (مسؤول/مسئول) — التوحيد في text-normalizer وليس هنا.
 */

const Normalizer = require('./text-normalizer.cjs');

// ——— جداول الصرف ———

// أدوات التعريف المركّبة (حروف الجر/العطف + ال) — تُزال أولاً
const DEFINITE_COMPOUNDS = Object.freeze(['وال', 'بال', 'كال', 'فال', 'لل']);

// سابق أحادي مسموح: الواو والفاء فقط (عطف/استقبال) — بشرط بقاء جذر واضح
const PROCLITICS = Object.freeze(['و', 'ف']);

// أحرف يبدأ بها المرفوض غالباً بعد السابقة الأحادية (كلمات ضعيفة/مصدر)
const WEAK_START = Object.freeze(new Set(['و', 'ي', 'ا', 'ه', 'ت', 'ن']));

// اللواحق: من الأطول إلى الأقصر حتى لا تُقطع اللاحقة الأطول نصفين
// (ضمائر الملكية والجمع والنسبية والمثنى)
const SUFFIXES = Object.freeze([
  'يات', 'وات', 'يين', 'يان', 'تين', 'تان',
  'ات', 'ون', 'ين', 'ان', 'ها', 'هم', 'هن', 'كم', 'كن', 'نا', 'يه', 'ية',
  'ي', 'ك', 'ه', 'ا', 'ت', 'ن'
]);

// الحد الأدنى لطول الجذر بعد كل إزالة — دونه نتراجع (حماية المصطلحات)
const MIN_STEM = 3;

// كلمات وظيفية محفوظة — لا تُجرَّد مهما انتهت بلواحق (أدوات موصولة/إشارية)
const PROTECTED = Object.freeze(new Set([
  'الذي', 'التي', 'الذين', 'اللذان', 'اللتان', 'هذا', 'هذه', 'ذلك', 'تلك', 'هولاء', 'اوليك'
]));

/**
 * تجذير/تحليل كلمة عربية واحدة.
 * يُرجع: {stem, prefixes: [], suffixes: [], removed: boolean}
 */
function analyze(word) {
  const normalized = Normalizer.normalize(word);
  const fallback = {stem: normalized, prefixes: [], suffixes: [], removed: false};
  if (!normalized || !/[\u0621-\u064A\u066E-\u06D3]/.test(normalized)) return fallback;
  if (PROTECTED.has(normalized)) return fallback;

  let current = normalized;
  const prefixes = [];
  const suffixes = [];

  // 1) أدوات التعريف المركّبة ثم ال
  let strippedCompound = false;
  for (const compound of DEFINITE_COMPOUNDS) {
    if (current.startsWith(compound) && current.length - compound.length >= MIN_STEM) {
      prefixes.push(compound);
      current = current.slice(compound.length);
      strippedCompound = true;
      break;
    }
  }
  if (!strippedCompound && current.startsWith('ال') && current.length - 2 >= MIN_STEM) {
    prefixes.push('ال');
    current = current.slice(2);
  }

  // 2) سابق أحادي (و/ف فقط) — يُرفض إذا بدأ الباقي بحرف ضعيف
  if (current.length >= 4 && PROCLITICS.includes(current[0]) && !WEAK_START.has(current[1])) {
    prefixes.push(current[0]);
    current = current.slice(1);
  }

  // 3) اللواحق: حتى دورتين (جمع + ضمير مثل «شبكاتها»)
  for (let round = 0; round < 2; round += 1) {
    let stripped = false;
    for (const suffix of SUFFIXES) {
      if (current.endsWith(suffix) && current.length - suffix.length >= MIN_STEM) {
        suffixes.push(suffix);
        current = current.slice(0, current.length - suffix.length);
        stripped = true;
        break;
      }
    }
    if (!stripped) break;
  }

  // 4) الحد الأدنى للجذر — وإلا نرجع للكلمة المطبَّعة كما هي
  if (current.length < MIN_STEM) return fallback;

  return {stem: current, prefixes, suffixes, removed: prefixes.length > 0 || suffixes.length > 0};
}

/** تجذير سريع: الجذر فقط. */
function stem(word) {
  return analyze(word).stem;
}

module.exports = {analyze, stem, DEFINITE_COMPOUNDS, PROCLITICS, SUFFIXES, MIN_STEM};
