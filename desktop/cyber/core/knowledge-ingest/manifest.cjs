'use strict';

/*
 * سجل وثائق المراجع — يوثق كل ملف مستوعب (بصمة، إصدار، صيغة، صفحات، عدد مقاطع)
 * ويدعم الاستيعاب التدريجي: لا يُعاد تحليل ملف لم تتغير بصمته.
 * المسار: datasets/references/index/documents.json
 */

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

function manifestPath(outDir) {
  return path.join(outDir, 'documents.json');
}

function loadManifest(outDir) {
  try {
    const data = JSON.parse(fs.readFileSync(manifestPath(outDir), 'utf8'));
    return data && Array.isArray(data.documents) ? data : {version: 1, documents: []};
  } catch (_) {
    return {version: 1, documents: []};
  }
}

function saveManifest(outDir, manifest) {
  fs.mkdirSync(outDir, {recursive: true});
  fs.writeFileSync(manifestPath(outDir), JSON.stringify(manifest, null, 2), 'utf8');
}

function hashFile(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function upsertDocument(manifest, entry) {
  const index = manifest.documents.findIndex((item) => item.documentId === entry.documentId);
  if (index >= 0) manifest.documents[index] = entry;
  else manifest.documents.push(entry);
  return manifest;
}

module.exports = {loadManifest, saveManifest, hashFile, upsertDocument, manifestPath};
