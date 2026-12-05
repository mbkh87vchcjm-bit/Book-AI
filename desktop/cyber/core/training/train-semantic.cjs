'use strict';

/*
 * مدرّب التمثيل الدلالي — Skip-gram مع العينات السلبية (Negative Sampling)
 * يتعلم متجهات الكلمات من نصوص المشروع والمراجع المحلية، دون أي نموذج جاهز.
 * الناتج: models/semantic-model.v1.json — يُستخدم في توسيع الاستعلام الدلالي.
 */

const fs = require('node:fs');
const path = require('node:path');
const Tokenizer = require('../native-engine/tokenizer.cjs');
const Normalizer = require('../native-engine/text-normalizer.cjs');

const DIM = 40;
const WINDOW = 3;
const NEGATIVES = 5;
const EPOCHS = 5;
const LEARNING_RATE = 0.05;
const MIN_COUNT = 2;

/** جمع جمل التدريب من ملفات المراجع + نصوص السجلات المحلية. */
function collectCorpus(options) {
  const settings = options || {};
  const sentences = [];
  const addText = (text) => {
    for (const sentence of Normalizer.splitSentences(String(text || ''))) {
      const tokens = Tokenizer.significantTokens(sentence).map((token) => token.stem);
      if (tokens.length >= 3) sentences.push(tokens);
    }
  };

  // نصوص سجلات الأدوات والمفاهيم (متاحة دائماً)
  const Registry = require('../tool-registry.cjs');
  const Knowledge = require('../cyber-knowledge.js');
  for (const tool of Registry.TOOLS) {
    addText([tool.name, tool.summary, tool.purpose || '', tool.limits || ''].join(' '));
    for (const alias of tool.aliases || []) addText(alias);
  }
  // موسوعة الباحث التدريبية: كل أداة تُدرَّب باسمها وفئتها وملاحظتها معاً،
  // فتترابط الأسماء دلالياً مع تصنيفات الموسوعة ومراتبها (أساسية، دفعة…).
  const ResearcherCatalogue = require('../researcher-catalogue.cjs');
  for (const item of ResearcherCatalogue.ITEMS) {
    addText(`الأداة ${item.name} مسجلة في موسوعة الباحث ضمن فئة ${item.catAr} ${item.catEn} ${item.note || ''}`.trim());
  }
  for (const concept of Knowledge.concepts) {
    addText([concept.term, concept.ar, concept.definition, concept.distinction || '', concept.example || ''].join(' '));
    for (const alias of concept.aliases || []) addText(alias);
  }

  // ملفات مراجع الباحث إن وُجدت
  const referencesDir = settings.referencesDir || path.resolve(__dirname, '..', '..', '..', '..', 'datasets', 'references');
  if (fs.existsSync(referencesDir)) {
    for (const name of fs.readdirSync(referencesDir)) {
      if (!/\.(txt|md|json|html|csv)$/i.test(name)) continue;
      try {
        addText(fs.readFileSync(path.join(referencesDir, name), 'utf8').replace(/<[^>]+>/g, ' '));
      } catch (_) { /* ملف غير مقروء يُتجاوز */ }
    }
  }
  return sentences;
}

/** بناء المفردات وتوزيع العينات السلبية (الجذر التربيعي 0.75 للتكرار). */
function buildVocabulary(sentences) {
  const counts = new Map();
  for (const sentence of sentences) {
    for (const token of sentence) counts.set(token, (counts.get(token) || 0) + 1);
  }
  const vocab = [];
  for (const [word, count] of counts) {
    if (count >= MIN_COUNT) vocab.push({word, count});
  }
  vocab.sort((a, b) => b.count - a.count || a.word.localeCompare(b.word));
  const noiseWeights = vocab.map((item) => Math.pow(item.count, 0.75));
  const noiseTotal = noiseWeights.reduce((sum, value) => sum + value, 0);
  const cumulative = [];
  let running = 0;
  for (const weight of noiseWeights) {
    running += weight / noiseTotal;
    cumulative.push(running);
  }
  return {vocab, cumulative};
}

function sampleNegative(cumulative, random) {
  const target = random();
  let low = 0;
  let high = cumulative.length - 1;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (cumulative[mid] < target) low = mid + 1;
    else high = mid;
  }
  return low;
}

