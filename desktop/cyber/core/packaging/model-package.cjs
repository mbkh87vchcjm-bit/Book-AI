'use strict';

/*
 * تصدير/استيراد حزمة النموذج (P5 — «تصدير النموذج المدرب واستعادته»):
 * ملف واحد ‎.midadpkg‎ (tar.gz بمُرمِّز Node المدمج zlib فقط) يحوي artifacts
 * النماذج + manifest + وثائق التراخيص، مع بصمة sha256 لكل ملف.
 *
 * الضمانات:
 *  - الاستيراد يتحقق من كل بصمة قبل أي كتابة (تلف الحزمة ← لا نصف يُكتب).
 *  - مسارات مؤمَّنة: لا '..' ولا مسارات مطلقة داخل الأرشيف.
 *  - بلا اعتماد خارجي: tar/gzip مُطبَّقان هنا (لا مكتبة ضميمة).
 *  - الافتراضي يستثني snapshots سجل النماذج (حالة رجوع محلية) وملفات
 *    GGUF الكبيرة (‎--with-llm‎ لإضافتها — تُحمَّل من fetch-llm-model أصلاً).
 */

const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');

const FORMAT = 'midad-model-package';
const FORMAT_VERSION = 1;
const BLOCK = 512;

function defaultModelsDir() {
  return path.resolve(__dirname, '..', '..', '..', '..', 'models');
}

/* ————— tar بسيط (كتابة وقراءة) ————— */

function tarHeader(name, size, mtime) {
  const header = Buffer.alloc(BLOCK);
  const write = (offset, length, value) => header.write(String(value), offset, length, 'utf8');
  write(0, 100, name);                 // name
  write(100, 8, '0000644');            // mode
  write(108, 8, '0000000');            // uid
  write(116, 8, '0000000');            // gid
  write(124, 12, size.toString(8).padStart(11, '0'));  // size
  write(136, 12, Math.floor(mtime).toString(8).padStart(11, '0')); // mtime
  header.write('        ', 148, 8, 'utf8');            // chksum مؤقتاً مسافات
  header.write('0', 156, 1, 'utf8');                   // typeflag: ملف عادي
  header.write('ustar\0', 257, 6, 'utf8');             // magic
  header.write('00', 263, 2, 'utf8');                  // version
  // checksum: مجموع البايتات والـchksum مسافات
  let sum = 0;
  for (const byte of header) sum += byte;
  header.write(sum.toString(8).padStart(6, '0') + '\0 ', 148, 8, 'utf8');
  return header;
}

function writeTar(entries) {
  const chunks = [];
  for (const entry of entries) {
    const data = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(String(entry.data), 'utf8');
    chunks.push(tarHeader(entry.name, data.length, entry.mtime || Date.now() / 1000));
    chunks.push(data);
    const padding = (BLOCK - (data.length % BLOCK)) % BLOCK;
    if (padding) chunks.push(Buffer.alloc(padding));
  }
  chunks.push(Buffer.alloc(BLOCK * 2)); // نهاية الأرشيف
  return Buffer.concat(chunks);
}

function readTar(buffer) {
  const entries = [];
  let offset = 0;
  while (offset + BLOCK <= buffer.length) {
    const header = buffer.subarray(offset, offset + BLOCK);
    if (header.every((byte) => byte === 0)) break; // نهاية
    const rawName = header.subarray(0, 100).toString('utf8').replace(/\0.*$/, '');
    const size = parseInt(header.subarray(124, 136).toString('utf8').replace(/\0.*$/, '').trim(), 8) || 0;
    // التحقق من checksum (سلامة الأرشيف)
    const stored = parseInt(header.subarray(148, 156).toString('utf8').replace(/\0.*$/, '').trim(), 8);
    const verify = Buffer.from(header);
    verify.write('        ', 148, 8, 'utf8');
    let sum = 0;
    for (const byte of verify) sum += byte;
    if (sum !== stored) throw new Error('رأس tar تالف: ' + rawName);
    const data = buffer.subarray(offset + BLOCK, offset + BLOCK + size);
    entries.push({name: rawName, data: Buffer.from(data)});
    offset += BLOCK + Math.ceil(size / BLOCK) * BLOCK;
  }
  return entries;
}

/* ————— الاختيار والبصمات ————— */

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

/** جرد ملفات الحزمة من مجلد النماذج (+ التراخيص). */
function collectFiles(modelsDir, options) {
  const settings = options || {};
  const files = [];
  const walk = (dir, prefix) => {
    for (const name of fs.readdirSync(dir).sort()) {
      const full = path.join(dir, name);
      const rel = prefix ? prefix + '/' + name : name;
      const stat = fs.statSync(full);
      if (stat.isDirectory()) {
        if (!settings.includeRegistry && /(^|\/)registry$/.test(rel)) continue; // snapshots رجوع محلية
        walk(full, rel);
        continue;
      }
      if (!settings.withLlm && /\.(gguf|bin)$/.test(name)) continue; // نماذج كبيرة تُجلب منفصلة
      files.push({name: rel, data: fs.readFileSync(full), bytes: stat.size});
    }
  };
  walk(modelsDir, 'models');
  // وثائق التراخيص ترافق كل حزمة (شرط التغليف)
  const licensesDir = path.resolve(__dirname, '..', '..', '..', '..', 'docs', 'model-licenses');
  if (fs.existsSync(licensesDir)) {
    const walkLicenses = (dir, prefix) => {
      for (const name of fs.readdirSync(dir).sort()) {
        const full = path.join(dir, name);
        const rel = prefix + '/' + name;
        if (fs.statSync(full).isDirectory()) { walkLicenses(full, rel); continue; }
        files.push({name: rel, data: fs.readFileSync(full), bytes: fs.statSync(full).size});
      }
    };
    walkLicenses(licensesDir, 'licenses');
  }
  return files;
}

