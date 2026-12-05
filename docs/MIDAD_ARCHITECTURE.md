# معمارية مِداد — عقود المكوّنات وخريطة الاعتماديات

> وثيقة المرحلة الأولى (تثبيت الأساس): تحدد مسؤولية كل مكوّن، عقده العام، ومَن يستخدمه.
> آخر تحديث: 2026-11-29.

## 1. نظرة عامة على الطبقات

```text
desktop/cyber/core/
├── native-engine/        المحرك اللغوي المحلي (12 وحدة) — بلا اعتماديات خارجية
├── training/             خط التدريب والتقييم (سكربتات Node)
├── tool-registry.cjs     سجل الأدوات (808 أداة: جرد الباحث + موسوعة 798)
├── tool-details.cjs      تفاصيل الأدوات الموثّقة (636 أداة — مخطط review_status بخمس حالات)
├── export-tool-records.cjs  تصدير datasets/tools/tool_records.jsonl قابل للتكرار
├── researcher-catalogue.cjs  بيانات موسوعة الباحث التدريبية (798 أداة — بيانات مؤلفة لا مراجع)
├── cyber-knowledge.js    قاعدة المفاهيم (~35 مفهوماً ثنائي اللغة) — UMD يعمل في Node والمتصفح
├── assistant-context.cjs سياق المساعد لواجهة سطح المكتب
├── conversation-memory.cjs  ذاكرة المحادثة وبناء مدخلات الاسترجاع
└── project-scanner / dependency-inventory / ast-static-analysis / cyber-policy  قدرات المسح والتحليل

datasets/   مجموعات البيانات (تدريب + تقييم + موسوعة) — معزولة عن بيانات المستخدم
models/     النماذج المدرّبة + manifest.json
reports/    نتائج التقييم والبطاريات
```

## 2. عقود وحدات native-engine

