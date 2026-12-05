'use strict';

/*
 * سجل التراخيص (P5 — «توثيق كل اعتماد خارجي وتراخيصه»): يجرد كل حزم
 * npm في شجرة التثبيت (اسم/إصدار/رخصة/منبع) + رخص النماذج المُحزَّمة،
 * ويكتب reports/licenses-manifest.json + docs/THIRD_PARTY_LICENSES.md
 * للترفق مع مثبت ويندوز. الحزم بلا حقل رخصة تُعلَّم UNLICENSED للتنبيه.
 */

const fs = require('node:fs');
const path = require('node:path');

function defaultRoot() {
  return path.resolve(__dirname, '..', '..', '..', '..');
}

/** جرد شجرة node_modules (متداخلة) — name@version فريد. */
function collectPackages(nodeModulesDir) {
  const packages = new Map();
  const walk = (dir) => {
    let names = [];
    try { names = fs.readdirSync(dir); } catch (_) { return; }
    for (const name of names) {
      if (name === '.bin' || name === '.package-lock.json') continue;
      const full = path.join(dir, name);
      if (name.startsWith('@')) {
        walk(full); // نطاقات @scope
        continue;
      }
      const manifestPath = path.join(full, 'package.json');
      if (fs.existsSync(manifestPath)) {
        try {
          const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
          if (manifest.name && manifest.version) {
            const key = manifest.name + '@' + manifest.version;
            if (!packages.has(key)) {
              packages.set(key, {
                name: manifest.name,
                version: manifest.version,
                license: typeof manifest.license === 'string'
                  ? manifest.license
                  : (manifest.license && manifest.license.type)
                    || ((manifest.licenses && manifest.licenses[0] && manifest.licenses[0].type) || 'UNLICENSED'),
                homepage: manifest.homepage || manifest.repository
                  ? (typeof manifest.repository === 'string' ? manifest.repository : (manifest.repository && manifest.repository.url) || manifest.homepage || null)
                  : null,
                licenseFile: fs.existsSync(path.join(full, 'LICENSE'))
                  ? path.join(full, 'LICENSE')
                  : (fs.existsSync(path.join(full, 'LICENSE.md')) ? path.join(full, 'LICENSE.md') : null)
              });
            }
          }
        } catch (_) { /* manifest تالف يُتجاوز */ }
      }
      const nested = path.join(full, 'node_modules');
      if (fs.existsSync(nested)) walk(nested);
    }
  };
  walk(nodeModulesDir);
  return [...packages.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** رخص النماذج المُحزَّمة (من docs/model-licenses + manifest النماذج). */
function collectModelLicenses(root) {
  const models = [];
  const modelsDir = path.join(root, 'models');
  try {
    const manifest = JSON.parse(fs.readFileSync(path.join(modelsDir, 'manifest.json'), 'utf8'));
    // artifacts مِداد مُدرَّبة محلياً من مراجع الأدوات — ملكية المشروع
    models.push({
      modelId: manifest.modelId || ('midad-models@' + (manifest.version || 'v1')),
      license: manifest.license || 'ملكية مشروع مِداد (أُنشئت محلياً من مراجع الأدوات)',
      source: 'models/manifest.json'
    });
  } catch (_) { /* بلا manifest نماذج */ }
  try {
    // نموذج التضمينات: fetch-manifest.json يحوي اسم النموذج والرخصة في نصه
    const fetchManifest = JSON.parse(fs.readFileSync(path.join(modelsDir, 'embeddings', 'fetch-manifest.json'), 'utf8'));
    const modelText = String(fetchManifest.model || 'multilingual-e5-small');
    models.push({
      modelId: modelText.split(' (')[0],
      license: fetchManifest.license || (/MIT/.test(modelText) ? 'MIT' : 'غير مذكور'),
      source: 'Xenova/multilingual-e5-small'
    });
  } catch (_) { /* بلا نموذج تضمينات */ }
  try {
    const llmManifest = JSON.parse(fs.readFileSync(path.join(modelsDir, 'llm', 'manifest.json'), 'utf8'));
    models.push({modelId: llmManifest.modelId, license: llmManifest.license, source: llmManifest.repo});
  } catch (_) { /* بلا نموذج LLM — اختياري */ }
  return models;
}

/**
 * بناء السجل. الخيارات: {root}
 * يُرجع: {packages, models, unlicensed[], reportPath, docPath}
 */
function buildLicensesManifest(options) {
  const settings = options || {};
  const root = settings.root || defaultRoot();
  const packages = collectPackages(path.join(root, 'desktop', 'node_modules'));
  const models = collectModelLicenses(root);
  const unlicensed = packages.filter((pkg) => pkg.license === 'UNLICENSED').map((pkg) => pkg.name + '@' + pkg.version);

  const report = {
    generatedAt: new Date().toISOString(),
    root,
    packageCount: packages.length,
    packages,
    modelLicenses: models,
    unlicensed
  };
  const reportPath = path.join(root, 'reports', 'licenses-manifest.json');
  fs.mkdirSync(path.dirname(reportPath), {recursive: true});
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf8');

  // وثيقة التراخيص المرفقة بالمثبِّت
  const lines = [
    '# الاعتمادات الخارجية وتراخيصها — مِداد',
    '',
    'وُلِّد آلياً بواسطة `desktop/cyber/core/packaging/licenses-manifest.cjs`.',
    'كل حزمة تحمل نص رخصتها الكامل داخل `node_modules/<name>/LICENSE`.',
    '',
    '## نماذج مُحزَّمة',
    '',
    '| النموذج | الرخصة | المنبع |',
    '|---|---|---|'
  ];
  for (const model of models) {
    lines.push('| ' + model.modelId + ' | ' + model.license + ' | ' + (model.source || '—') + ' |');
  }
  lines.push('', '## حزم npm (' + packages.length + ')', '', '| الحزمة | الإصدار | الرخصة |', '|---|---|---|');
  for (const pkg of packages) {
    lines.push('| ' + pkg.name + ' | ' + pkg.version + ' | ' + pkg.license + ' |');
  }
  if (unlicensed.length) {
    lines.push('', '> **تنبيه:** الحزم التالية بلا حقل رخصة معروف: ' + unlicensed.join('، ') + '. تُراجَع يدوياً قبل التوزيع.');
  }
  const docPath = path.join(root, 'docs', 'THIRD_PARTY_LICENSES.md');
  fs.writeFileSync(docPath, lines.join('\n') + '\n', 'utf8');

  return {packages, models, unlicensed, reportPath, docPath};
}

if (require.main === module) {
  const result = buildLicensesManifest({root: process.argv.includes('--root') ? path.resolve(process.argv[process.argv.indexOf('--root') + 1]) : undefined});
  console.log(JSON.stringify({ok: true, packages: result.packages.length, models: result.models.length, unlicensed: result.unlicensed, reportPath: result.reportPath}, null, 2));
}

module.exports = {buildLicensesManifest, collectPackages, collectModelLicenses, defaultRoot};