function trainSemanticModel(options) {
  const settings = options || {};
  const modelsDir = settings.modelsDir || path.resolve(__dirname, '..', '..', '..', '..', 'models');
  const epochs = Number.isSafeInteger(settings.epochs) && settings.epochs > 0 ? settings.epochs : EPOCHS;
  let sentences = collectCorpus(settings);
  // التدريب التدريجي (P2): جُمل إضافية من تغذية المستخدم (مفردات جديدة)
  // تُدرَّب بدورات إضافية مع المدونة الأصلية — بلا نسيان كارثي.
  for (const extra of settings.extraSentences || []) {
    const tokens = Tokenizer.significantTokens(String(extra || '')).map((token) => token.stem);
    if (tokens.length >= 3) sentences.push(tokens);
  }
  if (!sentences.length) return {ok: false, error: 'empty-corpus'};

  const {vocab, cumulative} = buildVocabulary(sentences);
  const vocabSize = vocab.length;
  if (vocabSize < 5) return {ok: false, error: 'vocabulary-too-small', vocabSize};

  const wordIndex = new Map(vocab.map((item, index) => [item.word, index]));
  // تهيئة المتجهات بقيم صغيرة عشوائية ببذرة ثابتة (قابلة للتكرار العلمي)
  let seed = 1337;
  const random = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  const input = new Float64Array(vocabSize * DIM);
  const output = new Float64Array(vocabSize * DIM);
  for (let i = 0; i < input.length; i += 1) input[i] = (random() - 0.5) / DIM;
  for (let i = 0; i < output.length; i += 1) output[i] = (random() - 0.5) / DIM;

  const sigmoid = (x) => 1 / (1 + Math.exp(-Math.max(-6, Math.min(6, x))));

  // أزواج التدريب: (الكلمة المركزية ← كلمة السياق)
  const pairs = [];
  for (const sentence of sentences) {
    const indices = sentence.map((token) => wordIndex.get(token)).filter((index) => index !== undefined);
    for (let center = 0; center < indices.length; center += 1) {
      const span = 1 + Math.floor(random() * WINDOW);
      for (let offset = -span; offset <= span; offset += 1) {
        const context = center + offset;
        if (context === center || context < 0 || context >= indices.length) continue;
        pairs.push([indices[center], indices[context]]);
      }
    }
  }

  let learningRate = LEARNING_RATE;
  for (let epoch = 0; epoch < epochs; epoch += 1) {
    // خلط الأزواج ببذرة العصر (قابليت التكرار)
    for (let i = pairs.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
    }
    for (const [center, context] of pairs) {
      const centerVec = input.subarray(center * DIM, center * DIM + DIM);
      const grad = new Float64Array(DIM);
      // العينة الموجبة
      updatePair(centerVec, output.subarray(context * DIM, context * DIM + DIM), 1, grad, learningRate);
      // العينات السلبية
      for (let n = 0; n < NEGATIVES; n += 1) {
        const negative = sampleNegative(cumulative, random);
        if (negative === context || negative === center) continue;
        updatePair(centerVec, output.subarray(negative * DIM, negative * DIM + DIM), 0, grad, learningRate);
      }
      for (let d = 0; d < DIM; d += 1) centerVec[d] += grad[d];
    }
    learningRate *= 0.7; // تراجع تدريجي
  }

  function updatePair(centerVec, contextVec, label, grad, lr) {
    let dot = 0;
    for (let d = 0; d < DIM; d += 1) dot += centerVec[d] * contextVec[d];
    const error = (label - sigmoid(dot)) * lr;
    for (let d = 0; d < DIM; d += 1) {
      grad[d] += error * contextVec[d];
      contextVec[d] += error * centerVec[d];
    }
  }

  const vectors = {};
  for (const [word, index] of wordIndex) {
    vectors[word] = Array.from(input.subarray(index * DIM, index * DIM + DIM), (value) => Math.round(value * 10000) / 10000);
  }

  const model = {
    version: 1,
    modelType: 'skip-gram-negative-sampling',
    dim: DIM,
    window: WINDOW,
    negatives: NEGATIVES,
    epochs,
    vocabularySize: vocabSize,
    trainingPairs: pairs.length,
    corpusSentences: sentences.length,
    trainedAt: new Date().toISOString(),
    vectors
  };

  fs.mkdirSync(modelsDir, {recursive: true});
  const target = path.join(modelsDir, 'semantic-model.v1.json');
  fs.writeFileSync(target, JSON.stringify(model), 'utf8');
  const TrainIntents = require('./train-intents.cjs');
  TrainIntents.updateManifest(modelsDir, 'semantic-model.v1.json', {
    vocabulary: vocabSize, pairs: pairs.length, sentences: sentences.length
  }, [
    'desktop/cyber/core/tool-registry.cjs (سجلات الأدوات)',
    'desktop/cyber/core/researcher-catalogue.cjs (موسوعة الباحث 798)',
    'desktop/cyber/core/cyber-knowledge.js (قاعدة المفاهيم)',
    'datasets/references/ (مراجع الباحث)'
  ]);
  return {ok: true, target, vocabularySize: vocabSize, pairs: pairs.length, sentences: sentences.length};
}

module.exports = {trainSemanticModel, collectCorpus};

if (require.main === module) {
  console.log(JSON.stringify(trainSemanticModel(), null, 2));
}
