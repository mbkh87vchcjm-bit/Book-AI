'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Markdown = require('../app/src/main/assets/web/markdown-render.js');

test('plain text is escaped and bold markup remains available', () => {
  const rendered = Markdown.renderMessageText('Hello **world** <script>alert(1)</script>');
  assert.match(rendered, /<strong>world<\/strong>/);
  assert.match(rendered, /&lt;script&gt;/);
  assert.doesNotMatch(rendered, /<script>/);
});

test('Markdown tables render as table elements and escape untrusted cells', () => {
  const rendered = Markdown.renderMessageText([
    'Glossary:',
    '',
    '| Term | Definition |',
    '| --- | --- |',
    '| TCP | Transmission Control Protocol |',
    '| HTML | <img src=x onerror=alert(1)> |'
  ].join('\n'));
  assert.match(rendered, /<div class="table-container"><table>/);
  assert.match(rendered, /<th>Term<\/th>/);
  assert.match(rendered, /<td>TCP<\/td>/);
  assert.match(rendered, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.doesNotMatch(rendered, /<img|onerror=/);
});

test('escaped pipe characters remain inside one Markdown table cell', () => {
  assert.deepEqual(Markdown.splitTableRow('| key | value with \\| separator |'),
    ['key', 'value with | separator']);
});
