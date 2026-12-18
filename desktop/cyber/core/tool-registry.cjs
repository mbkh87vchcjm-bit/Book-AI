'use strict';

/*
 * سجل أدوات الأمن السيبراني دون اتصال — الأسماء مستوردة من جرد الباحث ومن موسوعة
 * الباحث التدريبية (ملفا «جميع الأدوات» و«الجزء الثاني»: 798 أداة، بيانات مؤلفة
 * من الباحث وليست مراجع خارجية). ملاحظات القدرة تُذكر للمراجَع فقط؛ وكل أداة
 * تبقى غير قابلة للتنفيذ. المراجَع فقط ينال وصفاً فنياً؛ وما عداه يبقى صريحاً
 * بأنه قيد المراجعة حتى لا يختلق المساعد حقائق تنفيذ أو سلامة أو توافق.
 */

const RESEARCHER_CATALOGUE=require('./researcher-catalogue.cjs');
const Normalizer=require('./native-engine/text-normalizer.cjs');

const CATEGORIES = Object.freeze([
  {id:'osint',name:'الاستطلاع والمعلومات مفتوحة المصدر',english:'OSINT & Reconnaissance'},
  {id:'network',name:'تحليل الشبكات',english:'Network Analysis'},
  {id:'web-api',name:'أمن الويب وواجهات API',english:'Web & API Security'},
  {id:'passwords',name:'تحليل كلمات المرور والبصمات',english:'Password & Hash Auditing'},
  {id:'wireless',name:'الشبكات اللاسلكية',english:'Wireless Security'},
  {id:'mobile',name:'أمن تطبيقات الهاتف',english:'Mobile Security'},
  {id:'windows-ad',name:'Windows وActive Directory',english:'Windows & Active Directory'},
  {id:'reverse',name:'الهندسة العكسية وتحليل البرمجيات',english:'Reverse Engineering & Malware Analysis'},
  {id:'forensics-hardware',name:'الأدلة الجنائية والعتاد',english:'Digital Forensics & Hardware'},
  {id:'cloud-ai',name:'السحابة والذكاء الاصطناعي',english:'Cloud & AI'},
  {id:'fuzzing',name:'اختبار المتانة وFuzzing',english:'Fuzzing & Robustness Testing'},
  {id:'binary',name:'تحليل البرامج الثنائية',english:'Binary Analysis'},
  {id:'threat-intel',name:'استخبارات التهديدات',english:'Threat Intelligence'},
  {id:'cloud-kubernetes',name:'أمن السحابة وKubernetes',english:'Cloud & Kubernetes Security'},
  {id:'ai-security',name:'أمن أنظمة الذكاء الاصطناعي',english:'AI Security'},
  {id:'radio-hardware',name:'العتاد والراديو',english:'Hardware & Radio'},
  {id:'advanced-network',name:'تحليل الشبكات المتقدم',english:'Advanced Network Research'},
  {id:'analysis',name:'التحليل المتقدم',english:'Advanced Analysis'},
  {id:'code-analysis',name:'تحليل الكود وسلسلة توريد البرمجيات',english:'Code & Software Supply Chain Analysis'},
  // تصنيفات موسوعة الباحث التدريبية — مطابقة لبنية الموسوعة كما أنشأها الباحث
  {id:'api',name:'واجهات API وخدمات الويب',english:'API & Web Services'},
  {id:'malware',name:'تحليل البرمجيات الخبيثة',english:'Malware Analysis'},
  {id:'hardware',name:'العتاد والأنظمة المدمجة',english:'Hardware & Embedded'},
  {id:'cloud',name:'السحابة والحاويات',english:'Cloud & Containers'},
  {id:'forensics',name:'التحليل الجنائي والاستجابة للحوادث',english:'Forensics & DFIR'},
  {id:'sast',name:'تحليل الشيفرة الساكن',english:'Static Application Security Testing'},
  {id:'sca',name:'تحليل الاعتماديات',english:'Software Composition Analysis'},
  {id:'ai-knowledge',name:'الذكاء الاصطناعي والبحث المعرفي',english:'AI & Knowledge'},
  {id:'exploitation',name:'الاستغلال وما بعد الاختراق وActive Directory',english:'Exploitation & Post-Exploitation'}
]);

