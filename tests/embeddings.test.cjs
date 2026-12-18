// اختبارات P1 — التضمينات الدلالية (multilingual-e5-small Q8) العاملة محلياً
// مع التدهور الرشيق عند غياب النموذج. لا تُحمَّل الأوزان في الاختبارات:
// العقد والموجّهات تُختبر بمحاكيات (mock) وحسابات نقية.
const test = require('node:test');
const assert = require('node:assert/strict');

const Embeddings = require('../desktop/cyber/core/native-engine/embedding-provider.cjs');
const Semantic = require('../desktop/cyber/core/native-engine/semantic-search.cjs');
const Tokenizer = require('../desktop/cyber/core/native-engine/tokenizer.cjs');

test('الموفّر: الوسم الاصطلاحي e5 للاستعلام والوثيقة', () => {
  assert.equal(Embeddings.prefixText('الشبكات', true), 'query: الشبكات');
  assert.equal(Embeddings.prefixText('الشبكات', false), 'passage: الشبكات');
});

test('الموفّر: التطبيع ينتج متجهاً مُقنَّناً بطول ثابت', () => {
  const vector = Embeddings.normalizeVector([3, 4]);
  assert.equal(vector.length, 2);
  const norm = Math.sqrt(vector[0] * vector[0] + vector[1] * vector[1]);
  assert.ok(Math.abs(norm - 1) < 1e-9, 'الطول = 1');
  assert.deepEqual(Embeddings.normalizeVector([0, 0]), [0, 0], 'الصفر يبقى صفر');
});

test('الموفّر: التدهور الرشيق — بلا ملفات نموذج لا يوجد موفّر', async () => {
  const available = Embeddings.isAvailable('models');
  const embedder = await Embeddings.load('models');
  if (available) {
    assert.ok(embedder, 'النموذج موجود → الموفّر يُحمَّل');
    assert.equal(embedder.dimension, Embeddings.DIMENSION);
    const rows = await embedder.embed(['اختبار قصير'], {isQuery: true});
    assert.equal(rows[0].length, Embeddings.DIMENSION);
  } else {
    assert.equal(embedder, null, 'غياب النموذج → null بلا رمي');
  }
});

test('التكامل: ذراع المتجهات يرتّح المطابق الدلالي ويُهمله عند الغياب', () => {
  const index = Semantic.buildIndex({
    knowledgeIndex: {
      documents: [
        {id: 'ref:a', type: 'reference', title: 'أولى', titleText: 'أولى', bodyText: 'التجزئة مذكورة هنا جملة واحدة فقط في متن قصير.', text: 'أولى التجزئة مذكورة هنا جملة واحدة فقط في متن قصير.', metadata: {}},
        {id: 'ref:b', type: 'reference', title: 'ثانية', titleText: 'ثانية', bodyText: 'التجزئة مذكورة هنا أيضاً ضمن متن أطول يحمل تفاصيل إضافية كثيرة عن التحقق والسلامة والنقل.', text: 'ثانية التجزئة مذكورة هنا أيضاً ضمن متن أطول يحمل تفاصيل إضافية كثيرة عن التحقق والسلامة والنقل.', metadata: {}}
      ]
    }
  });
  const queryState = {text: 'التجزئة', intent: 'concept_definition', focus: Tokenizer.significantTokens('التجزئة')};
  // متجهات محاكاة: الوثيقة «ب» قريبة دلالياً من الاستعلام
  const docEmbeddings = new Map([
    ['ref:a', [0, 0, 1]],
    ['ref:b', [0.6, 0.8, 0]]
  ]);
  // types: ['reference'] لعزل الوثيقتين عن مكتبة الأدوات/المفاهيم المدمجة في الفهرس
  const withVector = Semantic.search(queryState, index, {
    limit: 5, semanticModel: null, types: ['reference'],
    queryEmbedding: [0.6, 0.8, 0], docEmbeddings, vectorWeight: 25
  });
  const b = withVector.find((r) => r.id === 'ref:b');
  const a = withVector.find((r) => r.id === 'ref:a');
  assert.ok(b && a, 'الوثيقتان حاضرتان');
  assert.ok(b.breakdown.vector > 0, 'المطابق الدلالي يكسب');
  assert.equal(a.breakdown.vector, 0, 'البعيد دلالياً لا يكسب');
  assert.ok(b.score > a.score, 'المتجه يقلب الترتيب لصالح المطابق الدلالي');
  // بلا متجهات: لا مساهمة متتالية ولا خلل
  const withoutVector = Semantic.search(queryState, index, {limit: 5, semanticModel: null, types: ['reference']});
  assert.ok(withoutVector.length >= 2, 'بلا متجهات تبقى الوثيقتان');
  for (const row of withoutVector) assert.equal(row.breakdown.vector, 0);
});

test('التكامل: متجهات الوثائق المخزّنة تحمل بصمة المحتوى', () => {
  const data = Embeddings.loadDocumentVectors('models');
  if (!data) return; // غير مبنيّ في هذه البيئة — سكربت البناء يغطيه
  assert.ok(data.model && data.dimension, 'بيانات النموذج موثّقة');
  assert.ok(data.hashes && data.vectors, 'البصمات والمتجهات معاً');
  const first = Object.keys(data.vectors)[0];
  assert.equal(data.vectors[first].length, data.dimension);
});
