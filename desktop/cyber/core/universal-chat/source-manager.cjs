'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const Parser = require('../knowledge-ingest/parser.cjs');
const {chunkPages, slug} = require('../knowledge-ingest/chunker.cjs');

const MAX_FILE_BYTES = 60 * 1024 * 1024;
const MAX_TOTAL_BYTES = 500 * 1024 * 1024;
const MAX_FILES_PER_SOURCE = 2500;
const MAX_FAILURES = 100;
const ALLOWED_EXTENSIONS = new Set([
  ...Parser.SUPPORTED, ...Parser.PLAIN_TEXT_FORMATS
]);
const EXCLUDED_DIRECTORIES = new Set([
  '.git', '.svn', '.hg', 'node_modules', 'vendor', 'dist', 'build',
  'coverage', '.venv', 'venv', 'target', 'bin', 'obj', 'windows',
  'program files', 'program files (x86)', 'system volume information',
  '$recycle.bin', '.ssh', 'appdata'
]);

function isSensitiveName(name) {
  const normalized = String(name || '').toLowerCase();
  return normalized.startsWith('.env') ||
    /(^|[._-])(secret|password|credential|private)([._-]|$)/i.test(normalized) ||
    /\.(pem|key|p12|pfx|kdbx|keystore)$/i.test(normalized) ||
    /^(id_rsa|id_ed25519|authorized_keys|known_hosts)$/i.test(normalized);
}

function inside(parent, candidate) {
  const relative = path.relative(parent, candidate);
  return relative === '' || (!relative.startsWith('..' + path.sep) && relative !== '..' && !path.isAbsolute(relative));
}

function safeDocumentName(filePath) {
  return path.basename(filePath).replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').slice(0, 180) || 'document';
}

function verifySignature(extension, buffer) {
  if (extension === '.pdf') return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  if (extension === '.docx') return buffer.subarray(0, 2).toString('ascii') === 'PK';
  if (buffer.includes(0)) return false;
  return true;
}

class SourceManager {
  constructor(userDataPath) {
    this.root = path.join(userDataPath, 'universal-chat');
    this.sourcesPath = path.join(this.root, 'global-sources.json');
    this.globalIndexPath = path.join(this.root, 'global-index.json');
    this.attachmentRoot = path.join(this.root, 'session-attachments');
    this.sources = null;
    this.globalDocuments = [];
    this.sessionDocuments = new Map();
    this.revision = 0;
    this.writeQueue = Promise.resolve();
  }

  async initialize() {
    await fs.mkdir(this.root, {recursive: true});
    await fs.mkdir(this.attachmentRoot, {recursive: true});
    try {
      const state = JSON.parse(await fs.readFile(this.sourcesPath, 'utf8'));
      this.sources = Array.isArray(state.sources) ? state.sources : [];
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      this.sources = [];
    }
    try {
      const index = JSON.parse(await fs.readFile(this.globalIndexPath, 'utf8'));
      this.globalDocuments = Array.isArray(index.documents) ? index.documents : [];
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      this.globalDocuments = [];
    }
    this.revision += 1;
    return this;
  }

  ensureInitialized() {
    if (!this.sources) throw new Error('SOURCE_MANAGER_NOT_INITIALIZED');
  }

  async atomicWrite(target, data) {
    await fs.mkdir(path.dirname(target), {recursive: true});
    const temporary = target + '.' + crypto.randomUUID() + '.tmp';
    await fs.writeFile(temporary, JSON.stringify(data), {encoding: 'utf8', mode: 0o600});
    await fs.rename(temporary, target);
  }

  async persistSources() {
    this.ensureInitialized();
    const snapshot = JSON.stringify({version: 1, sources: this.sources});
    const write = async () => {
      const temporary = this.sourcesPath + '.' + crypto.randomUUID() + '.tmp';
      await fs.writeFile(temporary, snapshot, {encoding: 'utf8', mode: 0o600});
      await fs.rename(temporary, this.sourcesPath);
    };
    this.writeQueue = this.writeQueue.then(write, write);
    await this.writeQueue;
  }

