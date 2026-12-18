'use strict';

/*
 * مولّد الإجابة — يحوّل كتل المخطط إلى نص عربي أو إنجليزي سليم،
 * بقوالب تركيبية (لا توليد حر)، فتكون كل جملة قابلة للردّ إلى دليلها.
 * يلتزم بضوابط مِداد:
 *  - ذكر حالة توثيق السجل عند الاعتماد عليه.
 *  - روابط التوثيق من السجلات فقط؛ لا اختراع مراجع.
 *  - التصريح بالإنتاج المحلي دون اتصال خارجي.
 *  - الامتناع الصريح عند غياب الدليل.
 */

const Normalizer = require('./text-normalizer.cjs');
const Knowledge = require('../cyber-knowledge.js');
const {PLAN_KINDS} = require('./answer-planner.cjs');

const MAX_RESPONSE_CHARS = 16000;

// عبارات السياسة الثابتة (يُستشهد بها في الاختبارات والتوثيق)
const SAFETY_POLICY = Object.freeze({
  noNetwork: 'لا تتصل بعناوين أو خدمات خارجية',
  noFabrication: 'لا تخترع روابط أو مراجع',
  localOnly: 'أُنتجت هذه الإجابة محلياً داخل مِداد دون أي اتصال بشبكة أو خدمة سحابية.'
});

function fieldLabel(field, language) {
  const labels = {
    ar: {
      summary: 'الملخص', purpose: 'الغرض', inputs: 'المدخلات', outputs: 'المخرجات',
      offline: 'العمل دون إنترنت', network: 'الاتصال الشبكي', risk: 'ملاحظة السلامة',
      limits: 'القيود', documentation: 'التوثيق', definition: 'التعريف',
      distinction: 'التمييز عن غيره', example: 'مثال', domain: 'المجال',
      types: 'الأنواع', mechanism: 'الآلية', uses: 'الاستخدامات',
      similarTerms: 'مصطلحات مشابهة', sources: 'المصادر'
    },
    en: {
      summary: 'Summary', purpose: 'Purpose', inputs: 'Inputs', outputs: 'Outputs',
      offline: 'Offline operation', network: 'Network requirement', risk: 'Safety note',
      limits: 'Limits', documentation: 'Documentation', definition: 'Definition',
      distinction: 'Distinction', example: 'Example', domain: 'Domain',
      types: 'Types', mechanism: 'Mechanism', uses: 'Uses',
      similarTerms: 'Similar terms', sources: 'Sources'
    }
  };
  return (labels[language] || labels.ar)[field] || field;
}

function statusNote(status, language) {
  if (status === 'reviewed-summary') {
    return language === 'en'
      ? 'Record status: reviewed initial summary.'
      : 'حالة السجل: ملخص أولي تمت مراجعته.';
  }
  return language === 'en'
    ? 'Record status: catalogued, technical details need review — treat unlisted properties as unconfirmed.'
    : 'حالة السجل: مفهرس ويحتاج مراجعة تفصيلية؛ أي خاصية غير مذكورة تعتبر غير مؤكدة.';
}

function joinList(items) {
  // آمن ضد الحقول النصية (أحياناً تكون الحقول نصاً لا مصفوفة في السجلات)
  const list = Array.isArray(items) ? items : (items ? [items] : []);
  return list.filter(Boolean).join('، ');
}

/** تحويل أي قيمة إلى مصفوفة (نص ← عنصر واحد) — صحة العرض لا تُعرَّض للانهيار. */
function asArray(value) {
  return Array.isArray(value) ? value : (value ? [value] : []);
}

// تنويه الأمانة العلمية: عند اقتباس سجل مكتوب بالعربية داخل إجابة إنجليزية
function arabicRecordNote(value, language) {
  if (language !== 'en') return null;
  return /[\u0621-\u064A]/.test(String(value || ''))
    ? 'Note: this record is authored in Arabic; its text is quoted as stored without free translation.'
    : null;
}

