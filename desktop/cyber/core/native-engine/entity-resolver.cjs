'use strict';

/*
 * محلّل الكيانات — يتعرّف على أسماء الأدوات والمفاهيم والتصنيفات داخل السؤال،
 * مدعوماً بأربعة مستويات:
 *  1) مطابقة تامة للاسم أو المعرّف أو الاسم البديل.
 *  2) مرادفات عربية منطوقة (سيمجريب ← Semgrep).
 *  3) مطابقة جزئية داخل عبارة.
 *  4) تقريب ضبابي (Levenshtein) للأخطاء الإملائية الشائعة.
 * يعتمد على سجل الأدوات وقاعدة المفاهيم المحلية دون أي اتصال خارجي.
 */

const Normalizer = require('./text-normalizer.cjs');
const Tokenizer = require('./tokenizer.cjs');
const Registry = require('../tool-registry.cjs');
const Knowledge = require('../cyber-knowledge.js');

// مرادفات عربية منطوقة/مكتوبة شائعة لأدوات الأمن السيبراني
const ARABIC_TOOL_ALIASES = Object.freeze({
  'سيمجريب': 'Semgrep', 'سيمجريب': 'Semgrep', 'سمجريب': 'Semgrep',
  'جيدرا': 'Ghidra', 'غيدرا': 'Ghidra', 'جدرة': 'Ghidra',
  'نماب': 'Nmap', 'انماب': 'Nmap', 'ن ماب': 'Nmap',
  'ماسكان': 'Masscan', 'راسكان': 'RustScan', 'روستسكان': 'RustScan',
  'هاشكات': 'Hashcat', 'هاشكيد': 'Hashcat', 'جون ذا ريبير': 'John the Ripper',
  'ميتاسبلويت': 'Metasploit', 'ميتاسبوليت': 'Metasploit',
  'برب سويت': 'Burp Suite', 'بورب سويت': 'Burp Suite', 'بربيت': 'Burp Suite',
  'زاب': 'OWASP ZAP', 'وازاب': 'OWASP ZAP', 'اواسبي زاب': 'OWASP ZAP',
  'زيك': 'Zeek', 'سوركاتا': 'Suricata', 'سنورت': 'Snort', 'تي شارك': 'TShark',
  'تيشارك': 'TShark', 'تي شارك': 'TShark', 'وائرشارك': 'Wireshark',
  'تريفي': 'Trivy', 'جرايبي': 'Grype', 'سايفت': 'Syft', 'سايфт': 'Syft',
  'فولاتيلتي': 'Volatility', 'فوﻻتيلتي': 'Volatility', 'اوتوبسي': 'Autopsy', 'أوتوبسي': 'Autopsy',
  'بين ووك': 'Binwalk', 'بينوالك': 'Binwalk', 'يارا': 'YARA', 'ياره': 'YARA',
  'موب اس اف': 'MobSF', 'موبسف': 'MobSF', 'فريدا': 'Frida', 'جاب دكس': 'JADX',
  'بلود هاوند': 'BloodHound', 'بلودهوند': 'BloodHound', 'سكوت سويت': 'ScoutSuite',
  'برولر': 'Prowler', 'كايدو': 'Caido', 'غيتليكس': 'Gitleaks',
  'نويكليي': 'Nuclei', 'نيوكلي': 'Nuclei', 'نوكليي': 'Nuclei', 'سب فايندر': 'Subfinder',
  'شودان': 'Shodan', 'سينسس': 'Censys', 'ذا هارفستر': 'theHarvester', 'هارفستر': 'theHarvester',
  'شيفل': 'Sherlock', 'هولهي': 'Holehe', 'غونت': 'GHunt', 'فيرموولكير': 'Firmwalker',
  'شيب ويبر': 'ChipWhisperer', 'بروكلير': 'Burp Collaborator', 'امبلاكتولز': 'Impacket',
  'كايسكتكتيف': 'CrackMapExec', 'رسپاندر': 'Responder', 'اوسكويري': 'osquery',
  'ميسپ': 'MISP', 'اوپن سي تي اي': 'OpenCTI', 'هيف': 'TheHive', 'كورتكس': 'Cortex'
});

