'use strict';

/*
 * مصنّف نية السؤال — يحدد نوع السؤال من بين النوايا المدعومة،
 * بمنهجية هجينة:
 *  (أ) قواعد أوزان سياقية (عبارات وبنى نحوية عربية وإنجليزية).
 *  (ب) نموذج إحصائي مدرّب محلياً (TF-IDF + Naive Bayes) إن وُجد في models/.
 * القواعد تحسم الحالات البنوية (مقارنة/امتناع/نطاق)، والنموذج الإحصائي
 * يدعم الحالات الحرة، والنتيجة تُدمج بوزنين محسوبين.
 */

const Normalizer = require('./text-normalizer.cjs');
const path = require('node:path');
const fs = require('node:fs');

const INTENTS = Object.freeze([
  'tool_lookup', 'tool_compare', 'concept_definition', 'concept_compare',
  'finding_interpretation', 'source_question', 'follow_up', 'no_answer_check',
  'out_of_scope', 'general_explain'
]);

// قواعد النوايا: كل قاعدة = عبارات محفزة + وزن + شرط اختياري
const RULES = Object.freeze([
  {
    intent: 'follow_up', weight: 55, any: [
      'وماذا عن', 'ماذا عن', 'وبالنسبة', 'وبالنسبه', 'اشرحها', 'اشرحه', 'اكثر', 'بالتفصيل',
      'وما الفرق بينهما', 'ما الفرق بينهما', 'هل هي', 'هل هو', 'كيف ذلك', 'لم افهم',
      'اعطني مثالا', 'اذكر مثالا', 'ما مميزاتها', 'ما عيوبها', 'وماذا بعد', 'والثاني',
      'يعمل معها', 'ومعها', 'ومعه', 'يعمل معه',
      'what about it', 'what about them', 'how so', 'elaborate', 'explain more',
      'give another example', 'what does that mean', 'and then', 'another example'
    ]
  },
  {
    intent: 'out_of_scope', weight: 100, any: [
      'طقس', 'احوال', 'الجو', 'مباراة', 'كرة القدم', 'رياضة', 'طبخ', 'وصفة', 'أسعار', 'اسعار',
      'عملة', 'بيت كوين', 'أخبار', 'اخبار', 'فيلم', 'اغنية', 'اغانى', 'وصفات', 'برمجة لعبة',
      'سيارة عائلية', 'شراء سيارة', 'بيع سيارة', 'أفضل سيارة', 'شقة للسكن', 'ايجار شقة',
      'مطعم جيد', 'افضل مطعم', 'طبيب باطنة', 'حجز تذاكر', 'سعر تذكرة',
      'ملابس جديدة', 'عرض ازياء',
      'weather', 'football', 'recipe', 'movie', 'music', 'stock price', 'celebrity', 'news today',
      'family car', 'buy a car', 'apartment', 'restaurant', 'doctor', 'medicine', 'flight tickets', 'fashion'
    ]
  },
  {
    intent: 'tool_compare', weight: 60, any: [
      'قارن', 'مقارنة', 'الفرق بين', 'ما الفرق', 'افضل من', 'أفضل من', 'ايهم افضل', 'أيهما أفضل',
      'مميزات وعيوب', 'عيوب ومميزات', 'قياس مع', 'compare', 'comparison', 'difference between',
      'differences between', 'versus', ' vs ', 'better than', 'which is better', 'pros and cons'
    ]
  },
  {
    intent: 'concept_compare', weight: 58, any: [
      'الفرق بين المفهومين', 'الفرق بينهما', 'قارن بين المفهومين', 'ما يميز', 'لا يختلط',
      'distinction between', 'difference between the concepts', 'how do they differ', 'is not the same as'
    ]
  },
  {
    intent: 'finding_interpretation', weight: 60, any: [
      'فسر', 'تفسير', 'اشرح النتيجة', 'شرح النتيجة', 'ماذا يعني هذا التنبيه', 'مخرجات الفحص',
      'نتيجة التحليل', 'تقرير الفحص', 'تحذير', 'خطر', 'ثغرة مكتشفة', 'ثغرات مكتشفة',
      'interpret', 'interpretation', 'explain the finding', 'explain this finding', 'scan result',
      'scan report', 'what does this alert', 'false positive', 'severity', 'results mean', 'report mean'
    ]
  },
  {
    intent: 'source_question', weight: 55, any: [
      'في الصفحة', 'بالصفحة', 'حسب المرجع', 'في المرجع', 'من المصدر', 'حسب المصدر', 'رقم الصفحة',
      'المصدر الرسمي', 'التوثيق الرسمي', 'ما مصدر', 'مصدر هذه', 'مصدر هذه الإجابة', 'مصدر هذه المعلومة',
      'من أين حصلت', 'من اين حصلت', 'من أين جبت',
      'يذكر المرجع', 'يقول المرجع', 'ورد في المرجع', 'المرجع عن', 'ماذا يذكر', 'ماذا يقول',
      'in the document', 'in the reference', 'according to the source',
      'page number', 'which page', 'the documentation states', 'the reference says', 'the reference mentions',
      'what does the reference', 'from the book',
      'where did this information', 'where did you get', 'where is this from', 'what is the source', 'source of this'
    ]
  },
  {
    intent: 'no_answer_check', weight: 55, any: [
      'هل يوجد', 'هل تتوفر', 'هل عندكم', 'هل لديك', 'هل مقترح', 'هل متوفر', 'هل يمكنكم',
      'هل تملكون', 'توثيق ل', 'معلومات عن', 'سجل عن',
      'هل هناك دليل', 'هل يوجد مصدر', 'هل هناك ما يؤكد', 'هل يوجد ما يثبت', 'دليل على هذا', 'هل يمكن التحقق',
      'do you have', 'does the', 'is there any', 'is there a record', 'do you support', 'available in the', 'covered by the'
    ]
  },
  {
    intent: 'tool_lookup', weight: 45, any: [
      'ما وظيفة', 'ما هي وظيفة', 'وظيفة الاداة', 'وظيفة هذه الاداة', 'عرف الاداة', 'عرف هذه الاداة',
      'اشرح الاداة', 'اشرح هذه الاداة', 'ما الاداة', 'ما هي الاداة', 'لماذا نستخدم', 'متى نستخدم',
      'استخدامات', 'استخدم الاداة', 'شغل الاداة', 'تشغيل الاداة', 'مدخلات', 'مخرجات', 'متطلبات',
      'اي اداة', 'أي أداة', 'اي اداه', 'ب اي اداة', 'اي الادوات', 'انسب اداة', 'افضل اداة',
      'ما الذي يفعله', 'ما الذي تفعله', 'ماذا يفعل', 'ماذا تفعل', 'ما يفعله', 'وظيفتها', 'عملها',
      'what does', 'what is the tool', 'explain the tool', 'tool for', 'what is this tool',
      'which tool', 'what tool', 'best tool', 'how do i use', 'how to use', 'inputs of', 'outputs of', 'requirements for', 'purpose of'
    ]
  },
  {
    intent: 'concept_definition', weight: 45, any: [
      'ما المقصود', 'ما المقصود ب', 'ما تعريف', 'تعريف', 'ما معنى', 'ما هو المفهوم', 'ما هي المفهوم',
      'اشرح المفهوم', 'اشرح مفهوم', 'معنى', 'ما هو', 'ما هي', 'مفهوم',
      'عرف مفهوم', 'عرف المفهوم', 'عرفني على مفهوم',
      'what is the meaning', 'what is a', 'what is an', 'define', 'definition of', 'meaning of',
      'explain the concept', 'explain this concept', 'concept of'
    ]
  },
  {
    intent: 'general_explain', weight: 30, any: [
      'اشرح', 'شرح', 'وضح', 'تفصيل', 'بالتفصيل', 'كيف يعمل', 'كيف تعمل', 'ما الفائدة',
      'explain', 'describe', 'elaborate', 'how does it work', 'how do they work', 'tell me about',
      'general overview', 'an overview', 'overview of', 'overview', 'in general', 'لمحة عامة'
    ]
  }
]);