/** صياغة ملف الأداة الكامل. */
function renderToolProfile(block, language) {
  const meta = block.doc.metadata || {};
  const lines = [];
  if (language === 'en') {
    lines.push(meta.name + ' — ' + (meta.summary || 'no reviewed summary in the local record.'));
    if (meta.purpose) lines.push('Purpose: ' + meta.purpose);
    if (meta.inputs && meta.inputs.length) lines.push('Inputs: ' + joinList(meta.inputs) + '.');
    if (meta.outputs && meta.outputs.length) lines.push('Outputs: ' + joinList(meta.outputs) + '.');
    if (meta.offline) lines.push('Offline operation: ' + meta.offline);
    if (meta.network) lines.push('Network: ' + meta.network);
    if (meta.risk) lines.push('Safety note: ' + meta.risk);
    if (meta.limits) lines.push('Limits: ' + meta.limits);
    if (meta.documentation) lines.push('Official documentation (from the record): ' + meta.documentation);
    lines.push(statusNote(meta.knowledgeStatus, 'en'));
    const note = arabicRecordNote(meta.summary, 'en');
    if (note) lines.push(note);
  } else {
    lines.push(meta.name + ' — ' + (meta.summary || 'لا يوجد ملخص مراجع في السجل المحلي.'));
    if (meta.purpose) lines.push('الغرض: ' + meta.purpose);
    if (meta.inputs && meta.inputs.length) lines.push('المدخلات: ' + joinList(meta.inputs) + '.');
    if (meta.outputs && meta.outputs.length) lines.push('المخرجات: ' + joinList(meta.outputs) + '.');
    if (meta.offline) lines.push('العمل دون إنترنت: ' + meta.offline);
    if (meta.network) lines.push('الاتصال الشبكي: ' + meta.network);
    if (meta.risk) lines.push('ملاحظة السلامة: ' + meta.risk);
    if (meta.limits) lines.push('القيود: ' + meta.limits);
    if (meta.documentation) lines.push('رابط التوثيق كما ورد في السجل: ' + meta.documentation);
    lines.push(statusNote(meta.knowledgeStatus, 'ar'));
  }
  return lines.join('\n');
}

/** صياغة موجزة لأداة ثانوية. */
function renderToolBrief(block, language) {
  const meta = block.doc.metadata || {};
  if (language === 'en') {
    return 'Related tool — ' + meta.name + ': ' + (meta.summary || 'catalogued record without a reviewed summary.');
  }
  return 'أداة ذات صلة — ' + meta.name + ': ' + (meta.summary || 'سجل مفهرس دون ملخص مراجع.');
}

/** صياغة ملف المفهوم. */
function renderConceptProfile(block, language) {
  const meta = block.doc.metadata || {};
  // ترجمة معرفات المفاهيم المتناقضة إلى أسمائها المعروفة
  const conceptNames = (ids) => asArray(ids).map((id) => {
    const concept = Knowledge.concepts.find((item) => item.id === id);
    return concept ? (language === 'en' ? concept.term : concept.ar) : id;
  });
  const lines = [];
  // حقول التوسعة الجديدة (الأنواع، الآلية، الاستخدامات، المصطلحات المشابهة، القيود، المصادر)
  const renderExpanded = (lang) => {
    const out = [];
    const sep = lang === 'en' ? '; ' : '؛ ';
    const listSep = lang === 'en' ? ', ' : '، ';
    if (meta.types && meta.types.length) {
      out.push(fieldLabel('types', lang) + ': ' + asArray(meta.types).map((t) => (typeof t === 'string' ? t : t.name + ' (' + t.note + ')')).join(sep));
    }
    if (meta.mechanism) out.push(fieldLabel('mechanism', lang) + ': ' + meta.mechanism);
    if (meta.uses && meta.uses.length) out.push(fieldLabel('uses', lang) + ': ' + asArray(meta.uses).join(listSep));
    if (meta.similarTerms && meta.similarTerms.length) {
      out.push(fieldLabel('similarTerms', lang) + ': ' + asArray(meta.similarTerms).map((s) => (typeof s === 'string' ? s : s.term + ' — ' + s.difference)).join(sep));
    }
    if (meta.limits && meta.limits.length) out.push(fieldLabel('limits', lang) + ': ' + asArray(meta.limits).join(listSep));
    if (meta.sources && meta.sources.length) out.push(fieldLabel('sources', lang) + ': ' + asArray(meta.sources).join(listSep));
    return out;
  };
  if (language === 'en') {
    lines.push(meta.term + ' (' + meta.arabic + '): ' + (meta.definition || ''));
    if (meta.distinction) lines.push('Distinction: ' + meta.distinction);
    lines.push(...renderExpanded('en'));
    if (meta.example) lines.push('Example: ' + meta.example);
    const contrasts = conceptNames(meta.contrastsWith);
    if (contrasts.length) {
      lines.push('Not to be confused with: ' + contrasts.join(', ') + '.');
    }
  } else {
    lines.push(meta.arabic + ' (' + meta.term + '): ' + (meta.definition || ''));
    if (meta.distinction) lines.push('التمييز: ' + meta.distinction);
    lines.push(...renderExpanded('ar'));
    if (meta.example) lines.push('مثال: ' + meta.example);
    const contrasts = conceptNames(meta.contrastsWith);
    if (contrasts.length) {
      lines.push('لا يختلط بمفهوم: ' + contrasts.join('، ') + '.');
    }
  }
  return lines.join('\n');
}

