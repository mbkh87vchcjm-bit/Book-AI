'use strict';

const {app, BrowserWindow, dialog, ipcMain, session, shell} = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');
const Policy = require('./cyber/core/cyber-policy.js');
const Scanner = require('./cyber/core/project-scanner.cjs');
const Sbom = require('./cyber/core/sbom-export.cjs');
const ToolRegistry = require('./cyber/core/tool-registry.cjs');
const AssistantContext = require('./cyber/core/assistant-context.cjs');
// محرك مِداد الأصلي — نموذج لغوي محلي مدمج يعمل دون Ollama أو أي خدمة خارجية.
const NativeEngine = require('./cyber/core/native-engine/assistant-engine.cjs');
const ConversationMemory = require('./cyber/core/conversation-memory.cjs');
const IpcTrust = require('./cyber/core/ipc-trust.cjs');
const {SessionManager} = require('./cyber/core/universal-chat/session-manager.cjs');
const {SourceManager} = require('./cyber/core/universal-chat/source-manager.cjs');
const {UniversalChatEngine} = require('./cyber/core/universal-chat/universal-chat-engine.cjs');
const assistantEngine = NativeEngine.createAssistantEngine();

let mainWindow = null;
let selectedProjectRoot = null;
let lastScanReport = null;
let scanRevision = 0;
let lastAssistantRequestAt = 0;
let assistantConversation = [];
let assistantConversationRevision = 0;
let universalSessions = null;
let universalSources = null;
let universalEngine = null;
const chatRequestTimes = new Map();

function isTrustedRenderer(event) {
  return IpcTrust.isTrustedRenderer(event, mainWindow && mainWindow.webContents);
}
function handleTrustedIpc(channel, handler) {
  ipcMain.handle(channel, IpcTrust.createTrustedHandler(isTrustedRenderer, handler));
}

function buildAssistantContext(question) {
  return AssistantContext.buildAssistantContext(question, {toolLimit: 5, conceptLimit: 6});
}

function validChatSessionId(value) {
  return typeof value === 'string' && /^[0-9a-f-]{36}$/i.test(value);
}

function requireUniversalChat() {
  if (!universalSessions || !universalSources || !universalEngine) {
    throw new Error('UNIVERSAL_CHAT_NOT_INITIALIZED');
  }
}

function policyFilePath() {
  return path.join(app.getPath('userData'), 'cyber-policy.json');
}

async function loadPolicy() {
  try {
    const raw = await fs.readFile(policyFilePath(), 'utf8');
    const parsed = JSON.parse(raw);
    const policy = Policy.createPolicy(parsed);
    if (Policy.validatePolicy(policy).valid) return policy;
  } catch (_) {
    // Missing or damaged preferences safely fall back to defaults.
  }
  return Policy.createPolicy();
}

async function savePolicy(input) {
  const policy = Policy.createPolicy(input);
  const validation = Policy.validatePolicy(policy);
  if (!validation.valid) return {ok: false, errors: validation.errors};

  const target = policyFilePath();
  const temporary = target + '.tmp';
  await fs.mkdir(path.dirname(target), {recursive: true});
  await fs.writeFile(temporary, JSON.stringify(policy, null, 2), {encoding: 'utf8', mode: 0o600});
  await fs.rename(temporary, target);
  return {ok: true, policy};
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1180,
    height: 820,
    minWidth: 900,
    minHeight: 650,
    backgroundColor: '#101824',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      webviewTag: false
    }
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({action: 'deny'}));
  mainWindow.webContents.on('will-navigate', (event) => event.preventDefault());
  mainWindow.webContents.on('will-attach-webview', (event) => event.preventDefault());
  mainWindow.loadFile(path.join(__dirname, 'cyber', 'renderer', 'index.html'));
  mainWindow.on('closed', () => { mainWindow = null; assistantConversation = []; assistantConversationRevision += 1; });
}


handleTrustedIpc('universal-chat:list-sessions', async (_event, input) => {
  requireUniversalChat();
  const query = String(input && input.query || '').trim().slice(0, 200);
  return {ok: true, sessions: universalSessions.search(query)};
});

handleTrustedIpc('universal-chat:get-session', async (_event, input) => {
  requireUniversalChat();
  const sessionId = input && input.sessionId;
  if (!validChatSessionId(sessionId)) return {ok: false, error: 'invalid-session-id'};
  const chatSession = universalSessions.get(sessionId);
  if (!chatSession) return {ok: false, error: 'session-not-found'};
  return {
    ok: true,
    session: chatSession,
    attachments: universalSources.listSessionAttachments(sessionId)
  };
});

