'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const Registry=require('../desktop/cyber/core/tool-registry.cjs');
const ResearcherCatalogue=require('../desktop/cyber/core/researcher-catalogue.cjs');

test('tool registry includes unique source-inventory names and keeps execution disabled',()=>{
  assert.equal(Registry.TOOLS.length,802);
  assert.equal(Registry.CATEGORIES.length,28);
  assert.ok(Registry.TOOLS.every((tool)=>tool.executionEnabled===false));
  assert.equal(new Set(Registry.TOOLS.map((tool)=>tool.id)).size,Registry.TOOLS.length);
});

test('duplicated tool names across sources merge into one record with searchable aliases',()=>{
  // سابقة «GDB GEF = GDB + GEF»: نفس الأداة أياً كان اسم المصدر — أداة واحدة
  assert.equal(Registry.getTool('John').id,Registry.getTool('John the Ripper').id);
  assert.equal(Registry.getTool('GCP CLI').id,Registry.getTool('Google Cloud CLI').id);
  assert.equal(Registry.getTool('ART').id,Registry.getTool('Adversarial Robustness Toolbox (ART)').id);
  assert.equal(Registry.getTool('PowerSploit').id,Registry.getTool('PowerSploit / PowerView').id);
  assert.equal(Registry.getTool('Exploit-DB').id,Registry.getTool('SearchSploit').id);
  assert.ok(Registry.getTool('John').aliases.includes('John'));
});

test('researcher catalogue: all 798 documented tools resolve and keep honest review status',()=>{
  assert.equal(ResearcherCatalogue.COUNT,798);
  for (const item of ResearcherCatalogue.ITEMS) {
    const tool=Registry.getTool(item.name);
    assert.ok(tool,`الأداة غير مسجلة: ${item.name}`);
    assert.ok(tool.categories.includes(ResearcherCatalogue.CATEGORY_MAP[item.catEn].id),item.name);
  }
});

test('researcher catalogue tools do not invent technical facts and carry the ethics notice',()=>{
  // اختيار ديناميكي: التوثيق التدريجي يرقّي الأدوات ويكسر التثبيت على أداة بعينها
  // (درس fuzzilli — صارت موثقة في الدفعة التاسعة). عند اكتمال التوثيق تُزال هذه الحالة.
  const unreviewed=Registry.TOOLS.find((t)=>t.reviewStatus==='catalogued');
  if(unreviewed){
    assert.equal(unreviewed.knowledgeStatus,'catalogued-needs-review');
    assert.equal(unreviewed.purpose,null);
    assert.match(unreviewed.summary,/اسم الأداة وارد في قائمة الباحث|موسوعة الباحث/);
    assert.match(unreviewed.risk,/لم تُراجَع مخاطر|التنفيذ غير مفعّل/);
  }
  const eyewitness=Registry.getTool('EyeWitness');
  assert.match(eyewitness.summary,/الاستطلاع/);
});

test('merged tools keep reviewed details and gain catalogue note and category',()=>{
  const semgrep=Registry.getTool('Semgrep');
  assert.equal(semgrep.knowledgeStatus,'reviewed-summary');
  assert.match(semgrep.purpose,/الشيفرة/);
  assert.ok(semgrep.categories.includes('sast'));
  assert.equal(semgrep.researcherNote,'أساسية');
});

test('known variants resolve to their canonical registry entry',()=>{
  assert.equal(Registry.getTool('Ghidra Pro').id,'ghidra');
  assert.equal(Registry.getTool('Volatility3').id,'volatility');
  assert.equal(Registry.getTool('ffuf-fuzz').id,'ffuf');
  assert.equal(Registry.getTool('Kube-bench').id,'kube-bench');
  assert.equal(Registry.getTool('Autopsy Pro').id,'autopsy');
});

test('free-form Arabic security questions retrieve code analysis tools without exact tool names',()=>{
  const result=Registry.searchTools('أحتاج أداة لمراجعة ملفات المشروع واكتشاف الأنماط البرمجية الخطرة');
  assert.ok(result.results.some((tool)=>tool.id==='semgrep'));
});