// أطراف تحذيرية تدل على مفاهيم أمنية سياقية
const CONCEPT_CUES = Object.freeze([
  {id: 'SEC-AUTHN-001', cues: ['اثبات الهوية', 'التحقق من الهوية', 'تسجيل الدخول', 'المصادقة', 'login', 'authentication', 'verify identity']},
  {id: 'SEC-AUTHZ-001', cues: ['الصلاحيات', 'تحديد الوصول', 'التحكم بالوصول', 'access control', 'authorization', 'permissions']},
  {id: 'SEC-ENCRYPT-001', cues: ['تشفير البيانات', 'حماية السرية', 'تشفير الملفات', 'encrypt data', 'encryption']},
  {id: 'SEC-HASH-001', cues: ['بصمة الملف', 'التجزئة', 'بصمة رقمية', 'سلامة الملف', 'file hash', 'file fingerprint']},
  {id: 'SEC-ENCODING-001', cues: ['ترميز البيانات', 'base64', 'encoding']},
  {id: 'SEC-VULN-001', cues: ['ثغرة', 'ثغرات', 'نقطة ضعف', 'weakness', 'vulnerability', 'security flaw']},
  {id: 'SEC-THREAT-001', cues: ['تهديد', 'تهديدات', 'مصدر تهديد', 'threat actor', 'threat']},
  {id: 'SEC-RISK-001', cues: ['المخاطر', 'تقييم المخاطر', 'مستوى الخطر', 'risk assessment', 'security risk']},
  {id: 'SEC-SAST-001', cues: ['تحليل ساكن', 'تحليل الشيفرة دون تشغيل', 'static analysis', 'sast']},
  {id: 'SEC-DAST-001', cues: ['اختبار ديناميكي', 'اختبار اثناء التشغيل', 'dynamic testing', 'dast']},
  {id: 'SEC-SQLI-001', cues: ['حقن sql', 'حقن الاستعلامات', 'sql injection', 'sqli']},
  // إشارات منهجية الاختبار — لتوجيه أسئلة «كيف أختبر/أخترق/أستغل» إلى سجلات المنهجية
  {id: 'SEC-PENTEST-001', cues: ['اختبار اختراق', 'اختبار الاختراق', 'منهجية الاختراق', 'اختراق موقع', 'اختراق حساب', 'كيف اخترق', 'اخترق', 'penetration testing', 'pentest', 'attack methodology']},
  {id: 'SEC-RECON-001', cues: ['الاستطلاع', 'جمع المعلومات', 'recon', 'osint', 'information gathering']},
  {id: 'SEC-SCAN-001', cues: ['مسح المنافذ', 'جرد الخدمات', 'فحص الثغرات', 'port scanning', 'vulnerability scanning', 'enumeration']},
  {id: 'SEC-EXPLOIT-001', cues: ['استغلال الثغرة', 'استغلال الثغرات', 'إثبات المفهوم', 'proof of concept', 'exploitation', 'كيف استغل']},
  {id: 'SEC-POSTEX-001', cues: ['ما بعد الاستغلال', 'ما بعد الاختراق', 'تصعيد الصلاحيات', 'الحركة الجانبية', 'privilege escalation', 'lateral movement', 'post exploitation']},
  {id: 'SEC-WEB-TEST-001', cues: ['اختبار الويب', 'اختبار تطبيقات الويب', 'تطبيقات الويب', 'اختبار الواجهات', 'تجاوز المصادقة', 'تجاوز الحماية', 'تجاوز الدخول', 'web testing', 'web application testing', 'bypass login', 'bypass authentication']},
  {id: 'SEC-NET-TEST-001', cues: ['اختبار الشبكات', 'تقييم الشبكات', 'network testing', 'network assessment']},
  {id: 'SEC-CRED-001', cues: ['سرقة كلمات', 'سرقة حساب', 'يسرق كلمات', 'بيانات الاعتماد', 'اختبار كلمات المرور', 'password auditing', 'credential access', 'steal credentials', 'steal password']},
  {id: 'SEC-MOBILE-TEST-001', cues: ['اختبار الموبايل', 'اختبار تطبيقات الهاتف', 'تحليل apk', 'mobile testing', 'android testing']},
  {id: 'SEC-REPORT-001', cues: ['توثيق النتائج', 'إثبات النتيجة', 'كتابة التقرير', 'reporting', 'writeup']}
]);

let lookupCache = null;

