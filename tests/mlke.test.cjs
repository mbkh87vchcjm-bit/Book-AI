'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Lexicon = require('../app/src/main/assets/web/mlke-lexicon.js');
const Query = require('../app/src/main/assets/web/mlke-query.js');
const Translator = require('../app/src/main/assets/web/mlke-translator.js');
const Knowledge = require('../app/src/main/assets/web/mlke-knowledge.js');
const Answer = require('../app/src/main/assets/web/local-answer.js');

test('MLKE Integration: Arabic question on English PDF passage ("ما وظيفة DNS؟" on page 7)', () => {
  const englishDoc = [{
    id: 'doc1',
    name: 'Networking.pdf',
    type: 'pdf',
    pages: [
      { page: 1, text: 'Introduction to Networking.' },
      { page: 7, text: 'DNS translates domain names into IP addresses.' }
    ]
  }];

  const res = Answer.answer({
    documents: englishDoc,
    question: 'ما وظيفة DNS؟',
    mode: 'strict'
  });

  assert.equal(res.origin, 'source');
  assert.equal(res.references.length, 1);
  assert.equal(res.references[0].docName, 'Networking.pdf');
  assert.equal(res.references[0].page, 7);
  assert.match(res.text, /ترجمة معجمية تقريبية/);
  assert.match(res.text, /DNS translates domain names into IP addresses/);
});

test('MLKE Integration: Arabic multiword phrase ("ما وظيفة بروتوكول التحكم بالنقل؟")', () => {
  const doc = [{
    id: 'doc2',
    name: 'Protocols.pdf',
    type: 'pdf',
    pages: [{ page: 3, text: 'TCP provides reliable data transmission between devices.' }]
  }];

  const res = Answer.answer({
    documents: doc,
    question: 'ما وظيفة بروتوكول التحكم بالنقل؟',
    mode: 'strict'
  });

  assert.equal(res.origin, 'source');
  assert.equal(res.references[0].page, 3);
  assert.match(res.text, /يوفر/);
});

test('MLKE Integration: Side-by-side comparison ("قارن بين TCP وUDP")', () => {
  const doc = [{
    id: 'doc3',
    name: 'Comparison.pdf',
    type: 'pdf',
    pages: [
      { page: 1, text: 'TCP provides reliable data transmission.' },
      { page: 2, text: 'UDP contains fast data transmission.' }
    ]
  }];

  const res = Answer.answer({
    documents: doc,
    question: 'قارن بين TCP وUDP',
    mode: 'strict'
  });

  assert.equal(res.origin, 'source');
  assert.match(res.text, /مقارنة بين TCP وUDP/);
  assert.match(res.text, /الوصف والوظيفة/);
});

test('MLKE Integration: Missing evidence question returns explicit notice', () => {
  const doc = [{ id: 'd', name: 'a.pdf', type: 'pdf', pages: [{ page: 1, text: 'Some unrelated text.' }] }];
  const res = Answer.answer({ documents: doc, question: 'ما عيوب بروتوكول البوتسواني؟', mode: 'strict' });
  assert.equal(res.origin, 'miss');
  assert.match(res.text, /لم أجد معلومات كافية/);
});


test('Arabic intent precedence: "ما هي أنواع..." is classification, not definition', () => {
  assert.equal(Query.classifyIntent('ما هي أنواع الشبكات؟'), 'classification');
  assert.equal(Query.classifyIntent('ماهي انواع قواعد البيانات'), 'classification');
});

test('Arabic colloquial question forms are recognized', () => {
  assert.equal(Query.classifyIntent('ايش وظيفة DNS؟'), 'function');
  assert.equal(Query.classifyIntent('وش الفرق بين TCP وUDP؟'), 'comparison');
  assert.equal(Query.classifyIntent('ليش نستخدم HTTPS؟'), 'cause');
  assert.equal(Query.classifyIntent('اشرح لي الذاكرة الافتراضية'), 'explanation');
});

test('Arabic question normalization handles diacritics, alef variants and Arabic-Indic digits', () => {
  assert.equal(Query.normalizeArabic('إِدَارَةُ الشَّبَكَات ١٢'), 'ادارة الشبكات 12');
});