handleTrustedIpc('universal-chat:create-session', async (_event, input) => {
  requireUniversalChat();
  return universalSessions.create(input && input.title);
});

handleTrustedIpc('universal-chat:rename-session', async (_event, input) => {
  requireUniversalChat();
  if (!validChatSessionId(input && input.sessionId)) return {ok: false, error: 'invalid-session-id'};
  return universalSessions.rename(input.sessionId, input && input.title);
});

handleTrustedIpc('universal-chat:delete-session', async (_event, input) => {
  requireUniversalChat();
  const sessionId = input && input.sessionId;
  if (!validChatSessionId(sessionId)) return {ok: false, error: 'invalid-session-id'};
  const existing = universalSessions.get(sessionId);
  if (!existing) return {ok: false, error: 'session-not-found'};
  await universalSources.removeSessionAttachments(sessionId);
  universalEngine.invalidateSession(sessionId);
  chatRequestTimes.delete(sessionId);
  return universalSessions.remove(sessionId);
});

handleTrustedIpc('universal-chat:migrate-legacy-sessions', async (_event, input) => {
  requireUniversalChat();
  const records = input && input.sessions;
  if (!Array.isArray(records) || Buffer.byteLength(JSON.stringify(records), 'utf8') > 2 * 1024 * 1024) {
    return {ok: false, error: 'invalid-legacy-data'};
  }
  return universalSessions.migrateLegacy(records);
});

handleTrustedIpc('universal-chat:send-message', async (_event, input) => {
  requireUniversalChat();
  const sessionId = input && input.sessionId;
  const question = String(input && input.question || '').trim();
  if (!validChatSessionId(sessionId)) return {ok: false, error: 'invalid-session-id'};
  if (!question || question.length > 4000) return {ok: false, error: 'question-invalid'};
  const now = Date.now();
  const previous = chatRequestTimes.get(sessionId) || 0;
  if (now - previous < 900) return {ok: false, error: 'request-rate-limited'};
  chatRequestTimes.set(sessionId, now);
  const result = await universalEngine.ask(sessionId, question);
  if (!result.ok) return result;
  return {
    ok: true,
    session: result.session,
    userMessage: result.userMessage,
    assistantMessage: result.assistantMessage
  };
});

handleTrustedIpc('universal-chat:rate-message', async (_event, input) => {
  requireUniversalChat();
  if (!validChatSessionId(input && input.sessionId) ||
      typeof (input && input.messageId) !== 'string') {
    return {ok: false, error: 'invalid-message-reference'};
  }
  return universalSessions.rateMessage(input.sessionId, input.messageId, input.rating);
});

handleTrustedIpc('universal-chat:choose-attachments', async (_event, input) => {
  requireUniversalChat();
  const sessionId = input && input.sessionId;
  if (!validChatSessionId(sessionId) || !universalSessions.get(sessionId)) {
    return {ok: false, error: 'session-not-found'};
  }
  const selection = await dialog.showOpenDialog(mainWindow, {
    title: 'اختر ملفات لإرفاقها بهذه الجلسة',
    properties: ['openFile', 'multiSelections'],
    filters: [{
      name: 'مستندات وملفات نصية مدعومة',
      extensions: ['pdf', 'txt', 'md', 'html', 'htm', 'json', 'csv', 'docx',
        'js', 'jsx', 'ts', 'tsx', 'c', 'cc', 'cpp', 'h', 'hpp', 'java',
        'py', 'php', 'cs', 'go', 'rs', 'sql', 'sh', 'ps1', 'xml', 'yml',
        'yaml', 'toml', 'ini']
    }]
  });
  if (selection.canceled) return {canceled: true};
  const result = await universalSources.addAttachments(sessionId, selection.filePaths);
  if (!result.ok) return result;
  const ids = result.attachments.map((item) => item.id);
  await universalSessions.addAttachmentIds(sessionId, ids);
  universalEngine.invalidateSession(sessionId);
  return {
    ok: true,
    attachments: universalSources.listSessionAttachments(sessionId),
    failures: result.failures
  };
});

handleTrustedIpc('universal-chat:remove-attachment', async (_event, input) => {
  requireUniversalChat();
  const sessionId = input && input.sessionId;
  const attachmentId = input && input.attachmentId;
  if (!validChatSessionId(sessionId) || !universalSessions.get(sessionId)) {
    return {ok: false, error: 'session-not-found'};
  }
  const result = await universalSources.removeAttachment(sessionId, attachmentId);
  if (!result.ok) return result;
  await universalSessions.removeAttachmentId(sessionId, attachmentId);
  universalEngine.invalidateSession(sessionId);
  return {ok: true, attachments: universalSources.listSessionAttachments(sessionId)};
});

