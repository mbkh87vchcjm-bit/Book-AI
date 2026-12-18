'use strict';

/*
 * المنقّب عن المرادفات (P2 — حلقة التفاعل 2.2) — مع طابور تأكيد بشري.
 *
 * من أحداث التصحيح (correction) تُستخرج مرشحات مرادفات: سطح ← أداة/مفهوم.
 * القاعدة المضادة لانهيار النموذج (model collapse): لا مرشح يُفعَّل قبل
 * تأكيد بشري صريح (confirm) — والملغى يُحفظ ولا يُعاد اقتراحه.
 *
 * الملفات (في datasets/aliases/ — مجموعة بيانات مكوّن المرادفات):
 *  - alias_candidates.csv   : المرشحون (candidate,target,surface,evidence,status)
 *  - alias_confirmations.csv: قرارات البشري (candidateId,decision,reviewer,at)
 *  - aliases.confirmed.json : المُفعَّل فعلاً {families, entityAliases} — يقرؤه المحرك
 */

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

function defaultDataRoot() {
  return path.resolve(__dirname, '..', '..', '..', '..');
}

function aliasesDir(dataRoot) {
  return path.join(dataRoot || defaultDataRoot(), 'datasets', 'aliases');
}

function readCsv(file) {
  try {
    const lines = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean);
    const header = lines.shift().split(',');
    return lines.map((line) => {
      const cells = line.split(',');
      const row = {};
      header.forEach((key, i) => { row[key] = cells[i] != null ? cells[i] : ''; });
      return row;
    });
  } catch (_) {
    return [];
  }
}

function csvEscape(value) {
  const text = String(value == null ? '' : value);
  return /[",\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
}

function writeCsv(file, rows, columns) {
  const lines = [columns.join(',')];
  for (const row of rows) lines.push(columns.map((key) => csvEscape(row[key])).join(','));
  fs.mkdirSync(path.dirname(file), {recursive: true});
  fs.writeFileSync(file, lines.join('\n') + '\n', 'utf8');
}

function candidateId(surface, target) {
  return 'al-' + crypto.createHash('sha1').update(String(surface) + '→' + String(target)).digest('hex').slice(0, 10);
}

/**
 * منجم المرشحات من أحداث التصحيح.
 * الحدث: {type:'correction', question, expectedId, surface?} —
 * السطح إما يكتبه المستخدم (surface) أو يُستخرج تلقائياً من السؤال.
 * يُرجع المرشحات الجديدة فقط (بلا تكرار مع المرفوض أو المُفعَّل).
 */
function mine(events, options) {
  const settings = options || {};
  const dir = aliasesDir(settings.dataRoot);
  const candidatesPath = path.join(dir, 'alias_candidates.csv');
  const existing = readCsv(candidatesPath);
  const byId = new Map(existing.map((row) => [row.candidateId, row]));
  const mined = [];
  for (const event of events || []) {
    if (event.type !== 'correction' || !event.expectedId) continue;
    const surface = String(event.surface || extractSurface(event.question) || '').trim();
    if (!surface) continue;
    const target = String(event.expectedId).trim();
    const id = candidateId(surface, target);
    const previous = byId.get(id);
    if (previous && previous.status !== 'pending') continue; // مُفعَّل أو ملغى — لا يُعاد
    if (previous) continue; // معلّق أصلاً
    const row = {
      candidateId: id,
      surface,
      target,
      evidence: String(event.question || '').slice(0, 160),
      status: 'pending',
      minedAt: new Date().toISOString()
    };
    mined.push(row);
    byId.set(id, row);
  }
  if (mined.length) {
    const all = existing.concat(mined);
    writeCsv(candidatesPath, all, ['candidateId', 'surface', 'target', 'evidence', 'status', 'minedAt']);
  }
  return mined;
}

/* استخراج تلقائي محافظ: أول كلمة ليست وقفاً في السؤال */
function extractSurface(question) {
  const words = String(question || '').split(/\s+/).filter(Boolean);
  for (const word of words) {
    const cleaned = word.replace(/[^\p{L}\p{N}+#./_-]+/gu, '');
    if (cleaned.length >= 3) return cleaned;
  }
  return null;
}

/** قرار البشري: approve أو reject — يُسجَّل ويحدّث حالة المرشح. */
function confirm(id, decision, options) {
  const settings = options || {};
  if (!['approve', 'reject'].includes(decision)) throw new Error('القرار يجب أن يكون approve أو reject');
  const dir = aliasesDir(settings.dataRoot);
  const candidatesPath = path.join(dir, 'alias_candidates.csv');
  const rows = readCsv(candidatesPath);
  const row = rows.find((item) => item.candidateId === id);
  if (!row) throw new Error('مرشح غير موجود: ' + id);
  if (row.status !== 'pending') throw new Error('المرشح ' + id + ' ليس معلّقاً (' + row.status + ')');
  row.status = decision === 'approve' ? 'approved' : 'rejected';
  writeCsv(candidatesPath, rows, ['candidateId', 'surface', 'target', 'evidence', 'status', 'minedAt']);

  const confirmationsPath = path.join(dir, 'alias_confirmations.csv');
  const confirmations = readCsv(confirmationsPath);
  confirmations.push({candidateId: id, decision, reviewer: settings.reviewer || 'local-user', at: new Date().toISOString()});
  writeCsv(confirmationsPath, confirmations, ['candidateId', 'decision', 'reviewer', 'at']);

  if (decision === 'approve') applyConfirmed({dataRoot: settings.dataRoot});
  return row;
}

/**
 * دمج المُؤكَّد في aliases.confirmed.json — الشكل الذي يقرؤه المحرك:
 * {families: [[surface, targetName...]], entityAliases: [{surface, target}]}
 */
function applyConfirmed(options) {
  const settings = options || {};
  const dir = aliasesDir(settings.dataRoot);
  const rows = readCsv(path.join(dir, 'alias_candidates.csv')).filter((row) => row.status === 'approved');
  const entityAliases = rows.map((row) => ({surface: row.surface, target: row.target}));
  const families = rows.map((row) => [row.surface, row.target]);
  const output = {
    updatedAt: new Date().toISOString(),
    count: rows.length,
    entityAliases,
    families
  };
  fs.mkdirSync(dir, {recursive: true});
  fs.writeFileSync(path.join(dir, 'aliases.confirmed.json'), JSON.stringify(output, null, 2), 'utf8');
  return output;
}

/** تحميل المُفعَّل (للدمج في الاسترجاع وحل الكيانات). */
function loadConfirmed(dataRoot) {
  try {
    return JSON.parse(fs.readFileSync(path.join(aliasesDir(dataRoot), 'aliases.confirmed.json'), 'utf8'));
  } catch (_) {
    return {entityAliases: [], families: []};
  }
}

function listCandidates(options) {
  return readCsv(path.join(aliasesDir((options || {}).dataRoot), 'alias_candidates.csv'));
}

module.exports = {mine, confirm, applyConfirmed, loadConfirmed, listCandidates, extractSurface, aliasesDir, candidateId};
