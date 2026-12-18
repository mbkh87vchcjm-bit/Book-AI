// اختبارات قاعدة المفاهيم الموسّعة (المرحلة 2.2) — بنية السجلات والمراجع وتناسق الحقول
const test = require('node:test');
const assert = require('node:assert/strict');
const Knowledge = require('../desktop/cyber/core/cyber-knowledge.js');

test('معرفات المفاهيم فريدة وعدد المفاهيم لا يقل عن 62', () => {
  const ids = new Set();
  for (const c of Knowledge.concepts) {
    assert.ok(c.id && !ids.has(c.id), 'معرف مكرر أو مفقود: ' + c.id);
    ids.add(c.id);
  }
  assert.ok(Knowledge.concepts.length >= 62, 'الحد الأدنى 62 مفهوماً بعد التوسعة');
});

test('كل مفاهيماً يحمل تعريفاً وتمييزاً ومثالاً', () => {
  for (const c of Knowledge.concepts) {
    assert.ok(c.definition && c.definition.length > 20, c.id + ': تعريف ناقص');
    assert.ok(c.distinction && c.distinction.length > 10, c.id + ': تمييز ناقص');
    assert.ok(c.example && c.example.length > 10, c.id + ': مثال ناقص');
  }
});

test('لا مراجع معلّقة: كل related وcontrastsWith تشير لمفاهيم موجودة', () => {
  const ids = new Set(Knowledge.concepts.map((c) => c.id));
  for (const c of Knowledge.concepts) {
    for (const r of [...(c.related || []), ...(c.contrastsWith || [])]) {
      assert.ok(ids.has(r), c.id + ' → مرجع معلق: ' + r);
      assert.notEqual(r, c.id, c.id + ': مرجع ذاتي');
    }
  }
});

test('كل المصادر المذكورة موجودة في SOURCES والمصادر معروفة', () => {
  for (const c of Knowledge.concepts) {
    for (const s of (c.sources || [])) {
      assert.ok(Knowledge.sources[s], c.id + ' → مصدر مفقود: ' + s);
    }
  }
});

test('المفاهيم الموسّعة تحمل حقول التوسعة ببنية صحيحة', () => {
  const expanded = Knowledge.concepts.filter((c) => c.types || c.mechanism || c.uses || c.limits);
  assert.ok(expanded.length >= 22, '22 مفهوماً موسّعة على الأقل');
  for (const c of expanded) {
    assert.ok(Array.isArray(c.types) && c.types.length >= 2, c.id + ': types ناقص');
    for (const t of c.types) {
      assert.ok(t.name && t.note, c.id + ': عنصر types بلا name/note');
    }
    assert.ok(c.mechanism && c.mechanism.length > 20, c.id + ': mechanism ناقص');
    assert.ok(Array.isArray(c.uses) && c.uses.length >= 2, c.id + ': uses ناقص');
    assert.ok(Array.isArray(c.limits) && c.limits.length >= 2, c.id + ': limits ناقص');
    if (c.similarTerms) {
      for (const s of c.similarTerms) {
        assert.ok(s.term && s.difference, c.id + ': similarTerms بلا term/difference');
      }
    }
  }
});

test('المفاهيم الأساسية العشرة موسّعة', () => {
  const core = ['SEC-AUTHN-001', 'SEC-AUTHZ-001', 'SEC-ENCRYPT-001', 'SEC-HASH-001',
    'SEC-ENCODING-001', 'SEC-VULN-001', 'SEC-THREAT-001', 'SEC-RISK-001', 'SEC-SAST-001', 'SEC-DAST-001'];
  const byId = new Map(Knowledge.concepts.map((c) => [c.id, c]));
  for (const id of core) {
    const c = byId.get(id);
    assert.ok(c, id + ' مفقود');
    assert.ok(c.types && c.mechanism && c.uses && c.limits, id + ' غير موسّع');
  }
});

test('المفاهيم الجديدة الـ12 موجودة وموسّعة', () => {
  const added = ['SEC-KEY-001', 'SEC-INTEGRITY-001', 'SEC-ASCII-001', 'SEC-ATTACK-001',
    'SEC-CONTROL-001', 'SEC-IAST-001', 'SEC-IOC-001', 'AI-CONTEXT-001', 'COMP-AST-001',
    'SEC-HARDENING-001', 'SEC-INCIDENT-001', 'SEC-SECRET-001'];
  const byId = new Map(Knowledge.concepts.map((c) => [c.id, c]));
  for (const id of added) {
    const c = byId.get(id);
    assert.ok(c, id + ' مفقود');
    assert.ok(c.types && c.mechanism && c.uses && c.limits, id + ' غير موسّع');
  }
});

test('دالة resolveTerm تصل للمفاهيم الجديدة عبر المرادفات', () => {
  assert.ok(Knowledge.resolveTerm('التجزئة') || Knowledge.resolveTerm('hash'));
  assert.ok(Knowledge.resolveTerm('مؤشرات الاختراق') || Knowledge.resolveTerm('ioc'));
  assert.ok(Knowledge.resolveTerm('نافذة السياق') || Knowledge.resolveTerm('context window'));
});

test('المصادر الجديدة المسجلة معروفة بالعنوان والرابط', () => {
  for (const id of ['NIST-SP-800-53', 'NIST-SP-800-57', 'NIST-SP-800-61', 'CAPEC', 'CWE',
    'CIS-BENCHMARKS', 'OWASP-LLM-TOP10', 'LLVM-DOCS', 'UNICODE']) {
    const s = Knowledge.sources[id];
    assert.ok(s && s.title && s.url, 'مصدر مفقود أو ناقص: ' + id);
  }
});