handleTrustedIpc('universal-chat:list-sources', async () => {
  requireUniversalChat();
  return {ok: true, sources: universalSources.listSources()};
});

handleTrustedIpc('universal-chat:add-source-folder', async () => {
  requireUniversalChat();
  const selection = await dialog.showOpenDialog(mainWindow, {
    title: 'اختر مجلداً لإضافته إلى مصادر مِداد العامة',
    properties: ['openDirectory']
  });
  if (selection.canceled || !selection.filePaths.length) return {canceled: true};
  const result = await universalSources.addDirectory(selection.filePaths[0]);
  universalEngine.invalidateSources();
  return {...result, sources: universalSources.listSources()};
});

handleTrustedIpc('universal-chat:refresh-source', async (_event, input) => {
  requireUniversalChat();
  if (!input || typeof input.sourceId !== 'string') return {ok: false, error: 'invalid-source-id'};
  const result = await universalSources.reindexSource(input.sourceId);
  universalEngine.invalidateSources();
  return {...result, sources: universalSources.listSources()};
});

handleTrustedIpc('universal-chat:refresh-sources', async () => {
  requireUniversalChat();
  const results = [];
  for (const source of universalSources.listSources()) {
    results.push(await universalSources.reindexSource(source.id));
  }
  universalEngine.invalidateSources();
  return {ok: true, results, sources: universalSources.listSources()};
});

handleTrustedIpc('universal-chat:remove-source', async (_event, input) => {
  requireUniversalChat();
  if (!input || typeof input.sourceId !== 'string') return {ok: false, error: 'invalid-source-id'};
  const result = await universalSources.removeSource(input.sourceId);
  universalEngine.invalidateSources();
  return {...result, sources: universalSources.listSources()};
});

handleTrustedIpc('universal-chat:open-source', async (_event, input) => {
  requireUniversalChat();
  if (input && input.attachmentId && validChatSessionId(input.sessionId)) {
    const resolved = await universalSources.resolveAttachmentFile(input.sessionId, input.attachmentId);
    if (!resolved.ok) return resolved;
    const error = await shell.openPath(resolved.path);
    return error ? {ok: false, error: 'open-source-failed'} : {ok: true};
  }
  if (input && typeof input.sourceId === 'string') {
    const resolved = await universalSources.resolveSourceFile(input.sourceId, input.relativePath);
    if (!resolved.ok) return resolved;
    const error = await shell.openPath(resolved.path);
    return error ? {ok: false, error: 'open-source-failed'} : {ok: true};
  }
  return {ok: false, error: 'invalid-source-reference'};
});

handleTrustedIpc('cyber:list-tool-categories', async (event) => {
  if (!isTrustedRenderer(event)) return {ok: false, error: 'untrusted-renderer'};
  return {
    ok: true,
    totalTools: ToolRegistry.TOOLS.length,
    reviewedTools: ToolRegistry.TOOLS.filter((item) => item.knowledgeStatus === 'reviewed-summary').length,
    categories: ToolRegistry.listCategories()
  };
});

handleTrustedIpc('cyber:search-tools', async (event, input) => {
  if (!isTrustedRenderer(event)) return {ok: false, error: 'untrusted-renderer'};
  const query = String(input && input.query || '').trim().slice(0, 200);
  const category = String(input && input.category || 'all');
  const validCategory = category === 'all' || ToolRegistry.CATEGORIES.some((item) => item.id === category);
  if (!validCategory) return {ok: false, error: 'invalid-category'};
  const limit = Number.isSafeInteger(input && input.limit) ? Math.max(1, Math.min(input.limit, 40)) : 40;
  return {ok: true, ...ToolRegistry.searchTools(query, category, limit)};
});

handleTrustedIpc('cyber:engine-status', async (event) => {
  if (!isTrustedRenderer(event)) return {ok: false, connected: false, models: [], error: 'untrusted-renderer'};
  return assistantEngine.status();
});