let trainedModel = null;

/** تحميل نموذج النوايا المدرّب محلياً إن وُجد. */
function loadTrainedModel(modelsDir) {
  if (trainedModel !== null) return trainedModel;
  const target = modelsDir
    ? path.join(modelsDir, 'intent-model.v1.json')
    : path.join(__dirname, '..', '..', '..', '..', 'models', 'intent-model.v1.json');
  try {
    trainedModel = JSON.parse(fs.readFileSync(target, 'utf8'));
  } catch (_) {
    trainedModel = false;
  }
  return trainedModel;
}

/** تهيئة نموذج بديل عند إعادة التدريب (تستخدمه سكربتات التدريب والاختبارات). */
function setTrainedModel(model) {
  trainedModel = model || false;
}

function ruleScore(state) {
  const text = ' ' + Normalizer.normalize(state.text) + ' ';
  const scores = Object.fromEntries(INTENTS.map((intent) => [intent, 0]));
  for (const rule of RULES) {
    for (const phrase of rule.any || []) {
      const needle = ' ' + Normalizer.normalize(phrase) + ' ';
      if (needle.trim().length >= 2 && text.includes(needle.trim())) {
        scores[rule.intent] += rule.weight;
      }
    }
  }
  // إشارات بنيوية من الكيانات — أرضيات حاسمة لا تتوقف على مطابقة عبارة.
  // «كيف» العربية استفسار عن الطريقة وليست أداة مقارنة إطلاقاً،
  // فأسئلة «كيف» تُوجَّه إلى تعريف الأداة أو المفهوم لا إلى المقارنة.
  const toolCount = state.entities && state.entities.tools ? state.entities.tools.length : 0;
  const conceptCount = state.entities && state.entities.concepts ? state.entities.concepts.length : 0;
  const howToAr = /(?:^|\s)كيف(?:\s|$)/.test(text);
  if (howToAr) {
    if (toolCount >= 1) scores.tool_lookup += 50;
    else if (conceptCount >= 1) scores.concept_definition += 50;
  } else {
    if (toolCount >= 2 && conceptCount === 0) scores.tool_compare += 130;
    else if (conceptCount >= 2 && toolCount === 0) scores.concept_compare += 130;
    else if (toolCount + conceptCount >= 2) scores.tool_compare += 45;
    if (toolCount === 1 && conceptCount === 0) scores.tool_lookup += 50;
    if (conceptCount === 1 && toolCount === 0) scores.concept_definition += 50;
  }
  // ذكر الأداة/الأدوات في السؤال إشارة مهمة إلى طلب أدوات (توصية أو اختيار)
  // ملاحظة: بعد التوحيد تصبح «أداة» = «اداه» و«الأدوات» = «الادوات»
  if (/(?:\btool\b|\btools\b|اداه|ادوات)/.test(text)) scores.tool_lookup += 35;
  if (state.isFollowUp) scores.follow_up += 65;
  // نمط إحالي (ضمير/متابعة) حتى بلا سياق محادثة: المتابعة أرجح من أي تطابق عابر
  else if (state.followUpLike) scores.follow_up += 40;
  return scores;
}

