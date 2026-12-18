'use strict';

const fs = require('node:fs');
const path = require('node:path');
const NativeEngine = require('../native-engine/assistant-engine.cjs');
const SemanticSearch = require('../native-engine/semantic-search.cjs');
const ConversationMemory = require('../conversation-memory.cjs');

const MAX_CACHED_ENGINES = 4;

function resolveModelsDir() {
  if (process.env.MIDAD_MODELS_DIR) return process.env.MIDAD_MODELS_DIR;
  if (typeof process.resourcesPath === 'string' && process.resourcesPath) {
    const bundled = path.join(process.resourcesPath, 'models');
    if (fs.existsSync(bundled)) return bundled;
  }
  return path.join(__dirname, '..', '..', '..', '..', 'models');
}

class UniversalChatEngine {
  constructor(options) {
    this.sessions = options.sessions;
    this.sources = options.sources;
    this.modelsDir = options.modelsDir || resolveModelsDir();
    this.engineCache = new Map();
    this.baseIndex = SemanticSearch.loadKnowledgeIndex(this.modelsDir) || {documents: []};
  }

  engineFor(session, attachmentDocuments) {
    const cacheKey = [
      session.id,
      this.sources.revision,
      session.attachmentIds.join(',')
    ].join(':');
    if (this.engineCache.has(cacheKey)) {
      const engine = this.engineCache.get(cacheKey);
      this.engineCache.delete(cacheKey);
      this.engineCache.set(cacheKey, engine);
      return engine;
    }

    const knowledgeIndex = {
      version: this.baseIndex.version || 1,
      builtAt: new Date().toISOString(),
      documents: (this.baseIndex.documents || [])
        .concat(this.sources.getGlobalDocuments(), attachmentDocuments)
    };
    const engine = NativeEngine.createAssistantEngine({
      modelsDir: this.modelsDir,
      knowledgeIndex
    });
    this.engineCache.set(cacheKey, engine);
    while (this.engineCache.size > MAX_CACHED_ENGINES) {
      this.engineCache.delete(this.engineCache.keys().next().value);
    }
    return engine;
  }

  invalidateSession(sessionId) {
    for (const key of this.engineCache.keys()) {
      if (key.startsWith(sessionId + ':')) this.engineCache.delete(key);
    }
  }

  invalidateSources() {
    this.engineCache.clear();
  }

  async ask(sessionId, question) {
    const cleanQuestion = String(question || '').trim();
    if (!cleanQuestion || cleanQuestion.length > 4000) return {ok: false, error: 'question-invalid'};
    const session = this.sessions.get(sessionId);
    if (!session) return {ok: false, error: 'session-not-found'};
    const selected = await this.sessions.selectHistory(sessionId, cleanQuestion);
    if (!selected.ok) return selected;
    const attachmentDocuments = await this.sources.getSessionDocuments(
      sessionId, session.attachmentIds
    );
    const engine = this.engineFor(session, attachmentDocuments);
    const documentQuestion = /(?:\b(?:file|document|reference|source|attachment|paper)\b|الملف|ملفات|مرفق|المرفق|المرجع|المراجع|المستند|الوثيقه|الوثيقة)/i
      .test(cleanQuestion);
    const priorAnswerUsesSources = (session.messages || []).slice(-2).some((message) => {
      if (message.role !== 'assistant') return false;
      if (Array.isArray(message.sourceIds) && message.sourceIds.length) return true;
      const topDocuments = message.evidence && message.evidence.retrieval &&
        message.evidence.retrieval.topDocuments;
      return Array.isArray(topDocuments) && topDocuments.some((document) =>
        document.metadata && (document.metadata.attachmentId || document.metadata.sourceId)
      );
    });
    const followUpOfSource = ConversationMemory.isFollowUp(cleanQuestion) && priorAnswerUsesSources;
    const isSourceQuestion = documentQuestion || followUpOfSource;
    const sourceLabels = isSourceQuestion
      ? Array.from(new Set(attachmentDocuments.flatMap((document) =>
        [document.docName, document.sectionTitle].filter(Boolean)
      ))).slice(0, 40)
      : [];
    const retrievalQuery = sourceLabels.length
      ? cleanQuestion + '\n' + sourceLabels.join(' ')
      : cleanQuestion;
    const result = await engine.ask({
      question: cleanQuestion,
      history: selected.history,
      retrievalQuery,
      sourceQuestion: isSourceQuestion
    });
    if (!result.ok) return result;

    const sourceIds = Array.from(new Set(
      (((result.evidence || {}).retrieval || {}).topDocuments || [])
        .map((document) => document.metadata && document.metadata.sourceId)
        .filter(Boolean)
    ));
    const stored = await this.sessions.appendTurn(sessionId, cleanQuestion, result.answer, {
      intent: result.intent,
      evidence: result.evidence,
      sourceIds
    });
    if (!stored.ok) return stored;
    return {
      ok: true,
      userMessage: stored.userMessage,
      assistantMessage: stored.assistantMessage,
      session: this.sessions.list().find((item) => item.id === sessionId),
      result
    };
  }
}

module.exports = {UniversalChatEngine, resolveModelsDir, MAX_CACHED_ENGINES};