/* ————— التصدير ————— */

/**
 * تصدير حزمة: يُرجع manifest ويكتب الملف إن مرّر out.
 * الخيارات: {modelsDir, out, withLlm, includeRegistry}
 */
function exportModels(options) {
  const settings = options || {};
  const modelsDir = settings.modelsDir || defaultModelsDir();
  const files = collectFiles(modelsDir, settings);
  if (!files.length) throw new Error('لا ملفات للتصدير في ' + modelsDir);

  let modelIds = {};
  try {
    modelIds = JSON.parse(fs.readFileSync(path.join(modelsDir, 'manifest.json'), 'utf8'));
  } catch (_) { /* بلا manifest قديم */ }

  const manifest = {
    format: FORMAT,
    formatVersion: FORMAT_VERSION,
    createdAt: new Date().toISOString(),
    modelIds: {modelId: modelIds.modelId || null, updatedAt: modelIds.updatedAt || null},
    withLlm: Boolean(settings.withLlm),
    files: files.map((file) => ({name: file.name, bytes: file.bytes, sha256: sha256(file.data)}))
  };
  const entries = [
    {name: 'package-manifest.json', data: JSON.stringify(manifest, null, 2)},
    ...files.map((file) => ({name: file.name, data: file.data}))
  ];
  const archive = zlib.gzipSync(writeTar(entries), {level: 6});
  if (settings.out) {
    fs.mkdirSync(path.dirname(path.resolve(settings.out)), {recursive: true});
    fs.writeFileSync(settings.out, archive);
  }
  return {manifest, bytes: archive.length, out: settings.out || null, fileCount: files.length};
}

/* ————— الاستيراد ————— */

/**
 * استيراد حزمة: تحقق كامل من البصمات قبل أي كتابة.
 * الخيارات: {in: file, buffer, modelsDir, force}
 * يُرجع: {manifest, written[], skipped[]}
 */
function importModels(options) {
  const settings = options || {};
  const modelsDir = settings.modelsDir || defaultModelsDir();
  const buffer = settings.buffer || fs.readFileSync(settings.in);
  const entries = readTar(zlib.gunzipSync(buffer));

  const manifestEntry = entries.find((entry) => entry.name === 'package-manifest.json');
  if (!manifestEntry) throw new Error('حزمة غير صالحة: لا package-manifest.json');
  const manifest = JSON.parse(manifestEntry.data.toString('utf8'));
  if (manifest.format !== FORMAT) throw new Error('صيغة حزمة غير معروفة: ' + manifest.format);

  // التحقق الكامل قبل أي كتابة (الضمانة: لا نصف يُكتب من حزمة تالفة)
  const byName = new Map(entries.map((entry) => [entry.name, entry]));
  for (const record of manifest.files) {
    const entry = byName.get(record.name);
    if (!entry) throw new Error('ملف مفقود في الحزمة: ' + record.name);
    if (sha256(entry.data) !== record.sha256) throw new Error('بصمة غير مطابقة: ' + record.name);
    if (record.name.includes('..') || path.isAbsolute(record.name)) throw new Error('مسار غير مؤمَّن: ' + record.name);
  }

  const written = [];
  const skipped = [];
  for (const record of manifest.files) {
    const target = path.join(modelsDir, record.name.replace(/^models\//, ''));
    if (fs.existsSync(target) && !settings.force) { skipped.push(record.name); continue; }
    fs.mkdirSync(path.dirname(target), {recursive: true});
    fs.writeFileSync(target, byName.get(record.name).data);
    written.push(record.name);
  }
  return {manifest, written, skipped, modelsDir};
}

/* ————— الواجهة التنفيذية ————— */

function main() {
  const args = process.argv.slice(2);
  const command = args[0];
  const argValue = (flag) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : null);
  try {
    if (command === 'export') {
      const result = exportModels({
        modelsDir: argValue('--models-dir') || defaultModelsDir(),
        out: argValue('--out'),
        withLlm: args.includes('--with-llm'),
        includeRegistry: args.includes('--with-registry')
      });
      console.log(JSON.stringify({ok: true, files: result.fileCount, bytes: result.bytes, out: result.out}, null, 2));
    } else if (command === 'import') {
      const result = importModels({
        in: argValue('--in'),
        modelsDir: argValue('--models-dir') || defaultModelsDir(),
        force: args.includes('--force')
      });
      console.log(JSON.stringify({ok: true, written: result.written.length, skipped: result.skipped.length}, null, 2));
    } else {
      console.error('الاستعمال: model-package.cjs export --out f.midadpkg [--with-llm] | import --in f.midadpkg [--force]');
      process.exitCode = 1;
    }
  } catch (error) {
    console.error('فشل: ' + error.message);
    process.exitCode = 1;
  }
}

if (require.main === module) main();

module.exports = {exportModels, importModels, writeTar, readTar, FORMAT, defaultModelsDir};
