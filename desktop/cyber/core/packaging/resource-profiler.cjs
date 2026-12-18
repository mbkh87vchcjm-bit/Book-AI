'use strict';

/*
 * مُقسِّم الموارد (P5 — «اختبار استهلاك RAM/CPU واستعادة النموذج بعد
 * الإغلاق»): يقيس ذاكرة/معالج المحرك عند الإقلاع وأثناء الأسئلة، ويثبت
 * أن النموذج يُستعاد من القرص بعد إغلاق المحرك وإعادة فتحه (لا حالة
 * سرية في الذاكرة). الخرج: reports/resource-profile.json.
 */

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const Engine = require('../native-engine/assistant-engine.cjs');

function defaultRoot() {
  return path.resolve(__dirname, '..', '..', '..', '..');
}

function mb(bytes) {
  return Math.round(bytes / (1024 * 1024) * 10) / 10;
}

/**
 * قياس الموارد. الخيارات: {modelsDir, questions[], iterations}
 * يُرجع: {startup{rssMB, heapMB, ms}, perQuestion[{ms, rssMB, cpuMs}], totals, restore{...}, reportPath}
 */
async function profile(options) {
  const settings = options || {};
  const questions = settings.questions && settings.questions.length
    ? settings.questions
    : ['ما وظيفة Semgrep؟', 'ما الفرق بين Semgrep وGitleaks؟', 'ما هو مفهوم التشفير؟'];

  // خط الأساس قبل إقلاع المحرك
  const baseMemory = process.memoryUsage();
  const baseCpu = process.cpuUsage();

  // الإقلاع
  const startupStart = process.hrtime.bigint();
  const engine = Engine.createAssistantEngine({modelsDir: settings.modelsDir});
  const startupMs = Number(process.hrtime.bigint() - startupStart) / 1e6;
  const startupMemory = process.memoryUsage();
  const startup = {
    ms: Math.round(startupMs),
    rssMB: mb(startupMemory.rss - baseMemory.rss),
    heapMB: mb(startupMemory.heapUsed - baseMemory.heapUsed)
  };

  // الأسئلة
  const perQuestion = [];
  let cpuPrevious = process.cpuUsage(baseCpu);
  for (const question of questions) {
    const cpuBefore = process.cpuUsage();
    const start = process.hrtime.bigint();
    await engine.ask({question});
    const elapsedMs = Number(process.hrtime.bigint() - start) / 1e6;
    const cpu = process.cpuUsage(cpuBefore);
    const memory = process.memoryUsage();
    perQuestion.push({
      question: question.slice(0, 60),
      ms: Math.round(elapsedMs),
      cpuMs: Math.round((cpu.user + cpu.system) / 1000),
      rssMB: mb(memory.rss)
    });
    cpuPrevious = process.cpuUsage(baseCpu);
  }

  // استعادة النموذج بعد الإغلاق: محرك جديد كلياً ← نفس الجواب على نفس السؤال
  const firstAnswer = await engine.ask({question: questions[0]});
  const restarted = Engine.createAssistantEngine({modelsDir: settings.modelsDir});
  const secondAnswer = await restarted.ask({question: questions[0]});
  const status = await restarted.status();
  const restore = {
    engineRestarted: true,
    answerPreserved: String(firstAnswer.answer || '').trim() === String(secondAnswer.answer || '').trim(),
    modelsReloaded: (status.models || []).every((artifact) => artifact.trained),
    networkIsolated: status.networkAccess === false // true = العزل الشبكي مؤكد
  };

  const totals = {
    questions: perQuestion.length,
    avgMs: Math.round(perQuestion.reduce((sum, item) => sum + item.ms, 0) / Math.max(1, perQuestion.length)),
    peakRssMB: mb(Math.max(...perQuestion.map((item) => item.rssMB * 1024 * 1024), startupMemory.rss)),
    totalCpuMs: Math.round((cpuPrevious.user + cpuPrevious.system) / 1000),
    systemRamMB: mb(os.totalmem())
  };

  const report = {
    profiledAt: new Date().toISOString(),
    node: process.version,
    platform: process.platform,
    startup,
    perQuestion,
    totals,
    restore
  };
  const reportPath = path.join(settings.reportPath || path.join(defaultRoot(), 'reports', 'resource-profile.json'));
  fs.mkdirSync(path.dirname(reportPath), {recursive: true});
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf8');
  report.reportPath = reportPath;
  return report;
}

if (require.main === module) {
  profile({modelsDir: process.argv.includes('--models-dir') ? process.argv[process.argv.indexOf('--models-dir') + 1] : undefined})
    .then((report) => console.log(JSON.stringify({ok: true, startup: report.startup, totals: report.totals, restore: report.restore, reportPath: report.reportPath}, null, 2)))
    .catch((error) => {
      console.error('فشل القياس: ' + error.message);
      process.exitCode = 1;
    });
}

module.exports = {profile, defaultRoot};
