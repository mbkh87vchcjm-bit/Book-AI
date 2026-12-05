'use strict';

/*
 * مزوّد النموذج التوليدي (P3 — وضع Deep): التوليد اختياري تماماً ويشتغل
 * فقط فوق كتل أدلة مُدقَّقة (الضمانات 3.3). عبر node-llama-cpp (MIT) وملف
 * GGUF محلي (Qwen2.5 Instruct Q4_K_M — رخصة Apache-2.0). غياب النموذج
 * أو المكتبة ← تدهور رشيق كامل: المسارات الاستخراجية تعمل بلا توليد.
 *
 * التوجيه المقيد: «لا تضف أي معلومة غير موجودة في الكتل» + كل جملة
 * مُولَّدة تُعاد للمدقّق (classifyClaimSupport) قبل القبول.
 */

const fs = require('fs');
const path = require('path');

const DEFAULT_MODEL_DIR = path.join(__dirname, '..', '..', '..', '..', 'models', 'llm');
const MANIFEST_FILE = 'manifest.json';

function resolveModelDir(settings) {
  // modelDir صريح ← modelsDir/llm (المحرك يمرّر مجلد النماذج) ← متغيّر البيئة ← المسار الافتراضي
  if (settings && settings.modelDir) return settings.modelDir;
  if (settings && settings.modelsDir) return path.join(settings.modelsDir, 'llm');
  return process.env.MIDAD_LLM_DIR || DEFAULT_MODEL_DIR;
}

function readManifest(modelDir) {
  try {
    return JSON.parse(fs.readFileSync(path.join(modelDir, MANIFEST_FILE), 'utf8'));
  } catch (_) {
    return null;
  }
}

/**
 * إنشاء المزوّد. يُرجع دائماً كائناً: عند تعذّر التحميل تكون الدوال
 * generate/refine هي no-op آمن (تدهور رشيق).
 */
function createLlmProvider(options) {
  const settings = options || {};
  const modelDir = resolveModelDir(settings);
  const manifest = settings.manifest || readManifest(modelDir);
  const state = {ready: false, context: null, session: null, error: null, manifest};

  async function ensureLoaded() {
    if (state.ready || state.error) return state.ready;
    try {
      if (!manifest || !manifest.file) throw new Error('لا يوجد نموذج مسجّل في ' + path.join(modelDir, MANIFEST_FILE));
      const modelPath = path.join(modelDir, manifest.file);
      if (!fs.existsSync(modelPath)) throw new Error('ملف النموذج غير موجود: ' + manifest.file);
      // استيراد ديناميكي: node-llama-cpp اختياري — غيابه ليس خطأ
      const {getLlama, LlamaChatSession} = require('node-llama-cpp');
      const llama = await getLlama();
      state.context = await llama.loadContext({model: await llama.loadModel({modelPath})});
      state.session = new LlamaChatSession({contextSequence: state.context.getSequence()});
      state.LlamaChatSession = LlamaChatSession;
      state.ready = true;
    } catch (error) {
      state.error = error.message;
      state.ready = false;
    }
    return state.ready;
  }

  /** توليد نص مقيد. يُرجع نصاً أو '' عند التعذّر (لا استثناء). */
  async function generate(prompt, generateOptions) {
    if (!(await ensureLoaded())) return '';
    try {
      const opts = generateOptions || {};
      const text = await state.session.prompt(String(prompt), {
        maxTokens: opts.maxTokens || 256,
        temperature: opts.temperature === undefined ? 0.2 : opts.temperature, // منخفضة: اتساق لا إبداع
        topP: 0.9
      });
      return String(text || '').trim();
    } catch (_) {
      return '';
    }
  }

  /**
   * صياغة استنتاجات مشتقة فوق الاقتباسات المُدقَّقة فقط.
   * الخرج: جمل (strings) — غير المسندة منها ستُحذف لاحقاً في المُستدلّ.
   */
  async function refine(question, claims, refineOptions) {
    const quotes = (claims || []).map((claim, index) => '[' + (index + 1) + '] ' + (claim.quote || claim.claim)).join('\n');
    const prompt =
      'أنت مساعد تحليلي للأمن السيبراني. أمامك كتل أدلة موثقة من مراجع محلية.\n' +
      'قاعدة صارمة: لا تضف أي معلومة غير موجودة في الكتل. أعد 2-4 جمل استنتاجية مقتبسة أو مفرزة من الكتل فقط.\n' +
      'السؤال: ' + question + '\n\nالكتل:\n' + quotes + '\n\nالاستنتاجات:';
    const output = await generate(prompt, Object.assign({maxTokens: 220}, refineOptions));
    if (!output) return [];
    return output.split(/\n+/).map((line) => line.replace(/^[\s\-–*\d.)\]]+/, '').trim()).filter((line) => line.length >= 12 && line.length <= 320).slice(0, 4);
  }

  return {
    available: () => state.ready,
    status: () => ({
      ready: state.ready,
      error: state.error,
      modelId: manifest ? manifest.modelId : null,
      modelDir
    }),
    ensureLoaded,
    generate,
    refine
  };
}

module.exports = {createLlmProvider, DEFAULT_MODEL_DIR};