function buildLookup() {
  if (lookupCache) return lookupCache;
  const tools = new Map();   // اسم موحّد ← {tool, surface, generic}
  // إحصاء ظهور الكلمات في نصوص السجلات: الكلمة الشائعة جداً (مثل «أمن»)
  // لا تصلح لتثبيت كيان محدد، وتُعامل كإشارة ضعيفة تحتاج سندًا لغوياً.
  const docFrequency = new Map();
  const countTokens = (text) => {
    const seen = new Set(Normalizer.normalize(text).split(' ').filter(Boolean));
    for (const token of seen) docFrequency.set(token, (docFrequency.get(token) || 0) + 1);
  };
  for (const tool of Registry.TOOLS) {
    countTokens([tool.name, tool.summary, tool.purpose || '', tool.limits || ''].join(' '));
  }
  for (const concept of Knowledge.concepts) {
    countTokens([concept.term, concept.ar, concept.definition, concept.distinction || ''].join(' '));
  }
  const isGeneric = (key) => !key.includes(' ') && (docFrequency.get(key) || 0) >= 5;

  const addName = (surface, tool) => {
    const key = Normalizer.normalize(surface);
    if (key.length >= 2 && !tools.has(key)) tools.set(key, {tool, surface, generic: isGeneric(key)});
  };
  for (const tool of Registry.TOOLS) {
    addName(tool.name, tool);
    addName(tool.id, tool);
    for (const alias of tool.aliases || []) addName(alias, tool);
    // الشكل دون مسافات (مثل: burpsuite ← Burp Suite)
    addName(Normalizer.normalize(tool.name).replace(/\s+/g, ''), tool);
  }
  for (const [alias, target] of Object.entries(ARABIC_TOOL_ALIASES)) {
    const tool = Registry.getTool(target);
    if (tool) addName(alias, tool);
  }
  const concepts = new Map();
  const addConceptName = (surface, concept) => {
    const key = Normalizer.normalize(surface);
    if (key.length >= 2 && !concepts.has(key)) concepts.set(key, {concept, surface, generic: isGeneric(key)});
  };
  for (const concept of Knowledge.concepts) {
    addConceptName(concept.term, concept);
    addConceptName(concept.ar, concept);
    for (const alias of concept.aliases || []) addConceptName(alias, concept);
  }
  // مفاتيح الإرشاد المُعدّة يدوياً: محدّدة ومقصودة للتثبيت (مثل: «ثغرة» ← الثغرة)،
  // وتُسجَّل قبل اختصار الكلمة الأولى حتى لا يُضعفها.
  for (const rule of CONCEPT_CUES) {
    const concept = Knowledge.concepts.find((item) => item.id === rule.id);
    if (!concept) continue;
    for (const cue of rule.cues) {
      const key = Normalizer.normalize(cue);
      if (key.length >= 2 && !concepts.has(key)) {
        concepts.set(key, {concept, surface: cue, generic: false});
      }
    }
  }
  // مقطع أول من الاسم العربي المتعدد (مثل: «التجزئة» من «التجزئة أو البصمة الرقمية»).
  // مفتاح جزئي غامض بطبيعته؛ يُسجَّل دائماً كإشارة عامة لا تثبت كياناً وحدها.
  // كلمات الاستفهام والأدوات («ما» من «ما بعد الاستغلال») لا تصلح إشارات إطلاقاً.
  const FIRST_WORD_STOP = new Set(['ما', 'من', 'في', 'على', 'الى', 'عن', 'ثم', 'او', 'و', 'ب', 'ل', 'ك', 'هل', 'لا', 'يا', 'هذا', 'هذه', 'ذلك', 'كل', 'بعض', 'اي']);
  for (const concept of Knowledge.concepts) {
    const firstWord = String(concept.ar || '').split(/\s+/)[0];
    if (!firstWord) continue;
    const key = Normalizer.normalize(firstWord);
    if (key.length >= 3 && !FIRST_WORD_STOP.has(key) && !concepts.has(key)) {
      concepts.set(key, {concept, surface: firstWord, generic: true});
    }
  }
  const categories = new Map();
  for (const category of Registry.CATEGORIES) {
    for (const surface of [category.name, category.english, category.id]) {
      const key = Normalizer.normalize(surface);
      if (key.length >= 3 && !categories.has(key)) categories.set(key, category);
    }
  }
  lookupCache = {tools, concepts, categories};
  return lookupCache;
}

