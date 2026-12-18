'use strict';

/*
 * سجل النماذج (P2) — إصدارات النماذج والتراجع بخطوة واحدة.
 *
 * كل نموذج/حزمة نماذج تُسجَّل بإصدار وبصمات sha256 لمكوناتها ومصادر
 * بياناتها ومقياس قبولها، وتُنسَخ إلى models/registry/<id>/. التفعيل
 * ينسخ نسخة الإصدار إلى models/ الحية، والتراجع يعيد الإصدار السابق
 * بضغطة واحدة — وهذا ضمان «قابل للتراجع» في القسم 2.4.
 *
 * السجل: models/registry.json — والحالات: candidate | active | superseded | rejected
 */

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ARTIFACT_NAMES = Object.freeze([
  'intent-model.v1.json', 'semantic-model.v1.json', 'knowledge-index.v1.json', 'manifest.json'
]);

function defaultModelsDir() {
  return path.resolve(__dirname, '..', '..', '..', '..', 'models');
}

function registryPath(modelsDir) {
  return path.join(modelsDir || defaultModelsDir(), 'registry.json');
}

function loadRegistry(modelsDir) {
  try {
    return JSON.parse(fs.readFileSync(registryPath(modelsDir), 'utf8'));
  } catch (_) {
    return {versions: []};
  }
}

function saveRegistry(modelsDir, registry) {
  fs.mkdirSync(modelsDir || defaultModelsDir(), {recursive: true});
  fs.writeFileSync(registryPath(modelsDir), JSON.stringify(registry, null, 2), 'utf8');
}

function hashFile(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function versionId() {
  const now = new Date();
  const stamp = now.toISOString().replace(/[-:T]/g, '').slice(0, 12);
  return 'v-' + stamp + '-' + crypto.randomBytes(2).toString('hex');
}

/**
 * تسجيل إصدار: ينسخ المكونات إلى models/registry/<id>/ ويوثّق البصمات.
 * الخيارات: {modelsDir, artifacts (أسماء)، metrics, datasetSources, note, status}
 * يُرجع الإصدار المُسجَّل.
 */
function register(options) {
  const settings = options || {};
  const modelsDir = settings.modelsDir || defaultModelsDir();
  const id = settings.id || versionId();
  const names = settings.artifacts || ARTIFACT_NAMES;
  const snapshotDir = path.join(modelsDir, 'registry', id);
  fs.mkdirSync(snapshotDir, {recursive: true});
  const artifacts = {};
  for (const name of names) {
    const source = path.join(modelsDir, name);
    if (!fs.existsSync(source)) continue;
    fs.copyFileSync(source, path.join(snapshotDir, name));
    artifacts[name] = {sha256: hashFile(source), bytes: fs.statSync(source).size};
  }
  const registry = loadRegistry(modelsDir);
  const entry = {
    id,
    createdAt: new Date().toISOString(),
    artifacts,
    metrics: settings.metrics || null,
    datasetSources: settings.datasetSources || [],
    note: settings.note || null,
    status: settings.status || 'candidate'
  };
  registry.versions.push(entry);
  saveRegistry(modelsDir, registry);
  return entry;
}

function findVersion(modelsDir, id) {
  return loadRegistry(modelsDir).versions.find((version) => version.id === id) || null;
}

/** تفعيل إصدار: نسخ مكوناته إلى models/ الحية. الإصدار النشط السابق ← superseded. */
function activate(id, options) {
  const settings = options || {};
  const modelsDir = settings.modelsDir || defaultModelsDir();
  const registry = loadRegistry(modelsDir);
  const entry = registry.versions.find((version) => version.id === id);
  if (!entry) throw new Error('إصدار غير موجود: ' + id);
  const snapshotDir = path.join(modelsDir, 'registry', id);
  for (const name of Object.keys(entry.artifacts)) {
    const snapshotFile = path.join(snapshotDir, name);
    if (fs.existsSync(snapshotFile)) fs.copyFileSync(snapshotFile, path.join(modelsDir, name));
  }
  for (const version of registry.versions) {
    if (version.status === 'active') version.status = 'superseded';
  }
  entry.status = 'active';
  entry.activatedAt = new Date().toISOString();
  saveRegistry(modelsDir, registry);
  return entry;
}

/** التراجع بخطوة واحدة: تفعيل آخر إصدار نشط سابق على الحالي. */
function rollback(options) {
  const settings = options || {};
  const modelsDir = settings.modelsDir || defaultModelsDir();
  const registry = loadRegistry(modelsDir);
  const activeIndex = registry.versions.map((v) => v.status).lastIndexOf('active');
  if (activeIndex <= 0) throw new Error('لا يوجد إصدار سابق للتراجع إليه');
  const previous = registry.versions[activeIndex - 1];
  return activate(previous.id, {modelsDir});
}

/** الإصدار النشط حالياً أو null */
function activeVersion(options) {
  const settings = options || {};
  const registry = loadRegistry(settings.modelsDir);
  for (let i = registry.versions.length - 1; i >= 0; i -= 1) {
    if (registry.versions[i].status === 'active') return registry.versions[i];
  }
  return null;
}

function markRejected(id, options) {
  const settings = options || {};
  const modelsDir = settings.modelsDir || defaultModelsDir();
  const registry = loadRegistry(modelsDir);
  const entry = registry.versions.find((version) => version.id === id);
  if (!entry) throw new Error('إصدار غير موجود: ' + id);
  entry.status = 'rejected';
  entry.rejectReason = settings.reason || null;
  saveRegistry(modelsDir, registry);
  return entry;
}

module.exports = {register, activate, rollback, activeVersion, findVersion, markRejected, loadRegistry, ARTIFACT_NAMES};