const GROUPS = {
  osint:['Subfinder','Amass','httpx','Naabu','Nuclei','theHarvester','Shodan','Censys','Recon-ng','SpiderFoot','Photon','Sherlock','Holehe','GHunt','Metagoofil','WhatWeb','DNSRecon','DNSenum','Fierce','dig','Whois','Wappalyzer','Netcraft','Hunter','FOCA'],
  network:['Nmap','Masscan','RustScan','Netcat','Socat','Hping3','tcpdump','TShark','Zeek','Suricata','Snort','Ettercap','Bettercap','arpspoof','dsniff'],
  'web-api':['Burp Suite','OWASP ZAP','Caido','ffuf','Gobuster','Dirsearch','Dirb','Wfuzz','SQLmap','Dalfox','XSStrike','Nikto','WPScan','JoomScan','Commix','SSRFmap','Gopherus','Postman','InQL','Kiterunner','Arjun','JWT Tool','Autorize','Param Miner','GraphQL Voyager'],
  passwords:['Hashcat','John the Ripper','Hydra','Medusa','HashID','Hash-Identifier','CrackMapExec','Impacket','Responder','CeWL'],
  wireless:['Aircrack-ng','Airmon-ng','Airodump-ng','Aireplay-ng','Wifite','Reaver','Bully','Kismet'],
  mobile:['MobSF','Frida','Objection','JADX','APKTool','ADB','APKSigner','AndroGuard','Genymotion','Scrcpy'],
  'windows-ad':['BloodHound','SharpHound','LinPEAS','WinPEAS','Metasploit','PowerSploit / PowerView','Mimikatz','Ntdsutil','Enum4linux','Smbmap','Smbclient','Ldapsearch'],
  reverse:['Ghidra','IDA Pro','Radare2','Rizin','x64dbg','dnSpy','JD-GUI','YARA','Cuckoo','REMnux','Binwalk','Strings'],
  'forensics-hardware':['Autopsy','Sleuth Kit','Volatility','FTK Imager','ExifTool','Foremost','Flashrom','OpenOCD','Firmwalker','ChipWhisperer','PulseView','SageMath'],
  'cloud-ai':['ScoutSuite','Prowler','Trivy','Kube-bench','AWS CLI','Google Cloud CLI','CyberChef','Ollama','LangChain','ChromaDB','FAISS','Hugging Face CLI'],
  fuzzing:['AFL++','libFuzzer','Honggfuzz','Boofuzz','Radamsa','Peach Fuzzer','Syzkaller','TriforceAFL','Wapiti'],
  binary:['pwntools','GDB + GEF','pwndbg','ROPgadget','ropper','one_gadget','checksec','Peda','Exploit-DB / SearchSploit'],
  'threat-intel':['MISP','OpenCTI','TheHive','Cortex','YARA-X','Sigma','Velociraptor','KAPE','GRR','osquery'],
  'cloud-kubernetes':['Pacu','CloudGoat','Kube-hunter','Falco','Checkov','CloudSploit'],
  'ai-security':['Adversarial Robustness Toolbox (ART)','CleverHans','TextAttack','Garak','Promptfoo','PyRIT','Counterfit','MLSecOps'],
  'radio-hardware':['HackRF One','RTL-SDR','GreatFET','Proxmark3','Flipper Zero','Ubertooth','Crazyradio','JTAGulator','Bus Pirate'],
  'advanced-network':['Interactsh','Burp Collaborator','DNSx','Subzy','Katana','Gowitness','Aquatone','Gospider','Waybackurls'],
  analysis:['Bulk Extractor','Binary Ninja'],
  'code-analysis':['Semgrep','Tree-sitter','Gitleaks','OSV-Scanner','Syft','Grype']
};

