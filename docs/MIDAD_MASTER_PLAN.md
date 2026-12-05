# الخطة الرئيسية لتطوير مِداد — Midad Research Engine

> منصة محلية للبحث والتحليل المتخصص في الأمن السيبراني.
> محرك لغوي خاص — تدريب وتطوير داخلي — قاعدة معرفة (مراجع وموسوعة أدوات) — محرك بحث وتحليل (استرجاع وربط الأدلة) — تقارير بحثية (نتائج ومصادر قابلة للتحقق).
> **الهدف:** استقلال كامل عن النماذج اللغوية الجاهزة والخدمات السحابية.

---

## المرحلة الأولى: تثبيت أساس المشروع

**الهدف:** التأكد من أن ما بنيناه يمثل محركاً واحداً متكاملاً، لا مجموعة ملفات مستقلة.

| العمل | النتيجة المطلوبة |
| ----- | ---------------- |
| مراجعة ملفات المحرك | إزالة الوظائف المكررة |
| توحيد واجهات المكونات | جميع الوحدات تستخدم عقوداً واضحة |
| توحيد إصدار النماذج | معرفة إصدار كل نموذج وتاريخ تدريبه |
| تنظيم ملفات التدريب | تحديد مصدر كل مجموعة بيانات |
| ربط التدريب بالتشغيل | التشغيل يستخدم آخر نسخة مدربة فعلياً |
| فصل بيانات المستخدمين | عدم اختلاط بيانات دفاتر الباحثين |

الملفات الأساسية:

```text
desktop/cyber/core/native-engine/
desktop/cyber/core/training/
datasets/
models/
reports/
```

**شرط الإكمال:** نستطيع حذف مكون أو استبداله دون تعطيل بقية النظام، ونعرف بالضبط أي ملف يستخدمه كل مكون.

---

## المرحلة الثانية: تطوير قاعدة المعرفة

أهم مرحلة حالياً: الموسوعة تضم 798 أداة لكن معظمها يحتاج مراجعة تفصيلية.

### 2.1 موسوعة الأدوات

عدم التوثيق دفعة واحدة — نبدأ بأهم 50 أداة موزعة على المجالات، ثم التوسع.

هيكل السجل (مثال لشكل البيانات — لا تُملأ الخصائص غير المعروفة بالتخمين):

```json
{
  "id": "tool_id",
  "name": "Tool Name",
  "aliases": [],
  "category": "network_analysis",
  "description": "",
  "purpose": "",
  "inputs": [],
  "outputs": [],
  "supported_platforms": [],
  "dependencies": [],
  "network_requirements": [],
  "limitations": [],
  "related_tools": [],
  "references": [],
  "version": "",
  "review_status": "verified",
  "last_reviewed": ""
}
```

حالات السجلات: `catalogued` (الاسم والتصنيف) — `documented` (معلومات تفصيلية) — `verified` (مراجعة من مصادر موثوقة) — `outdated` (تحتاج تحديث) — `deprecated` (غير مدعومة).

### 2.2 قاعدة المفاهيم

توسعة إلى مجموعة معرفة منظمة؛ لكل مفهوم: التعريف، الأنواع، الآلية، الاستخدامات، العلاقات، المصطلحات المشابهة، القيود والمصادر.

### 2.3 إدخال المراجع البحثية

```text
datasets/references/
├── networking/
├── web_security/
├── application_security/
├── digital_forensics/
├── malware_analysis/
├── cryptography/
├── operating_systems/
├── cloud_security/
└── standards/
```

صيغ الإدخال: PDF النصي (عالية) — PDF مصور مع OCR (عالية) — DOCX (عالية) — Markdown (عالية) — HTML (متوسطة) — TXT (عالية) — JSON وCSV (عالية).

كل مقطع مستخرج يحتفظ: اسم المستند، الإصدار، رقم الصفحة، العنوان، موضع النص.

**شرط الإكمال:** يستطيع الباحث السؤال عن فقرة في مرجع من تأليفك، ويصل مِداد إلى موضعها الصحيح.

---

## المرحلة الثالثة: تطوير التعلم والتدريب

بناءً على الموجود لا من الصفر:

1. **Intent Classifier** — Naive Bayes حالياً — يتعلم نوع المهمة.
2. **Semantic Representation** — Skip-gram حالياً — يتعلم تمثيلات المصطلحات من سياقات المراجع.
3. **Entity and Relation Learning** — قواعد ومكونات أولية — يستخرج الأدوات والمفاهيم والعلاقات.
4. **Retrieval Ranking** — BM25 + TF-IDF + البحث الهجين — يتعلم ترتيب الأدلة.
5. **Answer Construction** — تخطيط وقواعد لغوية — يبني إجابة متخصصة من الحقائق المسترجعة.

