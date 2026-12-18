'use strict';

/*
 * بوابة التقييم (P2 — القسم 2.4) — الدرع الذي يمنع انهيار النموذج.
 *
 * أي مرشح تدريب يمر على: بطارية الأسئلة + مجموعة التقييم + مجموعة الاسترجاع
 * الداخلية. القاعدة صفر تراجع: كل مقياس يجب أن يبلغ خط الأساس على الأقل،
 * وإلا يُرفض التحديث ويُؤرشف سببه ويبقى النموذج الحالي كما هو.
 *
 * الخطوة الوحيدة المسموحة لتحديث خط الأساس هي acceptBaseline (قرار بشري
 * صريح بعد تحسن مُثبَت) — لا يحدث آلياً أبداً.
 */

const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');

function defaultRoot() {
  return path.resolve(__dirname, '..', '..', '..', '..');
}

function baselinePath(root) {
  return path.join(root || defaultRoot(), 'models', 'eval-baseline.json');
}

/** خط الأساس المعلن — يُقرأ من models/eval-baseline.json */
function loadBaseline(root) {
  try {
    return JSON.parse(fs.readFileSync(baselinePath(root), 'utf8'));
  } catch (_) {
    return null;
  }
}

/** قرار بشري: تثبيت خط أساس جديد (يُستدعى فقط بعد تحسن مُثبَت). */
function acceptBaseline(metrics, options) {
  const settings = options || {};
  const root = settings.root || defaultRoot();
  const payload = {
    acceptedAt: new Date().toISOString(),
    acceptedBy: settings.reviewer || 'local-user',
    battery: metrics.battery,
    evaluation: metrics.evaluation
  };
  fs.mkdirSync(path.dirname(baselinePath(root)), {recursive: true});
  fs.writeFileSync(baselinePath(root), JSON.stringify(payload, null, 2), 'utf8');
  return payload;
}

/**
 * التشغيل الافتراضي للحقائق: بطارية الأسئلة + التقييم عبر سكربتات
 * التدريب نفسها (نفس مجموعات الاختبار المحجوزة)، ثم قراءة التقارير.
 */
function defaultRunner(root) {
  const trainingDir = path.join(root, 'desktop', 'cyber', 'core', 'training');
  // بعض البيئات يشير فيها process.execPath لمسار غير موجود — نتحقق ثم نرجع لـ node من PATH
  const nodeBin = fs.existsSync(process.execPath) ? process.execPath : 'node';
  execFileSync(nodeBin, ['evaluate-engine.cjs'], {cwd: trainingDir, stdio: 'pipe'});
  execFileSync(nodeBin, ['run-tool-question-suite.cjs'], {cwd: trainingDir, stdio: 'pipe'});
  const evaluation = JSON.parse(fs.readFileSync(path.join(root, 'reports', 'evaluation-v1.json'), 'utf8'));
  const battery = JSON.parse(fs.readFileSync(path.join(root, 'reports', 'tool-question-suite.json'), 'utf8'));
  return {
    evaluation: evaluation.metrics || evaluation,
    battery: {
      passed: (battery.records || []).filter((row) => row.pass).length,
      total: (battery.records || []).length
    }
  };
}

/**
 * تشغيل البوابة. الخيارات: {root, runner} — runner حقن للاختبارات
 * (يعيد نفس الشكل: {evaluation:{...}, battery:{passed,total}}).
 * يُرجع: {passed, regressions, measured, baseline}
 */
function runGate(options) {
  const settings = options || {};
  const root = settings.root || defaultRoot();
  const runner = settings.runner || (() => defaultRunner(root));
  const measured = runner();
  const baseline = settings.baseline || loadBaseline(root);
  const regressions = [];
  if (!baseline) {
    return {passed: false, regressions: ['لا يوجد خط أساس مقبول — نفّذ acceptBaseline أولاً'], measured, baseline: null};
  }
  for (const [metric, floor] of Object.entries(baseline.evaluation || {})) {
    const value = measured.evaluation[metric];
    if (typeof value !== 'number' || value < floor - 1e-9) {
      regressions.push('تقييم: ' + metric + ' = ' + value + ' < خط الأساس ' + floor);
    }
  }
  const batteryFloor = (baseline.battery && baseline.battery.passed) || 0;
  if (!measured.battery || measured.battery.passed < batteryFloor) {
    regressions.push('البطارية: ' + (measured.battery ? measured.battery.passed : 0) + ' < خط الأساس ' + batteryFloor);
  }
  return {passed: regressions.length === 0, regressions, measured, baseline};
}

/** أرشفة سبب الرفض (تقرير البوابة) — datasets/feedback/rejected-updates.jsonl */
function archiveRejection(report, options) {
  const settings = options || {};
  const file = path.join(settings.root || defaultRoot(), 'datasets', 'feedback', 'rejected-updates.jsonl');
  fs.mkdirSync(path.dirname(file), {recursive: true});
  fs.appendFileSync(file, JSON.stringify({
    rejectedAt: new Date().toISOString(),
    regressions: report.regressions,
    measured: report.measured,
    note: settings.note || null
  }) + '\n', 'utf8');
  return file;
}

module.exports = {runGate, acceptBaseline, loadBaseline, archiveRejection, baselinePath, defaultRunner};
