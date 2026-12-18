# Midad Cyber — Phase 2: Offline AI and Tool Intelligence

## Scope

This phase extends the Windows-first local defensive workspace. It does not alter the Android application or enable active security testing.

## Delivered components

### Offline tool registry

- 209 unique tool names from the researcher-provided inventory.
- 19 subject categories.
- Duplicate and variant normalization for known aliases.
- 28 reviewed high-level summaries with purpose, input/output types, offline boundaries, network considerations, risk notes, limitations, and documentation references.
- Remaining items are marked catalogued-needs-review; unknown properties are intentionally left unspecified.
- Every record has executionEnabled=false. No tool binary is launched, no shell command is executed, and no external target is contacted.

### Native engine adapter (Midad Native Engine)

- Replaced the external Ollama adapter with a built-in, locally trained language engine (`desktop/cyber/core/native-engine/`). No model installation, no loopback service, and no network endpoint are required.
- Question understanding: Arabic/English normalization, tokenization with light Arabic stemming, ten-intent classification (hybrid rules + a locally trained TF-IDF/Naive-Bayes model), and entity resolution with Arabic transliteration aliases and typo tolerance.
- Hybrid retrieval: BM25 + TF-IDF cosine + bidirectional synonym families + locally trained Skip-gram word vectors, guarded by an IDF-coverage gate so unmatched queries abstain instead of returning arbitrary records.
- Evidence-grounded generation: every factual claim is attached to a cited local record; templates render answers in the question's language; the engine abstains explicitly when evidence is missing and refuses harmful requests.
- No remote URL configuration, cloud fallback, tool calling, or persistent chat history. The Windows process retains a bounded four-message context in memory; it is cleared on explicit clear or process exit.
- Requests and responses are size-limited; the engine modules contain no network or process capabilities (asserted by tests).

### Renderer and IPC boundary

- The preload exposes only named operations for tool catalogue search and native-engine requests (`getEngineStatus`, `askEngine`).
- IPC handlers validate that requests originate from the trusted local main frame.
- Chromium network requests are denied at the Electron session layer; CSP independently sets connect-src none.
- The assistant engine runs entirely in-process; it performs no network calls of any kind.

## Offline and security boundary

The application is designed for offline use after dependencies have been staged locally. The assistant engine itself needs no staged model files and no Ollama installation. This does not automatically make the Windows machine air-gapped: a genuinely isolated workstation also requires network isolation at the operating-system and network layers, applied through Windows Firewall and institutional endpoint controls.

Model files, tool binaries, rules, and vulnerability databases must be imported through an approved process with provenance and SHA-256 verification. Midad does not download or update these assets.

## Limitations

- The local assistant is a specialized engine trained and evaluated on the project's own datasets; it is not a general conversational model and answers are composed from cited records via linguistic templates.
- The tool inventory is not a complete review of all 209 tools. Only entries with reviewed summaries are described in detail.
- Tool execution, network scanning, project code execution, exploitation, credential access, and automatic remediation remain disabled.
- Engine answers can be wrong. Researchers must verify conclusions against primary documentation and evidence.
- GitHub and CI are development infrastructure, not the offline production deployment channel.


## Phase 2.1 — Answer-path validation and retrieval improvements

The first retrieval implementation matched the complete question text and a limited set of fields. That was insufficient for natural-language questions. It has been replaced with:

- Arabic/English normalization and selected word-form handling.
- Stop-word filtering and controlled synonyms.
- Explicit intent cues for common research tasks, including source-code review, Android package analysis, memory forensics, SBOM creation, network traffic analysis, web/API assessment, cloud configuration review, AI model evaluation, and threat intelligence.
- A bounded assistant-context builder that retrieves relevant tool records and security concepts separately.
- Evidence metadata returned alongside a successful answer, so the interface can show which local records were supplied to the model.
- Explicit no-match behavior: when the catalogue has no relevant record, the model is told not to invent tool capabilities or technical properties.