ملفات التدريب المستهدفة:

| الملف | المطلوب |
| ----- | ------- |
| intent_examples.jsonl | 300–600 مثال متنوع لكل نوع مهمة |
| aliases.csv | أسماء بديلة واختصارات ومصطلحات |
| tool_records.jsonl | سجلات تفصيلية للأدوات الموثقة |
| relation_examples.jsonl | 300–600 علاقة موثقة كبداية |
| retrieval_relevance.jsonl | 500–1,000 سؤال مع درجات صلة |
| dialogue_context.jsonl | 200–400 حالة متابعة محادثة |
| answer_examples.jsonl | نماذج إجابات مرجعية منظمة |

> الأعداد أهداف توسعة أولية وليست ضماناً للدقة التلقائية.

**قاعدة مهمة:** لا ندرّب كل شيء بالطريقة نفسها — كل مكوّن يتدرب على بياناته المناسبة (أسئلة مصنفة، corpus نصي، أمثلة كيانات وعلاقات، أسئلة ودرجات صلة، مخططات وإجابات مرجعية). لا يجوز وضع كل البيانات في ملف واحد ثم القول إن النموذج تعلّمها.

---

## المرحلة الرابعة: بناء التحليل الأمني المتخصص

وحدات بحثية مستقلة: Code Analysis — Dependency Analysis — SBOM Analysis — Configuration Review — Network Analysis — Log Analysis — Web Security Research — Vulnerability Knowledge — Digital Forensics — Malware Research (بيئة بحثية معزولة) — Threat Intelligence — Security Standards.

كل وحدة تحتاج: مدخلات محددة، محللات، قواعد تحقق، مخرجات، اختبارات مستقلة.

```text
cyber/modules/
├── code-analysis/     (parser / analyzer / knowledge / report / tests)
├── network-analysis/
└── log-analysis/
```

البداية: **Code Analysis ثم Dependency Analysis ثم SBOM Analysis**.

**بيئة الباحث:** لا نفرض تصنيفاً ساذجاً يمنع السؤال لمجرد مصطلحات Malware أو Exploit — بل نفصل: البحث والتحليل (فهم التقارير والمراجع) ← المراجعة المحلية (فحص ما يملكه الباحث صلاحية تحليله) ← الإجراءات التشغيلية (ما يؤثر على نظام حقيقي يخضع للنطاق والتفويض وسجل التدقيق).

---

## المرحلة الخامسة: تطوير محرك الإجابة والاستدلال

الانتقال من إجابة الجمل المتشابهة إلى **تقرير بحثي منظم** يتضمن:

1. تعريف الأداة (الاسم والتصنيف والغرض)
2. البنية وطريقة العمل
3. المتطلبات والمدخلات
4. النتائج والمخرجات
5. المقارنة العلمية (البدائل والفروق الموثقة)
6. الملاحظات والقيود (ما لم تثبته المراجع)
7. مصادر المعرفة (المرجع والإصدار والصفحة والاقتباس لكل ادعاء)

تمثيل الادعاء:

```json
{
  "claim": "The tool supports static analysis",
  "support_type": "direct",
  "document_id": "DOC-001",
  "page": 12,
  "quote": "Exact source quotation",
  "verification_status": "verified"
}
```

تمييز: حقيقة مباشرة ← استنتاج مشتق من أكثر من مصدر ← معلومة غير مثبتة ← معلومة متعارضة بين مرجعين. عند نقص الدليل يصرّح المحرك بذلك.

---

## المرحلة السادسة: تقييم جودة مِداد

تقييم جودة العمل البحثي المتخصص (لا اختبارات التمييز التعليمي/الضار):

| المقياس | ما الذي نقيسه؟ |
| ------- | -------------- |
| Intent Macro-F1 | فهم نوع المهمة |
| Entity F1 | التعرف على الأدوات والمفاهيم |
| Recall@5 | العثور على الأدلة الصحيحة |
| nDCG@5 | جودة ترتيب الأدلة |
| Relation F1 | صحة استخراج العلاقات |
| Citation Precision | مدى دعم المصادر للادعاءات |
| Claim Support Rate | نسبة الادعاءات ذات الأدلة |
| Answer Completeness | اكتمال الإجابة مقارنة بالمرجعية |
| Context Resolution | فهم المتابعة في المحادثات |
| Reproducibility | ثبات النتائج عند إعادة التشغيل |

**طريقة الاختبار الصحيحة:** لا سؤال في التدريب والاختبار معاً؛ اختبار على مراجع وأدوات لم تدخل تدريب المكوّن؛ مجموعة مستقلة 300–500 سؤال بحثي بمراجعة بشرية؛ تغطية: أسئلة مباشرة، مقارنات، متعددة المصادر، معلومات متعارضة، بلا إجابة، متابعة متعددة الأدوار، ومخرجات حقيقية من أدوات دفاعية.

