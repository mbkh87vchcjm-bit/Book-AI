'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('Universal Chat UI is present in the Electron renderer', () => {
  const html = read('desktop/cyber/renderer/index.html');
  const renderer = read('desktop/cyber/renderer/app.js');
  const styles = read('desktop/cyber/renderer/styles.css');

  assert.ok(html.includes('id="nav-chat"'));
  assert.ok(html.includes('id="chat-page"'));
  assert.ok(html.includes('id="chat-new-session"'));
  assert.ok(html.includes('id="chat-messages"'));
  assert.ok(html.includes('id="chat-input"'));
  assert.ok(html.includes('id="chat-attach"'));
  assert.ok(html.includes('id="chat-add-source"'));
  assert.ok(html.includes('id="chat-send"'));
  assert.ok(html.includes('dir="auto"'));
  assert.ok(renderer.includes("const CHAT_STORE_KEY = 'midad.universal-chat.sessions.v1'"));
  assert.ok(renderer.includes('function createChatSession'));
  assert.ok(renderer.includes('function sendChatMessage'));
  assert.ok(renderer.includes('api.sendChatMessage'));
  assert.ok(renderer.includes('api.chooseChatAttachments'));
  assert.ok(renderer.includes('api.addChatSourceFolder'));
  assert.ok(renderer.includes('api.openChatSource'));
  assert.ok(renderer.includes('renderChatSources'));
  assert.ok(renderer.includes("bubble.dir = 'auto'"));
  assert.ok(renderer.includes("answer.dir = 'auto'"));
  assert.ok(renderer.includes('copyChatText'));
  assert.ok(renderer.includes('setChatRating'));
  assert.ok(styles.includes('.universal-chat-layout'));
  assert.ok(styles.includes('.chat-code-block'));
  assert.ok(styles.includes('@media(max-width:680px)'));
});

test('Universal Chat keeps source attachment and source manager boundaries explicit', () => {
  const renderer = read('desktop/cyber/renderer/app.js');
  assert.ok(renderer.includes('لا توجد أدلة مرجعية ظاهرة لهذه الإجابة'));
  assert.ok(renderer.includes('api.addChatSourceFolder'));
  assert.ok(renderer.includes('تمت معالجة الملفات وإضافتها إلى فهرس هذه الجلسة'));
  assert.ok(!renderer.includes('mock-answer'));
  assert.ok(!renderer.includes('demo-answer'));
});

test('Universal Chat UI does not expose Node or replace existing Electron protections', () => {
  const html = read('desktop/cyber/renderer/index.html');
  const preload = read('desktop/preload.cjs');
  const main = read('desktop/main.cjs');
  assert.ok(html.includes("connect-src 'none'"));
  assert.ok(preload.includes('contextBridge'));
  assert.ok(!preload.includes('ipcRenderer:'));
  assert.ok(main.includes('contextIsolation: true'));
  assert.ok(main.includes('nodeIntegration: false'));
});