/** ترجيح النموذج الإحصائي (إن وُجد) على مستوى الكلمات والمقاطع الحرفية.
 *  النموذج مساعد لا مسيطِر: يجمع فقط الخصائص المشاهدة (بلا عقوبة للغياب)،
 *  ويحوَّل ناتجه إلى احتمالات مقنّنة لا تتجاوز مساهمتها 30 نقطة،
 *  فتبقى القواعد البنوية الفيصل ويكسّر النموذج الإحصائي التعادل فقط.
 *  فئة لم تشهد أي خاصية من السؤال لا تُدخَل في التصويت إطلاقاً؛
 *  إذ لا يصحّ أن تسبق الفئات التي شاهدت أدلة فعلية بمجرد سبقها. */
function trainedScore(state, model) {
  const scores = Object.fromEntries(INTENTS.map((intent) => [intent, -Infinity]));
  const matched = Object.fromEntries(INTENTS.map((intent) => [intent, 0]));
  if (!model || !model.classes) return null;
  const features = Array.isArray(state.features) ? state.features : [];
  for (const [intent, params] of Object.entries(model.classes)) {
    let score = params.logPrior || 0;
    let count = 0;
    for (const feature of features) {
      const likelihood = params.logLikelihood && params.logLikelihood[feature];
      if (typeof likelihood === 'number') {
        score += likelihood;
        count += 1;
      }
    }
    if (count > 0) {
      scores[intent] = score;
      matched[intent] = count;
    }
  }
  return {scores, matched};
}

function toBoundedBoosts(trained) {
  const boosts = Object.fromEntries(INTENTS.map((intent) => [intent, 0]));
  if (!trained || !trained.scores) return boosts;
  // تصويت الفئات التي شاهدت خصائص فعلية من السؤال فقط
  const credible = Object.entries(trained.scores)
    .filter(([intent, value]) => Number.isFinite(value) && trained.matched && trained.matched[intent] > 0);
  if (!credible.length) return boosts;
  const max = Math.max(...credible.map(([, value]) => value));
  let total = 0;
  for (const [, value] of credible) total += Math.exp(value - max);
  for (const [intent, value] of credible) {
    boosts[intent] = Math.round((Math.exp(value - max) / total) * 30);
  }
  return boosts;
}

/**
 * تصنيف النية.
 * يُدخل: {text, entities?, isFollowUp?, features?}
 * يُخرج: {intent, confidence, scores}
 */
function classify(state, options) {
  const input = state && typeof state === 'object' ? state : {text: String(state || '')};
  const rules = ruleScore(input);
  const model = loadTrainedModel(options && options.modelsDir);
  const statistical = model ? trainedScore(input, model) : null;

  const combined = Object.fromEntries(INTENTS.map((intent) => [intent, rules[intent]]));
  const boosts = toBoundedBoosts(statistical);
  for (const intent of INTENTS) {
    combined[intent] += boosts[intent];
  }
  let best = 'general_explain';
  let bestScore = -Infinity;
  let bestRule = -Infinity;
  for (const [intent, score] of Object.entries(combined)) {
    // كاسر التعادل لصالح القاعدة: النموذج الإحصائي يكسر التعادل لا يصنعه
    if (score > bestScore || (score === bestScore && rules[intent] > bestRule)) {
      best = intent; bestScore = score; bestRule = rules[intent];
    }
  }
  const sorted = Object.values(combined).sort((a, b) => b - a);
  const margin = sorted.length > 1 ? sorted[0] - sorted[1] : sorted[0] || 0;
  const confidence = Math.max(0, Math.min(1, bestScore > 0 ? 0.55 + margin / 200 : 0.4));
  // النموذج الإحصائي لا يتوَّج وحده أبداً: بلا إشارة قاعدة يبقى التصنيف «شرح عام»
  const ruleMax = Math.max(...Object.values(rules));
  return {intent: (bestScore > 0 && ruleMax > 0) ? best : 'general_explain', confidence, scores: combined};
}

module.exports = {INTENTS, RULES, classify, loadTrainedModel, setTrainedModel};