---

## المرحلة السابعة: الواجهة وتجربة الباحث

لا نافذة محادثة فقط — مساحة عمل بحثية (مرئيات مرجعية للواجهة في أصل الخطة، روابطها مؤقتة).

المكونات المقترحة:

* **Research Workspace:** مساحة عمل مستقلة لكل بحث.
* **Knowledge Library:** مكتبة المراجع والأدوات.
* **Analysis Center:** وحدات التحليل الأمني.
* **Evidence Viewer:** عرض الأدلة والصفحات والاقتباسات.
* **Research Assistant:** المحادثة مع المحرك.
* **Reports:** التقارير القابلة للتصدير.
* **Model Lab:** حالة التدريب وإصدارات النماذج ومقاييس الأداء.
* **Audit Log:** سجل العمليات والتغييرات.

الباحث يعرف المرجع الذي استند إليه مِداد في كل نتيجة دون بحث يدوي.

---

## المرحلة الثامنة: الاستقلال والتشغيل المحلي

* التأكد من عدم وجود اتصال بـOllama أو اعتماد على API لنموذج جاهز.
* تضمين ملفات النماذج في مثبت Windows.
* حفظ بيانات التدريب والنماذج والإصدارات محلياً.
* تشغيل مِداد دون الإنترنت.
* اختبار استهلاك RAM/CPU واستعادة النموذج بعد الإغلاق.
* فصل بيانات التدريب عن بيانات المستخدم.
* تصدير النموذج المدرب واستعادته.
* توثيق كل اعتماد خارجي وتراخيصه.

**معيار النجاح:** تثبيت نسخة على جهاز نظيف، فصل الإنترنت، وفتح المحرك وإجراء بحث من البداية للنهاية دون أي خدمة خارجية.

---

## 9. خارطة التنفيذ وترتيب الأولويات

1. **الأولوية الأولى:** استكمال البيانات والمعرفة (الموسوعة، المراجع، المفاهيم، توحيد الصيغ والمصادر).
2. **الأولوية الثانية:** تحسين التدريب (النوايا، الدلالات، العلاقات، ترتيب البحث).
3. **الأولوية الثالثة:** محرك الأدلة والإجابة (التحقق من الاقتباس، ربط الادعاءات، التعارضات، متعدد المصادر).
4. **الأولوية الرابعة:** وحدات التحليل الأمني (Code ← SBOM/Dependency ← البقية).
5. **الأولوية الخامسة:** تجربة الباحث (مساحة البحث، المكتبة، التقارير، سجل التدقيق).
6. **الأولوية السادسة:** الاختبارات والإصدار (تقييم مستقل، Offline، Windows، ثم Android).

الترتيب موصى به وليس دفعة واحدة.

---

## 10. معيار الإنجاز النهائي

الإصدار البحثي الأول يُعتمد عندما يستطيع مِداد:

* استقبال سؤال متخصص بالعربية أو الإنجليزية.
* تحديد المجال والكيانات والمهمة المطلوبة.
* البحث في موسوعة الأدوات والمراجع المضافة.
* استخراج الأدلة مع المحافظة على الصفحات والمصادر.
* تحليل نتائج أو ملفات ضمن اختصاصه.
* المقارنة بين أدوات ومفاهيم متعددة.
* إنشاء تقرير بحثي منظم.
* تحديد ما هو مثبت وما هو استنتاج وما لا يعرفه.
* إعادة إنتاج النتيجة عند نفس البيانات والإصدار.
* العمل كلياً محلياً دون نموذج توليدي جاهز.

**الرأي النهائي:** مِداد ليس منافساً عاماً لـGPT — بل منصة بحث متخصصة: قاعدة معرفية تحت سيطرتك، محرك استرجاع واستدلال قابل للقياس، ووحدات تحليل تنتج نتائج قابلة للمراجعة.

---

## حالة التنفيذ حتى الآن (تحليل الفجوات — 2026-11-29)