  listSources() {
    this.ensureInitialized();
    return this.sources.map((source) => ({
      id: source.id,
      name: source.name,
      type: 'global-folder',
      status: source.status,
      fileCount: Number(source.fileCount) || 0,
      indexedChunks: Number(source.indexedChunks) || 0,
      failures: Array.isArray(source.failures) ? source.failures.slice(0, MAX_FAILURES) : [],
      addedAt: source.addedAt,
      updatedAt: source.updatedAt
    }));
  }

  listSessionAttachments(sessionId) {
    const items = this.sessionDocuments.get(sessionId) || [];
    return items.map((item) => ({
      id: item.attachmentId,
      name: item.sourceName,
      size: item.size,
      status: item.status,
      chunks: item.chunks.length,
      error: item.error || null
    }));
  }

  async addDirectory(directoryPath) {
    this.ensureInitialized();
    let root;
    try {
      root = await fs.realpath(directoryPath);
      const stat = await fs.stat(root);
      if (!stat.isDirectory()) return {ok: false, error: 'not-a-directory'};
    } catch (_) {
      return {ok: false, error: 'source-directory-unavailable'};
    }
    if (path.parse(root).root.toLowerCase() === root.toLowerCase()) {
      return {ok: false, error: 'filesystem-root-not-allowed'};
    }
    const existing = this.sources.find((source) => source.path.toLowerCase() === root.toLowerCase());
    if (existing) return this.reindexSource(existing.id);

    const source = {
      id: crypto.randomUUID(),
      name: path.basename(root) || root,
      path: root,
      status: 'indexing',
      fileCount: 0,
      indexedChunks: 0,
      failures: [],
      addedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    this.sources.push(source);
    await this.persistSources();
    return this.reindexSource(source.id);
  }

  async collectFiles(root) {
    const output = [];
    const failures = [];
    const visitedDirectories = new Set();
    let totalBytes = 0;
    const walk = async (directory) => {
      if (output.length >= MAX_FILES_PER_SOURCE) return;
      let canonicalDirectory;
      try {
        canonicalDirectory = await fs.realpath(directory);
        const directoryStat = await fs.lstat(directory);
        if (directoryStat.isSymbolicLink() || !inside(root, canonicalDirectory)) {
          failures.push({file: path.relative(root, directory), error: 'directory-link-skipped'});
          return;
        }
      } catch (_) {
        failures.push({file: path.relative(root, directory), error: 'directory-unavailable'});
        return;
      }
      const directoryKey = canonicalDirectory.toLowerCase();
      if (visitedDirectories.has(directoryKey)) return;
      visitedDirectories.add(directoryKey);
      let entries;
      try {
        entries = await fs.readdir(directory, {withFileTypes: true});
      } catch (_) {
        failures.push({file: path.relative(root, directory), error: 'directory-unavailable'});
        return;
      }
      for (const entry of entries) {
        if (output.length >= MAX_FILES_PER_SOURCE) break;
        if (entry.name.startsWith('.') || EXCLUDED_DIRECTORIES.has(entry.name.toLowerCase()) ||
            isSensitiveName(entry.name)) continue;
        const absolute = path.join(directory, entry.name);
        if (entry.isSymbolicLink()) continue;
        if (entry.isDirectory()) {
          if (EXCLUDED_DIRECTORIES.has(entry.name.toLowerCase()) || isSensitiveName(entry.name)) continue;
          await walk(absolute);
          continue;
        }
        if (!entry.isFile() || !ALLOWED_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) continue;
        try {
          const stat = await fs.stat(absolute);
          if (stat.size > MAX_FILE_BYTES) {
            failures.push({file: path.relative(root, absolute), error: 'file-too-large'});
            continue;
          }
          if (totalBytes + stat.size > MAX_TOTAL_BYTES) {
            failures.push({file: path.relative(root, absolute), error: 'source-size-limit-reached'});
            return;
          }
          totalBytes += stat.size;
          output.push({path: absolute, relative: path.relative(root, absolute), size: stat.size});
        } catch (_) {
          failures.push({file: path.relative(root, absolute), error: 'file-unavailable'});
        }
      }
    };
    await walk(root);
    return {files: output, failures: failures.slice(0, MAX_FAILURES), totalBytes};
  }

  async ingestFile(filePath, options) {
    const settings = options || {};
    const extension = path.extname(filePath).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(extension)) throw new Error('unsupported-format');
    const buffer = settings.buffer || await fs.readFile(filePath);
    if (buffer.length > MAX_FILE_BYTES) throw new Error('file-too-large');
    if (!verifySignature(extension, buffer)) throw new Error('invalid-file-content');
    const parsed = await Parser.parseFile(filePath, {format: extension, buffer});
    if (!Array.isArray(parsed.pages) || !parsed.pages.some((page) => page.text && page.text.trim())) {
      throw new Error(parsed.needsOcr ? 'ocr-required' : 'no-readable-text');
    }
    const docName = safeDocumentName(filePath);
    const documentId = 'DOC-' + slug(settings.documentId || docName) + '-' +
      crypto.createHash('sha256').update(settings.documentId || filePath).digest('hex').slice(0, 12);
    const sourceLabel = settings.sourceLabel || docName;
    const chunks = chunkPages(parsed.pages, {
      docName: path.basename(docName, extension),
      documentId,
      category: settings.category || 'user-source',
      format: extension.slice(1)
    }).map((chunk) => ({
      id: chunk.id,
      documentId: chunk.documentId,
      chunkId: chunk.chunkId,
      docName: chunk.docName,
      docVersion: null,
      category: chunk.category,
      format: chunk.format,
      title: chunk.docName + (chunk.title ? ' — ' + chunk.title : ''),
      sectionTitle: chunk.title || null,
      source: sourceLabel,
      page: chunk.page,
      position: chunk.position,
      text: chunk.text
    }));
    return {format: extension.slice(1), pages: parsed.pages.length, needsOcr: parsed.needsOcr, chunks};
  }

