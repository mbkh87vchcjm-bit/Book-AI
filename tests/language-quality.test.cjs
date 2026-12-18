// اختبارات P1 — جودة اللغة: الصرافة العربية، التوحيد، وترجيح BM25F الحقولي
const test = require('node:test');
const assert = require('node:assert/strict');

const Morphology = require('../desktop/cyber/core/native-engine/arabic-morphology.cjs');
const Tokenizer = require('../desktop/cyber/core/native-engine/tokenizer.cjs');
const Normalizer = require('../desktop/cyber/core/native-engine/text-normalizer.cjs');
const Semantic = require('../desktop/cyber/core/native-engine/semantic-search.cjs');

// ————— الصرافة العربية —————

test('الصرافة: صيغ الكلمة تتوحّد على جذر واحد (الشبكة)', () => {
  const forms = ['الشبكات', 'شبكه', 'شبكات', 'شبكاتها', 'الشبكه', 'شبك'];
  const stems = new Set(forms.map((w) => Morphology.stem(w)));
  assert.equal(stems.size, 1, 'كل الصيغ تتجذّر لجذر واحد: ' + Array.from(stems).join(','));
});

test('الصرافة: جمع التكسير المألوف يرافق مفرده في العائلة لا بالتجذير', () => {
  // «تحاليل» جمع تكسر — التجذير وحده لا يوحّده، والحل عبر عائلات المرادفات
  assert.equal(Morphology.stem('تحاليل'), 'تحاليل');
  const family = Semantic.BASE_SYNONYMS[Normalizer.normalize('تحاليل')] || [];
  assert.ok(family.includes(Normalizer.normalize('تحليل')), 'العائلة تربط الجمع بالمفرد');
});

test('الصرافة: تحليل السوابق واللواحق يوثّق ما أُزيل', () => {
  const result = Morphology.analyze('شبكاتها');
  assert.equal(result.stem, 'شبك');
  assert.deepEqual(result.suffixes, ['ها', 'ات'], 'اللواحق من الطرف الخارجي: ها ثم ات');
  assert.equal(result.removed, true);
});

test('الصرافة: محافظة — لا تُجرَّع الجذور القصيرة ولا الكلمات المركّبة المهنية', () => {
  assert.equal(Morphology.stem('الذي'), 'الذي', 'أداة موصولة لا تُمس');
  assert.equal(Morphology.stem('استخراج'), 'استخراج', 'المصدر الثلاثي المجرد سليم');
  assert.equal(Morphology.stem('كود'), 'كود', 'الكود لا يُفقد كافه');
  assert.equal(Morphology.stem('فهم'), 'فهم');
});

test('الصرافة: السابقة الأحادية و/ف فقط — «برمجة» لا تُفقد باءها', () => {
  assert.equal(Morphology.stem('برمجة'), 'برمج');
  assert.equal(Morphology.stem('برمجيات'), 'برمج');
  assert.equal(Morphology.analyze('وكتاب').prefixes.join(''), 'و');
});

test('الصرافة: التوحيد يُسقط الهمزتين المزدوجتين فيتوحّد مقعدها', () => {
  assert.equal(Normalizer.normalize('مسؤول'), Normalizer.normalize('مسئول'));
  assert.equal(Morphology.stem('مسؤول'), Morphology.stem('مسئول'));
});

test('الصرافة: المعرفة المركّبة (بال/لل/كال) تُزال كوحدة', () => {
  assert.equal(Morphology.stem('بالكود'), 'كود');
  assert.equal(Morphology.stem('للبيت'), 'بيت');
  assert.equal(Morphology.stem('والشبكه'), 'شبك');
});

// ————— BM25F الترجيح الحقولي —————

function buildMiniIndex() {
  // فهرس صغير مباشراً: وثيقة عنوانها يطابق، وأخرى متنها يطابق
  return Semantic.buildIndex({
    knowledgeIndex: {
      documents: [
        {id: 'ref:t1', type: 'reference', title: 'التجزئة', titleText: 'التجزئة hashing', bodyText: 'مادة عامة عن التخزين الآمن للبيانات الكبيرة.', text: 'التجزئة hashing مادة عامة عن التخزين الآمن للبيانات الكبيرة.', metadata: {}},
        {id: 'ref:t2', type: 'reference', title: 'ملاحظات', titleText: 'ملاحظات', bodyText: 'تستخدم التجزئة hashing للتحقق من سلامة الملفات المنقولة.', text: 'ملاحظات تستخدم التجزئة hashing للتحقق من سلامة الملفات المنقولة.', metadata: {}}
      ]
    }
  });
}

test('BM25F: مصطلح في العنوان يرجّح وثيقة على وثيقة تحمله في المتن فقط', () => {
  const index = buildMiniIndex();
  const queryState = {text: 'التجزئة', intent: 'concept_definition', focus: Tokenizer.significantTokens('التجزئة')};
  const results = Semantic.search(queryState, index, {limit: 5, semanticModel: null});
  assert.ok(results.length >= 2, 'الوثيقتان مرشّحتان');
  assert.equal(results[0].id, 'ref:t1', 'العنواني أولى');
  assert.ok(results[0].score > results[1].score);
  assert.ok(results[0].breakdown.bm25 > 0);
});

test('BM25F: مطابقة المتن وحدها تبقى قابلة للاسترجاع', () => {
  const index = buildMiniIndex();
  const queryState = {text: 'سلامة الملفات المنقولة', intent: 'general_explain', focus: Tokenizer.significantTokens('سلامة الملفات المنقولة')};
  const results = Semantic.search(queryState, index, {limit: 5, semanticModel: null});
  const ids = results.map((r) => r.id);
  assert.ok(ids.includes('ref:t2'), 'وثيقة المتن محفوظة في النتائج');
});

test('BM25F: إحصاءات الفهرس تحوي أطوالاً حقلية واقعية', () => {
  const index = Semantic.buildIndex({modelsDir: 'models'});
  assert.ok(index.averageFieldLength.title > 1);
  assert.ok(index.averageFieldLength.body > 1);
  const entry = index.documents[0];
  assert.ok(entry.fields && entry.fields.title && entry.fields.body);
});

test('التوافق: tokenizer.stemArabic يفوّض للصرافة', () => {
  assert.equal(Tokenizer.stemArabic('الشبكه'), Morphology.stem('الشبكه'));
  assert.equal(Tokenizer.stemArabic('الشبكه'), 'شبك');
});