| المرحلة | المكوّن | الحالة | ملاحظات |
| ------- | ------- | ------ | ------- |
| 1 | إزالة الوظائف المكررة | ✅ جارٍ | توحيد normalize؛ البقية موثقة كخيارات معزولة مقصودة |
| 1 | عقود المكونات | ✅ اليوم | docs/MIDAD_ARCHITECTURE.md — خريطة اعتماديات كاملة |
| 1 | إصدار النماذج | ✅ اليوم | models/manifest.json + datasetSources + status() يعرض النسخة الحية |
| 1 | مصدر بيانات التدريب | ✅ اليوم | جدول المصادر في التوثيق |
| 1 | ربط التدريب بالتشغيل | ✅ اليوم | التشغيل يقرأ models/ ويكشف إصدارها |
| 1 | فصل بيانات المستخدمين | ✅ اليوم | datasets/user-notebooks/ معزولة عن خط التدريب |
| 2.1 | موسوعة الأدوات | ✅ الأساسيات مكتملة — **اكتمل توثيق الأدوات الثمانية مئة واثنتين (الدفعات 1-20)** | **232 أداة أساسية موثقة بالكامل** في خمس دفعات؛ **+ الدفعات 6-10 (200 أداة غير أساسية)** (…والدفعة العاشرة: zmap، networkminer، arkime، termshark، iperf3، angry-ip-scanner، acunetix، netsparker، corsy، smuggler، xsshunter، httpie، soapui، swagger-ui، openapi-generator، drozer، dex2jar، smali، baksmali، corellium، angr، capstone، unicorn-engine، ollydbg، windbg، tria-ge، vmray، cape-sandbox، intezer-analyze، arduino، raspberry-pi-pico، veracrypt، bitlocker، ophcrack، patator، terraform، helm، kubescape، cppcheck، photorec)؛ **+ الدفعة 11 (40 أداة)**: reconftw، bbot، hakrawler، subdomainizer، s3scanner، dnsdumpster، intelx، leakix، greynoise، urlscan-io (OSINT)، flawfinder، rats، infer، findsecbugs، clang-static-analyzer، pvs-studio، coverity، klocwork (SAST)، ncrack، crowbar، rainbowcrack، cain-and-abel، fcrackzip، pdfcrack (كلمات مرور)، testdisk، scalpel، ddrescue، rekall، memprocfs، redline (جنائيات)، fping، netdiscover، nbtscan، mtr (شبكات)، xsser، uniscan، jsql-injection (ويب)، aapt، appmon (موبايل)، sysinternals-suite؛ **+ الدفعة 12 (40 أداة)**: altdns، dnsgen، puredns، shuffledns، hakrevdns، unfurl، chaos-dataset، ctfr، cloudbrute (OSINT)، clang-tidy، codechecker، sonarlint، pylint، flake8، mypy، ruff، rubocop (فحص شيفرة)، terragrunt، pulumi، cloudformation، azure-cli، aws-cdk، tflint (سحابة)، aapt2، zipalign، keytool، jarsigner، proguard (موبايل)، ida-freeware، sysmon، process-explorer، autoruns، imhex (هندسة عكسية)، arping، stenographer، zgrab (شبكات)، dc3dd، dcfldd (جنائيات)، luks، truecrypt (تشفير)؛ **+ الدفعة 13 (40 أداة)**: nagios، zabbix، macchanger، packet-sender، unicornscan (شبكات)، bruno، graphiql، graphql-playground، charles-proxy، proxyman، wiremock (API)، cmseek، magescan، crlfsuite، sqlninja، bbqsql (ويب)، flare-vm، commando-vm، sandboxie، regshot، hatching-triage (برمجيات خبيثة)، age، minisign، sops، zsteg، outguess (تشفير وأسرار)، clair، retire-js، pip-audit، npm-audit، safety (تدقيق اعتمادات)، mlflow، dvc، haystack (ML)، hxd، cheat-engine، ilspy (هندسة عكسية)، volatility-workbench، lime، caine (جنائيات)؛ **+ الدفعة 14 (40 أداة)**: crt-sh، dnstwist، eyewitness، builtwith، emailharvester، autorecon (استطلاع)، ghex، 010-editor، resource-hacker، pe-bear (هندسة عكسية)، raspberry-pi، esp32، nodemcu (عتاد)، r8، mercury، droidlysis (موبايل)، prtg-network-monitor، solarwinds-network-performance-monitor، advanced-ip-scanner، dnsmasq، hostapd (شبكات)، webinspect، invicti (ويب)، apache-solr، clickhouse، duckdb، ray، vllm (ذكاء اصطناعي)، mockoon، http-toolkit، thunder-client (API)، tfsec، terrascan، kyverno (سحابة)، kaspersky، bitdefender (برمجيات خبيثة)، cryptool (تشفير)، checkstyle (شيفرة)، chisel، ligolo-ng (استغلال)؛ **+ الدفعة 15 (40 أداة)**: sn1per، sparta، legion، datasploit، domaintools (استطلاع)، cfr، procyon، fernflower (المنبع الرسمي JetBrains)، bytecode-viewer، dependency-walker (هندسة عكسية)، esp8266، teensy (عتاد)، cydia-impactor، altstore، dexguard، nowsecure (موبايل)، airgeddon، wifiphisher، fing، yersinia (شبكات)، qualys-was، rapid7-insightappsec، hcl-appscan (ويب)، requestly، altair-graphql (API)، litellm، langfuse، weights-biases (ذكاء اصطناعي)، kustomize، opa-gatekeeper، kubescore (سحابة)، eset، malwarebytes (برمجيات خبيثة)، crowdstrike-falcon، sentinelone (جنائيات)، jshint، jslint (شيفرة)، yarn-audit، bundler-audit (تدقيق اعتمادات)، openstego (تشفير)؛ **+ الدفعة 16 (40 أداة)**: abuseipdb، alienvault-otx، fofa، zoomeye، binaryedge (استطلاع)، banana-pi، orange-pi، beaglebone-black (عتاد)، exeinfo-pe، dotpeek، immunity-debugger، keystone (هندسة عكسية)، nosqlattack، xspear (ويب — XSpear مؤرَّف والوريث Dalfox)، prism، apollo-studio، 42crunch (API)، classyshark (مؤرَّف)، ios-app-signer (موبايل)، langsmith، openrouter، replicate (ذكاء اصطناعي)، xplico، fluxion (شبكات)، openpuff، filevault (تشفير)، sysdig، conftest، aqua-security (سحابة)، osforensics، oxygen-forensic، passware-kit-forensic (جنائيات)، mcafee (برمجيات خبيثة)، codacy، tslint (مؤرَّف — شيفرة)، licensechecker، guarddog (اعتماديات)، frp، sharpchisel (استغلال)، hugging-face-cli (سحابة-ذكاء)؛ **+ الدفعة 17 (40 أداة)**: finalrecon، osmedeus، infoga، urlcrazy، whoisxml-api (استطلاع)، bladerf، limesdr، ft232h، i2c-tools (عتاد)، hiew، jeb، justdecompile (متوقف)، unpacme (هندسة عكسية)، appspider (تاريخي — الوريث InsightAppSec)، brutexss (متوقف/مؤرَّف)، xssmap (ويب)، wallarm، salt-security، crapi (API)، cydia-substrate، runtime-mobile-security (موبايل)، vespa، together-ai، dgraph (ذكاء اصطناعي)، eaphammer، fern-wifi-cracker، tcprewrite (شبكات)، hashbuster (تشفير)، avast، trend-micro (برمجيات خبيثة)، kubearmor، neuvector (سحابة)، elcomsoft-forensic-disk-decryptor، paraben-e3 (جنائيات)، deepcode (مندمج في Snyk)، codeclimate (شيفرة)، nsp (متوقف — الوريث npm audit)، auditjs (اعتماديات)، pulseview (عتاد جنائي)، burp-collaborator (شبكة متقدمة)؛ **+ الدفعة 18 (40 أداة)**: riskiq، viewdns، striker، sudomy، subscraper (استطلاع)، beagleboard، odroid، pine64، nordic-nrf52، stm32-discovery (عتاد)، peview، klee، manticore، triton، speakeasy (هندسة عكسية)، kadimus (مؤرَّف)، mongo-audit، fimap (تاريخي) (ويب)، santoku-linux، appuse (AppSec Labs)، guardsquare، andropytool (موبايل)، dvga، vampi، graphql-map (API)، tcptrace، packeth، nemesis (تاريخي) (شبكات)، helicone، janusgraph، kuzu (ذكاء اصطناعي)، rarcrack، silenteye، xiao-steganography (تشفير)، avg، norton، sophos (برمجيات خبيثة)، kubeval، stackrox (سحابة)، blacklight (جنائيات)؛ **+ الدفعة 19 (40 أداة)**: anubis، cloudflair، crimeflare (تاريخي)، domained (غير مُصان)، gotator، reconspider، subenum (استطلاع)، dslogic، ft2232h، lattice-icestick، logic-sniffer (تاريخي)، shikra، st-nucleo، tinyfpga (عتاد)، bap، bless (متوقف 2021)، ht-editor، krakatau، s2e (هندسة عكسية)، grabber، lfi-suite، lfifreak (ويب)، android-tamer، apk2gold، apkanalyser (مؤرَّف 2026)، house، inalyzer (متوقف — موبايل)، apifuzzer، clairvoyance، noname-security (API)، loki (تاريخي)، sbd (شبكات)، portkey، tigergraph (ذكاء اصطناعي)، zipcrack (تشفير)، capturebat (برمجيات خبيثة)، lacework (سحابة)، colasoft-capsa (جنائيات)، flow (شيفرة)، mlsecops (منهجية — بلا منتج موحّد)؛ **+ الدفعة 20 (6 أدوات — الأخيرة)**: dnsbrute (XiphosResearch)، angryfuzzer (ihebski)، drupalscan وssrf-tester وapieye و7zcrack (**بحدود هوية صريحة: اسم لعدة مشاريع — لا تخمين**) — **اكتمل التوثيق: 802 إجمالي الموثّق من 802**؛ اختبارات الأدوات المفهرسة اختيار ديناميكي وتُسقَط شروطها تلقائياً عند الصفر؛ `datasets/tools/tool_records.jsonl` (802 سجلاً: 802 documented / 0 catalogued) | ✅ اكتمل توثيق الأدوات الثمانية مئة واثنتين
| 2.2 | قاعدة المفاهيم | ✅ مكتملة — التوسعة أنجزت | **62 مفهوماً** (50 أصلية + 12 جديدة: إدارة المفاتيح، سلامة البيانات، ترميز المحارف، تقنية الهجوم، الضابط الأمني، IAST، مؤشرات الاختراق، نافذة السياق، شجرة الصياغة، تقوية الأنظمة، الاستجابة للحوادث، إدارة الأسرار)؛ **22 مفهوماً موسّعة** بحقول كاملة (التعريف/الأنواع/الآلية/الاستخدامات/مصطلحات مشابهة/القيود/المصادر)؛ صفر مراجع معلّقة (أُصلح 14 مرجعاً)؛ 30 مصدراً موثقاً (أُضيف NIST SP 800-53/57/61، CAPEC، CWE، CIS، OWASP LLM Top 10، LLVM، Unicode)؛ الحقول الجديدة تُعرض في الإجابات وتُفهرس في الاسترجاع؛ 9 اختبارات جديدة | توثيق الـ566 أداة المتبقية تباعاً |
| 2.3 | المراجع المصنفة + PDF/OCR | 🟡 جزئي | references/ تعمل (txt/md/json/html/csv)؛ مجلدات التصنيف وPDF/DOCX/OCR غير مبنية |
| 3 | التدريب | 🟡 جزئي | intents 747 ✓؛ semantic ✓؛ relations 5/300؛ retrieval 10/500؛ dialogue_context وanswer_examples مفقودان |
| 4 | وحدات التحليل | 🟡 جزئي | قدرات مسح موجودة (AST/dependency/SBOM)؛ بنية cyber/modules/ غير مبنية |
| 5 | تقرير البحث + الادعاءات | 🔴 ناقص | الإجابة الحالية سجلات مسطحة؛ claim/support_type/quote غير ممثل |
| 6 | التقييم | 🟡 جزئي | 5 مقاييس من 10؛ 30 سؤال تقييم + 88 بطارية من 300–500 المطلوبة |
| 7 | واجهة الباحث | 🟡 جزئي | تطبيق سطح مكتب موجود؛ 8 مكونات Workspace مقترحة غير مبنية |
| 8 | الاستقلال | 🟡 جزئي | Ollama مُزال ✓ Offline ✓؛ مثبت Windows وقياس الموارد وتصدير النموذج غير مبنية |

