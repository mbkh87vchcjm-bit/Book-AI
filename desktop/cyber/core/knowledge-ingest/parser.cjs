'use strict';

/*
 * محلل مراجع الباحث — يستخرج النص من كل صيغة مدعومة إلى «صفحات» موحدة
 * تحمل (رقم الصفحة، العنوان، النص، موضع النص). الصيغ: txt، md، html، json، csv، pdf، docx.
 * المبدأ: كل نص يخرج من هنا يبقى قابلاً للردّ إلى مصدره الدقيق (وثيقة/صفحة/موضع).
 * OCR غير مضمّن في هذه المرحلة — يُعلَّم الملف الممسوح ضوئياً بـneedsOcr ليُعالج لاحقاً.
 */

const fs = require('node:fs');
const path = require('node:path');

const SUPPORTED = ['.txt', '.md', '.html', '.htm', '.json', '.csv', '.pdf', '.docx'];
const PLAIN_TEXT_FORMATS = [
  '.js', '.jsx', '.ts', '.tsx', '.c', '.cc', '.cpp', '.h', '.hpp',
  '.java', '.py', '.php', '.cs', '.go', '.rs', '.sql', '.sh', '.ps1',
  '.xml', '.yml', '.yaml', '.toml', '.ini'
];

function detectFormat(filePath) {
  return path.extname(filePath).toLowerCase();
}

/* ——— تقسيم النص إلى مقاطع حسب العناوين (md/html/docx) مع مسارات موضعية ——— */
function splitByHeadings(rawText, headingRegex) {
  // headingRegex: مجموعات (عنوان) — يُطبَّق سطراً سطراً مع حفظ المواقع
  const pages = [];
  let current = {title: null, start: 0, parts: []};
  let offset = 0;
  for (const line of String(rawText).split('\n')) {
    const match = line.match(headingRegex);
    if (match) {
      if (current.parts.join(' ').trim().length > 0 || current.title) {
        pages.push(finalizeSection(current, rawText));
      }
      current = {title: match[1].trim(), start: offset, parts: []};
    } else {
      current.parts.push(line);
    }
    offset += line.length + 1;
  }
  if (current.parts.join(' ').trim().length > 0 || current.title) {
    pages.push(finalizeSection(current, rawText));
  }
  return pages;
}

function finalizeSection(section, rawText) {
  const text = section.parts.join('\n').trim();
  // موضع النص داخل الملف الأصلي (أول وآخر محارف غير بيضاء)
  let start = section.start;
  while (start < rawText.length && /\s/.test(rawText[start])) start += 1;
  return {
    page: null,
    title: section.title || null,
    text: text.replace(/\s+/g, ' ').trim(),
    position: {start, end: start + text.length}
  };
}

/* ——— HTML: إزالة الوسوم مع اعتماد h1..h6 كعناوين ——— */
function parseHtml(raw) {
  const stripped = raw
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi, '\n# $2\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/[ \t]+/g, ' ');
  return splitByHeadings(stripped, /^#+\s*(.+)$/);
}

/* ——— JSON: مصفوفة كائنات {section/title، body/text/content} ——— */
function parseJson(raw) {
  const data = JSON.parse(raw);
  const items = Array.isArray(data) ? data : (Array.isArray(data.documents) ? data.documents : [data]);
  const pages = [];
  let offset = 0;
  for (const item of items) {
    if (typeof item === 'string') {
      pages.push({page: null, title: null, text: item.replace(/\s+/g, ' ').trim(), position: {start: offset, end: offset + item.length}});
      offset += item.length;
      continue;
    }
    const title = item.section || item.title || item.name || null;
    const text = item.body || item.text || item.content || item.description || '';
    pages.push({
      page: Number.isInteger(item.page) ? item.page : null,
      title: title ? String(title) : null,
      text: String(text).replace(/\s+/g, ' ').trim(),
      position: {start: offset, end: offset + String(text).length}
    });
    offset += String(text).length + 1;
  }
  return pages;
}

/* ——— CSV: صفوف بأعمدة section/title و body/text ——— */
function parseCsv(raw) {
  const lines = String(raw).split(/\r?\n/).filter((line) => line.trim());
  if (!lines.length) return [];
  const header = splitCsvLine(lines[0]).map((cell) => cell.trim().toLowerCase());
  const titleCol = header.findIndex((h) => ['section', 'title', 'name', 'العنوان'].includes(h));
  const textCol = header.findIndex((h) => ['body', 'text', 'content', 'description', 'النص'].includes(h));
  const pages = [];
  let offset = lines[0].length + 1;
  for (const line of lines.slice(1)) {
    const cells = splitCsvLine(line);
    const title = titleCol >= 0 ? cells[titleCol] : null;
    const text = textCol >= 0 ? cells[textCol] : cells.join(' ');
    pages.push({
      page: null,
      title: title ? String(title).trim() : null,
      text: String(text || '').replace(/\s+/g, ' ').trim(),
      position: {start: offset, end: offset + line.length}
    });
    offset += line.length + 1;
  }
  return pages;
}

function splitCsvLine(line) {
  const cells = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') { current += '"'; i += 1; }
      else inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      cells.push(current); current = '';
    } else current += ch;
  }
  cells.push(current);
  return cells;
}

