'use strict';

/*
 * اختبارات التغليف والاعتماد (P5): تصدير/استيراد الحزمة ببصمات مُتحقَّقة،
 * كشف التلف قبل أي كتابة، سجل التراخيص (npm + نماذج)، قياس RAM/CPU مع
 * استعادة النموذج بعد الإغلاق، الحاجز الشبكي ومعيار «بحث كامل دون إنترنت»،
 * وإعداد مثبِّت ويندوز (النماذج + التراخيص داخل الحزمة).
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');

const ModelPackage = require('../desktop/cyber/core/packaging/model-package.cjs');
const LicensesManifest = require('../desktop/cyber/core/packaging/licenses-manifest.cjs');
const ResourceProfiler = require('../desktop/cyber/core/packaging/resource-profiler.cjs');
const VerifyOffline = require('../desktop/cyber/core/packaging/verify-offline.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');

function tmpDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function fakeModelsDir() {
  const dir = tmpDir('midad-models-');
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({modelId: 'test-model', updatedAt: '2026-12-04'}));
  fs.writeFileSync(path.join(dir, 'intent-model.v1.json'), '{"weights":{}}');
  fs.mkdirSync(path.join(dir, 'embeddings'));
  fs.writeFileSync(path.join(dir, 'embeddings', 'mini.onnx'), 'BINARY-PLACEHOLDER');
  fs.mkdirSync(path.join(dir, 'registry', 'v-1'), {recursive: true});
  fs.writeFileSync(path.join(dir, 'registry', 'v-1', 'snapshot.json'), '{"local":"rollback"}');
  fs.mkdirSync(path.join(dir, 'llm'));
  fs.writeFileSync(path.join(dir, 'llm', 'model.gguf'), 'GGUF-PLACEHOLDER');
  return dir;
}

/* ————— 1) تصدير/استيراد الحزمة ————— */
test('model package round-trips with sha256 manifest and excludes local-only files', () => {
  const source = fakeModelsDir();
  const out = path.join(tmpDir('midad-pkg-'), 'bundle.midadpkg');
  const exported = ModelPackage.exportModels({modelsDir: source, out});

  const names = exported.manifest.files.map((file) => file.name);
  assert.ok(names.includes('models/manifest.json'));
  assert.ok(names.includes('models/intent-model.v1.json'));
  assert.ok(names.includes('models/embeddings/mini.onnx'));
  assert.ok(names.includes('licenses/Qwen2.5/LICENSE'), 'وثائق التراخيص ترافق كل حزمة');
  assert.ok(!names.some((name) => name.startsWith('models/registry/')), 'سجل الرجوع محلي لا يُصدَّر');
  assert.ok(!names.some((name) => name.endsWith('.gguf')), 'ملفات LLM الكبيرة خارج الافتراضي');
  for (const file of exported.manifest.files) {
    assert.match(file.sha256, /^[0-9a-f]{64}$/);
  }

  const target = tmpDir('midad-import-');
  const imported = ModelPackage.importModels({in: out, modelsDir: target});
  assert.equal(imported.written.length, exported.manifest.files.length);
  assert.equal(
    fs.readFileSync(path.join(target, 'intent-model.v1.json'), 'utf8'),
    fs.readFileSync(path.join(source, 'intent-model.v1.json'), 'utf8')
  );
  assert.ok(fs.existsSync(path.join(target, 'embeddings', 'mini.onnx')));
  assert.equal(fs.readFileSync(path.join(target, 'manifest.json'), 'utf8'), JSON.stringify({modelId: 'test-model', updatedAt: '2026-12-04'}));

  // الاستيراد الثاني بلا --force: لا استبدال
  const second = ModelPackage.importModels({in: out, modelsDir: target});
  assert.equal(second.written.length, 0);
  assert.ok(second.skipped.length > 0);

  // --with-llm يُدخل ملف GGUF أيضاً
  const withLlm = ModelPackage.exportModels({modelsDir: source, withLlm: true});
  assert.ok(withLlm.manifest.files.some((file) => file.name.endsWith('.gguf')));

  fs.rmSync(source, {recursive: true, force: true});
  fs.rmSync(target, {recursive: true, force: true});
});

test('import refuses tampered or incomplete packages before writing anything', () => {
  const source = fakeModelsDir();
  const packageFile = path.join(tmpDir('midad-tamper-'), 'bundle.midadpkg');
  ModelPackage.exportModels({modelsDir: source, out: packageFile});

  // تلف: تبديل بايت داخل بيانات ملف مُصدَّر (بعد فك الضغط)
  const raw = zlib.gunzipSync(fs.readFileSync(packageFile));
  const marker = raw.indexOf('BINARY-PLACEHOLDER');
  assert.ok(marker > 0);
  raw.write('BINARY-TAMPERED', marker, 'utf8');
  const tampered = zlib.gzipSync(raw);

  const target = tmpDir('midad-tamper-target-');
  assert.throws(() => ModelPackage.importModels({buffer: tampered, modelsDir: target}), /بصمة غير مطابقة/);
  assert.equal(fs.readdirSync(target).length, 0, 'لا ملف يُكتب من حزمة تالفة');

  // حزمة بلا manifest
  const noManifest = zlib.gzipSync(ModelPackage.writeTar([{name: 'x.json', data: '{}'}]));
  assert.throws(() => ModelPackage.importModels({buffer: noManifest, modelsDir: target}), /package-manifest/);

  fs.rmSync(source, {recursive: true, force: true});
  fs.rmSync(target, {recursive: true, force: true});
});

