'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const ConversationMemory = require('../conversation-memory.cjs');

const MAX_SESSIONS = 500;
const MAX_MESSAGES_PER_SESSION = 10000;
const MAX_MESSAGE_CHARS = 100000;
const MAX_CONTEXT_MESSAGES = 4;

function cleanText(value, maximum) {
  return String(value || '').replace(/\u0000/g, '').trim().slice(0, maximum);
}

function tokenize(value) {
  return cleanText(value, 4000).toLowerCase()
    .replace(/[^\p{L}\p{N}+#.]+/gu, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 1 || /^\d+$/.test(token));
}

function selectRelevantHistory(messages, question) {
  const valid = Array.isArray(messages) ? messages.filter((message) =>
    message && ['user', 'assistant'].includes(message.role) &&
    typeof message.content === 'string' && message.content.trim()
  ) : [];
  const queryTokens = new Set(tokenize(question));
  const pairs = [];
  for (let index = 0; index < valid.length; index += 1) {
    if (valid[index].role !== 'user') continue;
    const assistant = valid[index + 1] && valid[index + 1].role === 'assistant'
      ? valid[index + 1] : null;
    const pair = assistant ? [valid[index], assistant] : [valid[index]];
    const terms = new Set(tokenize(pair.map((item) => item.content).join(' ')));
    let overlap = 0;
    for (const token of queryTokens) if (terms.has(token)) overlap += 1;
    pairs.push({messages: pair, index, score: overlap + index / Math.max(1, valid.length) * 0.25});
  }
  if (!pairs.length) return [];

  const latest = pairs[pairs.length - 1];
  const selected = new Set([latest]);
  if (ConversationMemory.isFollowUp(question)) {
    for (let index = pairs.length - 1; index >= 0; index -= 1) {
      const pair = pairs[index];
      if (!ConversationMemory.isFollowUp(pair.messages[0].content)) {
        selected.add(pair);
        break;
      }
    }
  }
  const ranked = pairs.slice(0, -1).sort((a, b) => b.score - a.score || b.index - a.index);
  for (const pair of ranked) {
    if (selected.size >= Math.floor(MAX_CONTEXT_MESSAGES / 2)) break;
    if (pair.score > 0) selected.add(pair);
  }
  return pairs.filter((pair) => selected.has(pair))
    .flatMap((pair) => pair.messages)
    .slice(-MAX_CONTEXT_MESSAGES)
    .map((message) => ({
      id: message.id,
      role: message.role,
      content: cleanText(message.content, 1000)
    }))
    .filter((message) => message.content);
}

class SessionManager {
  constructor(userDataPath) {
    this.root = path.join(userDataPath, 'universal-chat');
    this.filePath = path.join(this.root, 'sessions.json');
    this.sessions = null;
    this.writeQueue = Promise.resolve();
  }

  async initialize() {
    await fs.mkdir(this.root, {recursive: true});
    try {
      const parsed = JSON.parse(await fs.readFile(this.filePath, 'utf8'));
      this.sessions = Array.isArray(parsed.sessions)
        ? parsed.sessions.filter((session) => this.isValidSession(session)).slice(0, MAX_SESSIONS)
        : [];
    } catch (error) {
      if (error.code === 'ENOENT') this.sessions = [];
      else throw error;
    }
    return this;
  }

  isValidSession(session) {
    return Boolean(session && typeof session.id === 'string' &&
      typeof session.title === 'string' && Array.isArray(session.messages) &&
      Array.isArray(session.attachmentIds) &&
      typeof session.createdAt === 'string' && typeof session.updatedAt === 'string');
  }

  ensureInitialized() {
    if (!this.sessions) throw new Error('SESSION_MANAGER_NOT_INITIALIZED');
  }

  async persist() {
    this.ensureInitialized();
    const write = async () => {
      const snapshot = JSON.stringify({version: 1, sessions: this.sessions});
      const temporary = this.filePath + '.' + crypto.randomUUID() + '.tmp';
      await fs.writeFile(temporary, snapshot, {encoding: 'utf8', mode: 0o600});
      await fs.rename(temporary, this.filePath);
    };
    this.writeQueue = this.writeQueue.then(write, write);
    await this.writeQueue;
  }

  list() {
    this.ensureInitialized();
    return this.search('');
  }

  search(query) {
    this.ensureInitialized();
    const term = cleanText(query, 200).toLocaleLowerCase();
    return this.sessions.filter((session) => {
      if (!term) return true;
      return session.title.toLocaleLowerCase().includes(term) ||
        session.messages.some((message) => String(message.content || '').toLocaleLowerCase().includes(term));
    }).slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map((session) => ({
        id: session.id,
        title: session.title,
        createdAt: session.createdAt,
        updatedAt: session.updatedAt,
        messageCount: session.messages.length,
        attachmentCount: session.attachmentIds.length
      }));
  }

  get(sessionId) {
    this.ensureInitialized();
    const session = this.sessions.find((item) => item.id === sessionId);
    return session ? JSON.parse(JSON.stringify(session)) : null;
  }

  async create(title) {
    this.ensureInitialized();
    if (this.sessions.length >= MAX_SESSIONS) return {ok: false, error: 'session-limit-reached'};
    const now = new Date().toISOString();
    const session = {
      id: crypto.randomUUID(),
      title: cleanText(title || 'جلسة جديدة', 80) || 'جلسة جديدة',
      createdAt: now,
      updatedAt: now,
      messages: [],
      attachmentIds: [],
      memory: {lastSelectedAt: null, contextMessageIds: []}
    };
    this.sessions.push(session);
    await this.persist();
    return {ok: true, session: JSON.parse(JSON.stringify(session))};
  }

  async rename(sessionId, title) {
    this.ensureInitialized();
    const session = this.sessions.find((item) => item.id === sessionId);
    const clean = cleanText(title, 80);
    if (!session) return {ok: false, error: 'session-not-found'};
    if (!clean) return {ok: false, error: 'invalid-title'};
    session.title = clean;
    session.updatedAt = new Date().toISOString();
    await this.persist();
    return {ok: true, session: this.get(sessionId)};
  }

  async remove(sessionId) {
    this.ensureInitialized();
    const index = this.sessions.findIndex((item) => item.id === sessionId);
    if (index < 0) return {ok: false, error: 'session-not-found'};
    this.sessions.splice(index, 1);
    await this.persist();
    return {ok: true};
  }

  async selectHistory(sessionId, question) {
    const session = this.get(sessionId);
    if (!session) return {ok: false, error: 'session-not-found'};
    const history = selectRelevantHistory(session.messages, question);
    session.memory = {
      lastSelectedAt: new Date().toISOString(),
      contextMessageIds: history.map((message) => message.id).filter(Boolean)
    };
    const stored = this.sessions.find((item) => item.id === sessionId);
    stored.memory = session.memory;
    await this.persist();
    return {ok: true, history, session};
  }

  async appendTurn(sessionId, question, answer, result) {
    this.ensureInitialized();
    const session = this.sessions.find((item) => item.id === sessionId);
    if (!session) return {ok: false, error: 'session-not-found'};
    if (session.messages.length + 2 > MAX_MESSAGES_PER_SESSION) {
      return {ok: false, error: 'message-limit-reached'};
    }
    const userMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: cleanText(question, MAX_MESSAGE_CHARS),
      createdAt: new Date().toISOString(),
      attachmentIds: session.attachmentIds.slice()
    };
    const assistantMessage = {
      id: crypto.randomUUID(),
      role: 'assistant',
      content: cleanText(answer, MAX_MESSAGE_CHARS),
      createdAt: new Date().toISOString(),
      intent: result && result.intent || null,
      evidence: result && result.evidence || {},
      rating: null,
      sourceIds: result && Array.isArray(result.sourceIds) ? result.sourceIds : []
    };
    session.messages.push(userMessage, assistantMessage);
    if (session.messages.length === 2 && session.title === 'جلسة جديدة') {
      session.title = cleanText(question, 80) || session.title;
    }
    session.updatedAt = assistantMessage.createdAt;
    await this.persist();
    return {ok: true, userMessage, assistantMessage};
  }

  async rateMessage(sessionId, messageId, rating) {
    this.ensureInitialized();
    if (rating !== null && !['helpful', 'unhelpful'].includes(rating)) {
      return {ok: false, error: 'invalid-rating'};
    }
    const session = this.sessions.find((item) => item.id === sessionId);
    if (!session) return {ok: false, error: 'session-not-found'};
    const message = session.messages.find((item) => item.id === messageId && item.role === 'assistant');
    if (!message) return {ok: false, error: 'message-not-found'};
    message.rating = rating;
    session.updatedAt = new Date().toISOString();
    await this.persist();
    return {ok: true, rating};
  }

  async addAttachmentIds(sessionId, attachmentIds) {
    this.ensureInitialized();
    const session = this.sessions.find((item) => item.id === sessionId);
    if (!session) return {ok: false, error: 'session-not-found'};
    for (const id of attachmentIds) {
      if (!session.attachmentIds.includes(id)) session.attachmentIds.push(id);
    }
    session.updatedAt = new Date().toISOString();
    await this.persist();
    return {ok: true, session: this.get(sessionId)};
  }

  async removeAttachmentId(sessionId, attachmentId) {
    this.ensureInitialized();
    const session = this.sessions.find((item) => item.id === sessionId);
    if (!session) return {ok: false, error: 'session-not-found'};
    session.attachmentIds = session.attachmentIds.filter((id) => id !== attachmentId);
    session.updatedAt = new Date().toISOString();
    await this.persist();
    return {ok: true};
  }

  async migrateLegacy(legacySessions) {
    this.ensureInitialized();
    if (this.sessions.length || !Array.isArray(legacySessions)) return {ok: true, migrated: 0};
    let migrated = 0;
    for (const legacy of legacySessions.slice(0, MAX_SESSIONS)) {
      if (!legacy || !Array.isArray(legacy.messages)) continue;
      const now = new Date().toISOString();
      const session = {
        id: crypto.randomUUID(),
        title: cleanText(legacy.title || 'جلسة مستعادة', 80),
        createdAt: String(legacy.createdAt || now),
        updatedAt: String(legacy.updatedAt || now),
        messages: legacy.messages.slice(0, MAX_MESSAGES_PER_SESSION).map((message) => ({
          id: crypto.randomUUID(),
          role: message.role === 'user' ? 'user' : 'assistant',
          content: cleanText(message.content || message.answer || '', MAX_MESSAGE_CHARS),
          createdAt: String(message.createdAt || now),
          intent: message.intent || null,
          evidence: message.evidence || {},
          rating: null,
          attachmentIds: []
        })).filter((message) => message.content),
        attachmentIds: [],
        memory: {lastSelectedAt: null, contextMessageIds: []}
      };
      if (session.messages.length) {
        this.sessions.push(session);
        migrated += 1;
      }
    }
    if (migrated) await this.persist();
    return {ok: true, migrated};
  }
}

module.exports = {
  SessionManager,
  selectRelevantHistory,
  MAX_SESSIONS,
  MAX_MESSAGES_PER_SESSION,
  MAX_CONTEXT_MESSAGES
};
