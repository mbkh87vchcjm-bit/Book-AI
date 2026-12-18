'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const {SessionManager, selectRelevantHistory} = require('../desktop/cyber/core/universal-chat/session-manager.cjs');
const {SourceManager} = require('../desktop/cyber/core/universal-chat/source-manager.cjs');
const {UniversalChatEngine} = require('../desktop/cyber/core/universal-chat/universal-chat-engine.cjs');

async function temporaryDirectory(prefix) {
  return fs.mkdtemp(path.join(os.tmpdir(), prefix));
}

test('session manager persists full histories and selects relevant context from earlier turns', async () => {
  const root = await temporaryDirectory('midad-sessions-');
  const sessions = await new SessionManager(root).initialize();
  const created = await sessions.create('جلسة اختبار');
  assert.equal(created.ok, true);

  await sessions.appendTurn(created.session.id, 'What is DNS?', 'DNS maps names to addresses.', {});
  await sessions.appendTurn(created.session.id, 'Explain a firewall.', 'A firewall filters traffic.', {});
  await sessions.appendTurn(created.session.id, 'How does DNS resolve a name?', 'It queries resolvers and records.', {});

  const selected = await sessions.selectHistory(created.session.id, 'What about DNS records?');
  assert.equal(selected.ok, true);
  assert.ok(selected.history.length <= 4);
  assert.ok(selected.history.some((message) => /DNS maps names/.test(message.content)));
  assert.ok(selected.history.some((message) => /DNS resolve/.test(message.content)));

  const restored = await new SessionManager(root).initialize();
  const complete = restored.get(created.session.id);
  assert.equal(complete.messages.length, 6);
  assert.equal(complete.memory.contextMessageIds.length, 4);

  await fs.rm(root, {recursive: true, force: true});
});

test('session histories, ratings and attachments are isolated by session id', async () => {
  const root = await temporaryDirectory('midad-chat-isolation-');
  const sessions = await new SessionManager(root).initialize();
  const first = await sessions.create('First');
  const second = await sessions.create('Second');
  const saved = await sessions.appendTurn(first.session.id, 'Question about alpha', 'Answer about alpha', {});
  assert.equal((await sessions.rateMessage(first.session.id, saved.assistantMessage.id, 'helpful')).ok, true);

  assert.equal(sessions.get(second.session.id).messages.length, 0);
  assert.equal((await sessions.selectHistory(second.session.id, 'What about it?')).history.length, 0);
  assert.equal(sessions.get(first.session.id).messages[1].rating, 'helpful');

  await fs.rm(root, {recursive: true, force: true});
});

test('source manager indexes selected folders while excluding secret-like files and preserves originals', async () => {
  const root = await temporaryDirectory('midad-global-sources-');
  const sourceDir = path.join(root, 'chosen-reference');
  await fs.mkdir(sourceDir);
  await fs.writeFile(path.join(sourceDir, 'guide.md'),
    '# DNS guide\n\nDNS records map readable names to addresses and direct queries through resolvers.', 'utf8');
  await fs.writeFile(path.join(sourceDir, '.env'), 'TOKEN=secret-value', 'utf8');
  await fs.writeFile(path.join(sourceDir, 'credentials.json'), '{"password":"private"}', 'utf8');
  await fs.writeFile(path.join(sourceDir, 'module.js'),
    'function resolveDnsRecord(query) { return query; }', 'utf8');

  const sources = await new SourceManager(root).initialize();
  const result = await sources.addDirectory(sourceDir);
  assert.equal(result.ok, true);
  assert.ok(result.source.indexedChunks >= 2);
  const documents = sources.getGlobalDocuments();
  assert.ok(documents.every((document) => document.sourceId === result.source.id));
  assert.ok(documents.some((document) => /DNS records/.test(document.text)));
  assert.ok(documents.some((document) => document.relativePath === 'module.js'));
  assert.ok(documents.every((document) => !/secret-value|private/.test(document.text)));

  const removed = await sources.removeSource(result.source.id);
  assert.equal(removed.originalPreserved, true);
  assert.equal(sources.getGlobalDocuments().length, 0);
  assert.equal((await fs.stat(path.join(sourceDir, 'guide.md'))).isFile(), true);
  await fs.rm(root, {recursive: true, force: true});
});

