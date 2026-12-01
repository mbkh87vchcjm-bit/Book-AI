'use strict';

/*
 * تصدير سجلات الأدوات إلى datasets/tools/tool_records.jsonl — قابل للتكرار.
 * كل سطر = أداة واحدة بمخطط الخطة: المعرّف، الاسم والأسماء البديلة، الفئة،
 * الوصف، الغرض، المدخلات/المخرجات، المنصات، الاعتماديات، متطلبات الشبكة،
 * الحدود، الأدوات المرتبطة، المراجع الرسمية، الإصدار الموثّق، حالة المراجعة
 * (catalogued | documented | verified | outdated | deprecated) وتاريخ المراجعة.
 * المصدر الوحيد للحقيقة هو السجل (tool-registry.cjs + tool-details.cjs) —
 * أي تعديل على التوثيق ينعكس هنا بأمر: npm run export:tools.
 */

const fs = require('fs');
const path = require('path');
const Registry = require('./tool-registry.cjs');

const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');
const OUT_PATH = path.join(REPO_ROOT, 'datasets', 'tools', 'tool_records.jsonl');

// المصدر: مصفوفة TOOLS الكاملة (الحقول الفنية تُصدَّر كما هي من السجل)
const records = Registry.TOOLS.map((t) => ({
  id: t.id,
  name: t.name,
  aliases: t.aliases.slice(),
  category: t.category,
  description: t.description || t.summary || '',
  purpose: t.purpose || null,
  inputs: t.inputs.slice(),
  outputs: t.outputs.slice(),
  platforms: t.supportedPlatforms.slice(),
  dependencies: t.dependencies.slice(),
  network_requirements: t.network || null,
  limitations: t.limits || null,
  related_tools: t.relatedTools.slice(),
  refs: t.documentation ? [t.documentation] : [],
  version: t.toolVersion || null,
  review_status: t.reviewStatus || 'catalogued',
  last_reviewed: t.lastReviewed || null
}));

fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
fs.writeFileSync(OUT_PATH, records.map((r) => JSON.stringify(r)).join('\n') + '\n', 'utf8');

const byStatus = {};
for (const r of records) byStatus[r.review_status] = (byStatus[r.review_status] || 0) + 1;
console.log(`exported ${records.length} tool records → ${path.relative(REPO_ROOT, OUT_PATH)}`);
console.log('review_status:', JSON.stringify(byStatus));