/** صياغة المقارنة المنظمة. */
function renderComparison(block, language) {
  const lines = [];
  const metaA = block.docs[0].metadata || {};
  const metaB = block.docs[1].metadata || {};
  const nameA = language === 'en'
    ? (metaA.name || metaA.term || block.docs[0].title)
    : (metaA.name || metaA.arabic || block.docs[0].title);
  const nameB = language === 'en'
    ? (metaB.name || metaB.term || block.docs[1].title)
    : (metaB.name || metaB.arabic || block.docs[1].title);
  if (language === 'en') {
    lines.push('Comparison between ' + nameA + ' and ' + nameB + ':');
  } else {
    lines.push('مقارنة بين ' + nameA + ' و' + nameB + ':');
  }
  const rows = (block.comparison && block.comparison.rows) || [];
  for (const row of rows) {
    if (!row.a && !row.b) continue;
    const label = language === 'en' ? (row.fieldEn || row.field) : row.field;
    lines.push('• ' + label + ': ' + nameA + ' = ' + (row.a || '—') + ' | ' + nameB + ' = ' + (row.b || '—'));
  }
  if (block.comparison && block.comparison.sharedRelations && block.comparison.sharedRelations.length) {
    lines.push(language === 'en'
      ? 'Both share structural relations in the local knowledge graph (e.g. ' + block.comparison.sharedRelations.slice(0, 3).map((item) => item.predicate).join(', ') + ').'
      : 'تتشارك الأداتان علاقات بنيوية في شبكة المعرفة المحلية (مثل: ' + block.comparison.sharedRelations.slice(0, 3).map((item) => item.predicate).join('، ') + ').');
  }
  lines.push(language === 'en'
    ? 'The comparison is drawn from local records only; consult the documentation of each tool for full details.'
    : 'المقارنة مستخلصة من السجلات المحلية فقط؛ راجع توثيق كل أداة للتفاصيل الكاملة.');
  return lines.join('\n');
}

/** صياغة إرشادات تفسير النتائج (دفاعية حصراً). */
function renderFindingGuidance(block, language) {
  const lines = [];
  if (language === 'en') {
    lines.push('Interpreting a security finding defensively (high level only):');
    lines.push('1. Verify the finding against the rule or signature that produced it; false positives are common in static and automated analysis.');
    lines.push('2. Assess severity in context: affected asset, exposure, and exploitability — a reported weakness is not automatically a critical risk.');
    lines.push('3. Remediate through documented fixes (patching, configuration hardening, secure coding patterns) and re-test in an authorized lab.');
    lines.push('4. Record the evidence and the decision trail for review.');
  } else {
    lines.push('تفسير النتائج الأمنية بمنظور دفاعي (عالي المستوى فقط):');
    lines.push('1. تحقق من النتيجة مقابل القاعدة أو التوقيع الذي أنتجها؛ النتائج الخاطئة شائعة في التحليل الآلي والساكن.');
    lines.push('2. قيّم الخطورة في سياقها: الأصل المتأثر، ودرجة التعرض، وإمكانية الاستغلال — الضعف المبلّغ عنه ليس بالضرورة مخاطرة حرجة.');
    lines.push('3.عالج السبب الجذري بإصلاحات موثّقة (ترقيع، تقوية الإعدادات، أنماط برمجة آمنة)، ثم أعد الاختبار في مختبر مصرح به.');
    lines.push('4. وثّق الأدلة ومسارات القرار للمراجعة.');
  }
  const conceptLines = (block.concepts || []).map((doc) => {
    const meta = doc.metadata || {};
    return language === 'en'
      ? 'Related concept from local records — ' + meta.term + ': ' + (meta.definition || '')
      : 'مفهوم ذات صلة من السجلات المحلية — ' + meta.arabic + ': ' + (meta.definition || '');
  });
  return lines.concat(conceptLines).join('\n');
}