test('session attachments are indexed separately from global sources and can be removed', async () => {
  const root = await temporaryDirectory('midad-attachments-');
  const sessionId = 'c0ffee00-0000-4000-8000-000000000001';
  const file = path.join(root, 'manual.md');
  await fs.writeFile(file,
    '# Session only\n\nNebulaQuartz procedures describe how to isolate this particular device and preserve its audit trail.', 'utf8');
  const sources = await new SourceManager(root).initialize();
  const result = await sources.addAttachments(sessionId, [file]);
  assert.equal(result.ok, true);
  assert.equal(result.attachments.length, 1);
  const documents = await sources.getSessionDocuments(sessionId, [result.attachments[0].id]);
  assert.ok(documents.length);
  assert.ok(documents.every((document) => document.attachmentId === result.attachments[0].id));
  assert.equal(sources.getGlobalDocuments().length, 0);
  assert.equal((await sources.removeAttachment(sessionId, result.attachments[0].id)).ok, true);
  assert.equal((await sources.getSessionDocuments(sessionId, [result.attachments[0].id])).length, 0);
  await fs.rm(root, {recursive: true, force: true});
});

test('Universal Chat retrieves from a session attachment and persists cited evidence', async () => {
  const root = await temporaryDirectory('midad-chat-engine-');
  const file = path.join(root, 'containment-guide.md');
  await fs.writeFile(file,
    '# Incident containment\n\nFor the QuartzHawk exercise, isolate the affected workstation from the network and preserve its event log before beginning further review.', 'utf8');
  const sessions = await new SessionManager(root).initialize();
  const sources = await new SourceManager(root).initialize();
  const session = await sessions.create('Incident review');
  const attachment = await sources.addAttachments(session.session.id, [file]);
  const attachmentIds = attachment.attachments.map((item) => item.id);
  await sessions.addAttachmentIds(session.session.id, attachmentIds);
  const engine = new UniversalChatEngine({sessions, sources});
  const response = await engine.ask(
    session.session.id,
    'What does the QuartzHawk reference recommend doing first?'
  );
  assert.equal(response.ok, true);
  const evidence = response.result.evidence.retrieval.topDocuments;
  assert.ok(evidence.some((document) => document.metadata && document.metadata.attachmentId));
  assert.match(response.result.answer, /QuartzHawk|containment|احتواء/i);
  assert.equal(sessions.get(session.session.id).messages.length, 2);

  await fs.rm(root, {recursive: true, force: true});
});

test('Universal Chat resolves an Arabic follow-up from the same session history', async () => {
  const root = await temporaryDirectory('midad-chat-follow-up-');
  const sessions = await new SessionManager(root).initialize();
  const sources = await new SourceManager(root).initialize();
  const session = await sessions.create('متابعة');
  const engine = new UniversalChatEngine({sessions, sources});

  const first = await engine.ask(session.session.id, 'ما هي أداة Semgrep؟');
  assert.equal(first.ok, true);
  const second = await engine.ask(session.session.id, 'وماذا عن مدخلاتها؟');
  assert.equal(second.ok, true);
  assert.equal(second.result.evidence.retrieval.usedConversationContext, true);
  const followup = await engine.ask(session.session.id, 'ما أبرز حدود استخدامها؟');
  assert.equal(followup.ok, true);
  assert.equal(followup.result.evidence.retrieval.usedConversationContext, true);
  assert.ok(followup.result.evidence.retrieval.topDocuments.some((document) => document.id === 'tool:semgrep'));
  assert.equal(sessions.get(session.session.id).messages.length, 6);

  await fs.rm(root, {recursive: true, force: true});
});

test('context selector stays bounded and does not invent context for an empty session', () => {
  assert.deepEqual(selectRelevantHistory([], 'follow-up'), []);
  const many = [];
  for (let index = 0; index < 20; index += 1) {
    many.push({role: 'user', content: 'Topic ' + index});
    many.push({role: 'assistant', content: 'Details for topic ' + index});
  }
  const history = selectRelevantHistory(many, 'Topic 3');
  assert.ok(history.length <= 4);
  assert.ok(history.some((message) => /Topic 3/.test(message.content)));
});