  async reindexSource(sourceId) {
    this.ensureInitialized();
    const source = this.sources.find((item) => item.id === sourceId);
    if (!source) return {ok: false, error: 'source-not-found'};
    source.status = 'indexing';
    source.updatedAt = new Date().toISOString();
    await this.persistSources();

    let root;
    let collected;
    try {
      root = await fs.realpath(source.path);
      collected = await this.collectFiles(root);
    } catch (error) {
      source.status = 'failed';
      source.failures = [{file: '', error: error.message || 'source-directory-unavailable'}];
      source.updatedAt = new Date().toISOString();
      await this.persistSources();
      return {ok: false, error: 'source-directory-unavailable'};
    }
    const docs = [];
    const failures = collected.failures.slice();
    let indexedBytes = 0;
    for (const file of collected.files) {
      try {
        const canonical = await fs.realpath(file.path);
        if (!inside(root, canonical)) throw new Error('path-outside-source');
        const stat = await fs.stat(canonical);
        if (!stat.isFile() || stat.size > MAX_FILE_BYTES) throw new Error('file-too-large');
        if (indexedBytes + stat.size > MAX_TOTAL_BYTES) {
          failures.push({file: file.relative, error: 'source-size-limit-reached'});
          break;
        }
        const buffer = await fs.readFile(canonical);
        indexedBytes += buffer.length;
        const processed = await this.ingestFile(canonical, {
          buffer,
          documentId: source.id + '-' + file.relative,
          sourceLabel: path.join(source.name, file.relative)
        });
        docs.push(...processed.chunks.map((doc) => ({...doc, relativePath: file.relative})));
      } catch (error) {
        failures.push({file: file.relative, error: error.message || 'parse-failed'});
      }
    }
    this.globalDocuments = this.globalDocuments.filter((doc) => doc.sourceId !== source.id)
      .concat(docs.map((doc) => ({...doc, sourceId: source.id})));
    source.status = failures.length ? (docs.length ? 'indexed-with-warnings' : 'failed') : 'indexed';
    source.fileCount = collected.files.length;
    source.indexedChunks = docs.length;
    source.failures = failures.slice(0, MAX_FAILURES);
    source.updatedAt = new Date().toISOString();
    await this.atomicWrite(this.globalIndexPath, {version: 1, documents: this.globalDocuments});
    await this.persistSources();
    this.revision += 1;
    return {ok: true, source: this.listSources().find((item) => item.id === sourceId)};
  }