test('Entity extraction prefers recognized multiword concepts and canonical abbreviations', () => {
  const lexicon = new Lexicon();
  assert.deepEqual(Query.extractEntities('ما وظيفة بروتوكول التحكم بالنقل؟', lexicon), ['TCP']);
  assert.deepEqual(Query.extractEntities('قارن بين TCP وUDP', lexicon), ['TCP', 'UDP']);
  assert.deepEqual(Query.extractEntities('ما هي الذاكرة الافتراضية؟', lexicon), ['الذاكرة الافتراضية']);
});

test('Language detection distinguishes Arabic, English, mixed and empty input', () => {
  assert.equal(Query.detectLanguage('ما وظيفة الشبكة؟'), 'ar');
  assert.equal(Query.detectLanguage('What is a network?'), 'en');
  assert.equal(Query.detectLanguage('شبك Net'), 'mixed');
  assert.equal(Query.detectLanguage(''), 'unknown');
});


test('English technical sentence with a parenthesized abbreviation is recognized for constrained Arabic translation', () => {
  const translated = Translator.translateSentence('The Domain Name System (DNS) translates domain names into IP addresses.');
  assert.equal(translated.status,'complete');
  assert.equal(translated.translationType,'structured-rule');
  assert.match(translated.translated,/نظام أسماء النطاقات/);
  assert.match(translated.translated,/عناوين IP/);
  assert.match(translated.translated,/يحوّل/);
});

test('unknown English sentence is not promoted to a complete translation', () => {
  const translated = Translator.translateSentence('A modern gateway dynamically inspects unusual encrypted sessions.');
  assert.equal(translated.status,'partial');
  assert.ok(Array.isArray(translated.unknownWords));
  assert.ok(translated.unknownWords.length>0);
});


test('Arabic answer on an English definition uses a structured glossary translation and retains the source', () => {
  const docs = [{id:'dns-en',name:'Networking English.pdf',type:'pdf',pages:[{
    page:4,
    text:'DNS is a system that translates domain names into IP addresses.'
  }]}];
  const result = Answer.answer({
    documents:docs,
    question:'ما وظيفة DNS؟',
    mode:'strict'
  });
  assert.equal(result.origin,'source');
  assert.match(result.text,/ترجمة معجمية تقريبية بقواعد محلية/);
  assert.match(result.text,/نظام أسماء النطاقات هو نظام يحوّل أسماء النطاقات إلى عناوين IP/);
  assert.match(result.text,/DNS is a system that translates domain names into IP addresses/);
  assert.match(result.text,/الصفحة 4/);
});

test('structured definition pattern translates a known TCP definition without guessing', () => {
  const translated = Translator.translateSentence(
    'TCP is a connection-oriented protocol that provides reliable data transmission.'
  );
  assert.equal(translated.status,'complete');
  assert.equal(translated.translationType,'structured-definition-rule');
  assert.match(translated.translated,/بروتوكول موجه بالاتصال/);
  assert.match(translated.translated,/يوفر نقل البيانات الموثوق/);
});

test('structured definition pattern translates a known DNS definition from exact glossary parts', () => {
  const translated = Translator.translateSentence(
    'DNS is a system that translates domain names into IP addresses.'
  );
  assert.equal(translated.status,'complete');
  assert.match(translated.translated,/نظام أسماء النطاقات/);
  assert.match(translated.translated,/يحوّل أسماء النطاقات إلى عناوين IP/);
});

test('unsupported definition predicates remain partial instead of receiving invented Arabic', () => {
  const translated = Translator.translateSentence(
    'DNS is a system that dynamically correlates encrypted sessions.'
  );
  assert.equal(translated.status,'partial');
  assert.ok(translated.unknownWords.length>0);
});


test('natural Arabic paraphrase retrieves an English DNS passage without requiring the acronym', () => {
  const question = 'ايش الخدمة التي تحول أسماء المواقع إلى عناوين IP؟';
  const parsed = Query.parseQuery(question, new Lexicon());
  assert.equal(parsed.intent, 'function');
  assert.ok(parsed.entities.includes('DNS'), 'the paraphrased phrase should resolve to the DNS concept');

  const docs = [{ id:'dns-paraphrase', name:'DNS reference.pdf', type:'pdf', pages:[
    { page:1, text:'Introduction to Internet networking.' },
    { page:6, text:'DNS translates domain names into IP addresses and helps users locate internet services.' }
  ]}];
  const result = Answer.answer({ documents:docs, question, mode:'strict' });
  assert.equal(result.origin, 'source');
  assert.ok(result.references.some(ref => ref.page === 6));
  assert.match(result.text, /DNS translates domain names into IP addresses/);
});