| الوحدة | المسؤولية | العقد (التصدير) | تُستخدم من |
| ------ | --------- | ---------------- | ---------- |
| text-normalizer.cjs | توحيد النص العربي/الإنجليزي | `normalize, normalizeSoft, splitSentences` | tokenizer, entity-resolver, intent-classifier, semantic-search, fact-extractor, answer-*, query-understanding, training/* |
| tokenizer.cjs | التقطيع والتجذير | `tokenize, significantTokens, stemArabic, charNgrams` | entity-resolver, query-understanding, semantic-search, train-semantic |
| entity-resolver.cjs | استخراج الأدوات والمفاهيم | `resolve(question) → {tools, concepts, categories}, editDistance, ARABIC_TOOL_ALIASES, CONCEPT_CUES` | query-understanding |
| intent-classifier.cjs | تصنيف نوع المهمة | `classify(state) → {intent, confidence, scores}, INTENTS, RULES, loadTrainedModel` | query-understanding, train-intents, dataset-validator |
| query-understanding.cjs | فهم السؤال كاملاً | `understand(text, history, options) → {intent, entities, language, followUpLike, …}` | assistant-engine, train-intents |
| semantic-search.cjs | الاسترجاع الهجين (BM25+TF-IDF+دلالي) | `buildIndex, searchSemantic` | assistant-engine |
| fact-extractor.cjs | استخراج الحقائق من السجلات | `extractFacts` | assistant-engine |
| knowledge-graph.cjs | ربط الأدوات والمفاهيم | `buildKnowledgeGraph` | assistant-engine |
| answer-planner.cjs | مخطط الإجابة وضبط النطاق | `plan(understanding, pack) → {kind, blocks, citations}, PLAN_KINDS, isKnowledgeIntent` | assistant-engine, evidence-validator, answer-generator |
| answer-generator.cjs | صياغة الإجابة الموثقة | `generate(planResult) → {answer, citations, disclosure}, SAFETY_POLICY, fieldLabel` | assistant-engine |
| evidence-validator.cjs | حذف غير المسند وإلزام الامتناع | `validate(planResult, pack) → {validBlocks, abstentionEnforced}` | assistant-engine |
| assistant-engine.cjs | المُنسّق العام | `createAssistantEngine(settings) → {ask, status}` | evaluate-engine, run-tool-question-suite, اختبارات، واجهة سطح المكتب |

## 3. خريطة الاعتماديات (توليد آلي — لا دورات)

```text
assistant-engine → text-normalizer, query-understanding, semantic-search, fact-extractor,
                   knowledge-graph, answer-planner, answer-generator, evidence-validator,
                   conversation-memory, tool-registry
query-understanding → text-normalizer, tokenizer, entity-resolver, intent-classifier
entity-resolver → text-normalizer, tokenizer, tool-registry, cyber-knowledge
semantic-search → text-normalizer, tokenizer, tool-registry, cyber-knowledge
knowledge-graph → tool-registry, cyber-knowledge
answer-generator → text-normalizer, cyber-knowledge, answer-planner
evidence-validator → answer-planner
intent-classifier / fact-extractor / answer-planner / tokenizer → text-normalizer
tool-registry → researcher-catalogue, tool-details, native-engine/text-normalizer
assistant-context → tool-registry, cyber-knowledge

training/train-intents → dataset-cleaner, dataset-validator, query-understanding, intent-classifier
training/train-semantic → tokenizer, text-normalizer, tool-registry, cyber-knowledge, researcher-catalogue, train-intents
training/build-knowledge-index → train-intents (حدّث manifest فقط)
training/evaluate-engine → dataset-validator, assistant-engine
training/run-tool-question-suite → assistant-engine
training/dataset-validator → intent-classifier
training/dataset-cleaner → text-normalizer
```

**الخلاصة:** `text-normalizer` قاعدة مشتركة للجميع؛ `tool-registry` و`cyber-knowledge` مصدر المعرفة؛ `assistant-engine` المنسّق الوحيد؛ `training/` يعتمد على المحرك لا العكس.

## 4. قرارات إزالة التكرار

| الوظيفة المكررة | القرار | السبب |
| --------------- | ------ | ----- |
| `normalize` في tool-registry | ✅ توحيد على text-normalizer | دلالات مطابقة حرفياً |
| `normalize` في cyber-knowledge | 🔒 معزولة مقصودة | وحدة UMD تعمل في المتصفح بلا require |
| `normalize` في conversation-memory | 🔒 متغيّر مقصود | يحافظ على علامات الترقيم (للمطابقة الموضوعية) — يوثّق كـnormalizeMid |
| `normalizeKey` في knowledge-graph | 🔒 مختلف الغرض | يبني مفاتيح معرفية لا يوحّد نصاً |
| `normalizeId` في run-tool-question-suite | 🔒 مساعد اختبار محلي | مطابقة معرّفات مرنة للمقارنة |
| `editDistance` في entity-resolver | مصدر واحد مُصدَّر | يُستخدم عبر التصدير لا النسخ |

## 5. إصدارات النماذج — models/manifest.json

| النموذج | النوع | يُبنى من | يُحمَّل في |
| ------- | ----- | -------- | ---------- |
| intent-model.v1.json | Multinomial NB + ميزات TF-IDF | datasets/intents/intent_examples.jsonl | intent-classifier.loadTrainedModel |
| semantic-model.v1.json | Skip-gram + عينات سلبية | corpus: سجلات الأدوات + موسوعة الباحث + المفاهيم + references/ | semantic-search.loadSemanticModel |
| knowledge-index.v1.json | فقرات قابلة للاستشهاد | datasets/references/ | semantic-search.buildIndex |

كل أثر في manifest يحمل: `trainedAt, bytes, stats, datasetSources`. أمر التدريب `npm run train:engine` يعيد بناء الثلاثة بالترتيب ويحدّث manifest. **التشغيل يقرأ آخر نسخة مدرّبة فعلياً** من models/، و`status()` يكشف للواجهة الإصدار والتاريخ المستخدمَين.

## 6. مصادر مجموعات البيانات

| الملف | المصدر | المُدرِّب/المستهلك | معزول عن التدريب؟ |
| ----- | ------ | ----------------- | ------------------ |
| intents/intent_examples.jsonl | مؤلف (تدريب يدوي + مولّد) | train-intents | لا (تدريب) |
| aliases/aliases.csv | مؤلف | entity-resolver (عبر السجل) | لا |
| relations/relation_examples.jsonl | مؤلف | knowledge-graph / fact-extractor | لا |
| retrieval/retrieval_relevance.jsonl | مؤلف | تقييم الاسترجاع | لا |
| tools/tool_records.jsonl | مؤلف | build-knowledge-index (مستقبلاً) | لا |
| tools/researcher_catalogue.jsonl | **بيانات الباحث المؤلفة** (798 أداة) | tool-registry + train-semantic | لا (بيانات تدريب) |
| references/ | مراجع الباحث الخارجية | build-knowledge-index + train-semantic | لا |
| evaluation/evaluation_questions.jsonl | مؤلف — **معزول** | evaluate-engine فقط | **نعم — لا يُدرَّب عليه** |
| evaluation/tool_question_suite.jsonl | مؤلف — **معزول** | run-tool-question-suite فقط | **نعم** |
| user-notebooks/ | **بيانات الباحث الشخصية** | لا شيء | **نعم — ممنوع دخوله خط التدريب** |

## 7. سياسات ثابتة

1. **لا اتصال خارجي** أثناء التدريب أو التشغيل أو الإجابة — بلا Ollama أو API.
2. **لا اختلاق**: بلا دليل في الفهرس ← امتناع صريح.
3. **بيانات المستخدم معزولة**: `datasets/user-notebooks/` لا تقرؤها أي سكربتات تدريب أو تقييم (المسارات محددة مسبقاً في كل سكربت).
4. **عزل التقييم**: evaluation/ لا تدخل التدريب أبداً.
5. **التوثيق بالعربية**: كل التعليقات والوثائق.
6. **التشغيل المعطّل**: سجل الأدوات معرفة لا تنفيذ — executionEnabled:false للكل.
7. **تثبيت وثائق الكيانات**: الكيانات المذكورة صراحةً في السؤال (مطابقات غير عامة) تُثبَّت داخل الإثبات أياً كان ترتيبها — يحمي المقارنات من انزياح الترتيب مع نمو الفهرس؛ ولا يُطبَّق على `no_answer_check`/`out_of_scope` حيث تكون المطابقات العامة ضجيجاً.
8. **توثيق الأدوات بالأهمية والاستخدام**: دفعات متتابعة من الأدوات الأساسية أولاً، بمخطط `review_status`؛ لا يُملأ غير الموثوق بالتخمين (مصفوفات فارغة صريحة).