  async removeSource(sourceId) {
    this.ensureInitialized();
    const source = this.sources.find((item) => item.id === sourceId);
    if (!source) return {ok: false, error: 'source-not-found'};
    this.sources = this.sources.filter((item) => item.id !== sourceId);
    this.globalDocuments = this.globalDocuments.filter((doc) => doc.sourceId !== sourceId);
    await this.atomicWrite(this.globalIndexPath, {version: 1, documents: this.globalDocuments});
    await this.persistSources();
    this.revision += 1;
    return {ok: true, originalPreserved: true};
  }

  async addAttachments(sessionId, filePaths) {
    this.ensureInitialized();
    if (!/^[0-9a-f-]{36}$/i.test(sessionId)) return {ok: false, error: 'invalid-session-id'};
    const sessionDir = path.join(this.attachmentRoot, sessionId);
    await fs.mkdir(sessionDir, {recursive: true});
    const records = this.sessionDocuments.get(sessionId) || await this.loadSessionAttachments(sessionId);
    const failures = [];
    const added = [];
    for (const selectedPath of filePaths.slice(0, 10)) {
      try {
        const originalStat = await fs.lstat(selectedPath);
        if (!originalStat.isFile() || originalStat.isSymbolicLink()) throw new Error('not-a-regular-file');
        const canonical = await fs.realpath(selectedPath);
        const extension = path.extname(canonical).toLowerCase();
        if (!ALLOWED_EXTENSIONS.has(extension)) throw new Error('unsupported-format');
        if (originalStat.size > MAX_FILE_BYTES) throw new Error('file-too-large');
        const buffer = await fs.readFile(canonical);
        const attachmentId = crypto.randomUUID();
        const storedName = attachmentId + extension;
        const target = path.join(sessionDir, storedName);
        const processed = await this.ingestFile(canonical, {
          buffer,
          documentId: sessionId + '-' + attachmentId,
          sourceLabel: path.basename(canonical),
          category: 'session-attachment'
        });
        await fs.writeFile(target, buffer, {flag: 'wx', mode: 0o600});
        const record = {
          attachmentId,
          sourceName: safeDocumentName(canonical),
          storedName,
          size: buffer.length,
          format: processed.format,
          status: processed.needsOcr ? 'indexed-with-ocr-warning' : 'indexed',
          error: null,
          chunks: processed.chunks.map((doc) => ({...doc, attachmentId}))
        };
        records.push(record);
        added.push({id: attachmentId, name: record.sourceName, size: record.size, chunks: record.chunks.length, status: record.status});
      } catch (error) {
        failures.push({file: path.basename(selectedPath), error: error.message || 'attachment-processing-failed'});
      }
    }
    this.sessionDocuments.set(sessionId, records);
    await this.atomicWrite(path.join(sessionDir, 'attachments.json'), {version: 1, attachments: records});
    this.revision += 1;
    return {ok: true, attachments: added, failures};
  }

  async loadSessionAttachments(sessionId) {
    const file = path.join(this.attachmentRoot, sessionId, 'attachments.json');
    try {
      const data = JSON.parse(await fs.readFile(file, 'utf8'));
      const records = Array.isArray(data.attachments) ? data.attachments : [];
      this.sessionDocuments.set(sessionId, records);
      return records;
    } catch (error) {
      if (error.code === 'ENOENT') return [];
      throw error;
    }
  }

