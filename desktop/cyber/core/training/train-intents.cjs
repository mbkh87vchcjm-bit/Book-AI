'use strict';

/*
 * مدرّب مصنّف النوايا — يتعلم من ملف أمثلة النوايا (JSONL) نموذجاً
 * إحصائياً حقيقياً: تمثيل TF-IDF على الكلمات والمقاطع الحرفية الثلاثية،
 * وتصنيف Multinomial Naive Bayes بتنعيم الإضافي.
 * الناتج: models/intent-model.v1.json — يُحمَّل تلقائياً في المحرك عند الطلب.
 */

const fs = require('node:fs');
const path = require('node:path');
const Cleaner = require('./dataset-cleaner.cjs');
const Validator = require('./dataset-validator.cjs');
const QueryUnderstanding = require('../native-engine/query-understanding.cjs');
const IntentClassifier = require('../native-engine/intent-classifier.cjs');

const SMOOTHING = 0.5;
const KNOWN_INTENTS = new Set(IntentClassifier.INTENTS);

function trainIntentModel(datasetFile, modelsDir) {
  const validation = Validator.validateIntents(datasetFile);
  const {cleaned: cleanedAll, dropped} = Cleaner.cleanIntentRows(validation.rows);
  // استبعاد النوايا غير المعروفة (المدقّق يبلّغ عنها؛ ولا تدخل التدريب)
  const cleaned = cleanedAll.filter((row) => KNOWN_INTENTS.has(row.intent));
  for (const row of cleanedAll) {
    if (!KNOWN_INTENTS.has(row.intent)) dropped.push({id: row.id, reason: 'unknown-intent'});
  }
  if (!cleaned.length) {
    return {ok: false, error: 'no-valid-training-rows', dropped};
  }

  // بناء الخصائص: كلمات مجرّدة + مقاطع حرفية ثلاثية
  const classCounts = new Map();
  const featureCounts = new Map(); // intent ← {feature: count}
  const vocabulary = new Set();
  for (const row of cleaned) {
    const features = QueryUnderstanding.buildFeatures(row.text);
    classCounts.set(row.intent, (classCounts.get(row.intent) || 0) + 1);
    if (!featureCounts.has(row.intent)) featureCounts.set(row.intent, new Map());
    const counts = featureCounts.get(row.intent);
    for (const feature of features) {
      counts.set(feature, (counts.get(feature) || 0) + 1);
      vocabulary.add(feature);
    }
  }

  const vocabularySize = vocabulary.size;
  const totalRows = cleaned.length;
  const classes = {};
  for (const [intent, counts] of featureCounts) {
    let totalTokens = 0;
    for (const count of counts.values()) totalTokens += count;
    const logLikelihood = {};
    for (const [feature, count] of counts) {
      logLikelihood[feature] = Math.round(Math.log((count + SMOOTHING) / (totalTokens + SMOOTHING * vocabularySize)) * 10000) / 10000;
    }
    classes[intent] = {
      logPrior: Math.round(Math.log(classCounts.get(intent) / totalRows) * 10000) / 10000,
      totalTokens,
      logLikelihood
    };
  }

  const model = {
    version: 1,
    modelType: 'multinomial-naive-bayes',
    featureType: 'word-stems+char-3grams',
    smoothing: SMOOTHING,
    vocabularySize,
    trainingRows: totalRows,
    droppedRows: dropped.length,
    trainedAt: new Date().toISOString(),
    classes
  };

  fs.mkdirSync(modelsDir, {recursive: true});
  const target = path.join(modelsDir, 'intent-model.v1.json');
  fs.writeFileSync(target, JSON.stringify(model), 'utf8');
  updateManifest(modelsDir, 'intent-model.v1.json', {rows: totalRows, classes: Object.keys(classes).length}, ['datasets/intents/intent_examples.jsonl']);
  return {ok: true, target, rows: totalRows, dropped, classes: Object.keys(classes), vocabularySize};
}

function updateManifest(modelsDir, artifact, stats, datasetSources) {
  const manifestPath = path.join(modelsDir, 'manifest.json');
  let manifest = {version: 1, engine: 'midad-native-engine', artifacts: {}};
  try {
    manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    if (!manifest.artifacts) manifest.artifacts = {};
  } catch (_) { /* أول تشغيل */ }
  manifest.artifacts[artifact] = {
    trainedAt: new Date().toISOString(),
    bytes: fs.statSync(path.join(modelsDir, artifact)).size,
    stats,
    // مصادر البيانات التي بُني منها النموذج — لتتبّع النسخ وإعادة الإنتاج
    datasetSources: datasetSources || (manifest.artifacts[artifact] && manifest.artifacts[artifact].datasetSources) || []
  };
  manifest.updatedAt = new Date().toISOString();
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
}

module.exports = {trainIntentModel, updateManifest, SMOOTHING};

// تشغيل مباشر: node train-intents.cjs [datasetFile] [modelsDir]
if (require.main === module) {
  const root = path.resolve(__dirname, '..', '..', '..', '..');
  const datasetFile = process.argv[2] || path.join(root, 'datasets', 'intents', 'intent_examples.jsonl');
  const modelsDir = process.argv[3] || path.join(root, 'models');
  const result = trainIntentModel(datasetFile, modelsDir);
  console.log(JSON.stringify(result, null, 2));
}