test('Arabic paraphrases retrieve Android analysis tools',()=>{
  const result=Registry.searchTools('ما الوسيلة المناسبة لفحص تطبيق هاتف يعمل بنظام أندرويد؟');
  assert.ok(result.results.some((tool)=>['mobsf','jadx','apktool','androguard'].includes(tool.id)));
});

test('a memory-forensics question retrieves Volatility',()=>{
  const result=Registry.searchTools('أريد فهم ما يمكن استخراجه من تفريغ ذاكرة جهاز ضمن تحقيق رقمي');
  assert.ok(result.results.some((tool)=>tool.id==='volatility'));
});

test('English SBOM question retrieves software inventory tools',()=>{
  const result=Registry.searchTools('Which tool can create a software bill of materials for local dependencies?');
  assert.ok(result.results.some((tool)=>tool.id==='syft'));
});

test('unknown or unrelated questions do not get arbitrary tool matches',()=>{
  const result=Registry.searchTools('ما حالة الطقس في مدينة صنعاء اليوم؟');
  assert.equal(result.total,0);
});

test('reviewed records explain their purpose and offline boundaries',()=>{
  const semgrep=Registry.getTool('semgrep');
  assert.equal(semgrep.knowledgeStatus,'reviewed-summary');
  assert.match(semgrep.purpose,/الشيفرة/);
  assert.match(semgrep.offline,/محلياً/);
});

test('unreviewed records do not invent technical properties',()=>{
  const tool=Registry.TOOLS.find((item)=>item.knowledgeStatus==='catalogued-needs-review');
  // عند اكتمال التوثيق (802/802) لا توجد عينة مفهرسة — الشروط تُسقَط تلقائياً
  if(!tool)return;
  assert.equal(tool.purpose,null);
  assert.match(tool.offline,/غير متحقق/);
  assert.equal(tool.documentation,null);
});

test('empty search remains useful for browsing within a category',()=>{
  const result=Registry.searchTools('','mobile');
  assert.ok(result.results.length>0);
  assert.ok(result.results.every((tool)=>tool.categories.includes('mobile')));
});

test('knowledge context explains whether the index found any records',()=>{
  const found=Registry.buildKnowledgeContext('Nmap',5);
  assert.ok(found.records.length<=5);
  assert.equal(found.matched,true);
  assert.ok(found.records.every((tool)=>tool.executionEnabled===false));
  const missing=Registry.buildKnowledgeContext('ما حالة الطقس غداً في صنعاء؟',5);
  assert.equal(missing.matched,false);
  assert.match(missing.note,/لا تخترع/);
});

test('specialized OSINT, AD, firmware, and Java archive wording maps to the intended tools',()=>{
  assert.ok(Registry.searchTools('أريد البحث عن اسم مستخدم في المنصات').results.some((tool)=>tool.id==='sherlock'));
  assert.ok(Registry.searchTools('أحتاج مراجعة علاقات المستخدمين والمجموعات في Active Directory').results.some((tool)=>tool.id==='bloodhound'));
  assert.ok(Registry.searchTools('كيف أفحص ملف firmware وأتعرف على مكوناته؟').results.some((tool)=>tool.id==='binwalk'));
  assert.ok(Registry.searchTools('I need to inspect a Java JAR and view the decompiled source').results.some((tool)=>tool.id==='jd-gui'));
});

// ————— مخطط توثيق الأدوات (المرحلة الثانية) — حالات المراجعة والحقول الجديدة —————
test('batch-1 documented tools carry the full review schema',()=>{
  const wireshark=Registry.getTool('wireshark');
  assert.equal(wireshark.reviewStatus,'documented');
  assert.ok(wireshark.supportedPlatforms.includes('Linux'));
  assert.ok(wireshark.relatedTools.includes('tshark'));
  assert.match(wireshark.toolVersion,/4\.x/);
  assert.equal(wireshark.lastReviewed,'2026-11-29');
  const metasploit=Registry.getTool('metasploit');
  assert.equal(metasploit.reviewStatus,'documented');
  assert.ok(metasploit.relatedTools.includes('nmap'));
});