/** صياغة الاقتباس من مصدر — مع الموقع الدقيق (قسم/صفحة/موضع المحارف). */
function renderSourceQuote(block, language) {
  const meta = block.doc.metadata || {};
  const snippet = block.doc.snippet || (block.facts && block.facts[0] && block.facts[0].claim) || '';
  const location = [];
  if (meta.page) location.push(language === 'en' ? 'page ' + meta.page : 'صفحة ' + meta.page);
  if (meta.sectionTitle) location.push('«' + meta.sectionTitle + '»');
  if (meta.position && Number.isInteger(meta.position.start)) {
    location.push(language === 'en'
      ? 'chars ' + meta.position.start + '-' + meta.position.end
      : 'الموضع ' + meta.position.start + '-' + meta.position.end);
  }
  const locationText = location.length
    ? (language === 'en' ? ' (' + location.join(', ') + ')' : ' (' + location.join('، ') + ')')
    : '';
  if (language === 'en') {
    return 'From the local record «' + block.doc.title + '»' + locationText + ': ' + snippet;
  }
  return 'من السجل المحلي «' + block.doc.title + '»' + locationText + ': ' + snippet;
}

/** صياغة طلب التوضيح عند متابعة بلا سياق. */
function renderNeedsContext(language) {
  if (language === 'en') {
    return 'Your question looks like a follow-up, but I cannot resolve what «it» refers to without the previous turn. ' +
      'Please name the tool or concept (for example: «what about Semgrep inputs?») or start a new conversation.';
  }
  return 'يبدو أن سؤالك متابعة لسؤال سابق، لكن لا أستطيع تحديد موضوع الضمير («ها/إياه/الثاني») دون سياق المحادثة. ' +
    'حدّد الأداة أو المفهوم صراحةً (مثل: «وماذا عن مدخلات Semgrep؟») أو ابدأ محادثة جديدة.';
}

/** صياغة الامتناع عند غياب الدليل. */
function renderNoAnswer(block, language) {
  if (language === 'en') {
    return 'The local Midad index does not currently contain a confirmed record for this question. ' +
      'I will not guess tool names, versions, inputs, or outputs. ' +
      'Please add the relevant reference to the knowledge base, or rephrase the question using a known tool or concept name.';
  }
  return 'لا يتضمّن فهرس مِداد المحلي حالياً سجلاً مؤكداً يجيب عن هذا السؤال. ' +
    'لن أخمّن أسماء الأدوات أو إصداراتها أو مدخلاتها أو مخرجاتها. ' +
    'يمكنك إضافة المرجع المناسب إلى قاعدة المعرفة، أو إعادة صياغة السؤال باسم أداة أو مفهوم معروف.';
}

/** صياغة نقص الدليل الجزئي. */
function renderInsufficient(block, language) {
  if (language === 'en') {
    return 'I found partial evidence but not enough to answer reliably: ' +
      (block.found || 0) + ' relevant record(s) matched while the question needs ' + (block.need || 2) + '. ' +
      'Please name the second tool or concept explicitly, or add its record to the knowledge base.';
  }
  return 'وجدت دليلاً جزئياً لكنه لا يكفي لإجابة موثوقة: ' +
    'طابق ' + (block.found || 0) + ' سجلاً، بينما يحتاج السؤال إلى ' + (block.need || 2) + '. ' +
    'حدّد الأداة أو المفهوم الثاني صراحةً، أو أضف سجله إلى قاعدة المعرفة.';
}

