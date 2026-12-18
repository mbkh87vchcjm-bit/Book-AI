'use strict';

/*
 * مُتحقِّق العمل دون إنترنت (P5 — معيار النجاح): «تثبيت على جهاز نظيف،
 * فصل الإنترنت، وفتح المحرك وإجراء بحث من البداية للنهاية دون أي خدمة
 * خارجية». هنا يُفعَّل حاجز شبكي على http/https/net (أي محاولة اتصال
 * تُحبط وتُحصى) ثم يُشغَّل المسار الكامل: إقلاع ← حالة ← أسئلة ←
 * امتناع ← إسناد. الخرج: reports/offline-verification.json.
 */

const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const https = require('node:https');
const net = require('node:net');

const Engine = require('../native-engine/assistant-engine.cjs');

function defaultRoot() {
  return path.resolve(__dirname, '..', '..', '..', '..');
}

/**
 * تفعيل الحاجز: يغلق كل محاولة اتصال صادر ويحصيها.
 * يُرجع {blocked[], restore()} — يستعاد بـrestore() في نهاية الاختبار.
 */
function installNetworkBarrier() {
  const blocked = [];
  const record = (kind, target) => {
    blocked.push({kind, target: String(target).slice(0, 120), at: new Date().toISOString()});
    const error = new Error('الشبكة محجوبة أثناء التحقق دون إنترنت: ' + target);
    error.code = 'MIDAD_NETWORK_BLOCKED';
    return error;
  };
  const originals = {
    httpRequest: http.request,
    httpsRequest: https.request,
    httpGet: http.get,
    httpsGet: https.get,
    netConnect: net.connect,
    netCreateConnection: net.createConnection
  };
  const reject = (kind) => function blockedRequest(target) {
    const error = record(kind, (target && (target.href || target.host || target.hostname)) || target);
    const callback = typeof arguments[arguments.length - 1] === 'function' ? arguments[arguments.length - 1] : null;
    if (callback) { process.nextTick(() => callback(error)); return {on() { return this; }, end() { return this; }}; }
    throw error;
  };
  http.request = reject('http.request');
  https.request = reject('https.request');
  http.get = reject('http.get');
  https.get = reject('https.get');
  net.connect = reject('net.connect');
  net.createConnection = reject('net.createConnection');

  return {
    blocked,
    restore() {
      http.request = originals.httpRequest;
      https.request = originals.httpsRequest;
      http.get = originals.httpGet;
      https.get = originals.httpsGet;
      net.connect = originals.netConnect;
      net.createConnection = originals.netCreateConnection;
    }
  };
}

/**
 * التحقق الكامل. الخيارات: {modelsDir, questions?, reportPath?}
 * يُرجع: {ok, status, answers, abstention, blocked, reportPath}
 */
async function verifyOffline(options) {
  const settings = options || {};
  const questions = settings.questions && settings.questions.length
    ? settings.questions
    : ['ما وظيفة Semgrep؟', 'قارن بين Semgrep وGitleaks', 'ما هو مفهوم التشفير؟'];

  const barrier = installNetworkBarrier();
  const report = {verifiedAt: new Date().toISOString(), questions: [], blockedAttempts: [], ok: false};
  try {
    // 1) الإقلاع + الحالة: العزل الشبكي مُعلن
    const engine = Engine.createAssistantEngine({modelsDir: settings.modelsDir});
    const status = await engine.status();
    report.status = {
      localOnly: status.localOnly === true,
      networkAccess: status.networkAccess, // الخام: false = العزل الشبكي مُعلن
      modelsTrained: (status.models || []).filter((artifact) => artifact.trained).length,
      documents: status.corpus ? status.corpus.documents : null
    };

    // 2) بحث كامل من البداية للنهاية لكل سؤال
    for (const question of questions) {
      const result = await engine.ask({question});
      report.questions.push({
        question,
        ok: result.ok === true,
        hasAnswer: Boolean(result.answer && result.answer.length > 0),
        intent: result.intent,
        citations: (result.evidence && result.evidence.validation) ? result.evidence.validation.coverage : null,
        localOnly: result.localOnly === true
      });
    }

    // 3) الامتناع المحفوظ: سؤال بلا أدلة ← لا تخمين
    const abstention = await engine.ask({question: 'ما هو جهاز qzxwv الوهمي klmnb غير الموجود؟'});
    const answerText = String(abstention.answer || '');
    const noFabrication = /لا يتضمّن|لا تتوفر|لا أستطيع|لا يوجد|لم أعثر|don't know|no evidence/i.test(answerText) ||
      (abstention.evidence && abstention.evidence.validation && abstention.evidence.validation.abstentionEnforced === true) ||
      (abstention.validation && abstention.validation.abstentionEnforced === true);
    report.abstention = {
      asked: true,
      enforced: abstention.ok === true && noFabrication,
      noFabrication
    };

    report.blockedAttempts = barrier.blocked;
    report.ok = report.status.localOnly && report.status.networkAccess === false &&
      report.questions.every((item) => item.ok && item.hasAnswer && item.localOnly) &&
      report.abstention.enforced && barrier.blocked.length === 0;
  } finally {
    barrier.restore();
  }

  const reportPath = settings.reportPath || path.join(defaultRoot(), 'reports', 'offline-verification.json');
  fs.mkdirSync(path.dirname(reportPath), {recursive: true});
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf8');
  report.reportPath = reportPath;
  return report;
}

if (require.main === module) {
  verifyOffline({modelsDir: process.argv.includes('--models-dir') ? process.argv[process.argv.indexOf('--models-dir') + 1] : undefined})
    .then((report) => console.log(JSON.stringify({ok: report.ok, status: report.status, abstention: report.abstention, blocked: report.blockedAttempts.length, reportPath: report.reportPath}, null, 2)))
    .catch((error) => {
      console.error('فشل التحقق: ' + error.message);
      process.exitCode = 1;
    });
}

module.exports = {verifyOffline, installNetworkBarrier, defaultRoot};