/* ————— 2) سجل التراخيص ————— */
test('licenses manifest documents npm packages and bundled models', () => {
  const result = LicensesManifest.buildLicensesManifest({root: REPO_ROOT});
  const names = result.packages.map((pkg) => pkg.name);
  assert.ok(names.includes('node-llama-cpp'), 'حزمة التشغيل التوليدي موثقة');
  assert.ok(names.includes('onnxruntime-node'));
  assert.ok(names.includes('electron'));
  assert.ok(result.packages.every((pkg) => typeof pkg.license === 'string' && pkg.license.length > 0));
  assert.ok(result.models.length >= 1, 'رخص النماذج المُحزَّمة موثقة');
  assert.ok(Array.isArray(result.unlicensed));

  const doc = fs.readFileSync(result.docPath, 'utf8');
  assert.match(doc, /node-llama-cpp/);
  assert.match(doc, /نماذج مُحزَّمة/);
  assert.ok(fs.existsSync(result.reportPath));
});

/* ————— 3) قياس الموارد + الاستعادة ————— */
test('resource profiler measures RAM/CPU and models restore after restart', async () => {
  const report = await ResourceProfiler.profile({
    modelsDir: path.join(REPO_ROOT, 'models'),
    questions: ['ما وظيفة Semgrep؟'],
    reportPath: path.join(tmpDir('midad-profile-'), 'profile.json')
  });
  assert.ok(report.startup.ms >= 0);
  assert.ok(report.startup.rssMB >= 0);
  assert.equal(report.perQuestion.length, 1);
  assert.ok(report.perQuestion[0].ms > 0);
  assert.ok(report.perQuestion[0].cpuMs >= 0);
  assert.equal(report.restore.engineRestarted, true);
  assert.equal(report.restore.answerPreserved, true, 'الجواب يُستعاد بعد إغلاق المحرك وإعادة فتحه');
  assert.equal(report.restore.modelsReloaded, true, 'كل artifacts النماذج تُعاد تحميلها من القرص');
  assert.equal(report.restore.networkIsolated, true, 'الحالة بعد الاستعادة تؤكد العزل الشبكي');
  assert.ok(fs.existsSync(report.reportPath));
});

/* ————— 4) الحاجز الشبكي والعمل دون إنترنت ————— */
test('network barrier blocks and counts external attempts', () => {
  const barrier = VerifyOffline.installNetworkBarrier();
  try {
    const https = require('node:https');
    assert.throws(() => https.get('https://example.com/x'), /محجوبة/);
    assert.equal(barrier.blocked.length, 1);
  } finally {
    barrier.restore();
  }
  // بعد الاستعادة: الدوال الأصلية رجعت
  assert.equal(require('node:https').get.name !== 'blockedRequest', true);
});

test('full search end-to-end runs with zero external service calls', async () => {
  const report = await VerifyOffline.verifyOffline({
    modelsDir: path.join(REPO_ROOT, 'models'),
    reportPath: path.join(tmpDir('midad-offline-'), 'offline.json')
  });
  assert.equal(report.status.localOnly, true);
  assert.equal(report.status.networkAccess, false, 'الحالة تعلن عزل الشبكة');
  assert.ok(report.status.modelsTrained >= 3);
  assert.equal(report.questions.length, 3);
  for (const item of report.questions) {
    assert.ok(item.ok && item.hasAnswer, 'بحث كامل من البداية للنهاية: ' + item.question);
    assert.equal(item.localOnly, true);
  }
  assert.equal(report.abstention.enforced, true, 'الامتناع محفوظ بلا تخمين');
  assert.deepEqual(report.blockedAttempts, [], 'صفر محاولات اتصال خارجي');
  assert.equal(report.ok, true);
});

/* ————— 5) إعداد مثبِّت ويندوز ————— */
test('windows installer config bundles models, datasets, and licenses', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'desktop', 'package.json'), 'utf8'));
  const resources = pkg.build.extraResources;
  const targets = resources.map((entry) => entry.to);
  assert.ok(targets.includes('models'), 'النماذج داخل المثبِّت');
  assert.ok(targets.includes('datasets'), 'بيانات المعرفة داخل المثبِّت');
  assert.ok(targets.includes('licenses/model-licenses'), 'تراخيص النماذج داخل المثبِّت');
  assert.ok(targets.includes('licenses/THIRD_PARTY_LICENSES.md'), 'سجل التراخيص العام داخل المثبِّت');

  const modelsFilter = resources.find((entry) => entry.to === 'models').filter;
  assert.ok(modelsFilter.includes('!registry/**'), 'سجل الرجوع المحلي خارج المثبِّت');
  const datasetsFilter = resources.find((entry) => entry.to === 'datasets').filter;
  assert.ok(datasetsFilter.includes('!feedback/**'), 'بيانات المستخدم خارج المثبِّت (فصل التدريب عن المستخدم)');

  assert.match(pkg.scripts['dist:win'], /licenses-manifest\.cjs/, 'التراخيص تُولَّد قبل البناء');
  assert.ok(pkg.build.win, 'هدف ويندوز مُعرَّف');
});
