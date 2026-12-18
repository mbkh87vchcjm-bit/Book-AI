'use strict';

/*
 * منظّف مجموعات البيانات — يزيل التكرار والضجيج قبل التدريب:
 *  - توحيد النصوص (تشكيل، همزات، مسافات).
 *  - حذف الصفوف المكررة (نفس النص والتصنيف).
 *  - استبعاد الصفوف غير الصالحة بلطف مع تقرير بالمستبعدات.
 */

const Normalizer = require('../native-engine/text-normalizer.cjs');

function cleanIntentRows(rows) {
  const seen = new Map();
  const cleaned = [];
  const dropped = [];
  for (const row of rows) {
    const text = String(row.text || '').replace(/\u0000/g, '').trim().slice(0, 4000);
    const key = Normalizer.normalize(text) + '::' + row.intent;
    if (!text || !row.intent) {
      dropped.push({id: row.id, reason: 'missing-fields'});
      continue;
    }
    if (seen.has(key)) {
      dropped.push({id: row.id, reason: 'duplicate', kept: seen.get(key)});
      continue;
    }
    seen.set(key, row.id);
    cleaned.push({...row, text});
  }
  return {cleaned, dropped};
}

function cleanRetrievalRows(rows) {
  const seen = new Set();
  const cleaned = [];
  const dropped = [];
  for (const row of rows) {
    const key = String(row.id || '') + '::' + String(row.document_id || '');
    if (!row.question || !row.document_id) {
      dropped.push({id: row.id, reason: 'missing-fields'});
      continue;
    }
    if (seen.has(key)) {
      dropped.push({id: row.id, reason: 'duplicate'});
      continue;
    }
    seen.add(key);
    cleaned.push(row);
  }
  return {cleaned, dropped};
}

function cleanAliasRows(rows) {
  const seen = new Set();
  const cleaned = [];
  const dropped = [];
  for (const row of rows) {
    const alias = Normalizer.normalize(row.alias || '');
    if (!alias || !row.canonical_term) {
      dropped.push({alias: row.alias, reason: 'missing-fields'});
      continue;
    }
    if (seen.has(alias)) {
      dropped.push({alias: row.alias, reason: 'duplicate'});
      continue;
    }
    seen.add(alias);
    cleaned.push({...row, alias: String(row.alias).trim()});
  }
  return {cleaned, dropped};
}

module.exports = {cleanIntentRows, cleanRetrievalRows, cleanAliasRows};
