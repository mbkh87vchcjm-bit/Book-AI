'use strict';

/*
 * فهم السؤال — يجمع مخرجات الطبقات السابقة في تمثيل موحّد واحد:
 * النص، اللغة، الوحدات، الجذور، النية، الكيانات، كونه متابعة، ووحدات التركيز.
 * كما يحلّ ضمائر المتابعة («اشرحها»، «وماذا عن الثاني؟») بالربط بسياق المحادثة.
 */

const Normalizer = require('./text-normalizer.cjs');
const Tokenizer = require('./tokenizer.cjs');
const EntityResolver = require('./entity-resolver.cjs');
const IntentClassifier = require('./intent-classifier.cjs');

/** استخراج كيانات الأسئلة السابقة لربط الضمائر بها. */
function carryOverEntities(history) {
  const carried = {tools: [], concepts: []};
  if (!Array.isArray(history)) return carried;
  const turns = history.slice(-4);
  for (const turn of turns) {
    const text = turn && turn.role === 'user' ? turn.content : null;
    if (!text) continue;
    const entities = EntityResolver.resolve(text);
    for (const tool of entities.tools) {
      if (!carried.tools.some((item) => item.id === tool.id)) carried.tools.push(tool);
    }
    for (const concept of entities.concepts) {
      if (!carried.concepts.some((item) => item.id === concept.id)) carried.concepts.push(concept);
    }
  }
  return carried;
}

/**
 * بناء تمثيل السؤال الكامل.
 * يُدخل: السؤال + سجل المحادثة (اختياري).
 * يُخرج: {text, language, normalized, tokens, focus, entities, isFollowUp, carried, intent, intentConfidence}
 */
function understand(question, history, options) {
  const text = String(question == null ? '' : question).trim().slice(0, 4000);
  const normalized = Normalizer.normalize(text);
  const language = Normalizer.detectLanguage(text);
  const tokens = Tokenizer.tokenize(text);
  const focus = Tokenizer.significantTokens(text);
  const carried = carryOverEntities(history);

  // ضمائر المتابعة: إن كان السؤال ضميراً قصيراً فاستبدل الكيانات بحمل السياق
  let entities = EntityResolver.resolve(text);
  const shortFollowUp = text.length <= 30 && (/(?:ها|ه|هما|هم|ذلك|هذا|الثاني|الثانيه|them|it)\b/i.test(text) || text.length <= 12);
  if ((entities.tools.length === 0 && entities.concepts.length === 0) && (shortFollowUp || (carried.tools.length + carried.concepts.length > 0 && text.length <= 24))) {
    entities = {
      tools: carried.tools.map((tool) => ({...tool, method: 'conversation-context', score: 60})),
      concepts: carried.concepts.map((concept) => ({...concept, method: 'conversation-context', score: 60})),
      categories: entities.categories
    };
  }

  const followUpLike = isFollowUpLike(text, entities);
  const isFollowUp = !!(history && history.length && followUpLike);
  const classification = IntentClassifier.classify({
    text, entities, isFollowUp, followUpLike, features: buildFeatures(text)
  }, options);

  return {
    text,
    language,
    normalized,
    tokens,
    focus,
    entities,
    isFollowUp,
    followUpLike,
    carried,
    intent: classification.intent,
    intentConfidence: classification.confidence,
    intentScores: classification.scores
  };
}

function isFollowUpLike(text, entities) {
  const query = Normalizer.normalize(text);
  if (!query) return false;
  const patterns = [
    /(?:اشرح|وضح|فصل|وسع).{0,18}(?:ها|ه|هما|ذلك|اكثر|بالتفصيل)/,
    /(?:اكمل|تابع|استمر|زدني|مثال اخر|مثال ثاني|ما الفرق بينهما|ماذا عن|وماذا عن|وبالنسبه|هل هي|هل هو|كيف ذلك|لم افهم|ما قصدك|اعطني مثالا|اذكر مثالا|ما مميزاتها|ما عيوبها)/,
    /^(?:لماذا|كيف|وماذا بعد|والثاني|والثانيه)[؟?!. ]*$/
  ];
  const englishPatterns = [
    /\b(?:what about it|what about them|why is that|how so|continue|go on|elaborate|explain more|give another example|what does that mean)\b/,
    /^(?:why|how|and then|more|another example|what about it)[?.! ]*$/
  ];
  const hasPronoun = entities.tools.length === 0 && entities.concepts.length === 0 &&
    /(?:ها|ه|هما|ذلك|them|it)\b/i.test(text);
  return patterns.some((pattern) => pattern.test(query)) ||
    englishPatterns.some((pattern) => pattern.test(query)) || hasPronoun;
}

/**
 * خصائص إحصائية للنموذج المدرّب: كلمات + مقاطع حرفية ثلاثية.
 */
function buildFeatures(text) {
  const features = new Set();
  for (const token of Tokenizer.significantTokens(text)) {
    features.add('w:' + token.stem);
    for (const gram of Tokenizer.charNgrams(token.term, 3)) features.add('c:' + gram);
  }
  return Array.from(features);
}

module.exports = {understand, carryOverEntities, buildFeatures};