  async removeAttachment(sessionId, attachmentId) {
    if (!/^[0-9a-f-]{36}$/i.test(sessionId) || !/^[0-9a-f-]{36}$/i.test(attachmentId)) {
      return {ok: false, error: 'invalid-attachment-id'};
    }
    const records = this.sessionDocuments.get(sessionId) || await this.loadSessionAttachments(sessionId);
    const record = records.find((item) => item.attachmentId === attachmentId);
    if (!record) return {ok: false, error: 'attachment-not-found'};
    const target = path.join(this.attachmentRoot, sessionId, record.storedName);
    await fs.unlink(target).catch((error) => {
      if (error.code !== 'ENOENT') throw error;
    });
    const next = records.filter((item) => item.attachmentId !== attachmentId);
    this.sessionDocuments.set(sessionId, next);
    await this.atomicWrite(path.join(this.attachmentRoot, sessionId, 'attachments.json'), {version: 1, attachments: next});
    this.revision += 1;
    return {ok: true};
  }

  async removeSessionAttachments(sessionId) {
    if (!/^[0-9a-f-]{36}$/i.test(sessionId)) return {ok: false, error: 'invalid-session-id'};
    const sessionDir = path.resolve(this.attachmentRoot, sessionId);
    if (!inside(this.attachmentRoot, sessionDir)) return {ok: false, error: 'invalid-session-path'};
    await fs.rm(sessionDir, {recursive: true, force: true});
    this.sessionDocuments.delete(sessionId);
    this.revision += 1;
    return {ok: true};
  }

  async getSessionDocuments(sessionId, attachmentIds) {
    const records = this.sessionDocuments.get(sessionId) || await this.loadSessionAttachments(sessionId);
    const allowed = new Set(attachmentIds || []);
    return records.filter((record) => allowed.has(record.attachmentId))
      .flatMap((record) => record.chunks);
  }

  getGlobalDocuments() {
    this.ensureInitialized();
    return this.globalDocuments.slice();
  }

  async openSource(sourceId) {
    this.ensureInitialized();
    const source = this.sources.find((item) => item.id === sourceId);
    if (!source) return {ok: false, error: 'source-not-found'};
    return {ok: true, path: source.path};
  }

  async resolveSourceFile(sourceId, relativePath) {
    this.ensureInitialized();
    const source = this.sources.find((item) => item.id === sourceId);
    if (!source || typeof relativePath !== 'string') return {ok: false, error: 'source-not-found'};
    const root = await fs.realpath(source.path);
    const candidate = path.resolve(root, relativePath);
    if (!inside(root, candidate)) return {ok: false, error: 'path-outside-source'};
    const canonical = await fs.realpath(candidate);
    if (!inside(root, canonical)) return {ok: false, error: 'path-outside-source'};
    const stat = await fs.stat(canonical);
    if (!stat.isFile()) return {ok: false, error: 'source-file-unavailable'};
    return {ok: true, path: canonical};
  }

  async resolveAttachmentFile(sessionId, attachmentId) {
    const records = this.sessionDocuments.get(sessionId) || await this.loadSessionAttachments(sessionId);
    const record = records.find((item) => item.attachmentId === attachmentId);
    if (!record) return {ok: false, error: 'attachment-not-found'};
    if (path.basename(record.storedName) !== record.storedName) {
      return {ok: false, error: 'invalid-attachment-record'};
    }
    const target = path.join(this.attachmentRoot, sessionId, record.storedName);
    const canonical = await fs.realpath(target);
    if (!inside(path.join(this.attachmentRoot, sessionId), canonical)) {
      return {ok: false, error: 'path-outside-attachment-store'};
    }
    return {ok: true, path: canonical};
  }
}

module.exports = {
  SourceManager,
  MAX_FILE_BYTES,
  MAX_TOTAL_BYTES,
  MAX_FILES_PER_SOURCE,
  ALLOWED_EXTENSIONS,
  isSensitiveName,
  verifySignature
};
