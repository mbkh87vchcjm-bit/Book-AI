# حزمة بيانات تدريب محرك مِداد الأصلي (Native Engine)

هذه الحزمة هي مصدر التدريب والتقييم الوحيد للمحرك اللغوي المحلي. لكل مجلد وظيفة محددة، ولا تُخلط بيانات التقييم النهائي ببيانات التدريب أبداً.

## بنية المجلدات

| المجلد | الملف | الوظيفة |
| ------ | ----- | ------- |
| `intents/` | `intent_examples.jsonl` | أمثلة مصنفة تعلّم المحرك تصنيف نوع السؤال |
| `aliases/` | `aliases.csv` | المصطلحات ومرادفاتها العربية والإنجليزية |
| `retrieval/` | `retrieval_relevance.jsonl` | أي فقرة مرتبطة بكل سؤال ودرجة صلتها (0–3) |
| `relations/` | `relation_examples.jsonl` | علاقات لغوية: أداة/مفهوم ← فعل ← هدف |
| `tools/` | `tool_records.jsonl` | سجلات الأدوات المنظمة (سجل لكل أداة) |
| `tools/` | `researcher_catalogue.jsonl` | **موسوعة الباحث التدريبية**: 798 أداة (629 + 169) من ملفي الباحث «جميع الأدوات» و«الجزء الثاني» — بيانات مؤلفة من الباحث نفسه وليست مراجع خارجية |
| `evaluation/` | `evaluation_questions.jsonl` | أسئلة التقييم النهائي — **لا تُدرَّب عليها أبداً** |
| `evaluation/` | `tool_question_suite.jsonl` | بطارية اختبار واسعة لأسئلة الأدوات (82 سؤالاً) — **غير مُدرَّب عليها**، تُشغَّل عبر `run-tool-question-suite.cjs` وتُكتب نتائجها في `reports/tool-question-suite.json` |
| `references/` | ملفات `.pdf/.docx/.md/.txt/.html/.json/.csv` | المراجع الأصلية التي يفهرسها المحرك (مصادر خارجية) |

## قواعد إدخال البيانات

1. **الأمثلة**: 200–400 سؤال متنوع كبداية، بالعربية والإنجليزية، فصحى وعامية، موزعة على النوايا العشر.
2. **النوايا المدعومة**: `tool_lookup`, `tool_compare`, `concept_definition`, `concept_compare`, `finding_interpretation`, `source_question`, `follow_up`, `no_answer_check`, `out_of_scope`, `general_explain`.
3. **درجات الصلة**: `0` لا علاقة، `1` علاقة ضعيفة، `2` متوسطة، `3` دليل مباشر (يتطلب `supporting_quote` مطابقاً للمصدر).
4. **الامتناع**: ضع أسئلة لا يوجد لها جواب في المصادر في `evaluation` مع `must_abstain: true`.
5. **المراجع**: أرسل الوثائق الأصلية بعناوينها وروابط مصادرها وإصداراتها. لا ترسل بيانات اعتماد أو مفاتيح API أو مواد لا تملك حق مشاركتها.

## أوامر التدريب والتقييم

```bash
# التحقق من سلامة البيانات
node desktop/cyber/core/training/dataset-validator.cjs   # عبر استدعاء validateDatasetDir

# تدريب مصنّف النوايا
node desktop/cyber/core/training/train-intents.cjs

# تدريب المتجهات الدلالية (Skip-gram)
node desktop/cyber/core/training/train-semantic.cjs

# بناء فهرس المراجع
node desktop/cyber/core/training/build-knowledge-index.cjs

# تقييم المحرك على أسئلة الاختبار
node desktop/cyber/core/training/evaluate-engine.cjs
```

النماذج المدرَّبة تُحفظ في `models/` وتُحمَّل تلقائياً في المحرك، وتُحدَّث `models/manifest.json` بكل عملية تدريب.