/* ——— PDF: صفحة كل صفحة عبر pdf-parse (PDFParse) ——— */
async function parsePdf(buffer) {
  const {PDFParse} = require('pdf-parse');
  const parser = new PDFParse({data: buffer});
  try {
    const result = await parser.getText();
    const pages = (result.pages || []).map((page, index) => {
      const text = String(page.text || '').replace(/\s+/g, ' ').trim();
      return {page: index + 1, title: null, text, position: {start: 0, end: text.length}};
    });
    const needsOcr = pages.length > 0 && pages.every((page) => page.text.length < 10);
    return {pages, needsOcr};
  } finally {
    if (parser.destroy) await parser.destroy();
  }
}

/* ——— DOCX: عبر mammoth إلى HTML ثم مُقسِّم العناوين نفسه ——— */
async function parseDocx(buffer) {
  const mammoth = require('mammoth');
  const result = await mammoth.convertToHtml({
    buffer,
    // اعتماد أنماط العناوين القياسية وفق معرّف النمط حتى بدون styles.xml كاملة
    styleMap: [
      "p[style-id='Heading1'] => h1:fresh", "p[style-id='Heading2'] => h2:fresh",
      "p[style-id='Heading3'] => h3:fresh", "p[style-id='Heading4'] => h4:fresh",
      "p[style-name='Heading 1'] => h1:fresh", "p[style-name='Heading 2'] => h2:fresh",
      "p[style-name='Heading 3'] => h3:fresh", "p[style-name='Heading 4'] => h4:fresh"
    ]
  });
  return {pages: parseHtml(result.value), needsOcr: false};
}

/*
 * النقطة الرئيسية: parseFile(filePath) →
 * {format, pages:[{page,title,text,position}], needsOcr}
 */
async function parseFile(filePath, options) {
  const settings = options || {};
  const format = settings.format || detectFormat(filePath);
  if (!SUPPORTED.includes(format) && !PLAIN_TEXT_FORMATS.includes(format)) {
    const error = new Error('صيغة غير مدعومة: ' + format);
    error.code = 'UNSUPPORTED_FORMAT';
    throw error;
  }
  if (format === '.pdf') {
    const result = await parsePdf(fs.readFileSync(filePath));
    return {format, pages: result.pages, needsOcr: result.needsOcr};
  }
  if (format === '.docx') {
    const result = await parseDocx(fs.readFileSync(filePath));
    return {format, pages: result.pages, needsOcr: result.needsOcr};
  }
  const raw = (settings.buffer || fs.readFileSync(filePath)).toString('utf8');
  if (format === '.html' || format === '.htm') return {format, pages: parseHtml(raw), needsOcr: false};
  if (format === '.json') return {format, pages: parseJson(raw), needsOcr: false};
  if (format === '.csv') return {format, pages: parseCsv(raw), needsOcr: false};
  if (format === '.md') return {format, pages: splitByHeadings(raw, /^#{1,6}\s+(.+)$/), needsOcr: false};
  if (PLAIN_TEXT_FORMATS.includes(format)) {
    return {
      format,
      pages: [{page: null, title: null, text: raw, position: {start: 0, end: raw.length}}],
      needsOcr: false
    };
  }
  // النصوص والشفرة: قسم واحد مع موضع المصدر الأصلي
  const text = raw.replace(/\s+/g, ' ').trim();
  return {format, pages: [{page: null, title: null, text, position: {start: 0, end: text.length}}], needsOcr: false};
}

module.exports = {SUPPORTED, PLAIN_TEXT_FORMATS, detectFormat, parseFile, parseHtml, parseJson, parseCsv, splitByHeadings};
