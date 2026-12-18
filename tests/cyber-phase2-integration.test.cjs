'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('local assistant and tool catalogue are wired only through trusted local IPC', () => {
  const main = read('desktop/main.cjs');
  const preload = read('desktop/preload.cjs');
  const renderer = read('desktop/cyber/renderer/app.js');
  const html = read('desktop/cyber/renderer/index.html');
  const engine = read('desktop/cyber/core/native-engine/assistant-engine.cjs');
  const registry = read('desktop/cyber/core/tool-registry.cjs');
  const assistantContext = read('desktop/cyber/core/assistant-context.cjs');
  assert.ok(main.includes('isTrustedRenderer'));
  assert.ok(main.includes('webRequest.onBeforeRequest'));
  assert.ok(main.includes('cyber:ask-engine'));
  assert.ok(main.includes('cyber:engine-status'));
  assert.ok(main.includes('cyber:search-tools'));
  assert.ok(preload.includes('askEngine'));
  assert.ok(preload.includes('getEngineStatus'));
  assert.ok(preload.includes('searchTools'));
  assert.ok(renderer.includes('api.askEngine'));
  assert.ok(renderer.includes('api.searchTools'));
  assert.ok(renderer.includes('result.evidence'));
  assert.ok(renderer.includes('matchedToolRecords'));
  assert.ok(main.includes('contextObject.toolCatalogue.records.map'));
  assert.ok(html.includes('id="tools-page"'));
  assert.ok(html.includes('id="assistant-page"'));
  assert.ok(html.includes('id="engine-status"'));
  assert.ok(html.includes('connect-src \'none\''));
  // سياسة المحرك الثابتة: لا اتصال خارجي ولا اختراع مراجع (تُعرَّف في مولّد الإجابة)
  const generator = read('desktop/cyber/core/native-engine/answer-generator.cjs');
  assert.ok(generator.includes('لا تتصل بعناوين أو خدمات خارجية'));
  assert.ok(generator.includes('لا تخترع روابط أو مراجع'));
  assert.ok(engine.includes('RUNTIME_POLICY'));
  assert.ok(engine.includes('localOnly: true'));
  assert.ok(registry.includes('executionEnabled:false'));
  assert.ok(assistantContext.includes('buildAssistantContext'));
  assert.ok(assistantContext.includes('expanded-lexical-and-intent-rules'));
  assert.ok(assistantContext.includes('resolveConcepts'));
  assert.ok(registry.includes('const INTENTS = Object.freeze'));
  assert.ok(registry.includes('TOKEN_SYNONYMS'));
  assert.ok(main.includes('AssistantContext.buildAssistantContext(question, {toolLimit: 5, conceptLimit: 6}'));
  assert.ok(!renderer.includes('fetch('));
  assert.ok(!renderer.includes('child_process'));
});

test('no external model runtime references remain anywhere in the desktop app', () => {
  const files = [
    'desktop/main.cjs', 'desktop/preload.cjs',
    'desktop/cyber/renderer/app.js', 'desktop/cyber/renderer/index.html'
  ];
  for (const file of files) {
    const source = read(file);
    assert.doesNotMatch(source, /127\.0\.0\.1:11434/, file);
    assert.doesNotMatch(source, /\/api\/chat|\/api\/tags/, file);
    assert.doesNotMatch(source, /list-local-models|ask-local-model/, file);
    assert.doesNotMatch(source, /listLocalModels|askLocalModel/, file);
    assert.doesNotMatch(source, /local-ai\.cjs/, file);
  }
  // النموذج القديم محذوف بالكامل (الإشارات التوثيقية إلى Ollama في النصوص مسموحة، أما الوظيفية فمحظورة)
  assert.equal(fs.existsSync(path.join(root, 'desktop/cyber/core/local-ai.cjs')), false);
  assert.equal(fs.existsSync(path.join(root, 'tests/local-ai.test.cjs')), false);
});

test('tool registry marks every entry as non-executable and distinguishes unreviewed records', () => {
  const registry = require('../desktop/cyber/core/tool-registry.cjs');
  assert.ok(registry.TOOLS.length >= 200);
  assert.ok(registry.TOOLS.every((tool) => tool.executionEnabled === false));
  // عند اكتمال التوثيق (802/802) لا يبقى شيء مفهرس — التمييز يُفحص لكل ما تبقى مفهرساً إن وُجد
  assert.ok(registry.TOOLS.filter((tool) => tool.knowledgeStatus === 'catalogued-needs-review').every((tool) => tool.reviewStatus === 'catalogued'));
  assert.ok(registry.TOOLS.some((tool) => tool.knowledgeStatus === 'reviewed-summary'));
});
