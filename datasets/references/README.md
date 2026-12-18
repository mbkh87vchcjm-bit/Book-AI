# مراجع الباحث (datasets/references/)

هذه المكتبة هي **المصدر الوحيد لإجابات مِداد**. أي ملف تضعه هنا يُستوعب آلياً
ويصبح قابلاً للاستشهاد بدقة (وثيقة / صفحة / قسم / موضع النص).

## التصنيفات (مجلدات فرعية — التصنيف = اسم المجلد)

| المجلد | المجال |
|---|---|
| `networking/` | الشبكات |
| `web_security/` | أمن الويب |
| `application_security/` | أمن التطبيقات |
| `digital_forensics/` | التحليل الجنائي الرقمي |
| `malware_analysis/` | تحليل البرمجيات الخبيثة |
| `cryptography/` | التشفير |
| `operating_systems/` | أنظمة التشغيل |
| `cloud_security/` | الأمن السحابي |
| `standards/` | المعايير |

الملفات في جذر المجلد تُصنَّف `uncategorized` — والافضل وضع كل مرجع في مجلده.

## الصيغ المدعومة (P0)

- **PDF** (نص) — كل صفحة تحمل رقمها؛ الملفات الممسوحة ضوئياً تُعلَّم `needsOcr`
  وتُعالج عند توفّر حزمة التعرّف الضوئي المحلية (بلا إنترنت).
- **DOCX** — العناوين (Heading styles) تُعتمد كعناوين أقسام.
- **Markdown** — العناوين `#` تُعتمد كعناوين أقسام.
- **HTML** — الوسوم h1..h6 كعناوين أقسام.
- **TXT** — نص عادي.
- **JSON** — مصفوفة كائنات `{section|title, body|text}`.
- **CSV** — أعمدة `section|title` و `body|text`.

## الإسناد (مبدأ لا يُتنازل عنه)

كل مقطع في الفهرس يحمل: `docName` (اسم الوثيقة)، `docVersion`، `category`،
`format`، `page` (رقم الصفحة إن وُجد)، `title` (عنوان القسم)،
`position` (موضع النص: محارف بداية/نهاية)، `chunkId`.
**أي إجابة بلا إسناد إلى مقطع من هنا تتحول إلى امتناع صريح.**

## الاستيعاب

```bash
node desktop/cyber/core/knowledge-ingest/ingest.cjs   # استيعاب فقط
node desktop/cyber/core/training/build-knowledge-index.cjs  # استيعاب + فهرسة المحرك
```

المخرجات في `datasets/references/index/`:
- `reference_chunks.jsonl` — كل مقطع بإسناده.
- `documents.json` — سجل الوثائق (بصمة، صفحات، مقاطع، حالة needsOcr).

الاستيعاب تدريجي: لا يُعاد تحليل ملف لم تتغير بصمته.