handleTrustedIpc('cyber:ask-engine', async (event, input) => {
  if (!isTrustedRenderer(event)) return {ok: false, error: 'untrusted-renderer'};
  const now = Date.now();
  if (now - lastAssistantRequestAt < 1200) return {ok: false, error: 'request-rate-limited'};
  lastAssistantRequestAt = now;
  const question = String(input && input.question || '').trim();
  if (!question || question.length > 4000) return {ok: false, error: 'question-invalid'};

  const conversationRevision = assistantConversationRevision;
  const history = ConversationMemory.cleanMessages(assistantConversation);
  const retrievalInput = ConversationMemory.buildRetrievalInput(question, history);
  const contextObject = buildAssistantContext(retrievalInput.query);
  contextObject.retrieval.usedConversationContext = retrievalInput.usedHistory;
  const result = await assistantEngine.ask({
    question,
    history: retrievalInput.usedHistory ? history : []
  });
  if (conversationRevision !== assistantConversationRevision) {
    return {ok: false, error: 'conversation-reset-during-request'};
  }
  if (result.ok) {
    assistantConversation = ConversationMemory.appendTurn(history, question, result.answer);
    result.evidence = {
      retrieval: result.evidence && result.evidence.retrieval
        ? {...contextObject.retrieval, ...result.evidence.retrieval}
        : contextObject.retrieval,
      tools: contextObject.toolCatalogue.records.map((tool) => ({
        name: tool.name, knowledgeStatus: tool.knowledgeStatus,
        documentation: tool.documentation
      })),
      concepts: contextObject.securityConcepts.map((concept) => ({
        term: concept.term, references: concept.references
      })),
      facts: result.evidence && Array.isArray(result.evidence.facts) ? result.evidence.facts : [],
      validation: result.evidence ? result.evidence.validation : null
    };
  }
  return result;
});

handleTrustedIpc('cyber:clear-assistant-conversation', async (event) => {
  if (!isTrustedRenderer(event)) return {ok: false, error: 'untrusted-renderer'};
  assistantConversation = [];
  assistantConversationRevision += 1;
  return {ok: true, cleared: true};
});

handleTrustedIpc('cyber:choose-project', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'اختر مجلد المشروع المراد فحصه',
    properties: ['openDirectory']
  });
  if (result.canceled || !result.filePaths.length) return {canceled: true};
  try {
    const candidateRoot = await fs.realpath(result.filePaths[0]);
    const stat = await fs.stat(candidateRoot);
    if (!stat.isDirectory()) return {ok: false, error: 'not-a-directory'};
    selectedProjectRoot = candidateRoot;
    scanRevision += 1;
    lastScanReport = null;
    return {ok: true, project: path.basename(candidateRoot), path: candidateRoot};
  } catch (_) {
    return {ok: false, error: 'project-unavailable'};
  }
});

handleTrustedIpc('cyber:get-policy', async () => ({ok: true, policy: await loadPolicy()}));

handleTrustedIpc('cyber:save-policy', async (_event, input) => {
  try {
    const result = await savePolicy(input);
    if (result.ok) {
      scanRevision += 1;
      lastScanReport = null;
    }
    return result;
  } catch (_) {
    return {ok: false, error: 'policy-save-failed'};
  }
});

handleTrustedIpc('cyber:scan-project', async () => {
  if (!selectedProjectRoot) return {ok: false, error: 'choose-project-first'};
  const scanRoot = selectedProjectRoot;
  const generation = ++scanRevision;
  lastScanReport = null;
  const policy = await loadPolicy();
  if (generation !== scanRevision || selectedProjectRoot !== scanRoot) {
    return {ok: false, error: 'scan-context-changed'};
  }
  const report = await Scanner.scanProject({root: scanRoot, policy});
  if (generation !== scanRevision || selectedProjectRoot !== scanRoot) {
    return {ok: false, error: 'scan-context-changed'};
  }
  if (report && report.ok === true) lastScanReport = report;
  return report;
});