const ALIASES = Object.freeze({
  'ghidra pro':'Ghidra','volatility3':'Volatility','autopsy pro':'Autopsy',
  'sleuth kit pro':'Sleuth Kit','binwalk pro':'Binwalk','frida pro':'Frida',
  'objection pro':'Objection','chipwhisperer pro':'ChipWhisperer',
  'prowler pro':'Prowler','scoutsuite pro':'ScoutSuite','ffuf-fuzz':'ffuf',
  'metasploit-db':'Metasploit','gdb-peda':'Peda','gdb peda':'Peda',
  'gcloud cli':'Google Cloud CLI','vol.py':'Volatility','pulse view':'PulseView',
  'kube-bench run':'Kube-bench','yara x':'YARA-X','hash identifier':'Hash-Identifier',
  // أدوات مكررة بين موسوعة الباحث والجرد القديم — أداة واحدة بعدة أسماء
  // (سابقة: «GDB GEF» = «GDB + GEF»)؛ الأسماء البديلة تبقى قابلة للبحث
  'john':'John the Ripper','gcp cli':'Google Cloud CLI','art':'Adversarial Robustness Toolbox (ART)',
  'powersploit':'PowerSploit / PowerView','exploit-db':'Exploit-DB / SearchSploit',
  'searchsploit':'Exploit-DB / SearchSploit'
});

// التوحيد الموحّد: النصي العبري للقواعد مشترك مع المحرك (text-normalizer)
const normalize = (value) => Normalizer.normalize(value);
function slug(value) {
  return normalize(value).replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'') || 'tool';
}

const DETAILS = require('./tool-details.cjs');

const categoryById = new Map(CATEGORIES.map((item)=>[item.id,item]));
const toolsById = new Map();
for (const categoryId of Object.keys(GROUPS)) {
  const category = categoryById.get(categoryId);
  for (const originalName of GROUPS[categoryId]) {
    const canonicalName = ALIASES[normalize(originalName)] || originalName;
    const id = slug(canonicalName);
    let tool = toolsById.get(id);
    if (!tool) {
      const detail = DETAILS[id] || null;
      tool = {
        id, name:canonicalName, aliases:[], category:categoryId,
        categories:[categoryId], categoryName:category.name, categoryEnglish:category.english,
        knowledgeStatus:detail?'reviewed-summary':'catalogued-needs-review',
        reviewStatus:detail?(detail.reviewStatus||'documented'):'catalogued',
        summary:detail?detail.summary:'اسم الأداة وارد في قائمة الباحث؛ لم تكتمل مراجعة توثيقها الفني بعد.',
        purpose:detail?detail.purpose:null,
        inputs:detail?detail.inputs:[], outputs:detail?detail.outputs:[],
        supportedPlatforms:detail?(detail.supportedPlatforms||[]):[],
        dependencies:detail?(detail.dependencies||[]):[],
        offline:detail?detail.offline:'غير متحقق؛ لا تفترض أن الأداة تعمل دون اتصال.',
        network:detail?detail.network:'غير متحقق؛ راجع طريقة التشغيل والاتصالات قبل اعتمادها.',
        risk:detail?detail.risk:'التنفيذ غير مفعّل. يلزم تقييم المخاطر والتراخيص والتفويض قبل أي دمج.',
        limits:detail?detail.limits:'لم تتم مراجعة الحدود والقيود لهذه الأداة بعد.',
        relatedTools:detail?(detail.relatedTools||[]):[],
        documentation:detail?(detail.documentation||detail.docs||null):null,
        toolVersion:detail?(detail.toolVersion||null):null,
        lastReviewed:detail?(detail.lastReviewed||null):null,
        executionEnabled:false, source:'doctor-provided-inventory'
      };
      toolsById.set(id,tool);
    } else if (!tool.categories.includes(categoryId)) {
      tool.categories.push(categoryId);
    }
    if (normalize(originalName)!==normalize(canonicalName) && !tool.aliases.includes(originalName)) tool.aliases.push(originalName);
  }
}
for (const [alias,canonical] of Object.entries(ALIASES)) {
  const tool = toolsById.get(slug(canonical));
  if (tool && !tool.aliases.includes(alias)) tool.aliases.push(alias);
}

