'use strict';

/*
 * موفّر التضمينات الدلالية (P1) — multilingual-e5-small كمّي Q8 محلياً.
 *
 * النموذج اختياري ومعزول تماماً: عند غياب ملفات models/embeddings/ يعود
 * الموفّر بـ null ويُبقي المحرك على نموذجه المدرّب (Skip-gram) دون أي خلل.
 * التشغيل كله محلي (onnxruntime-node عبر transformers.js) — لا اتصال إطلاقاً
 * (allowRemoteModels=false صراحةً)، والجلب عبر fetch-embeddings-model.cjs.
 *
 * اصطلاح e5: نص الاستعلام يُسبَّق بـ «query: » والوثيقة بـ «passage: ».
 */

const fs = require('node:fs');
const path = require('node:path');

const MODEL_DIR_NAME = 'embeddings';
const MODEL_FILES = ['config.json', 'tokenizer.json', 'tokenizer_config.json', path.join('onnx', 'model_quantized.onnx')];
const DIMENSION = 384;

function embeddingsDir(modelsDir) {
  return modelsDir
    ? path.join(modelsDir, MODEL_DIR_NAME)
    : path.join(__dirname, '..', '..', '..', '..', 'models', MODEL_DIR_NAME);
}

/** هل ملفات النموذج مكتملة محلياً؟ */
function isAvailable(modelsDir) {
  const dir = embeddingsDir(modelsDir);
  return MODEL_FILES.every((file) => fs.existsSync(path.join(dir, file)));
}

/** الوسم الاصطلاحي e5 لكل نوع نص. */
function prefixText(text, isQuery) {
  return (isQuery ? 'query: ' : 'passage: ') + String(text || '');
}

/** تجميع متوسط مُقنَّن (mean pooling + L2) — يُختبر مستقلاً عن النموذج. */
function normalizeVector(values) {
  let norm = 0;
  for (const value of values) norm += value * value;
  if (!norm) return Array.from(values);
  norm = Math.sqrt(norm);
  return Array.from(values, (value) => value / norm);
}

/**
 * تحميل الموفّر — async لأن تحميل جلسة ONNX غير متزامن.
 * يُرجع null عند غياب النموذج أو فشل التحميل (تدهور رشيق)، أو
 * {embed(texts, options), dimension, modelId}.
 *
 * التخزين على مستوى الوحدة إلزامي هندسياً: إنشاء جلسة ONNX ثانية
 * لنفس النموذج داخل العملية نفسها قد يتعلّق (سباق قفل داخلي) —
 * والنموذج غير قابل للتغيّر، فتحميل واحد لكل مسار يكفي ويُلغي السباق.
 */
const loadCache = new Map(); // المسار المُحلَّ ← وعد الموفّر

async function load(modelsDir) {
  const key = path.resolve(embeddingsDir(modelsDir));
  if (loadCache.has(key)) return loadCache.get(key);
  const pending = (async () => {
    if (!isAvailable(modelsDir)) return null;
    try {
      // تحميل كسول: التبعية الثقيلة تُطلب فقط عند وجود النموذج فعلاً
      const {pipeline, env} = require('@xenova/transformers');
      env.localModelPath = path.dirname(embeddingsDir(modelsDir)) + path.sep;
      env.allowRemoteModels = false; // العزل الشبكي: لا طلب خارجي مهما حدث
      const extractor = await pipeline('feature-extraction', MODEL_DIR_NAME, {quantized: true});
      return {
        dimension: DIMENSION,
        modelId: 'multilingual-e5-small-q8',
        async embed(texts, options) {
          const settings = options || {};
          const inputs = (Array.isArray(texts) ? texts : [texts]).map((t) => prefixText(t, settings.isQuery === true));
          const output = await extractor(inputs, {pooling: 'mean', normalize: true});
          const rows = [];
          for (let i = 0; i < inputs.length; i += 1) {
            rows.push(Array.from(output.data.slice(i * DIMENSION, (i + 1) * DIMENSION)));
          }
          return rows;
        }
      };
    } catch (error) {
      return null;
    }
  })();
  loadCache.set(key, pending);
  return pending;
}

/** تحميل متجهات الوثائق المحسوبة مسبقاً (models/knowledge-embeddings.v1.json). */
function loadDocumentVectors(modelsDir) {
  const target = modelsDir
    ? path.join(modelsDir, 'knowledge-embeddings.v1.json')
    : path.join(__dirname, '..', '..', '..', '..', 'models', 'knowledge-embeddings.v1.json');
  try {
    const data = JSON.parse(fs.readFileSync(target, 'utf8'));
    return data && data.vectors ? data : null;
  } catch (_) {
    return null;
  }
}

module.exports = {isAvailable, load, loadDocumentVectors, prefixText, normalizeVector, embeddingsDir, DIMENSION};