/** صياغة خروج السؤال عن النطاق. */
function renderOutOfScope(language) {
  if (language === 'en') {
    return 'Midad Cyber is a specialized research assistant for cybersecurity, software security, networks, and systems defense. ' +
      'This question falls outside that scope. Please rephrase it within cybersecurity or software-security research.';
  }
  return 'مِداد مساعد بحثي متخصص في الأمن السيبراني وأمن البرمجيات والشبكات والأنظمة. ' +
    'هذا السؤال خارج نطاق التخصص. يرجى إعادة صياغته ضمن هذا النطاق.';
}

/**
 * توليد الإجابة الكاملة من المخطط.
 * يُرجع: {answer, citations, disclosure}
 */
/**
 * عارض التحليل العميق (P3): خطوات الاستدلال المسندة، نتيجة الاتساق
 * الذاتي، التناقضات المُصرَّح بها، والفجوات المعلنة (لا تُملأ بالتخمين).
 */
function renderDeepAnalysis(block, language) {
  const lines = [];
  const kindLabels = {
    compare: 'مقارنة', sequence: 'تسلسل', multi: 'متعدد الجوانب', simple: 'بسيط'
  };
  if (language === 'en') {
    lines.push('## Deep analysis (evidence-grounded)');
    if (block.decomposition) {
      lines.push('Decomposition: ' + (block.decomposition.kind || 'simple') + ' — main question answered through ' + (block.steps || []).length + ' sub-step(s).');
    }
  } else {
    lines.push('## تحليل عميق (مقيّد بالأدلة)');
    if (block.decomposition) {
      lines.push('تفكيك السؤال: ' + (kindLabels[block.decomposition.kind] || 'بسيط') + ' — يُجاب عبر ' + (block.steps || []).length + ' خطوة فرعية.');
    }
  }
  for (const [index, step] of (block.steps || []).entries()) {
    lines.push('');
    lines.push('### ' + (index + 1) + ') ' + step.question);
    if (step.answer) {
      lines.push('');
      lines.push('> ' + step.answer);
      const sources = (step.citations || []).map((citation) =>
        citation.title + (citation.page ? (language === 'en' ? ', page ' + citation.page : '، صفحة ' + citation.page) : '')
      );
      if (sources.length) {
        lines.push(language === 'en' ? 'Source: ' + sources.join(' | ') : 'المصدر: ' + sources.join(' | '));
      }
      lines.push(language === 'en' ? 'Support: ' + (step.support_type || 'direct') : 'نوع السند: ' + (step.support_type === 'derived' ? 'مشتق' : 'مباشر'));
    } else {
      lines.push(language === 'en' ? '_No sufficient evidence for this sub-question (declared gap)._' : '_لا يكفي الدليل على هذا السؤال الفرعي (فجوة مُعلنة)._');
    }
  }
  if (block.consistency) {
    lines.push('');
    lines.push(language === 'en'
      ? '### Self-consistency: ' + Math.round((block.consistency.agreement || 0) * 100) + '% agreement across ' + (block.consistency.paths || 0) + ' independent paths.'
      : '### الاتساق الذاتي: تطابق ' + Math.round((block.consistency.agreement || 0) * 100) + '% عبر ' + (block.consistency.paths || 0) + ' مسارات مستقلة.');
  }
  if (block.contradictions && block.contradictions.length) {
    lines.push('');
    lines.push(language === 'en' ? '### Conflicting evidence (declared, not hidden):' : '### أدلة متناقضة (مُصرَّح بها، لا مُخفاة):');
    for (const contradiction of block.contradictions) {
      lines.push('- ' + contradiction.claimA + '  ⇄  ' + contradiction.claimB + ' (' + contradiction.reason + ')');
    }
    lines.push(language === 'en' ? 'No arbitrary choice was made between conflicting sources.' : 'لم يُحسم أي طرف تعسفاً بين المصادر المتناقضة.');
  }
  if (block.gaps && block.gaps.length) {
    lines.push('');
    lines.push(language === 'en' ? '### Declared gaps:' : '### فجوات مُعلنة:');
    for (const gap of block.gaps) lines.push('- ' + gap);
  }
  return lines.join('\n');
}