// ————— دمج موسوعة الباحث التدريبية: 798 أداة من ملفي الباحث —————
// البيانات مؤلفة من الباحث (وليست مراجع خارجية)؛ كل أداة جديدة تُسجَّل صراحةً بأنها
// «قيد المراجعة» مع ملاحظة الدفعة وفئة الموسوعة، ولا تُختلق لها أي حقائق فنية.
for (const item of RESEARCHER_CATALOGUE.ITEMS) {
  const categoryId = RESEARCHER_CATALOGUE.CATEGORY_MAP[item.catEn].id;
  const category = categoryById.get(categoryId);
  const canonicalName = ALIASES[normalize(item.name)] || item.name;
  // الهوية هي slug الاسم (منطق السجل نفسه): «GDB GEF» و«GDB + GEF» أداة واحدة
  const id = slug(canonicalName);
  let tool = toolsById.get(id);
  if (!tool) {
    // أي أداة موثّقة في DETAILS تحصل على تفاصيلها أياً كان مسار بنائها
    const detail = DETAILS[id] || null;
    tool = {
      id, name:canonicalName, aliases:[], category:categoryId,
      categories:[categoryId], categoryName:category.name, categoryEnglish:category.english,
      knowledgeStatus:detail?'reviewed-summary':'catalogued-needs-review',
      reviewStatus:detail?(detail.reviewStatus||'documented'):'catalogued',
      summary:detail?detail.summary:`الأداة مسجلة في موسوعة الباحث ضمن فئة «${item.catAr}»${item.note?` (${item.note})`:''}؛ تفاصيلها الفنية قيد المراجعة.`,
      purpose:detail?detail.purpose:null,
      inputs:detail?detail.inputs:[], outputs:detail?detail.outputs:[],
      supportedPlatforms:detail?(detail.supportedPlatforms||[]):[],
      dependencies:detail?(detail.dependencies||[]):[],
      offline:detail?detail.offline:'غير متحقق؛ لا تفترض أن الأداة تعمل دون اتصال.',
      network:detail?detail.network:'غير متحقق؛ راجع طريقة التشغيل والاتصالات قبل اعتمادها.',
      risk:detail?detail.risk:'لم تُراجَع مخاطر هذه الأداة بعد ضمن موسوعة الباحث.',
      limits:detail?detail.limits:'لم تتم مراجعة الحدود والقيود لهذه الأداة بعد.',
      relatedTools:detail?(detail.relatedTools||[]):[],
      documentation:detail?(detail.documentation||detail.docs||null):null,
      toolVersion:detail?(detail.toolVersion||null):null,
      lastReviewed:detail?(detail.lastReviewed||null):null,
      executionEnabled:false, source:'researcher-mawsoua-inventory',
      researcherNote:item.note||null
    };
    toolsById.set(id, tool);
  } else {
    if (!tool.categories.includes(categoryId)) tool.categories.push(categoryId);
    if (item.note && !tool.researcherNote) tool.researcherNote = item.note;
    if (normalize(item.name)!==normalize(canonicalName) && !tool.aliases.includes(item.name)) tool.aliases.push(item.name);
  }
}

const TOOLS = Object.freeze(Array.from(toolsById.values()).map((tool)=>Object.freeze({
  ...tool, aliases:Object.freeze(tool.aliases.slice()), categories:Object.freeze(tool.categories.slice()),
  inputs:Object.freeze(tool.inputs.slice()), outputs:Object.freeze(tool.outputs.slice()),
  supportedPlatforms:Object.freeze((tool.supportedPlatforms||[]).slice()),
  dependencies:Object.freeze((tool.dependencies||[]).slice()),
  relatedTools:Object.freeze((tool.relatedTools||[]).slice())
})));
const categoryOrder = new Map(CATEGORIES.map((item,index)=>[item.id,index]));