This is expanded lexical retrieval with curated intent rules, not a vector embedding or full semantic search engine. Natural-language phrasing is supported where terms or intent cues overlap; arbitrary paraphrases are not guaranteed to retrieve the correct record. A future embedding-based retrieval layer should be benchmarked against a labelled bilingual question set before adoption.

## What the tests prove — and do not prove

Automated tests cover retrieval of representative Arabic/English questions, no-match and abstention behavior, ambiguous concepts, intent classification, entity resolution (including typos and Arabic transliterations), evidence validation, safety refusals, engine training pipelines, network-isolation guarantees, and IPC/UI wiring.

These tests do not prove that the engine will always answer correctly on arbitrary future questions. Live answer quality must be measured on the reviewed question/answer benchmark (`datasets/evaluation/`), and the reported metrics must always state which evaluation set produced them. The Windows assistant supports a bounded transient four-message context only; durable history, cross-session memory, and robust multi-turn state tracking are not implemented.

## Phase 3 — محرك مِداد الأصلي (Native Engine) — 29 November 2026

استُبدل النموذج الجاهز (Ollama وملف `local-ai.cjs`) بمحرك لغوي محلي مصمَّم ومدرَّب داخل المشروع:

### البنية (`desktop/cyber/core/native-engine/`)

| المكوّن | الوظيفة |
| ------- | ------- |
| `text-normalizer.cjs` | توحيد الكتابة العربية والإنجليزية وكشف اللغة |
| `tokenizer.cjs` | تقطيع النص، تجذير عربي خفيف، مقاطع حرفية، كلمات وقف |
| `intent-classifier.cjs` | تصنيف النوايا العشر: قواعد بنيوية + نموذج TF-IDF/Naive-Bayes مدرَّب محلياً |
| `entity-resolver.cjs` | الأدوات والمفاهيم: مطابقة تامة، مرادفات عربية منطوقة، تقريب ضبابي، وتمييز المفاتيح العامة |
| `query-understanding.cjs` | تمثيل السؤال الموحّد وربط الضمائر بسياق المحادثة |
| `semantic-search.cjs` | استرجاع هجين: BM25 + TF-IDF + عائلات مرادفات ثنائية + متجهات Skip-gram + بوابة تغطية IDF |
| `fact-extractor.cjs` | حقائق بنيوية وعلاقات لغوية، كل حقيقة بدليلها ومصدرها |
| `knowledge-graph.cjs` | شبكة أدوات/مفاهيم/تصنيفات مع مقارنة منظمة |
| `answer-planner.cjs` | مخطط الإجابة حسب النية + ضوابط السلامة + الامتناع |
| `answer-generator.cjs` | قوالب لغوية عربية/إنجليزية باقتباسات موثّقة |
| `evidence-validator.cjs` | ربط الادعاءات بالأدلة وحذف غير المسند وإلزام الامتناع |
| `assistant-engine.cjs` | المسار الكامل المركّب + حالة المحرك |

### التدريب (`desktop/cyber/core/training/`)

- `train-intents.cjs`: نموذج Multinomial Naive Bayes على كلمات ومقاطع ثلاثية (`models/intent-model.v1.json`).
- `train-semantic.cjs`: Skip-gram مع العينات السلبية على نصوص المشروع والمراجع (`models/semantic-model.v1.json`).
- `build-knowledge-index.cjs`: تقطيع المراجع إلى فقرات موثّقة (`models/knowledge-index.v1.json`).
- `dataset-validator.cjs` / `dataset-cleaner.cjs`: ضمان جودة البيانات قبل التدريب.
- `evaluate-engine.cjs`: مقاييس على أسئلة معزولة عن التدريب (`reports/evaluation-v1.json`).

### نتائج التقييم على المجموعة البذئية (20 سؤالاً معزولاً)

