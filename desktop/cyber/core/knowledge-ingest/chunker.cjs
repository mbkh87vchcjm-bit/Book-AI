'use strict';

/*
 * مقطِّع المراجع — يقسم نص كل صفحة إلى مقاطع قابلة للاستشهاد، وكل مقطع يحمل
 * إسناده الكامل: (اسم الوثيقة، الإصدار، التصنيف، الصيغة، رقم الصفحة، العنوان،
 * موضع النص داخل الصفحة، رقم المقطع). لا يدخل مقطع بلا إسناد.
 */

const MAX_CHUNK_CHARS = 900;
const MIN_CHUNK_CHARS = 40;

/* استخراج الفقرات مع مواضعها داخل نص الصفحة */
function paragraphsOf(text) {
  const paragraphs = [];
  const regex = /\S(?:[\s\S]*?\S)?/g;
  let match;
  const spans = [];
  for (const block of String(text || '').split(/\n\s*\n/)) {
    spans.push(block);
  }
  // تقسيم مبسّط مع تتبّع الإزاحة
  let offset = 0;
  for (const block of String(text || '').split(/(\n\s*\n)/)) {
    if (!/\S/.test(block)) { offset += block.length; continue; }
    const clean = block.replace(/\s+/g, ' ').trim();
    const startInBlock = block.search(/\S/);
    paragraphs.push({text: clean, start: offset + startInBlock, end: offset + startInBlock + clean.length});
    offset += block.length;
  }
  void regex; void match; void spans;
  return paragraphs;
}

/* تجميع الفقرات في مقاطع (≤900 حرفاً) ثم تقسيم الطويل على حدود الجمل */
function chunkPages(pages, meta) {
  const chunks = [];
  const docName = meta.docName;
  const docSlug = String(meta.documentId || ('DOC-' + slug(docName))).replace(/^DOC-/, '');
  const documentId = 'DOC-' + docSlug;
  const docVersion = meta.docVersion || null;
  const category = meta.category || null;
  const format = meta.format || null;
  let globalIndex = 0;

  for (const page of pages) {
    const paragraphs = paragraphsOf(page.text);
    const groups = [];
    let current = null;
    for (const paragraph of paragraphs) {
      if (paragraph.text.length < 2) continue;
      if (current && current.text.length + paragraph.text.length + 1 <= MAX_CHUNK_CHARS) {
        current.text += ' ' + paragraph.text;
        current.end = paragraph.end;
        current.parts.push(paragraph.text);
      } else {
        if (current) groups.push(current);
        current = {text: paragraph.text, start: paragraph.start, end: paragraph.end, parts: [paragraph.text]};
      }
    }
    if (current) groups.push(current);

    for (const group of groups) {
      const pieces = splitLong(group, MAX_CHUNK_CHARS);
      for (const piece of pieces) {
        // القسم ذي العنوان يبقى حتى لو قصير نصه (العنوان نفسه محتوى قابل للاستشهاد)
        if (piece.text.length < MIN_CHUNK_CHARS && !page.title) continue;
        globalIndex += 1;
        const indexInPage = chunks.filter((c) => c.page === page.page).length + 1;
        const chunkId = documentId +
          (page.page ? '-P' + page.page : '') +
          '-C' + String(indexInPage).padStart(3, '0');
        chunks.push({
          id: 'ref:' + docSlug + ':' + (page.page ? 'p' + page.page + ':' : '') + 'c' + String(indexInPage).padStart(3, '0'),
          documentId,
          chunkId,
          docName,
          docVersion,
          category,
          format,
          page: page.page || null,
          title: page.title || null,
          position: {start: piece.start, end: piece.end},
          text: piece.text
        });
      }
    }
  }
  void globalIndex;
  return chunks;
}

function splitLong(group, maxChars) {
  if (group.text.length <= maxChars) return [{text: group.text, start: group.start, end: group.end}];
  const pieces = [];
  let piece = '';
  let pieceStart = group.start;
  let consumed = group.start;
  for (const sentence of group.text.split(/(?<=[.!?؟])\s+/)) {
    if (piece && piece.length + sentence.length > maxChars) {
      pieces.push({text: piece, start: pieceStart, end: consumed});
      piece = sentence;
      pieceStart = consumed + 1;
    } else {
      piece = piece ? piece + ' ' + sentence : sentence;
    }
    consumed += sentence.length + 1;
  }
  if (piece) pieces.push({text: piece, start: pieceStart, end: group.end});
  return pieces;
}

function slug(name) {
  return String(name || 'doc')
    .toLowerCase()
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '') || 'doc';
}

module.exports = {chunkPages, paragraphsOf, MAX_CHUNK_CHARS, MIN_CHUNK_CHARS, slug};