function publicTool(tool) {
  return {
    id:tool.id,name:tool.name,aliases:tool.aliases.slice(),category:tool.category,
    categories:tool.categories.slice(),categoryName:tool.categoryName,categoryEnglish:tool.categoryEnglish,
    knowledgeStatus:tool.knowledgeStatus,reviewStatus:tool.reviewStatus||'catalogued',
    summary:tool.summary,purpose:tool.purpose,
    inputs:tool.inputs.slice(),outputs:tool.outputs.slice(),
    supportedPlatforms:(tool.supportedPlatforms||[]).slice(),
    dependencies:(tool.dependencies||[]).slice(),
    offline:tool.offline,network:tool.network,
    risk:tool.risk,limits:tool.limits,
    relatedTools:(tool.relatedTools||[]).slice(),
    documentation:tool.documentation,
    toolVersion:tool.toolVersion||null,lastReviewed:tool.lastReviewed||null,
    executionEnabled:false,source:tool.source,researcherNote:tool.researcherNote||null
  };
}
function categoryMatches(tool,categoryId) {
  return !categoryId || categoryId==='all' || tool.categories.includes(categoryId);
}

const STOP_WORDS = new Set([
  'ما','ماذا','هي','هو','هل','كيف','متى','اين','لماذا','اريد','ابغى','احتاج','محتاج',
  'اي','ايش','التي','الذي','هذا','هذه','ذلك','مع','من','في','على','الى','عن','ثم',
  'هل','لي','ليكون','يكون','يمكن','ممكن','افضل','مناسب','مناسبة','اداة','ادوات',
  'the','a','an','and','or','to','for','of','is','are','what','which','how','when',
  'where','why','can','could','should','would','please','help','me','i','we','my',
  'حاله','الطقس','طقس','اليوم','غدا','مدينه','صنعاء','احوال','الاحوال',
  'غير','مرتبط','باي','مسجله','مستخدم','مستخدمين','المشروع',
  'use','using','tool','tools','best','need','want','with','from','into','about'
]);

const TOKEN_SYNONYMS = Object.freeze({
  'كود':['code','source','sourcecode'],
  'الكود':['code','source','sourcecode'],
  'شيفرة':['code','source','sourcecode'],
  'الشيفرة':['code','source','sourcecode'],
  'برمجي':['code','program','source'],
  'برمجية':['code','program','source'],
  'تحليل':['analysis','analyze','review','audit'],
  'فحص':['scan','review','audit','analysis'],
  'مراجعة':['review','audit','analysis'],
  'ثغرات':['vulnerability','vulnerabilities','weakness'],
  'ثغرة':['vulnerability','weakness'],
  'امان':['security','secure'],
  'امن':['security','secure'],
  'شبكة':['network','traffic'],
  'شبكات':['network','traffic'],
  'منافذ':['ports','port'],
  'اندرويد':['android','apk','mobile'],
  'هاتف':['mobile','android','apk'],
  'تطبيق':['application','app'],
  'ذاكرة':['memory','dump','volatility'],
  'تبعيات':['dependency','dependencies','sbom'],
  'اعتماديات':['dependency','dependencies','sbom'],
  'حزم':['packages','dependencies'],
  'سجل':['logs','log','events'],
  'سجلات':['logs','log','events'],
  'ملفات':['files','file'],
  'ملف':['file','files'],
  'جنائي':['forensics','forensic'],
  'جنائية':['forensics','forensic'],
  'حاويات':['containers','docker','kubernetes'],
  'سحابة':['cloud','aws','azure','gcp'],
  'لاسلكي':['wireless','wifi'],
  'واي':['wifi','wireless'],
  'كلمات':['password','hash'],
  'مرور':['password','credential']
});

