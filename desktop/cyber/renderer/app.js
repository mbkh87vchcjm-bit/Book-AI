'use strict';

(() => {
  const api = window.midadCyber;
  const $ = (id) => document.getElementById(id);
  let selectedProject = null;
  let lastReport = null;
  let currentPolicy = null;
  const CHAT_STORE_KEY = 'midad.universal-chat.sessions.v1';
  let chatSessions = [];
  let activeChatSessionId = null;
  let activeChatSession = null;
  let chatSending = false;
  let chatVisibleMessageCount = 100;

  function toast(message) {
    const element = $('toast');
    element.textContent = message;
    element.classList.remove('hidden');
    window.setTimeout(() => element.classList.add('hidden'), 3800);
  }

  function showPage(page) {
    const pages = ['chat', 'dashboard', 'glossary', 'tools', 'assistant', 'settings'];
    const titles = {
      chat: 'فتح جلسة',
      dashboard: 'لوحة الفحص الأمني',
      glossary: 'قاموس المفاهيم',
      tools: 'دليل الأدوات',
      assistant: 'المساعد المحلي',
      settings: 'سياسات التحكم'
    };
    pages.forEach((name) => {
      const element = $(name + '-page');
      if (element) element.classList.toggle('hidden', name !== page);
      const nav = $('nav-' + name);
      if (nav) nav.classList.toggle('active', name === page);
    });
    if ($('chat-sidebar-sessions')) {
      $('chat-sidebar-sessions').classList.toggle('hidden', page !== 'chat');
    }
    $('page-title').textContent = titles[page] || titles.dashboard;
    if (page === 'tools') searchTools();
    if (page === 'assistant') loadEngineStatus();
  }

  function pathsFromTextarea(value) {
    return value.split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
  }

  function readPolicyForm() {
    const base = currentPolicy;
    return {
      version: 1,
      enabled: $('mode').value !== 'disabled',
      mode: $('mode').value,
      scope: {
        allowedPaths: pathsFromTextarea($('allowed-paths').value),
        excludedPaths: pathsFromTextarea($('excluded-paths').value)
      },
      limits: {
        maxFiles: Number($('max-files').value),
        maxFileBytes: Number($('max-file-mb').value) * 1024 * 1024,
        maxTotalBytes: Number($('max-total-mb').value) * 1024 * 1024,
        maxFindings: Number($('max-findings').value),
        timeoutMs: Number($('timeout-sec').value) * 1000
      },
      analyzers: [
        ...($('analyzer-builtin').checked ? ['builtin'] : []),
        ...($('analyzer-ast').checked ? ['ast'] : []),
        ...($('analyzer-secrets').checked ? ['secret-patterns'] : []),
        ...($('analyzer-dependencies').checked ? ['dependency-audit'] : [])
      ],
      severityThreshold: $('severity').value,
      capabilities: {
        staticAnalysis: $('analyzer-builtin').checked || $('analyzer-ast').checked,
        dependencyInventory: $('analyzer-dependencies').checked,
        secretDetection: $('analyzer-secrets').checked,
        remediationSuggestions: base.capabilities.remediationSuggestions,
        applyRemediations: false,
        networkAccess: false,
        executeProjectCode: false
      },
      privacy: {
        redactSecretValues: true,
        retainSourceSnippets: $('retain-snippets').checked,
        localOnly: true
      }
    };
  }

  function fillPolicyForm(policy) {
    currentPolicy = policy;
    $('mode').value = policy.mode;
    $('allowed-paths').value = policy.scope.allowedPaths.join('\n');
    $('excluded-paths').value = policy.scope.excludedPaths.join('\n');
    $('max-files').value = policy.limits.maxFiles;
    $('max-file-mb').value = Math.max(1, Math.round(policy.limits.maxFileBytes / 1048576));
    $('max-total-mb').value = Math.max(1, Math.round(policy.limits.maxTotalBytes / 1048576));
    $('max-findings').value = policy.limits.maxFindings;
    $('timeout-sec').value = Math.max(5, Math.round(policy.limits.timeoutMs / 1000));
    $('severity').value = policy.severityThreshold;
    $('analyzer-builtin').checked = policy.analyzers.includes('builtin');
    $('analyzer-ast').checked = policy.analyzers.includes('ast');
    $('analyzer-secrets').checked = policy.analyzers.includes('secret-patterns');
    $('analyzer-dependencies').checked = policy.analyzers.includes('dependency-audit');
    $('retain-snippets').checked = policy.privacy.retainSourceSnippets;
  }

  async function loadPolicy() {
    const result = await api.getPolicy();
    if (!result.ok) throw new Error('تعذر تحميل السياسات.');
    fillPolicyForm(result.policy);
  }

  async function savePolicy(event) {
    event.preventDefault();
    const status = $('save-status');
    status.textContent = 'جارٍ حفظ السياسات…';
    const candidate = readPolicyForm();
    const result = await api.savePolicy(candidate);
    if (!result.ok) {
      status.textContent = '';
      toast('لم تُحفظ الإعدادات. تحقق من المسارات والحدود.');
      return;
    }
    fillPolicyForm(result.policy);
    lastReport = null;
    $('export-report').disabled = true;
    $('export-sbom').disabled = true;
    renderDependencyInventory(null);
    $('results').replaceChildren();
    $('result-caption').textContent = 'تغيرت السياسات؛ نفّذ فحصاً جديداً للحصول على تقرير مطابق للإعدادات الحالية.';
    status.textContent = 'تم حفظ سياسات الفحص محلياً.';
    toast('تم حفظ إعدادات Midad Cyber.');
    showPage('dashboard');
    updateScanButton();
  }

  function updateScanButton() {
    const allowedMode = currentPolicy && ['read-only', 'review'].includes(currentPolicy.mode);
    $('run-scan').disabled = !selectedProject || !allowedMode;
    $('project-state').textContent = !selectedProject
      ? 'الفحص غير جاهز'
      : allowedMode ? 'المجلد جاهز للتحليل المحلي' : 'الفحص متوقف حسب وضع التشغيل';
  }

  async function chooseProject() {
    const result = await api.chooseProject();
    if (result.canceled) return;
    if (!result.ok) {
      toast('تعذر اختيار المجلد.');
      return;
    }
    selectedProject = result;
    lastReport = null;
    $('export-report').disabled = true;
    $('export-sbom').disabled = true;
    renderDependencyInventory(null);
    $('results').replaceChildren();
    $('result-caption').textContent = 'تم تغيير المشروع؛ ابدأ فحصاً جديداً لعرض النتائج.';
    $('project-path').classList.add('selected');
    $('project-path').replaceChildren();
    const icon = document.createElement('span');
    icon.className = 'empty-icon';
    icon.textContent = '⌘';
    const pathText = document.createElement('span');
    pathText.textContent = result.path;
    $('project-path').append(icon, pathText);
    updateScanButton();
    toast('تم تحديد مشروع ' + result.project);
  }

  function renderDependencyInventory(inventory) {
    const container = $('dependency-inventory');
    container.replaceChildren();
    if (!inventory || !inventory.enabled) {
      container.classList.add('hidden');
      return;
    }
    container.classList.remove('hidden');
    const heading = document.createElement('h3');
    heading.textContent = 'جرد الاعتماديات المحلي';
    const summary = document.createElement('p');
    summary.textContent = 'تم التعرف على ' + inventory.packageCount.toLocaleString('ar') +
      ' مدخلاً في ' + inventory.manifestsScanned.toLocaleString('ar') +
      ' ملف اعتماديات. الأنظمة: ' + (inventory.managers.join('، ') || 'لم يُحدد نظام حزم') + '.';
    const note = document.createElement('p');
    note.className = 'muted';
    note.textContent = 'هذا جرد للأسماء والإصدارات أو القيود فقط، وليس فحصاً لوجود ثغرات. لم يتم الاتصال بمستودعات الحزم.';
    container.append(heading, summary, note);
    if (!inventory.packages.length) {
      const empty = document.createElement('p');
      empty.textContent = 'لم تُستخرج حزم من ملفات الاعتماديات المعروفة.';
      container.appendChild(empty);
      return;
    }
    const table = document.createElement('table');
    table.className = 'dependency-table';
    const head = document.createElement('thead');
    const headerRow = document.createElement('tr');
    ['الحزمة', 'الإصدار / القيد', 'العلاقة', 'الملف'].forEach((label) => {
      const cell = document.createElement('th');
      cell.textContent = label;
      headerRow.appendChild(cell);
    });
    head.appendChild(headerRow);
    const body = document.createElement('tbody');
    inventory.packages.slice(0, 300).forEach((pkg) => {
      const row = document.createElement('tr');
      [pkg.name, pkg.version, pkg.relationship, pkg.manifest].forEach((value) => {
        const cell = document.createElement('td');
        cell.textContent = String(value || '');
        row.appendChild(cell);
      });
      body.appendChild(row);
    });
    table.append(head, body);
    container.appendChild(table);
    if (inventory.truncated || inventory.packages.length > 300) {
      const limitNote = document.createElement('p');
      limitNote.className = 'muted';
      limitNote.textContent = 'عُرض أول 300 مدخل فقط لحماية أداء الواجهة؛ التقرير الكامل يحتوي على بقية الجرد ضمن الحدود.';
      container.appendChild(limitNote);
    }
  }

  function renderReport(report) {
    lastReport = report;
    $('export-report').disabled = false;
    $('export-sbom').disabled = !(report.dependencyInventory && report.dependencyInventory.enabled && report.dependencyInventory.packages && report.dependencyInventory.packages.length);
    $('metric-files').textContent = report.scannedFiles.toLocaleString('ar');
    $('metric-findings').textContent = report.findings.length.toLocaleString('ar');
    $('metric-high').textContent = (report.severitySummary.high + report.severitySummary.critical).toLocaleString('ar');
    $('metric-time').textContent = (report.durationMs / 1000).toFixed(2) + ' ث';
    renderDependencyInventory(report.dependencyInventory);

    const resultList = $('results');
    resultList.replaceChildren();
    const astInfo = report.astAnalysis;
    const astCaption = astInfo && astInfo.available
      ? ' · AST: ' + astInfo.scannedFiles.toLocaleString('ar') + ' ملف، ' + astInfo.parseFailures.toLocaleString('ar') + ' تعذر تحليله'
      : ' · التحليل البنيوي غير متاح في هذه البيئة';
    $('result-caption').textContent = 'فُحص ' + report.scannedFiles.toLocaleString('ar') +
      ' ملفاً؛ تم تجاوز أو استثناء ' + report.skippedFiles.toLocaleString('ar') + ' ملفاً.' + astCaption;
    if (!report.findings.length) {
      const empty = document.createElement('div');
      empty.className = 'results-empty';
      const title = document.createElement('strong');
      title.textContent = 'لم تظهر مؤشرات وفق قواعد الفحص الحالية';
      const note = document.createElement('span');
      note.textContent = 'هذا لا يثبت خلو المشروع من الثغرات؛ المحلل محدود النطاق.';
      empty.append(title, note);
      resultList.appendChild(empty);
      return;
    }

    report.findings.forEach((finding) => {
      const card = document.createElement('article');
      card.className = 'finding';
      const head = document.createElement('div');
      head.className = 'finding-head';
      const title = document.createElement('div');
      title.className = 'finding-title';
      title.textContent = finding.title;
      const severity = document.createElement('span');
      severity.className = 'severity ' + finding.severity;
      severity.textContent = ({critical:'حرج',high:'مرتفع',medium:'متوسط',low:'منخفض',info:'معلوماتي'})[finding.severity] || finding.severity;
      head.append(title, severity);

      const meta = document.createElement('div');
      meta.className = 'finding-meta';
      meta.textContent = finding.file + ':' + finding.line + ' · ' + finding.id;
      const description = document.createElement('p');
      description.textContent = finding.description;
      const recommendation = document.createElement('p');
      recommendation.className = 'recommendation';
      recommendation.textContent = 'المقترح: ' + finding.recommendation;
      card.append(head, meta, description, recommendation);

      if (finding.evidence && !finding.evidenceHidden) {
        const evidence = document.createElement('p');
        evidence.textContent = 'المقتطف المنقح: ' + finding.evidence;
        card.appendChild(evidence);
      }
      const reference = document.createElement('p');
      reference.textContent = 'مرجع: ' + finding.reference + ' · ثقة الكشف: ' + finding.confidence;
      card.appendChild(reference);
      resultList.appendChild(card);
    });
    if (report.stoppedReason) toast('توقف الفحص عند الحد المحدد: ' + report.stoppedReason);
  }

  async function runScan() {
    $('run-scan').disabled = true;
    $('project-state').textContent = 'جارٍ فحص الملفات محلياً…';
    lastReport = null;
    $('export-report').disabled = true;
    $('export-sbom').disabled = true;
    $('results').replaceChildren();
    const loading = document.createElement('div');
    loading.className = 'results-empty';
    loading.textContent = 'يتم تحليل الملفات النصية ضمن النطاق المسموح…';
    $('results').appendChild(loading);
    try {
      const report = await api.scanProject();
      if (!report.ok) {
        toast('تعذر بدء الفحص: ' + report.error);
        $('results').textContent = 'لم يتم تنفيذ الفحص.';
        return;
      }
      renderReport(report);
      $('project-state').textContent = 'اكتمل الفحص المحلي';
    } catch (_) {
      toast('حدث خطأ أثناء الفحص.');
      $('project-state').textContent = 'فشل الفحص';
    } finally {
      updateScanButton();
    }
  }

  async function exportReport() {
    if (!lastReport) return;
    try {
      const result = await api.exportReport();
      if (result.ok) toast('تم حفظ التقرير في المكان الذي اخترته.');
      else if (!result.canceled) toast('تعذر حفظ التقرير.');
    } catch (_) {
      toast('تعذر حفظ التقرير.');
    }
  }

  async function exportSbom() {
    const inventory = lastReport && lastReport.dependencyInventory;
    if (!inventory || !inventory.enabled || !inventory.packages || inventory.packages.length === 0) {
      toast('فعّل جرد الاعتماديات ونفّذ الفحص أولاً.');
      return;
    }
    try {
      const result = await api.exportSbom();
      if (result.ok) toast('تم تصدير CycloneDX 1.7 بعدد ' + result.componentCount + ' مكوّناً.');
      else if (!result.canceled) toast('تعذر تصدير SBOM.');
    } catch (_) {
      toast('تعذر تصدير SBOM.');
    }
  }


  function addConceptField(parent, label, value) {
    const row = document.createElement('div');
    row.className = 'concept-field';
    const heading = document.createElement('strong');
    heading.textContent = label;
    const text = document.createElement('p');
    text.textContent = value || 'غير متوفر في سجل المفاهيم الحالي.';
    row.append(heading, text);
    parent.appendChild(row);
  }

  function renderConceptLookup(result) {
    const container = $('concept-result');
    container.replaceChildren();
    if (result.status === 'ambiguous') {
      const heading = document.createElement('strong');
      heading.textContent = 'المصطلح يحتمل أكثر من معنى';
      const note = document.createElement('p');
      note.textContent = 'أضف سياق الاستخدام لتحديد المقصود بدقة.';
      container.append(heading, note);
      result.matches.forEach((concept) => {
        const option = document.createElement('div');
        option.className = 'concept-option';
        const name = document.createElement('strong');
        name.textContent = concept.term + ' — ' + concept.ar;
        const domain = document.createElement('span');
        domain.textContent = concept.domain;
        const definition = document.createElement('p');
        definition.textContent = concept.definition;
        option.append(name, domain, definition);
        container.appendChild(option);
      });
      return;
    }
    if (result.status !== 'resolved') {
      container.textContent = 'لم يُعثر على مفهوم مطابق في القاموس الحالي. يمكن إضافته لاحقاً بعد التحقق من مصدر موثوق.';
      return;
    }
    const concept = result.concept;
    const heading = document.createElement('h3');
    heading.textContent = concept.term + ' — ' + concept.ar;
    container.appendChild(heading);
    addConceptField(container, 'المجال', concept.domain);
    addConceptField(container, 'التعريف', concept.definition);
    addConceptField(container, 'التمييز المهم', concept.distinction);
    addConceptField(container, 'مثال', concept.example);
    const sourceItems = window.MidadCyberKnowledge.getReferences(concept);
    addConceptField(container, 'المراجع والإصدارات', sourceItems.length
      ? sourceItems.map((item) => item.title + ' — ' + item.version + '\n' + item.url).join('\n\n')
      : 'لم يُسجل مرجع مباشر لهذا المفهوم في القاموس الحالي.');
    const refs = document.createElement('p');
    refs.className = 'muted';
    refs.textContent = 'معرف المفهوم: ' + concept.id + ' · سجل تعليمي أولي يحتاج توثيقاً موسعاً بالمراجع.';
    container.appendChild(refs);
  }

  function resolveConcept() {
    const term = $('concept-term').value.trim();
    const context = $('concept-context').value.trim();
    if (!term) {
      toast('أدخل المصطلح الذي تريد فهمه.');
      return;
    }
    renderConceptLookup(window.MidadCyberKnowledge.resolveTerm(term, context));
  }

  function compareConcepts() {
    const first = $('compare-first').value.trim();
    const second = $('compare-second').value.trim();
    const container = $('comparison-result');
    container.replaceChildren();
    if (!first || !second) {
      toast('أدخل المفهومين أولاً.');
      return;
    }
    const result = window.MidadCyberKnowledge.compareTerms(first, second);
    if (result.status !== 'compared') {
      container.textContent = 'تعذر تحديد أحد المفهومين. استخدم اسماً أدق أو افتحه أولاً في أداة تحديد المعنى.';
      return;
    }
    const heading = document.createElement('h3');
    heading.textContent = result.first.term + ' مقابل ' + result.second.term;
    container.appendChild(heading);
    const table = document.createElement('div');
    table.className = 'comparison-grid';
    [
      ['التعريف', result.comparison.definition],
      ['الفرق الأساسي', result.comparison.distinction],
      ['مثال', result.comparison.examples]
    ].forEach(([label, values]) => {
      const rowLabel = document.createElement('strong');
      rowLabel.className = 'comparison-label';
      rowLabel.textContent = label;
      const left = document.createElement('p');
      left.textContent = values[0];
      const right = document.createElement('p');
      right.textContent = values[1];
      table.append(rowLabel, left, right);
    });
    container.appendChild(table);
    const relation = document.createElement('p');
    relation.className = 'muted';
    relation.textContent = result.relation === 'explicit-contrast'
      ? 'القاموس يصنف المفهومين كحالتين متقابلتين.'
      : 'لم تُسجل علاقة تقابل صريحة بين المفهومين.';
    container.appendChild(relation);
  }


  let assistantTranscript = [];

  function addToolText(parent, label, value) {
    const wrapper = document.createElement('div');
    wrapper.className = 'tool-detail';
    const title = document.createElement('strong');
    title.textContent = label;
    const content = document.createElement('p');
    content.textContent = value || 'غير متوفر في السجل الحالي.';
    wrapper.append(title, content);
    parent.appendChild(wrapper);
  }

  function renderToolResults(result) {
    const container = $('tool-results');
    container.replaceChildren();
    $('tool-count').textContent = 'الإجمالي المطابق: ' + result.total + ' · المعروض: ' + result.results.length;
    if (!result.results.length) {
      const empty = document.createElement('p');
      empty.className = 'muted';
      empty.textContent = 'لم نعثر على أداة مطابقة. جرّب الاسم الإنجليزي أو التصنيف.';
      container.appendChild(empty);
      return;
    }
    result.results.forEach((tool) => {
      const card = document.createElement('article');
      card.className = 'tool-card';
      const header = document.createElement('div');
      header.className = 'tool-card-header';
      const name = document.createElement('h3');
      name.textContent = tool.name;
      const status = document.createElement('span');
      status.className = 'tool-status ' + (tool.knowledgeStatus === 'reviewed-summary' ? 'reviewed' : 'pending');
      status.textContent = tool.knowledgeStatus === 'reviewed-summary' ? 'ملخص مراجع' : 'بحاجة إلى مراجعة';
      header.append(name, status);
      const category = document.createElement('p');
      category.className = 'tool-category';
      category.textContent = tool.categoryName + ' · ' + tool.categoryEnglish;
      const summary = document.createElement('p');
      summary.textContent = tool.summary;
      card.append(header, category, summary);
      if (tool.purpose) addToolText(card, 'الغرض', tool.purpose);
      if (tool.inputs && tool.inputs.length) addToolText(card, 'المدخلات', tool.inputs.join('، '));
      if (tool.outputs && tool.outputs.length) addToolText(card, 'المخرجات', tool.outputs.join('، '));
      addToolText(card, 'العمل دون إنترنت', tool.offline);
      addToolText(card, 'الاتصال الشبكي', tool.network);
      addToolText(card, 'المخاطر والضوابط', tool.risk);
      addToolText(card, 'الحدود', tool.limits);
      if (tool.documentation) addToolText(card, 'مرجع التوثيق المسجل (لا يتم فتحه تلقائياً)', tool.documentation);
      const disabled = document.createElement('p');
      disabled.className = 'tool-execution-locked';
      disabled.textContent = 'تنفيذ الأداة من داخل مِداد: معطّل في هذه المرحلة.';
      card.appendChild(disabled);
      container.appendChild(card);
    });
  }

  async function loadToolCategories() {
    try {
      const result = await api.listToolCategories();
      if (!result.ok) throw new Error('tool-catalogue-unavailable');
      const select = $('tools-category');
      select.replaceChildren();
      const all = document.createElement('option');
      all.value = 'all';
      all.textContent = 'كل التصنيفات (' + result.totalTools + ')';
      select.appendChild(all);
      result.categories.forEach((category) => {
        const option = document.createElement('option');
        option.value = category.id;
        option.textContent = category.name + ' (' + category.count + ')';
        select.appendChild(option);
      });
      $('tool-count').textContent = result.totalTools + ' أداة مسجلة · ' + result.reviewedTools + ' ملخصاً أولياً تمت مراجعته';
      await searchTools();
    } catch (_) {
      $('tool-count').textContent = 'تعذر تحميل سجل الأدوات المحلي.';
    }
  }

  async function searchTools() {
    try {
      const result = await api.searchTools({
        query: $('tools-search').value.trim(),
        category: $('tools-category').value || 'all',
        limit: 40
      });
      if (!result.ok) throw new Error('tool-search-failed');
      renderToolResults(result);
    } catch (_) {
      $('tool-results').textContent = 'تعذر البحث في سجل الأدوات.';
    }
  }

  async function loadEngineStatus() {
    const status = $('engine-status');
    try {
      const result = await api.getEngineStatus();
      if (!result.ok) {
        status.textContent = 'تعذر تهيئة محرك مِداد المحلي.';
        return;
      }
      const trainedModels = (result.models || []).filter((model) => model.trained).length;
      const corpus = result.corpus || {};
      status.textContent = 'محرك مِداد الأصلي مدمج ويعمل دون اتصال — لا حاجة لنموذج خارجي.' +
        ' النماذج المدرَّبة محلياً: ' + trainedModels + ' من ' + (result.models || []).length +
        ' · سجلات الفهرس: ' + (Number(corpus.documents) || 0) +
        ' (أدوات ' + (Number(corpus.tools) || 0) + '، مفاهيم ' + (Number(corpus.concepts) || 0) + ')';
    } catch (_) {
      status.textContent = 'تعذر الوصول إلى محرك مِداد المحلي.';
    }
  }

  function renderAssistantTranscript() {
    const answerBox = $('assistant-answer');
    answerBox.replaceChildren();
    if (!assistantTranscript.length) {
      const empty = document.createElement('p');
      empty.className = 'muted';
      empty.textContent = 'لم يتم إرسال سؤال بعد. ابدأ بسؤال طبيعي ثم تابع ضمن المحادثة نفسها.';
      answerBox.appendChild(empty);
      return;
    }
    assistantTranscript.forEach((turn) => {
      const card = document.createElement('article');
      card.className = 'assistant-turn';
      const questionTitle = document.createElement('strong');
      questionTitle.textContent = 'سؤال الباحث';
      const question = document.createElement('p');
      question.textContent = turn.question;
      const heading = document.createElement('strong');
      heading.textContent = 'إجابة محرك مِداد الأصلي · ' + (turn.intent || 'محرك مِداد');
      const content = document.createElement('p');
      content.className = 'assistant-response-text';
      content.textContent = turn.answer;
      const notice = document.createElement('p');
      notice.className = 'muted';
      notice.textContent = 'إجابة مركّبة محلياً من سجلات موثّقة؛ كل معلومة مرتبطة بمصدرها في قسم الأدلة.';
      card.append(questionTitle, question, heading, content, notice);
      const evidence = turn.evidence || {};
      const retrieval = evidence.retrieval || {};
      const coverage = document.createElement('p');
      coverage.className = 'muted';
      coverage.textContent = 'مصادر السياق: ' + (Number(retrieval.matchedToolRecords) || 0) + ' سجل أدوات، و' +
        (Number(retrieval.matchedConceptRecords) || 0) + ' مفهوم أمني.' +
        (retrieval.usedConversationContext ? ' تم ربط السؤال بسياق المحادثة السابقة.' : '');
      card.appendChild(coverage);
      const sources = document.createElement('div');
      sources.className = 'assistant-evidence';
      const sourcesTitle = document.createElement('strong');
      sourcesTitle.textContent = 'الأدلة المحلية التي اعتمد عليها محرك مِداد';
      sources.appendChild(sourcesTitle);
      const sourceItems = Array.isArray(evidence.tools) ? evidence.tools : [];
      const conceptItems = Array.isArray(evidence.concepts) ? evidence.concepts : [];
      if (!sourceItems.length && !conceptItems.length) {
        const empty = document.createElement('p');
        empty.textContent = 'لا يوجد سجل محلي مطابق؛ المحرك يمتنع عن التخمين ويصرّح بغياب الدليل.';
        sources.appendChild(empty);
      }
      sourceItems.forEach((item) => {
        const line = document.createElement('p');
        const state = item.knowledgeStatus === 'reviewed-summary' ? 'ملخص أولي مراجع' : 'سجل غير مكتمل';
        line.textContent = 'أداة: ' + item.name + ' — ' + state + (item.documentation ? ' — ' + item.documentation : '');
        sources.appendChild(line);
      });
      conceptItems.forEach((item) => {
        const line = document.createElement('p');
        const refs = Array.isArray(item.references) ? item.references : [];
        line.textContent = 'مفهوم: ' + item.term + (refs.length ? ' — ' + refs.map((ref) => ref.title + ' (' + ref.version + ')').join('؛ ') : ' — دون مرجع مسجل');
        sources.appendChild(line);
      });
      card.appendChild(sources);
      answerBox.appendChild(card);
    });
  }

  async function clearAssistantConversation() {
    try {
      const result = await api.clearAssistantConversation();
      if (!result.ok) { toast('تعذر مسح سياق المحادثة.'); return; }
      assistantTranscript = [];
      renderAssistantTranscript();
      $('assistant-question').value = '';
      toast('بدأت محادثة جديدة؛ مُسح السياق المؤقت.');
    } catch (_) { toast('تعذر مسح سياق المحادثة.'); }
  }

  async function askMidadAssistant() {
    const question = $('assistant-question').value.trim();
    const answerBox = $('assistant-answer');
    if (!question) { toast('اكتب سؤالاً أولاً.'); return; }
    $('ask-engine').disabled = true;
    const loading = document.createElement('p');
    loading.className = 'muted';
    loading.textContent = 'يفهم محرك مِداد السؤال ويرجّع الأدلة المحلية ويعدّ الإجابة الموثّقة…';
    answerBox.appendChild(loading);
    try {
      const result = await api.askEngine({question});
      if (!result.ok) {
        loading.textContent = 'تعذر الحصول على إجابة محلية: ' + result.error;
        return;
      }
      assistantTranscript.push({
        question, answer: result.answer, intent: result.intent, evidence: result.evidence || {}
      });
      assistantTranscript = assistantTranscript.slice(-2);
      renderAssistantTranscript();
      $('assistant-question').value = '';
    } catch (_) {
      loading.textContent = 'حدث خطأ أثناء تنفيذ محرك مِداد المحلي.';
    } finally { $('ask-engine').disabled = false; }
  }

  function getActiveChatSession() {
    return activeChatSession;
  }

  function titleFromQuestion(question) {
    const clean = String(question || '').replace(/\s+/g, ' ').trim();
    if (!clean) return 'جلسة جديدة';
    return clean.length > 38 ? clean.slice(0, 38) + '…' : clean;
  }

  function formatChatDate(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleString(document.documentElement.lang === 'en' ? 'en-US' : 'ar', {
      month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
    });
  }

  async function refreshChatSessions(query) {
    const result = await api.listChatSessions({query: query || ''});
    if (!result.ok) throw new Error(result.error || 'session-list-failed');
    chatSessions = result.sessions;
    if (!query && activeChatSessionId && !chatSessions.some((session) => session.id === activeChatSessionId)) {
      activeChatSessionId = null;
      activeChatSession = null;
    }
    renderChatSessionList();
  }

  async function loadChatSession(sessionId) {
    const result = await api.getChatSession({sessionId});
    if (!result.ok) throw new Error(result.error || 'session-load-failed');
    activeChatSessionId = sessionId;
    activeChatSession = result.session;
    activeChatSession.attachments = result.attachments;
    chatVisibleMessageCount = 100;
    renderChatSessionList();
    renderChatSession();
  }

  async function safeChatLoad() {
    const existingSessions = await api.listChatSessions();
    if (!existingSessions.ok) throw new Error(existingSessions.error || 'session-list-failed');
    if (!existingSessions.sessions.length) {
      const legacyRaw = localStorage.getItem(CHAT_STORE_KEY);
      if (legacyRaw) {
        let legacySessions = null;
        try {
          legacySessions = JSON.parse(legacyRaw);
        } catch (_) {
          toast('تعذر قراءة المحادثات القديمة؛ ستظل البيانات محفوظة ولم تُستورد.');
        }
        if (Array.isArray(legacySessions) && legacySessions.length) {
          const migrated = await api.migrateLegacyChatSessions({sessions: legacySessions});
          if (!migrated.ok) throw new Error(migrated.error || 'session-migration-failed');
          localStorage.removeItem(CHAT_STORE_KEY);
        } else if (Array.isArray(legacySessions)) {
          localStorage.removeItem(CHAT_STORE_KEY);
        }
      }
    } else {
      localStorage.removeItem(CHAT_STORE_KEY);
    }
    await refreshChatSessions();
    activeChatSessionId = chatSessions[0] ? chatSessions[0].id : null;
    if (activeChatSessionId) await loadChatSession(activeChatSessionId);
    else renderChatSession();
  }

  async function createChatSession(question) {
    const result = await api.createChatSession({title: titleFromQuestion(question)});
    if (!result.ok) {
      toast('تعذر إنشاء جلسة: ' + result.error);
      return null;
    }
    await refreshChatSessions();
    await loadChatSession(result.session.id);
    return activeChatSession;
  }

  async function switchChatSession(sessionId) {
    if (!chatSessions.some((session) => session.id === sessionId)) return;
    try {
      await loadChatSession(sessionId);
    } catch (error) {
      toast('تعذر استعادة الجلسة: ' + error.message);
    }
  }

  async function removeChatSession(sessionId) {
    const session = chatSessions.find((item) => item.id === sessionId);
    if (!session) return;
    if (!window.confirm('حذف الجلسة «' + session.title + '» نهائياً؟')) return;
    const result = await api.deleteChatSession({sessionId});
    if (!result.ok) {
      toast('تعذر حذف الجلسة: ' + result.error);
      return;
    }
    await refreshChatSessions();
    if (activeChatSessionId === sessionId) {
      activeChatSessionId = chatSessions[0] ? chatSessions[0].id : null;
      if (activeChatSessionId) await loadChatSession(activeChatSessionId);
      else {
        activeChatSession = null;
        renderChatSession();
      }
    }
  }

  async function renameChatSession() {
    const session = getActiveChatSession();
    if (!session) {
      toast('أنشئ جلسة أولاً.');
      return;
    }
    const title = window.prompt('اسم الجلسة', session.title);
    if (title === null) return;
    const clean = title.trim().slice(0, 80);
    if (!clean) {
      toast('لا يمكن أن يكون اسم الجلسة فارغاً.');
      return;
    }
    const result = await api.renameChatSession({sessionId: session.id, title: clean});
    if (!result.ok) {
      toast('تعذر إعادة تسمية الجلسة: ' + result.error);
      return;
    }
    activeChatSession = result.session;
    activeChatSession.attachments = session.attachments;
    await refreshChatSessions();
    renderChatSession();
  }

  function renderChatSessionList() {
    const query = (($('chat-session-search-main') && $('chat-session-search-main').value) ||
      ($('chat-session-search') && $('chat-session-search').value) || '').trim().toLowerCase();
    const containers = [$('chat-session-list-main'), $('chat-session-list')].filter(Boolean);
    containers.forEach((container) => container.replaceChildren());
    const matches = chatSessions;
    containers.forEach((container) => {
      if (!matches.length) {
        const empty = document.createElement('p');
        empty.className = 'chat-session-empty';
        empty.textContent = chatSessions.length ? 'لا توجد جلسة مطابقة.' : 'لا توجد جلسات محفوظة بعد.';
        container.appendChild(empty);
        return;
      }
      matches.forEach((session) => {
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'chat-session-item' + (session.id === activeChatSessionId ? ' active' : '');
        item.dataset.sessionId = session.id;
        item.dir = 'auto';
        const title = document.createElement('strong');
        title.textContent = session.title;
        const date = document.createElement('small');
        date.textContent = formatChatDate(session.updatedAt);
        item.append(title, date);
        item.addEventListener('click', () => switchChatSession(session.id));
        container.appendChild(item);
      });
    });
  }

  function appendInlineMarkdown(parent, text) {
    const parts = String(text).split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    parts.forEach((part) => {
      if (!part) return;
      if (part.startsWith('**') && part.endsWith('**')) {
        const strong = document.createElement('strong');
        strong.textContent = part.slice(2, -2);
        parent.appendChild(strong);
      } else if (part.startsWith('`') && part.endsWith('`')) {
        const code = document.createElement('code');
        code.textContent = part.slice(1, -1);
        parent.appendChild(code);
      } else {
        parent.appendChild(document.createTextNode(part));
      }
    });
  }

  function renderMarkdown(container, text) {
    container.replaceChildren();
    const value = String(text || '');
    const fencePattern = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
    let cursor = 0;
    let match;
    while ((match = fencePattern.exec(value)) !== null) {
      renderMarkdownText(container, value.slice(cursor, match.index));
      const block = document.createElement('div');
      block.className = 'chat-code-block';
      const header = document.createElement('div');
      header.className = 'chat-code-header';
      const language = document.createElement('span');
      language.textContent = match[1] || 'code';
      const copy = document.createElement('button');
      copy.type = 'button';
      copy.textContent = 'نسخ الكود';
      copy.addEventListener('click', () => copyChatText(match[2], 'تم نسخ الكود.'));
      header.append(language, copy);
      const pre = document.createElement('pre');
      const code = document.createElement('code');
      code.textContent = match[2].replace(/\n$/, '');
      pre.appendChild(code);
      block.append(header, pre);
      container.appendChild(block);
      cursor = fencePattern.lastIndex;
    }
    renderMarkdownText(container, value.slice(cursor));
  }

  function renderMarkdownText(container, text) {
    String(text).split(/\n{2,}/).forEach((block) => {
      if (!block.trim()) return;
      const lines = block.split('\n');
      const list = lines.every((line) => /^\s*[-*]\s+/.test(line));
      if (list) {
        const ul = document.createElement('ul');
        lines.forEach((line) => {
          const li = document.createElement('li');
          appendInlineMarkdown(li, line.replace(/^\s*[-*]\s+/, ''));
          ul.appendChild(li);
        });
        container.appendChild(ul);
        return;
      }
      const heading = block.match(/^#{1,3}\s+(.+)$/);
      if (heading) {
        const h = document.createElement('h3');
        appendInlineMarkdown(h, heading[1]);
        container.appendChild(h);
        return;
      }
      const p = document.createElement('p');
      appendInlineMarkdown(p, block.replace(/\n/g, ' '));
      container.appendChild(p);
    });
  }

  async function copyChatText(text, successMessage) {
    try {
      await navigator.clipboard.writeText(text);
      toast(successMessage || 'تم النسخ.');
    } catch (_) {
      toast('تعذر النسخ في بيئة التطبيق.');
    }
  }

  function renderChatSources(message, container) {
    const evidence = message.evidence || {};
    const sources = document.createElement('div');
    sources.className = 'chat-sources';
    const title = document.createElement('strong');
    title.textContent = 'المراجع والأدلة';
    sources.appendChild(title);

    const topDocuments = evidence.retrieval && Array.isArray(evidence.retrieval.topDocuments)
      ? evidence.retrieval.topDocuments : [];
    const tools = Array.isArray(evidence.tools) ? evidence.tools : [];
    const concepts = Array.isArray(evidence.concepts) ? evidence.concepts : [];

    if (!topDocuments.length && !tools.length && !concepts.length) {
      const empty = document.createElement('p');
      empty.textContent = 'لا توجد أدلة مرجعية ظاهرة لهذه الإجابة.';
      sources.appendChild(empty);
    }

    topDocuments.forEach((documentItem) => {
      if (!documentItem || !documentItem.type) return;
      const card = document.createElement('div');
      card.className = 'chat-source-item';
      card.dir = 'auto';
      const meta = documentItem.metadata || {};
      let label = documentItem.title || documentItem.id || 'مصدر محلي';
      if (meta.docName) label = meta.docName;
      const name = document.createElement('strong');
      name.textContent = label;
      card.appendChild(name);
      const details = document.createElement('p');
      const detailsList = [];
      if (meta.page) detailsList.push('الصفحة ' + meta.page);
      if (meta.sectionTitle) detailsList.push('القسم: ' + meta.sectionTitle);
      if (Number.isInteger(meta.position && meta.position.start)) detailsList.push('الموضع ' + meta.position.start);
      if (meta.category) detailsList.push('التصنيف: ' + meta.category);
      details.textContent = detailsList.join(' · ') || ('نوع المصدر: ' + documentItem.type);
      card.appendChild(details);
      if (documentItem.text) {
        const excerpt = document.createElement('blockquote');
        excerpt.textContent = documentItem.text;
        card.appendChild(excerpt);
      }
      if (meta.sourceId || meta.attachmentId) {
        const open = document.createElement('button');
        open.type = 'button';
        open.className = 'icon-button chat-source-open';
        open.textContent = 'فتح المصدر الأصلي';
        open.addEventListener('click', async () => {
          const result = await api.openChatSource({
            sessionId: activeChatSessionId,
            sourceId: meta.sourceId,
            relativePath: meta.relativePath,
            attachmentId: meta.attachmentId
          });
          if (!result.ok) toast('تعذر فتح المصدر: ' + result.error);
        });
        card.appendChild(open);
      }
      sources.appendChild(card);
    });

    tools.forEach((tool) => {
      const card = document.createElement('div');
      card.className = 'chat-source-item';
      const name = document.createElement('strong');
      name.textContent = 'أداة: ' + tool.name;
      const details = document.createElement('p');
      details.textContent = tool.knowledgeStatus === 'reviewed-summary'
        ? 'ملخص مراجع داخل السجل المحلي'
        : 'سجل يحتاج إلى مراجعة';
      card.append(name, details);
      if (tool.documentation) {
        const doc = document.createElement('p');
        doc.textContent = tool.documentation;
        card.appendChild(doc);
      }
      sources.appendChild(card);
    });

    concepts.forEach((concept) => {
      const card = document.createElement('div');
      card.className = 'chat-source-item';
      const name = document.createElement('strong');
      name.textContent = 'مفهوم: ' + concept.term;
      card.appendChild(name);
      const refs = Array.isArray(concept.references) ? concept.references : [];
      refs.forEach((ref) => {
        const detail = document.createElement('p');
        detail.textContent = ref.title + ' · ' + ref.version;
        card.appendChild(detail);
      });
      sources.appendChild(card);
    });
    container.appendChild(sources);
  }

  function renderChatMessage(message) {
    const row = document.createElement('article');
    row.className = 'chat-message ' + message.role;
    if (message.role === 'user') {
      const bubble = document.createElement('div');
      bubble.className = 'chat-bubble chat-user-bubble';
      bubble.dir = 'auto';
      bubble.textContent = message.content;
      const attachmentIds = Array.isArray(message.attachmentIds) ? message.attachmentIds : [];
      const attachedFiles = (getActiveChatSession() && getActiveChatSession().attachments || [])
        .filter((attachment) => attachmentIds.includes(attachment.id));
      if (attachedFiles.length) {
        const files = document.createElement('div');
        files.className = 'chat-message-files';
        files.textContent = attachedFiles.map((item) => '📎 ' + item.name).join(' · ');
        bubble.appendChild(files);
      }
      row.appendChild(bubble);
      return row;
    }

    const bubble = document.createElement('div');
    bubble.className = 'chat-bubble chat-assistant-bubble';
    const header = document.createElement('div');
    header.className = 'chat-answer-header';
    const identity = document.createElement('strong');
    identity.textContent = 'مِداد';
    const copy = document.createElement('button');
    copy.type = 'button';
    copy.className = 'icon-button';
    copy.textContent = 'نسخ الإجابة';
    copy.addEventListener('click', () => copyChatText(message.content, 'تم نسخ الإجابة.'));
    header.append(identity, copy);
    bubble.appendChild(header);

    const answer = document.createElement('div');
    answer.className = 'chat-answer';
    answer.dir = 'auto';
    renderMarkdown(answer, message.content);
    bubble.appendChild(answer);

    const actions = document.createElement('div');
    actions.className = 'chat-answer-actions';
    const ratingLabel = document.createElement('span');
    ratingLabel.textContent = 'هل كانت الإجابة مفيدة؟';
    const helpful = document.createElement('button');
    helpful.type = 'button';
    helpful.textContent = 'مفيدة';
    helpful.className = message.rating === 'helpful' ? 'active' : '';
    const unhelpful = document.createElement('button');
    unhelpful.type = 'button';
    unhelpful.textContent = 'غير مفيدة';
    unhelpful.className = message.rating === 'unhelpful' ? 'active' : '';
    helpful.addEventListener('click', () => setChatRating(message, 'helpful'));
    unhelpful.addEventListener('click', () => setChatRating(message, 'unhelpful'));
    actions.append(ratingLabel, helpful, unhelpful);
    bubble.appendChild(actions);
    renderChatSources(message, bubble);
    row.appendChild(bubble);
    return row;
  }

  async function setChatRating(message, rating) {
    const newRating = message.rating === rating ? null : rating;
    const result = await api.rateChatMessage({
      sessionId: activeChatSessionId,
      messageId: message.id,
      rating: newRating
    });
    if (!result.ok) {
      toast('تعذر حفظ التقييم: ' + result.error);
      return;
    }
    message.rating = newRating;
    renderChatSession();
  }

  async function removeChatAttachment(attachmentId) {
    const result = await api.removeChatAttachment({
      sessionId: activeChatSessionId,
      attachmentId
    });
    if (!result.ok) {
      toast('تعذر إزالة الملف: ' + result.error);
      return;
    }
    activeChatSession.attachments = result.attachments;
    activeChatSession.attachmentIds = activeChatSession.attachmentIds.filter((id) => id !== attachmentId);
    renderChatAttachments();
  }

  function renderChatAttachments() {
    const container = $('chat-attachments');
    const session = getActiveChatSession();
    container.replaceChildren();
    if (!session) return;
    (session.attachments || []).forEach((attachment) => {
      const chip = document.createElement('div');
      chip.className = 'chat-attachment-chip';
      const name = document.createElement('span');
      name.textContent = '📎 ' + attachment.name + ' · ' + attachment.status;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = '×';
      remove.title = 'إزالة المرفق';
      remove.addEventListener('click', () => removeChatAttachment(attachment.id));
      chip.append(name, remove);
      container.appendChild(chip);
    });
  }

  function renderChatSession() {
    const session = getActiveChatSession();
    const container = $('chat-messages');
    container.replaceChildren();
    if (!session) {
      const welcome = document.createElement('div');
      welcome.className = 'chat-welcome';
      welcome.innerHTML = '<div class="chat-welcome-mark">M</div><h2>ابدأ جلسة جديدة</h2><p>اختر «جلسة جديدة» أو اكتب سؤالك لبدء المحادثة.</p>';
      container.appendChild(welcome);
      $('chat-session-title').textContent = 'جلسة جديدة';
      $('chat-session-meta').textContent = 'لا توجد جلسة نشطة';
      renderChatAttachments();
      return;
    }
    $('chat-session-title').textContent = session.title;
    $('chat-session-meta').textContent = formatChatDate(session.createdAt) + ' · ' + session.messages.length + ' رسالة';
    if (!session.messages.length) {
      const welcome = document.createElement('div');
      welcome.className = 'chat-welcome';
      welcome.innerHTML = '<div class="chat-welcome-mark">M</div><h2>مرحباً بك في مِداد Universal Chat</h2><p>اطرح سؤالاً مفتوحاً أو تابع سؤالاً سابقاً. تعتمد الإجابات على محرك مِداد المحلي والمراجع المفهرسة.</p>';
      const suggestions = document.createElement('div');
      suggestions.className = 'chat-suggestions';
      [
        ['شرح أداة أمنية', 'ما وظيفة Semgrep؟'],
        ['مقارنة مفاهيم', 'قارن بين التشفير والتجزئة'],
        ['تلخيص مصدر', 'لخص أهم الأفكار في المراجع المتاحة'],
        ['تحليل برمجي دفاعي', 'كيف يمكنني مراجعة مشروع برمجي بشكل دفاعي؟']
      ].forEach(([label, question]) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = label;
        button.dataset.chatSuggestion = question;
        button.addEventListener('click', () => {
          $('chat-input').value = question;
          $('chat-input').focus();
        });
        suggestions.appendChild(button);
      });
      welcome.appendChild(suggestions);
      container.appendChild(welcome);
    } else {
      const startIndex = Math.max(0, session.messages.length - chatVisibleMessageCount);
      if (startIndex > 0) {
        const older = document.createElement('button');
        older.type = 'button';
        older.className = 'chat-load-older';
        older.textContent = 'تحميل الرسائل الأقدم (' + startIndex + ' متبقية)';
        older.addEventListener('click', () => {
          const previousHeight = container.scrollHeight;
          const previousTop = container.scrollTop;
          chatVisibleMessageCount += 100;
          renderChatSession();
          container.scrollTop = container.scrollHeight - previousHeight + previousTop;
        });
        container.appendChild(older);
      }
      session.messages.slice(startIndex).forEach((message) => container.appendChild(renderChatMessage(message)));
      container.scrollTop = container.scrollHeight;
    }
    renderChatAttachments();
  }

  async function sendChatMessage() {
    if (chatSending) return;
    const input = $('chat-input');
    const question = input.value.trim();
    if (!question) {
      toast('اكتب سؤالاً أولاً.');
      return;
    }
    if (!activeChatSession) {
      const created = await createChatSession(question);
      if (!created) return;
    }
    const sessionId = activeChatSessionId;
    input.value = '';
    chatSending = true;
    $('chat-send').disabled = true;
    const loading = document.createElement('article');
    loading.className = 'chat-message assistant';
    const loadingBubble = document.createElement('div');
    loadingBubble.className = 'chat-bubble chat-assistant-bubble chat-loading';
    loadingBubble.textContent = 'يفهم محرك مِداد السؤال ويرجّع الأدلة ويكوّن الإجابة…';
    loading.appendChild(loadingBubble);
    $('chat-messages').appendChild(loading);
    $('chat-messages').scrollTop = $('chat-messages').scrollHeight;
    try {
      const response = await api.sendChatMessage({sessionId, question});
      loading.remove();
      if (!response.ok) {
        toast('تعذر تنفيذ محرك مِداد المحلي: ' + response.error);
      } else if (activeChatSessionId === sessionId) {
        activeChatSession.messages.push(response.userMessage, response.assistantMessage);
        activeChatSession.title = response.session.title;
        activeChatSession.updatedAt = response.session.updatedAt;
      }
      await refreshChatSessions();
      if (activeChatSessionId === sessionId) renderChatSession();
    } catch (error) {
      loading.remove();
      toast('حدث خطأ أثناء تنفيذ محرك مِداد المحلي: ' + error.message);
    } finally {
      chatSending = false;
      $('chat-send').disabled = false;
    }
  }

  async function attachChatFiles() {
    if (!activeChatSession) {
      const created = await createChatSession('');
      if (!created) return;
    }
    const result = await api.chooseChatAttachments({sessionId: activeChatSessionId});
    if (result.canceled) return;
    if (!result.ok) {
      toast('تعذرت معالجة المرفقات: ' + result.error);
      return;
    }
    const session = await api.getChatSession({sessionId: activeChatSessionId});
    if (session.ok) {
      activeChatSession = session.session;
      activeChatSession.attachments = result.attachments;
      renderChatAttachments();
    }
    if (result.failures.length) {
      toast('اكتملت المعالجة مع ' + result.failures.length + ' ملف لم ينجح.');
    } else {
      toast('تمت معالجة الملفات وإضافتها إلى فهرس هذه الجلسة.');
    }
  }

  function renderChatSourcesList(sources) {
    chatSources = sources;
    const container = $('chat-sources-list');
    container.replaceChildren();
    if (!sources.length) {
      const empty = document.createElement('p');
      empty.className = 'chat-session-empty';
      empty.textContent = 'لا توجد مجلدات مضافة. قاعدة المعرفة المضمنة متاحة تلقائياً.';
      container.appendChild(empty);
      return;
    }
    sources.forEach((source) => {
      const row = document.createElement('article');
      row.className = 'chat-library-source';
      const info = document.createElement('div');
      const name = document.createElement('strong');
      name.textContent = source.name;
      const status = document.createElement('small');
      status.textContent = source.status + ' · ' + source.fileCount + ' ملف · ' + source.indexedChunks + ' مقطع';
      info.append(name, status);
      row.appendChild(info);
      const actions = document.createElement('div');
      actions.className = 'chat-source-library-actions';
      const refresh = document.createElement('button');
      refresh.type = 'button';
      refresh.textContent = 'تحديث';
      refresh.addEventListener('click', async () => {
        const result = await api.refreshChatSource({sourceId: source.id});
        if (!result.ok) toast('فشل تحديث المصدر: ' + result.error);
        else renderChatSourcesList(result.sources);
      });
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = 'إزالة';
      remove.addEventListener('click', async () => {
        if (!window.confirm('إزالة المصدر من مكتبة مِداد؟ لن يُحذف المجلد الأصلي.')) return;
        const result = await api.removeChatSource({sourceId: source.id});
        if (!result.ok) toast('تعذرت إزالة المصدر: ' + result.error);
        else renderChatSourcesList(result.sources);
      });
      actions.append(refresh, remove);
      row.appendChild(actions);
      if (source.failures && source.failures.length) {
        const failures = document.createElement('details');
        failures.className = 'chat-source-failures';
        const summary = document.createElement('summary');
        summary.textContent = 'تعذر فهرسة ' + source.failures.length + ' ملف (حتى 100).';
        failures.appendChild(summary);
        source.failures.forEach((failure) => {
          const item = document.createElement('small');
          item.textContent = (failure.file || 'المجلد') + ' — ' + failure.error;
          failures.appendChild(item);
        });
        row.appendChild(failures);
      }
      container.appendChild(row);
    });
  }

  async function refreshChatSources() {
    const result = await api.listChatSources();
    if (!result.ok) throw new Error(result.error || 'source-list-failed');
    renderChatSourcesList(result.sources);
  }

  async function initializeUniversalChat() {
    await safeChatLoad();
    $('chat-new-session').addEventListener('click', () => createChatSession(''));
    $('chat-toggle-sessions').addEventListener('click', () => {
      document.querySelector('.universal-chat-layout').classList.toggle('mobile-open');
    });
    $('chat-rename-session').addEventListener('click', renameChatSession);
    $('chat-delete-session').addEventListener('click', () => {
      if (activeChatSessionId) removeChatSession(activeChatSessionId);
      else toast('لا توجد جلسة نشطة للحذف.');
    });
    $('chat-send').addEventListener('click', sendChatMessage);
    $('chat-input').addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        sendChatMessage();
      }
    });
    $('chat-attach').addEventListener('click', attachChatFiles);
    $('chat-add-source').addEventListener('click', async () => {
      try {
        await refreshChatSources();
        $('chat-sources-dialog').showModal();
      } catch (error) {
        toast('تعذر تحميل مكتبة المصادر: ' + error.message);
      }
    });
    $('nav-chat-sources').addEventListener('click', async () => {
      try {
        await refreshChatSources();
        $('chat-sources-dialog').showModal();
      } catch (error) {
        toast('تعذر تحميل مكتبة المصادر: ' + error.message);
      }
    });
    $('chat-sources-close').addEventListener('click', () => $('chat-sources-dialog').close());
    $('chat-source-add-folder').addEventListener('click', async () => {
      $('chat-sources-status').textContent = 'جارٍ اختيار المجلد وفهرسته محلياً…';
      const result = await api.addChatSourceFolder();
      if (result.canceled) {
        $('chat-sources-status').textContent = '';
        return;
      }
      if (!result.ok) {
        $('chat-sources-status').textContent = 'تعذرت إضافة المصدر: ' + result.error;
        return;
      }
      renderChatSourcesList(result.sources);
      $('chat-sources-status').textContent =
        result.source.status + ' · ' + result.source.indexedChunks + ' مقطع مفهرس';
    });
    $('chat-sources-refresh').addEventListener('click', async () => {
      $('chat-sources-status').textContent = 'جارٍ تحديث جميع المصادر…';
      const result = await api.refreshChatSources();
      if (!result.ok) {
        $('chat-sources-status').textContent = 'تعذر تحديث المصادر.';
        return;
      }
      renderChatSourcesList(result.sources);
      $('chat-sources-status').textContent = 'اكتمل تحديث ' + result.results.length + ' مصدر.';
    });
    [$('chat-session-search-main'), $('chat-session-search')].filter(Boolean).forEach((input) => {
      input.addEventListener('input', async () => {
        const query = input.value.trim();
        [$('chat-session-search-main'), $('chat-session-search')].filter(Boolean)
          .forEach((other) => { if (other !== input) other.value = query; });
        try {
          await refreshChatSessions(query);
        } catch (error) {
          toast('تعذر البحث في الجلسات: ' + error.message);
        }
      });
    });
  }

  async function initialize() {
    await loadPolicy();
    await initializeUniversalChat();
    showPage('chat');
    $('choose-project').addEventListener('click', chooseProject);
    $('run-scan').addEventListener('click', runScan);
    $('export-report').addEventListener('click', exportReport);
    $('export-sbom').addEventListener('click', exportSbom);
    $('policy-form').addEventListener('submit', savePolicy);
    $('nav-chat').addEventListener('click', () => showPage('chat'));
    $('nav-dashboard').addEventListener('click', () => showPage('dashboard'));
    $('nav-glossary').addEventListener('click', () => showPage('glossary'));
    $('resolve-concept').addEventListener('click', resolveConcept);
    $('nav-tools').addEventListener('click', () => showPage('tools'));
    $('nav-assistant').addEventListener('click', () => showPage('assistant'));
    $('search-tools').addEventListener('click', searchTools);
    $('tools-search').addEventListener('keydown', (event) => { if (event.key === 'Enter') searchTools(); });
    $('tools-category').addEventListener('change', searchTools);
    $('ask-engine').addEventListener('click', askMidadAssistant);
    $('clear-assistant').addEventListener('click', clearAssistantConversation);
    $('compare-concepts').addEventListener('click', compareConcepts);
    $('nav-settings').addEventListener('click', () => showPage('settings'));
    $('open-settings').addEventListener('click', () => showPage('settings'));
    $('cancel-settings').addEventListener('click', () => showPage('dashboard'));
    updateScanButton();
    await loadToolCategories();
    await loadEngineStatus();
  }

  initialize().catch(() => toast('تعذر تهيئة Midad Cyber.'));
})();