| المقياس | النتيجة | هدف القبول |
| ------- | ------- | ---------- |
| دقة النوايا | 1.0 | — |
| Macro-F1 للنوايا | 1.0 | 0.85 |
| Recall@5 | 1.0 | 0.90 |
| صحة الامتناع | 1.0 | 1.0 |
| صحة الربط بالمصادر | 1.0 | 0.95 |

تنبيه علمي: هذه النتائج على مجموعة التقييم البذئية الصغيرة، وليست قياساً نهائياً. يجب إعادة التقييم على أسئلة المقرر والمراجع الرسمية عند إضافتها عبر `datasets/`، ونشر الأرقام دائماً مع بيان حجم مجموعة التقييم ومصدرها.

### ملاحظات تصميمية

- التوليد قوالبية من الأدلة وليس توليداً حرّاً؛ لذلك الإجابات أقل مرونة من نموذج توليدي عام لكنها أدقّ إسناداً وأقلّ هلوسة.
- المصنّف الإحصائي مساعد لا مسيطِر: يصوّت بحد أقصى 30 نقطة ضمن أوزان القواعد البنوية (حتى 130)، ولا يُدخل في التصويت فئة لم تشاهد خصائص من السؤال.
- الكلمات العامة (مثل «أمن») لا تُثبّت كياناً محدداً؛ فالمطابقة العامة إشارة ضعيفة تحتاج سندًا لغوياً.
- الطلبات المؤذية (أفعال اعتداء صريحة) تُرفض رفضاً آمناً؛ والمصطلحات التعليمية (مثل «ransomware» كمفهوم) لا تُرفض.
- لا يُطلب من المستخدم تنزيل أي نموذج؛ النماذج الثلاثة المدرَّبة تُبنى بأمر `npm run train:engine` من بيانات المشروع نفسه.


## Engineering corrections — 29 November 2026

- Static text heuristics are suppressed only when an equivalent AST finding was actually emitted on the same source line. Parse failures and partial AST coverage retain the text-rule fallback.
- All Electron IPC channels are registered through one trusted-main-frame gate that checks the sending WebContents, exact main-frame identity, and local `file://` URL.
- Project-scope path comparisons are case-insensitive on Windows and remain case-sensitive on POSIX.
- Poetry parsing reads the complete `[tool.poetry.dependencies]` table through blank lines and stops at the next TOML section. Composer platform requirements such as `ext-curl`, `lib-curl`, PHP and Composer runtime APIs are excluded from third-party package counts. Go `// indirect` dependency metadata is retained.
- Glossary tables are returned as Markdown data and rendered by a dedicated parser that escapes every cell rather than embedding raw HTML in answer text.
- PDF text extraction has a 1000-page ceiling. OCR is a separate optional pass, still limited to 15/40/80 pages per PDF (80 maximum). The file-size limit remains 60 MiB, the extracted-text limit remains 3,000,000 characters, and preview images remain subject to the local-storage budget. Any independent limit may stop processing before page 1000.
- Android reference-assistant and Windows Cyber desktop versions are separate release tracks. There is no Android Gradle version file in this repository. Maven suffixes such as `1.2.3.RELEASE` are retained and covered by a regression test.

Dependency inventory parses manifest declarations; it is not a CVE database lookup or a complete parser for every build-system dialect.


## Additional parser, PDF and release corrections — 29 November 2026

- The Python manifest parser distinguishes PEP 621 \`[project].dependencies\` and \`[project.optional-dependencies]\` from unrelated TOML tables, and includes Poetry development groups separately from runtime dependencies.
- Maven POM extraction excludes \`dependencyManagement\` declarations and nested exclusions from the direct inventory, supports namespace-prefixed XML elements, and marks profile dependencies as conditional rather than active runtime declarations.
- PDF image detection checks raster-image operators even when a page contains a long native text layer. Mixed scan/text pages retain their native text while also entering the OCR and visual-review path.
- Android package metadata is aligned to version 2.1.0: the build script output path, CI artifact name, root package metadata and npm lock metadata use that version. Windows Cyber remains a separate 0.1.0 release track.