const INTENTS = Object.freeze([
  {cues:['تحليل الكود','فحص الكود','مراجعة الكود','تحليل الشيفرة','فحص الشيفرة','الكود المصدري','source code analysis','static code analysis','static analysis','code review','sast'],tools:['semgrep','tree-sitter','gitleaks']},
  {cues:['تطبيق اندرويد','تطبيقات اندرويد','ملف apk','تحليل apk','android app','apk analysis','mobile application'],tools:['mobsf','jadx','apktool','androguard']},
  {cues:['ملف ذاكرة','تفريغ الذاكرة','تحليل الذاكرة','memory dump','memory forensics'],tools:['volatility']},
  {cues:['تحقيق جنائي رقمي','ادلة رقمية','صورة قرص','disk image','digital forensics','disk forensics'],tools:['autopsy','sleuth-kit','ftk-imager','foremost','bulk-extractor']},
  {cues:['قائمة مكونات البرمجيات','قائمة مكونات البرنامج','software bill of materials','sbom','مكونات البرنامج'],tools:['syft','grype','osv-scanner']},
  {cues:['ثغرات الاعتماديات','فحص الحزم','dependency vulnerabilities','dependency audit','فحص التبعيات'],tools:['osv-scanner','grype','trivy']},
  {cues:['اسرار في الكود','مفاتيح داخل الكود','رموز وصول مكشوفة','secret scanning','leaked secrets','api keys in source'],tools:['gitleaks']},
  {cues:['تحليل حركة الشبكة','ملف pcap','مراقبة الشبكة','network traffic analysis','pcap analysis'],tools:['zeek','suricata','tshark','tcpdump']},
  {cues:['جرد الشبكة','منافذ الشبكة','خدمات الشبكة','network inventory','port inventory'],tools:['nmap','naabu','rustscan','masscan']},
  {cues:['تطبيق ويب','موقع ويب','واجهات api','web application','web api','api security'],tools:['burp-suite','owasp-zap','caido','postman']},
  {cues:['تحليل dns','سجلات dns','dns records','dns analysis'],tools:['dnsrecon','dnsenum','dig']},
  {cues:['تحليل البرمجيات الخبيثة','عينة مشبوهة','ملف مشبوه','malware analysis','suspicious binary'],tools:['ghidra','yara','cuckoo','remnux','radare2']},
  {cues:['اختبار متانة البرنامج','اختبار المدخلات','fuzz testing','fuzzing','برنامج تجريبي'],tools:['afl','libfuzzer','honggfuzz','boofuzz','radamsa']},
  {cues:['مراجعة اعدادات السحابة','تدقيق السحابة','cloud security posture','cloud misconfiguration'],tools:['prowler','scoutsuite','checkov','trivy']},
  {cues:['امن نموذج الذكاء الاصطناعي','اختبار النموذج اللغوي','llm security','ai model security','prompt injection testing'],tools:['garak','promptfoo','pyrit','adversarial-robustness-toolbox-art','cleverhans']},
  {cues:['استخبارات التهديدات','مؤشرات الاختراق','threat intelligence','indicators of compromise','ioc'],tools:['misp','opencti','thehive','cortex']},
  {cues:['تحليل كلمات المرور','تدقيق كلمات المرور','password hash audit','hash analysis'],tools:['hashcat','john-the-ripper','hashid']},
  {cues:['تحليل لاسلكي','شبكة واي فاي','wifi analysis','wireless security'],tools:['kismet','aircrack-ng']},
  {cues:['البحث عن حسابات باسم المستخدم','البحث عن اسم مستخدم في المنصات','username osint','social media username'],tools:['sherlock']},
  {cues:['البحث عن معلومات البريد الالكتروني','تحليل بريد الكتروني','email osint','email address investigation'],tools:['holehe','ghunt','theharvester','hunter','spiderfoot']},
  {cues:['اكتشاف النطاقات الفرعية','حصر النطاقات الفرعية','subdomain enumeration','subdomain discovery'],tools:['subfinder','amass','dnsx','httpx','naabu']},
  {cues:['معلومات تسجيل النطاق','بيانات whois','domain registration lookup','dns records lookup'],tools:['whois','dig','dnsrecon','dnsenum']},
  {cues:['اكتشاف تقنيات الموقع','معرفة التقنيات المستخدمة في الموقع','website technology detection','web technology fingerprinting'],tools:['whatweb','wappalyzer','netcraft']},
  {cues:['تحليل بيانات ملفات المستندات','استخراج بيانات الصور الوصفية','document metadata analysis','file metadata'],tools:['metagoofil','foca','exiftool']},
  {cues:['تحليل علاقات active directory','علاقات المستخدمين والمجموعات في الدومين','active directory graph','ad relationship analysis','active directory'],tools:['bloodhound','sharphound']},
  {cues:['تحليل ملف jar','عرض كود java من jar','java decompiler','jar decompilation','java jar','decompiled source'],tools:['jd-gui']},
  {cues:['تحليل firmware','تحليل ملفات firmware','firmware analysis','firmware extraction','فحص ملف firmware','افحص ملف firmware'],tools:['binwalk','firmwalker']},
  {cues:['قواعد كشف السجلات','تحويل قواعد sigma','detection rules','security log detection'],tools:['sigma','yara','yara-x']},
  {cues:['تحليل سجلات الاجهزة','مراقبة الاجهزة الطرفية','endpoint telemetry','endpoint detection data'],tools:['osquery','velociraptor','kape']},
  {cues:['فحص حاويات docker','تحليل صور الحاويات','container image scan','kubernetes security posture'],tools:['trivy','kube-bench','falco']},
  {cues:['تحليل نموذج ذكاء اصطناعي','اختبار سلامة نموذج لغوي','llm red team evaluation','llm safety evaluation'],tools:['garak','promptfoo','pyrit','adversarial-robustness-toolbox-art']},
  {cues:['تحليل اشارات الراديو','استقبال اشارات راديوية','radio signal analysis','software defined radio'],tools:['rtl-sdr','hackrf-one','ubertooth']}
]);

