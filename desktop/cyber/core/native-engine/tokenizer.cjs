'use strict';

/*
 * المجزّئ اللغوي — يقسّم النص العربي والإنجليزي إلى وحدات (tokens)
 * مع تحديد نوع كل وحدة وحركتها (عربي/لاتيني/رقم/رمز أداة مثل C++ و.NET)،
 * ويوفّر تجذيراً خفيفاً للعربية وسلاسل أحرفية (char n-grams) للمطابقة الضبابية.
 */

const Normalizer = require('./text-normalizer.cjs');

const STOP_WORDS = new Set([
  // كلمات وقف عربية
  'من','في','على','الى','عن','مع','ثم','ما','ماذا','هي','هو','هل','كيف','متى','اين','لماذا',
  'هذا','هذه','ذلك','تلك','التي','الذي','الذين','انا','نحن','انت','انتم','هم','هن',
  'اريد','ابغى','احتاج','محتاج','يمكن','ممكن','يكون','ليكون','ليس','ليست','قد','لا','لم','لن',
  'او','و','اما','اي','ايش','كل','بعض','عند','بين','عندما','حتى','اذا','لو','كي','لدي','لدينا',
  'هل','حين','الان','اليوم','غدا','امس','هنا','هناك','حيث','الذي','بها','به','له','لها','منه','منها',
  'عنه','عنها','ايه','ليش','وين','وش','هاي','هذاك','ادوات','اداه','الاداه','الادوات',
  // كلمات هيكلية للسؤال لا تحمل إشارة استرجاع
  'وظيفه','وظائف','مقصود','اجابه','سؤال','اسئله','تفصيل','تفاصيل','شيء','شئ',
  'ذكر','اذكر','اسمه','يسمى','تعني','مراد','عرض','اذكرها','حيثيات','ضمن','داخله','داخلها',
  // كلمات وقف إنجليزية
  'the','a','an','and','or','to','for','of','is','are','was','were','be','been','being',
  'what','which','how','when','where','why','who','whom','can','could','should','would',
  'will','shall','may','might','must','do','does','did','done','please','help','me','i',
  'we','my','our','your','it','its','this','that','these','those','with','from','into',
  'about','in','on','at','by','as','use','using','tool','tools','need','want','best','tell'
]);

/**
 * تقسيم النص إلى وحدات مع خصائص كل وحدة.
 * يُرجع: [{text, normalized, script:'ar'|'en'|'digit'|'symbol', kind:'word'|'number'|'toolish'}]
 */
function tokenize(value) {
  const raw = String(value == null ? '' : value);
  const pieces = raw.split(/[^\p{L}\p{N}+#./_-]+/gu).filter(Boolean);
  return pieces.map((text) => {
    const normalized = Normalizer.normalize(text);
    const script = /[\u0621-\u064A\u066E-\u06D3]/.test(text) ? 'ar'
      : (/^[0-9]+$/.test(text) ? 'digit' : (/^[A-Za-z]/.test(text) ? 'en' : 'symbol'));
    const kind = /^[0-9]+$/.test(text) ? 'number'
      : (/[+#./_-]/.test(text) && /[A-Za-z]/.test(text) ? 'toolish' : 'word');
    return {text, normalized, script, kind};
  }).filter((token) => token.normalized.length > 0);
}

/**
 * تجذير خفيف للكلمة العربية:
 * يزودف بعض أدوات الربط والتعريف ونهايات الجمع والضمائر الشائعة.
 * التجذير محافظ عمدًا حتى لا يُتلف المصطلحات المتخصصة.
 */
function stemArabic(word) {
  let stem = Normalizer.normalize(word);
  if (!stem) return stem;
  stem = stem.replace(/^(?:وال|بال|كال|فال|لل|ال)/, '');
  if (stem.length >= 4) stem = stem.replace(/^[وفبكل]/, '');
  if (stem.length >= 4) stem = stem.replace(/(?:ات|ون|ين|ان|ها|هم|كم|نا|يه|ي|ك|ه)$/, '');
  return stem.length >= 2 ? stem : Normalizer.normalize(word);
}

/**
 * سلاسل أحرفية بطول n للمطابقة الضبابية والتشابه المورفولوجي العربي.
 */
function charNgrams(value, n) {
  const text = Normalizer.normalize(value).replace(/\s+/g, '');
  const size = Number.isSafeInteger(n) && n > 0 ? n : 3;
  const grams = [];
  if (text.length <= size) {
    if (text) grams.push(text);
    return grams;
  }
  for (let i = 0; i + size <= text.length; i += 1) grams.push(text.slice(i, i + size));
  return grams;
}

/** هل الكلمة من كلمات الوقف؟ */
function isStopword(word) {
  return STOP_WORDS.has(Normalizer.normalize(word));
}

/**
 * الوحدات المعنوية فقط: غير الوقف وبطول مناسب، مع تجذير عربي.
 * يُرجع: [{term, stem, original}]
 */
function significantTokens(value) {
  const seen = new Set();
  const result = [];
  for (const token of tokenize(value)) {
    if (token.kind === 'number') continue;
    if (isStopword(token.normalized)) continue;
    if (token.normalized.length < 2) continue;
    const stem = token.script === 'ar' ? stemArabic(token.normalized) : token.normalized;
    const key = stem || token.normalized;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({term: token.normalized, stem: key, original: token.text});
  }
  return result;
}

module.exports = {tokenize, stemArabic, charNgrams, isStopword, significantTokens, STOP_WORDS};