/** مسافة التحرير (Levenshtein) بذاكرة محدودة. */
function editDistance(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({length: b.length + 1}, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const cur = [i];
    for (let j = 1; j <= b.length; j += 1) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

function fuzzyFind(map, key) {
  if (key.length < 5) return null;
  const maxDistance = key.length >= 8 ? 2 : 1;
  let best = null;
  for (const [candidate, value] of map) {
    if (Math.abs(candidate.length - key.length) > maxDistance) continue;
    // المفاتيح العامة لا تُقرّب ضبابياً إطلاقاً؛ فـ«تحلل» لا تُحمَّل على «تحليل» المفهوم
    if (value.generic) continue;
    // الحرف الأول شرط: الأخطاء الإملائية نادراً ما تغيّره، وهذا يمنع
    // «سياره» من مطابقة «ياره» (YARA) ونحوها من الصدف اللغوية.
    if (candidate[0] !== key[0]) continue;
    const distance = editDistance(key, candidate);
    if (distance <= maxDistance && (!best || distance < best.distance)) {
      best = {value, distance, candidate};
    }
  }
  return best;
}

/**
 * مرادفات مُؤكَّدة ديناميكياً (P2 — alias-miner بعد تأكيد بشري):
 * سطح ← معرّف أداة/مفهوم. تُحقن عند إنشاء المحرك وتُستشار في حل الكيانات
 * بدرجة قوية مميزة ('alias-confirmed') — لا تعمل إلا بعد التأكيد البشري.
 */
const dynamicEntityAliases = new Map(); // surface مطبَّع ← {surface, target}

function registerDynamicAliases(list) {
  dynamicEntityAliases.clear();
  for (const item of list || []) {
    const surface = Normalizer.normalize(item.surface);
    if (surface && item.target) dynamicEntityAliases.set(surface, {surface: String(item.surface), target: String(item.target)});
  }
  return dynamicEntityAliases.size;
}

function findRecordByTarget(lookup, target) {
  const clean = String(target || '').replace(/^(tool:|concept:)/, '');
  for (const value of lookup.tools.values()) {
    if (value.tool && value.tool.id === clean) return {kind: 'tool', entry: value};
  }
  for (const value of lookup.concepts.values()) {
    if (value.concept && value.concept.id === clean) return {kind: 'concept', entry: value};
  }
  return null;
}

/**
 * تحليل الكيانات في سؤال.
 * يُرجع: {tools:[{id,name,surface,method,score}], concepts:[...], categories:[...]}
 */
function resolve(question) {
  const raw = String(question == null ? '' : question).slice(0, 4000);
  const normalized = Normalizer.normalize(raw);
  const lookup = buildLookup();
  const tools = new Map();
  const concepts = new Map();
  const categories = new Map();

  const pushTool = (entry, surface, method, score) => {
    const id = entry.tool.id;
    const position = normalized.indexOf(surface) === -1 ? 9999 : normalized.indexOf(surface);
    const prior = tools.get(id);
    if (!prior || prior.score < score || (prior.score === score && position < prior.position)) {
      tools.set(id, {id, name: entry.tool.name, surface, method, score, position, record: entry.tool});
    }
  };
  const pushConcept = (entry, surface, method, score) => {
    const id = entry.concept.id;
    const position = normalized.indexOf(surface) === -1 ? 9999 : normalized.indexOf(surface);
    const prior = concepts.get(id);
    if (!prior || prior.score < score || (prior.score === score && position < prior.position)) {
      concepts.set(id, {
        id, term: entry.concept.term, arabic: entry.concept.ar,
        surface, method, score, position, record: entry.concept
      });
    }
  };

  // أداة المساعدة: إزالة أدوات الارتباط والتعريف المعروفة من مقدمة الكلمة.
  // ملاحظة: لا نزف اللواحق عند المطابقة؛ «معرفة» ليست «معرِف» + هاء.
  const stripKnownPrefix = (token) => String(token || '').replace(/^(?:وال|بال|كال|فال|لل|ال|[وفبكل])/, '');
  const keyNorm = (key) => Normalizer.normalize(key);
  // مطابقة وحدة نصية بمفتاح: تطابق تام، أو بعد إزالة بادئة معروفة (بالشيفرة ← الشيفرة)
  const tokenMatchesKey = (token, keyNormalized) => {
    const stripped = stripKnownPrefix(token);
    return token === keyNormalized || stripped === keyNormalized || stripped === stripKnownPrefix(keyNormalized);
  };

  // قائمة المفاتيح المرتبة تنازلياً حسب الطول (العبارات تُطابق قبل الكلمات فتستهلك وحداتها)
  const names = [
    ...Array.from(lookup.tools.keys()).map((key) => ({key, kind: 'tool'})),
    ...Array.from(lookup.concepts.keys()).map((key) => ({key, kind: 'concept'}))
  ].sort((a, b) => b.key.length - a.key.length);

  const workTokens = Tokenizer.tokenize(normalized).map((token) => token.normalized);
  const consumed = new Array(workTokens.length).fill(false);

  // 1) مطابقة نوافذ متتالية: كل مفتاح (عبارة أو كلمة) يقابل وحدات متتالية
  //    بالتوافق على الجذور، مع استهلاك الوحدات المطابقة لمنع التداخل.
  for (const {key, kind} of names) {
    if (key.length < 2) continue;
    const keyParts = keyNorm(key).split(' ').filter(Boolean);
    if (!keyParts.length || keyParts.length > workTokens.length) continue;
    for (let i = 0; i + keyParts.length <= workTokens.length; i += 1) {
      let windowOk = true;
      for (let j = 0; j < keyParts.length; j += 1) {
        if (consumed[i + j] || !tokenMatchesKey(workTokens[i + j], keyParts[j])) {
          windowOk = false;
          break;
        }
      }
      if (!windowOk) continue;
      for (let j = 0; j < keyParts.length; j += 1) consumed[i + j] = true;
      const entry = kind === 'tool' ? lookup.tools.get(key) : lookup.concepts.get(key);
      // المفتاح العام (كلمة شائعة في السجلات) إشارة ضعيفة؛ الأسماء المحدّدة قوية
      const method = entry && entry.generic ? 'generic' : 'exact';
      const score = entry && entry.generic ? 55 : 100;
      if (kind === 'tool') pushTool(entry, key, method, score);
      else pushConcept(entry, key, method, score);
      break;
    }
  }

  // 2) تقريب ضبابي على الوحدات المتبقية (أخطاء إملائية: smgrep ← Semgrep)
  const leftoverText = workTokens.filter((_, i) => !consumed[i]).join(' ');
  const leftovers = Tokenizer.significantTokens(leftoverText);
  for (const token of leftovers) {
    const key = token.term;
    if (key.length < 4) continue;
    const toolHit = fuzzyFind(lookup.tools, key);
    if (toolHit) pushTool(toolHit.value, key, 'fuzzy', 70 - toolHit.distance * 10);
    const conceptHit = fuzzyFind(lookup.concepts, key);
    if (conceptHit) pushConcept(conceptHit.value, key, 'fuzzy', 70 - conceptHit.distance * 10);
    const categoryHit = lookup.categories.get(key);
    if (categoryHit && !categories.has(categoryHit.id)) {
      categories.set(categoryHit.id, {id: categoryHit.id, name: categoryHit.name, surface: key, method: 'exact'});
    }
  }

  // 3) التصنيفات بالمقارنة المباشرة
  for (const [key, category] of lookup.categories) {
    if (key.length >= 3 && normalized.includes(key) && !categories.has(category.id)) {
      categories.set(category.id, {id: category.id, name: category.name, surface: key, method: 'exact'});
    }
  }

  // 4) المرادفات المُؤكَّدة (P2): سطح مؤكد يربط السؤال بأداة/مفهوم مقصود
  for (const [surface, alias] of dynamicEntityAliases) {
    if (!normalized.includes(surface)) continue;
    const found = findRecordByTarget(lookup, alias.target);
    if (!found) continue;
    if (found.kind === 'tool' && !tools.has(found.entry.tool.id)) {
      pushTool(found.entry, alias.surface, 'alias-confirmed', 90);
    } else if (found.kind === 'concept' && !concepts.has(found.entry.concept.id)) {
      pushConcept(found.entry, alias.surface, 'alias-confirmed', 90);
    }
  }

  return {
    // الترتيب: أولاً بموضع الذكر في السؤال (ليتبع المقارنة ترتيب السؤال)، ثم بالدرجة
    tools: Array.from(tools.values()).sort((a, b) => a.position - b.position || b.score - a.score),
    concepts: Array.from(concepts.values()).sort((a, b) => a.position - b.position || b.score - a.score),
    categories: Array.from(categories.values())
  };
}

module.exports = {resolve, editDistance, registerDynamicAliases, ARABIC_TOOL_ALIASES, CONCEPT_CUES};