function queryTokens(value) {
  const normalized = normalize(value);
  const original = normalized.split(' ').filter(Boolean);
  const expanded = new Set();
  for (const token of original) {
    if (token.length < 2 || STOP_WORDS.has(token)) continue;
    expanded.add(token);
    const withoutArticle = token.replace(/^(?:وال|بال|كال|فال|لل|ال)/,'');
    if (withoutArticle.length >= 2 && !STOP_WORDS.has(withoutArticle)) expanded.add(withoutArticle);
    const withoutShortPrefix = token.replace(/^[وبفكل]/,'');
    if (withoutShortPrefix.length >= 3 && !STOP_WORDS.has(withoutShortPrefix)) expanded.add(withoutShortPrefix);
    for (const synonym of TOKEN_SYNONYMS[token] || []) expanded.add(synonym);
  }
  return Array.from(expanded);
}


function meaningfulQueryTerms(query) {
  const terms = normalize(query).split(' ').filter(Boolean);
  const result = new Set();
  for (const token of terms) {
    const withoutArticle = token.replace(/^(?:وال|بال|كال|فال|لل|ال)/,'');
    const candidate = withoutArticle.length >= 2 ? withoutArticle : token;
    if (candidate.length >= 3 && !STOP_WORDS.has(candidate)) result.add(candidate);
  }
  return Array.from(result);
}

function intentBoost(tool, query) {
  let boost = 0;
  for (const intent of INTENTS) {
    const matched = intent.cues.some((cue) => {
      const phrase = normalize(cue);
      return phrase.length >= 3 && (' ' + query + ' ').includes(' ' + phrase + ' ');
    });
    if (matched && intent.tools.includes(tool.id)) boost = Math.max(boost, 32);
  }
  return boost;
}

function searchableFields(tool) {
  return {
    name: normalize(tool.name + ' ' + tool.id),
    aliases: normalize(tool.aliases.join(' ')),
    description: normalize([
      tool.categoryName,tool.categoryEnglish,tool.summary,tool.purpose || '',
      tool.inputs.join(' '),tool.outputs.join(' '),tool.offline,tool.network,
      tool.risk,tool.limits
    ].join(' '))
  };
}