handleTrustedIpc('cyber:export-report', async () => {
  const report = lastScanReport;
  if (!report || report.ok !== true || !Array.isArray(report.findings)) {
    return {ok: false, error: 'invalid-report'};
  }
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'حفظ تقرير فحص مِداد',
    defaultPath: 'midad-cyber-report.json',
    filters: [{name: 'JSON Report', extensions: ['json']}]
  });
  if (result.canceled || !result.filePath) return {canceled: true};

  const safeReport = {
    reportVersion: report.reportVersion,
    project: String(report.project || '').slice(0, 120),
    generatedAt: report.generatedAt,
    durationMs: Number(report.durationMs) || 0,
    scannedFiles: Number(report.scannedFiles) || 0,
    skippedFiles: Number(report.skippedFiles) || 0,
    totalBytes: Number(report.totalBytes) || 0,
    stoppedReason: report.stoppedReason || null,
    severitySummary: report.severitySummary || {},
    astAnalysis: report.astAnalysis ? {
      available: report.astAnalysis.available === true,
      scannedFiles: Math.max(0, Number(report.astAnalysis.scannedFiles) || 0),
      parseFailures: Math.max(0, Number(report.astAnalysis.parseFailures) || 0)
    } : {available: false, scannedFiles: 0, parseFailures: 0},
    dependencyInventory: report.dependencyInventory ? {
      enabled: report.dependencyInventory.enabled === true,
      manifestsScanned: Math.max(0, Number(report.dependencyInventory.manifestsScanned) || 0),
      managers: Array.isArray(report.dependencyInventory.managers) ? report.dependencyInventory.managers.slice(0, 20).map((value) => String(value).slice(0, 40)) : [],
      packageCount: Math.max(0, Number(report.dependencyInventory.packageCount) || 0),
      truncated: report.dependencyInventory.truncated === true,
      packages: Array.isArray(report.dependencyInventory.packages) ? report.dependencyInventory.packages.slice(0, 10000).map((pkg) => ({
        name: String(pkg.name || '').slice(0, 160),
        version: String(pkg.version || '').slice(0, 120),
        relationship: String(pkg.relationship || '').slice(0, 40),
        manifest: String(pkg.manifest || '').slice(0, 160)
      })) : []
    } : {enabled: false, manifestsScanned: 0, managers: [], packageCount: 0, truncated: false, packages: []},
    findings: report.findings.map((item) => ({
      id: String(item.id || ''),
      analyzer: String(item.analyzer || ''),
      severity: String(item.severity || ''),
      confidence: String(item.confidence || ''),
      title: String(item.title || ''),
      description: String(item.description || ''),
      recommendation: String(item.recommendation || ''),
      file: String(item.file || ''),
      line: Number(item.line) || 0,
      evidence: item.evidenceHidden ? null : String(item.evidence || ''),
      evidenceHidden: item.evidenceHidden !== false,
      reference: String(item.reference || '')
    })),
    warnings: Array.isArray(report.warnings) ? report.warnings.slice(0, 100) : [],
    execution: {localOnly: true, projectCodeExecuted: false, networkAccessUsed: false, filesModified: false}
  };
  await fs.writeFile(result.filePath, JSON.stringify(safeReport, null, 2), {encoding: 'utf8', flag: 'wx'});
  return {ok: true};
});


handleTrustedIpc('cyber:export-sbom', async () => {
  try {
    const report = lastScanReport;
    const inventory = report && report.dependencyInventory;
    if (!report || report.ok !== true || !inventory || inventory.enabled !== true ||
        !Array.isArray(inventory.packages) || inventory.packages.length === 0) {
      return {ok: false, error: 'dependency-inventory-required'};
    }
    const bom = Sbom.createCycloneDxSbom(report, {
      projectName: selectedProjectRoot ? path.basename(selectedProjectRoot) : report.project
    });
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'تصدير قائمة مكونات البرمجيات',
      defaultPath: 'midad-sbom.cdx.json',
      filters: [{name: 'CycloneDX JSON SBOM', extensions: ['json']}]
    });
    if (result.canceled || !result.filePath) return {canceled: true};
    await fs.writeFile(result.filePath, JSON.stringify(bom, null, 2), {encoding: 'utf8', flag: 'wx'});
    return {ok: true, componentCount: bom.components.length, specVersion: bom.specVersion};
  } catch (_) {
    return {ok: false, error: 'sbom-export-failed'};
  }
});

app.whenReady().then(async () => {
  try {
    const userDataPath = app.getPath('userData');
    universalSessions = await new SessionManager(userDataPath).initialize();
    universalSources = await new SourceManager(userDataPath).initialize();
    universalEngine = new UniversalChatEngine({
      sessions: universalSessions,
      sources: universalSources
    });
  } catch (error) {
    console.error('Universal Chat initialization failed:', error);
    dialog.showErrorBox('تعذر تشغيل المحادثة', 'تعذر تحميل بيانات الجلسات والمصادر المحلية.');
    app.quit();
    return;
  }
  session.defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) => callback(false));
  // Deny Chromium network requests entirely. The assistant runs on the built-in local engine only.
  session.defaultSession.webRequest.onBeforeRequest(
    {urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*']},
    (_details, callback) => callback({cancel: true})
  );
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => {
  assistantConversation = [];
  assistantConversationRevision += 1;
  if (process.platform !== 'darwin') app.quit();
});