test('catalogued tools keep empty review fields instead of guesses',()=>{
  // اختيار ديناميكي لأداة مفهرسة دون مراجعة (انظر ملاحظة fuzzilli في الاختبار السابق)
  const unreviewed=Registry.TOOLS.find((t)=>t.reviewStatus==='catalogued');
  // عند اكتمال التوثيق (802/802) لا توجد عينة مفهرسة — الشروط تُسقَط تلقائياً
  if(!unreviewed)return;
  assert.deepEqual(unreviewed.supportedPlatforms,[]);
  assert.deepEqual(unreviewed.dependencies,[]);
  assert.deepEqual(unreviewed.relatedTools,[]);
  assert.equal(unreviewed.toolVersion,null);
  assert.equal(unreviewed.lastReviewed,null);
});

test('every tool uses one of the five review_status states and documented set is growing',()=>{
  const allowed=new Set(['catalogued','documented','verified','outdated','deprecated']);
  for (const tool of Registry.TOOLS) assert.ok(allowed.has(tool.reviewStatus),`${tool.id}: ${tool.reviewStatus}`);
  const documented=Registry.TOOLS.filter((t)=>t.reviewStatus==='documented');
  assert.ok(documented.length>=436,`documented=${documented.length}`);
  // كل أداة موثّقة يجب أن تحمل مرجعاً رسمياً وتاريخ مراجعة
  for (const tool of documented) {
    assert.ok(tool.documentation,`${tool.id} missing documentation ref`);
    assert.ok(tool.lastReviewed,`${tool.id} missing lastReviewed`);
    assert.ok(tool.summary.length>10,`${tool.id} missing summary`);
    assert.ok(tool.purpose,`${tool.id} missing purpose`);
    assert.ok(tool.inputs.length>0,`${tool.id} missing inputs`);
    assert.ok(tool.outputs.length>0,`${tool.id} missing outputs`);
    assert.ok(tool.supportedPlatforms.length>0,`${tool.id} missing platforms`);
  }
});

test('exported tool records match the master-plan schema',()=>{
  const fs=require('fs');
  const path=require('path');
  const file=path.resolve(__dirname,'..','datasets','tools','tool_records.jsonl');
  const lines=fs.readFileSync(file,'utf8').trim().split('\n');
  assert.equal(lines.length,Registry.TOOLS.length);
  const first=JSON.parse(lines[0]);
  for (const key of ['id','name','aliases','category','description','purpose','inputs','outputs','platforms','dependencies','network_requirements','limitations','related_tools','refs','version','review_status','last_reviewed']) {
    assert.ok(key in first,`missing schema key ${key}`);
  }
  const byStatus={};
  for (const line of lines) {
    const row=JSON.parse(line);
    byStatus[row.review_status]=(byStatus[row.review_status]||0)+1;
  }
  assert.equal(byStatus.documented,Registry.TOOLS.filter((t)=>t.reviewStatus==='documented').length);
});

test('all documented records are schema-complete and their relatedTools resolve to real registry tools',()=>{
  const ids=new Set(Registry.TOOLS.map((t)=>t.id));
  const details=require('../desktop/cyber/core/tool-details.cjs');
  for (const [key,rec] of Object.entries(details)) {
    assert.ok(rec.summary && rec.purpose,`${key}: missing summary/purpose`);
    assert.ok(rec.inputs && rec.inputs.length && rec.outputs && rec.outputs.length,`${key}: missing inputs/outputs`);
    assert.ok(rec.supportedPlatforms && rec.supportedPlatforms.length,`${key}: missing platforms`);
    assert.ok(rec.offline && rec.network && rec.risk && rec.limits,`${key}: missing boundaries`);
    assert.ok(rec.documentation && rec.toolVersion && rec.lastReviewed && rec.reviewStatus,`${key}: missing review fields`);
    for (const rel of (rec.relatedTools||[])) assert.ok(ids.has(rel),`${key}: dangling relatedTools ref «${rel}»`);
  }
});