function scoreTool(tool,query) {
  const q=normalize(query);
  if (!q) return 10;
  const name=normalize(tool.name);
  const aliases=tool.aliases.map(normalize);
  if (name===q || tool.id===slug(q)) return 120;
  if (aliases.includes(q)) return 110;
  if (name.includes(q) || aliases.some((alias)=>alias.length>=3 && q.includes(alias))) return 95;

  const fields=searchableFields(tool);
  const allText=fields.name+' '+fields.aliases+' '+fields.description;
  if (allText.includes(q)) return 85;

  const toolNames=[normalize(tool.name),tool.id].concat(tool.aliases.map(normalize)).filter(Boolean);
  const nameMentioned=toolNames.some((name)=>name.length>=3&&(' '+q+' ').includes(' '+name+' '));
  const intentScore=intentBoost(tool,q);
  const meaningful=meaningfulQueryTerms(q);
  if (meaningful.length<2 && !nameMentioned && intentScore===0) return 0;

  const tokens=queryTokens(q);
  if (!tokens.length) return 0;
  const nameTokens=new Set((fields.name+' '+fields.aliases).split(' ').filter(Boolean));
  const descriptionTokens=new Set(fields.description.split(' ').filter(Boolean));
  let score=0, matched=0;
  for (const token of tokens) {
    if (nameTokens.has(token)) {score+=7;matched+=1;}
    else if (descriptionTokens.has(token)) {score+=2.5;matched+=1;}
    else if (token.length>=4 && (fields.name+' '+fields.aliases).includes(token)) {score+=4;matched+=1;}
    else if (token.length>=4 && fields.description.includes(token)) {score+=1.5;matched+=1;}
  }
  score += intentScore;
  const coverage=matched/Math.max(1,tokens.length);
  score += coverage*12;
  return Math.round(score);
}
function searchTools(query,categoryId,limit) {
  const maximum=Number.isSafeInteger(limit)?Math.max(1,Math.min(limit,100)):40;
  const matches=TOOLS.map((tool)=>({tool,score:scoreTool(tool,query)}))
    .filter((item)=>item.score>=5&&categoryMatches(item.tool,categoryId))
    .sort((a,b)=>b.score-a.score||categoryOrder.get(a.tool.category)-categoryOrder.get(b.tool.category)||a.tool.name.localeCompare(b.tool.name));
  return {
    query:String(query||'').slice(0,200),category:categoryId||'all',total:matches.length,
    results:matches.slice(0,maximum).map((item)=>({...publicTool(item.tool),relevanceScore:item.score}))
  };
}
function getTool(idOrName) {
  const key=normalize(idOrName);
  const canonical=ALIASES[key];
  const target=canonical?slug(canonical):slug(key);
  const direct=toolsById.get(target);
  if (direct) return publicTool(direct);
  const found=TOOLS.find((tool)=>normalize(tool.name)===key||tool.aliases.some((alias)=>normalize(alias)===key));
  return found?publicTool(found):null;
}
function buildKnowledgeContext(question,maximum) {
  const result=searchTools(question,'all',maximum||8);
  const records=result.results.map((tool)=>({
    name:tool.name,category:tool.categoryName,knowledgeStatus:tool.knowledgeStatus,
    summary:tool.summary,purpose:tool.purpose,inputs:tool.inputs,outputs:tool.outputs,
    offline:tool.offline,network:tool.network,risk:tool.risk,limits:tool.limits,
    documentation:tool.documentation,executionEnabled:false,relevanceScore:tool.relevanceScore
  }));
  return {
    totalMatches:result.total,
    matched:records.length>0,
    retrievalMethod:'expanded-lexical-and-intent-rules',
    records,
    note:records.length
      ?'استخدم فقط السجلات المطابقة. إذا كانت الحالة catalogued-needs-review فلا توجد معلومات فنية مؤكدة عنها.'
      :'لم يعثر فهرس الأدوات المحلي على سجل مطابق لهذا السؤال. لا تخترع اسم أداة أو خصائصها.'
  };
}
function listCategories() {
  return CATEGORIES.map((category)=>({...category,count:TOOLS.filter((tool)=>tool.categories.includes(category.id)).length}));
}
module.exports={CATEGORIES,TOOLS,searchTools,getTool,buildKnowledgeContext,listCategories,normalize};