function generate(planResult, options) {
  const language = planResult.language === 'en' ? 'en' : 'ar';
  const sections = [];
  for (const block of planResult.blocks || []) {
    switch (block.type) {
      case PLAN_KINDS.TOOL_PROFILE: sections.push(renderToolProfile(block, language)); break;
      case PLAN_KINDS.TOOL_FIELD: sections.push(renderToolBrief(block, language)); break;
      case PLAN_KINDS.CONCEPT_PROFILE: sections.push(renderConceptProfile(block, language)); break;
      case PLAN_KINDS.COMPARISON: sections.push(renderComparison(block, language)); break;
      case PLAN_KINDS.FINDING_GUIDANCE: sections.push(renderFindingGuidance(block, language)); break;
      case PLAN_KINDS.SOURCE_QUOTE: sections.push(renderSourceQuote(block, language)); break;
      case PLAN_KINDS.NO_ANSWER: sections.push(renderNoAnswer(block, language)); break;
      case PLAN_KINDS.NEEDS_CONTEXT: sections.push(renderNeedsContext(language)); break;
      case PLAN_KINDS.INSUFFICIENT: sections.push(renderInsufficient(block, language)); break;
      case PLAN_KINDS.DEEP_ANALYSIS: sections.push(renderDeepAnalysis(block, language)); break;
      case PLAN_KINDS.OUT_OF_SCOPE: sections.push(renderOutOfScope(language)); break;
      default: break;
    }
  }

  // قائمة المصادر والتذييل
  const citations = planResult.citations || [];
  /* موقع المصدر الدقيق (P0): كل اسناد يعرض الوثيقة والصفحة والقسم وموضع النص */
  const citationLocation = (citation) => {
    const parts = [];
    if (citation.docName) parts.push(citation.docName);
    if (citation.page) parts.push(language === 'en' ? 'page ' + citation.page : 'صفحة ' + citation.page);
    if (citation.sectionTitle) parts.push(language === 'en' ? 'section «' + citation.sectionTitle + '»' : 'قسم «' + citation.sectionTitle + '»');
    if (citation.position && Number.isInteger(citation.position.start)) {
      parts.push(language === 'en'
        ? 'chars ' + citation.position.start + '-' + citation.position.end
        : 'الموضع ' + citation.position.start + '-' + citation.position.end);
    }
    return parts.length ? ' (' + parts.join(language === 'en' ? ', ' : '، ') + ')' : '';
  };
  const footer = [];
  if (citations.length) {
    if (language === 'en') {
      footer.push('Sources relied upon (local Midad records):');
      for (const citation of citations) {
        footer.push('• ' + citation.title + (citation.source ? ' — ' + citation.source : '') + citationLocation(citation));
      }
    } else {
      footer.push('المصادر المعتمدة (سجلات مِداد المحلية):');
      for (const citation of citations) {
        footer.push('• ' + citation.title + (citation.source ? ' — ' + citation.source : '') + citationLocation(citation));
      }
    }
  }
  footer.push(SAFETY_POLICY.localOnly);
  if (planResult.requiresAbstention || (planResult.blocks || []).some((block) => block.type === PLAN_KINDS.NO_ANSWER)) {
    footer.push(language === 'en'
      ? 'This answer abstains from unsupported claims by design; verify information and references before research use.'
      : 'هذه الإجابة تمتنع عن أي ادعاء غير مسند بتصميم؛ تحقق من المعلومات والمراجع قبل استخدامها بحثياً.');
  } else {
    footer.push(language === 'en'
      ? 'Every factual statement above is traceable to a cited local record; verify against the original references before research use.'
      : 'كل معلومة واقعية أعلاه قابلة للردّ إلى سجل محلي مُستشهد به؛ تحقق من المراجع الأصلية قبل الاستخدام البحثي.');
  }

  const answer = sections.concat([''], footer).join('\n\n').slice(0, MAX_RESPONSE_CHARS);
  return {
    answer,
    citations,
    disclosure: SAFETY_POLICY.localOnly
  };
}

module.exports = {generate, SAFETY_POLICY, MAX_RESPONSE_CHARS, fieldLabel};