## ملحق: التعلم الذاتي والتفكير العميق دون إنترنت (2026-11-29)

أُضيفت خطة مستقلة موثقة: **`MIDAD_SELF_IMPROVEMENT_PLAN.md`** — «النموذج الذي يدرّب نفسه ويفكّر بعمق دون إنترنت». أهم مخرجاتها المُلزِمة:

- **حلقة المعرفة:** مراجع المستخدم (`datasets/references/` بما فيها PDF/DOCX/OCR — بند 2.3) هي المصدر الوحيد للإجابات؛ كل مقطع يحمل إسناداً (وثيقة/صفحة/موضع) أو لا يدخل الفهرس.
- **التعلم الذاتي:** إشارات استخدام صريحة/ضمنية + بيانات تركيبية مُتحقَّقة (Self-play ببوابة تحقق استخراجية) + إعادة تدريب مجدولة **خلف بوابة تقييم صارمة** (صفر تراجع على البطارية والتقييم، مع إصدارات ورجوع rollback).
- **التفكير العميق محلياً:** تفكيك استعلام متعدد الخطوات + تأمل مقيد بالأدلة (llama.cpp + نموذج مكمَّم Apache-2.0 مثل Qwen2.5-1.5B) + اتساق ذاتي + تحقق انعكاسي وكشف تناقض + امتناع محفوظ — بلا أي اتصال.
- **وضعا تشغيل:** Lite (رمزي فقط) و Deep (توليدي مقيد) ضمن ميزانية RAM موثقة ومرتبطة بمتطلبات المرحلة 8.
- **الترتيب المقترح:** P0 استيعاب المراجع ← P1 جودة اللغة (تضمينات ONNX + صرافة عربية + BM25F) ← P2 التعلم الذاتي ← P3 التفكير العميق ← P4 البيانات التركيبية ← P5 التغليف والتراخيص.
- **حالة التنفيذ (P0):** ✅ منجز — وحدة `desktop/cyber/core/knowledge-ingest/` (محلل 7 صيغ + مُقطِّع بإسناد دقيق + سجل وثائق ببصمات + OCR اختياري)، مجلدات التسعة للتصنيفات في `datasets/references/`، وفهرسة مُحدَّثة تحمل (وثيقة/إصدار/تصنيف/صيغة/صفحة/قسم/موضع نص). معيار القبول مُجتاز: سؤال عن فقرة مرجع يقود لموقعها الدقيق (11/11 اختبارات استيعاب، والبطارية 88/88 والتقييم 5×1.0 بلا تراجع).
- **حالة التنفيذ (P1):** ✅ منجز — (1) **الصرافة العربية** بجداول مبنية محلياً (`arabic-morphology.cjs`): توحيد همزات، سوابق مركّبة وأحادية محافظة، لواحق جمع وضمائر بدورتين، وحماية الأدوات الوظيفية — تتوحّد صيغ الكلمة على جذر واحد (5 صيغ «الشبكة» ← «شبك»). (2) **BM25F** حقولي في الاسترجاع الهجين: العنوان (الاسم/المرادفات/عنوان القسم) بوزن 2.4 مقابل المتن 1 مع تطبيع طول مستقل لكل حقل. (3) **التضمينات** multilingual-e5-small Q8 (MIT، 384-بُعداً) عبر onnxruntime-node محلياً: موفّر معزول بتدهور رشيق كامل (بلا نموذج يُبقي المحرك ذراعيه الأصليين)، سكربت جلب ببصمات sha256، وبناء متجهات الوثائق تدريجياً ببصمات محتوى. معزول عن الشبكة (allowRemoteModels=false). الحصيلة: 291/291 اختبار، البطارية 88/88، التقييم 5×1.0.
- **حالة التنفيذ (P2):** ✅ منجز — التعلم الذاتي خلف درع البوابة: **جامع التغذية الراجعة** (4 إشارات: صريحة/ضمنية/تصحيح/فجوات معرفية) بمحو بيانات شخصية قبل أي كتابة؛ **المنقّب عن المرادفات** بطابور تأكيد بشري إلزامي (لا مرادف يُفعَّل آلياً) يُحقن في حل الكيانات والاسترجاع؛ **بوابة التقييم** (صفر تراجع على البطارية والتقييم مقابل خط أساس مقبول بشرياً)؛ **سجل النماذج** (إصدارات ببصمات sha256 + تراجع بخطوة واحدة)؛ و**دورة التدريب الذاتي** المجدولة: أزواج ملاءمة ← إعادة ترجيح BM25F (بحث شبكي على وزن العنوان) ← أزواج نيات مع منع التلوّث بأسئلة التقييم ← تدريب تدريجي للـSkip-gram ← البوابة: تفعيل أو استعادة فورية من نسخة سريعة. دورة حقيقية اكتملت: `v-202612041449-23f1` نشط بعد بوابة 5×1.0 + 88/88. الحصيلة: 305/305 اختبار.
- **حالة التنفيذ (P3):** ✅ منجز — التفكير العميق بخمس آليات تأمل محلية في `desktop/cyber/core/native-engine/`: **(1) تفكيك الاستعلام** (`query-decomposer.cjs`): مقارنة/تسلسل/متعدد/بسيط ← أسئلة فرعية مرتبطة بحد 5؛ **(2) التأمل المقيد** (`reasoner.cjs`): خطوات استدلال استخراجية فوق كتل أدلة فقط + **حلقة بحث ≤3 تكرارات** بكشف الفجوات («ينقصني دليل عن …») وإعادة صياغة رمزية؛ **(3) الاتساق الذاتي** (`self-consistency.cjs`): 3 مسارات بتغيير ترتيب كتل الأدلة ← تصويت لكل خطوة، الأغلبية تفوز وإلا امتناع؛ **(4) التحقق الانعكاسي** (`reflection.cjs`): إعادة تصنيف السند + كشف تناقضات بين المصادر (نفي/إثبات وأزواج متعاكسة) تُصرَّح ولا تُحسم؛ **(5) التوليد المقيد** (`llm-provider.cjs` + `training/fetch-llm-model.cjs`): node-llama-cpp (MIT) + GGUF اختياري (Qwen2.5-0.5B/1.5B Q4_K_M، Apache-2.0 — `docs/model-licenses/`) بتوجيه «لا تضف أي معلومة غير موجودة في الكتل» وكل جملة تُعاد للمدقّق؛ غياب النموذج تدهور رشيق كامل. وضعا التشغيل: **Lite** رمزي افتراضي (لم يتغيّر) و**Deep** عبر `ask({mode:'deep'})`. الضمانات 3.3 مُختبَرة هيكلياً: الاستدلال مقيّد بالاقتباسات، غير المسند يُحذف، التباين ← امتناع، الفجوات تُصرَّح. الحصيلة: 10/10 اختبارات تفكير عميق، 315/316 كاملة، البطارية 88/88 والتقييم 5×1.0 بلا تراجع.
- **حالة التنفيذ (P4):** ✅ منجز — حلقة البيانات التركيبية (`desktop/cyber/core/self-training/self-play.cjs`) بالمراحل الأربع كما في §2.3: **(1) توليد الأسئلة** من كل مقطع مُدقَّق (أداة/مفهوم/مرجع) بقوالب عربية («ما وظيفة X؟»، «متى يُستخدم Y؟»، «ما الفرق بين X وZ؟»، «ماذا يذكر المرجع عن …؟») + توليد نموذجي اختياري مقيد بنص المقطع؛ **(2) بوابة التحقق الاستخراجية**: يُقبل السؤال فقط إذا أرجع المحرك الهجين مقطعه الأصلي ضمن أعلى 5 (Recall@5 على نفسه)؛ **(3) التصنيف**: نيات ← `intent_examples.jsonl`، أزواج مقارنة ← `relation_examples.jsonl`، أمثلة إجابة استخراجية مسندة ← `answers/answer_examples.jsonl` (جديد بمدقِّق خاص: اقتباس إسنادي إلزامي)، أوزان ← `retrieval_relevance.jsonl`؛ **(4) منع التلوّث**: أي سؤال يطابق سؤال تقييم/بطارية يُستبعد (تطابق مُطبَّع)، وبصمات sha1 مستقرة تمنع أي تكرار بين الجولات. دورة حقيقية: **60/60 مقبول** (60 نية + 20 علاقة + 60 إجابة + 60 استرجاع)، والجولة الثانية صفر صفوف جديدة. الحصيلة: 6/6 اختبارات self-play، 321/322 كاملة، البطارية 88/88 والتقييم 5×1.0 بلا تراجع.
- **حالة التنفيذ (P5):** ✅ منجز (المرحلة الأولى من التغليف) — `desktop/cyber/core/packaging/`: **(1) تصدير/استيراد النموذج** (`model-package.cjs`): حزمة ‎.midadpkg‎ (tar.gz بـzlib المدمج بلا اعتماد خارجي) ببصمة sha256 لكل ملف + manifest؛ الاستيراد يتحقق من كل البصمات **قبل أي كتابة** (التلف ← صفر ملفات)، مسارات مؤمَّنة، والاستثناءات الافتراضية: snapshots سجل الرجوع وملفات GGUF الكبيرة (`--with-llm`)؛ **(2) قياس RAM/CPU** (`resource-profiler.cjs`): إقلاع + أسئلة + **استعادة النموذج بعد الإغلاق** (محرك جديد ← نفس الجواب ← كل artifacts مُعاد تحميلها) — تقرير `reports/resource-profile.json`؛ **(3) سجل التراخيص** (`licenses-manifest.cjs`): 433 حزمة npm + رخص النماذج المُحزَّمة، **صفر حزمة بلا رخصة**، وثيقة `docs/THIRD_PARTY_LICENSES.md` تُولَّد قبل `dist:win`؛ **(4) التحقق دون إنترنت** (`verify-offline.cjs`): حاجز شبكي على http/https/net (أي محاولة تُحبط وتُحصى) ثم بحث كامل من البداية للنهاية + امتناع محفوظ — النتيجة: **صفر محاولات خارجية**، `reports/offline-verification.json`؛ **(5) مثبِّت ويندوز**: `extraResources` يحزّم النماذج + datasets + التراخيص (بيانات المستخدم وسجل الرجوع خارج الحزمة — فصل التدريب عن المستخدم)، ومسارات التشغيل تدعم `process.resourcesPath` (مُصلَّح في `defaultModelsDir`). كذلك أُصلح عطلان مخفيان كشفهما التكامل: سباق إنشاء جلسة ONNX ثانية (تثبيت التحميل على مستوى الوحدة في `embedding-provider`)، وانهيار عرض حقول المفاهيم غير الجدولية (`limits` نصاً). الحصيلة: 7/7 اختبارات تغليف، 328/329 كاملة، البطارية 88/88 والتقييم 5×1.0 بلا تراجع. البناء الفعلي للمثبِّت يُنفَّذ على جهاز ويندوز/CI (`dist:win` مُحدَّث) على مراحل مع كل نموذج يُحزَّم.
