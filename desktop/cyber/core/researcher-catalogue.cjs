'use strict';
// موسوعة أدوات الأمن السيبراني — بيانات الباحث التدريبية.
// المصدر: ملفا الباحث «موسوعة أدوات الأمن السيبراني (جميع الأدوات)» و«الجزء الثاني (أدوات أعمق)».
// هذه بيانات مؤلفة من الباحث نفسه وليست مراجع خارجية؛ تُدرَّب عليها مكونات مِداد وتُدمج في سجل الأدوات المحلي.
// الإجمالي: 629 + 169 = 798 أداة بدون أي تكرار بين الملفين أو داخلهما.

const ETHICS = "جميع الأدوات هنا للاستخدام الأخلاقي والمصرح به فقط - داخل نطاق Bug Bounty الخاص بـ Meta و Google أو في مختبرك الخاص، وبحسابات تجريبية فقط. لا تستخدمها على أنظمة لا تملك إذناً صريحاً لاختبارها.";

const CATEGORY_MAP = {"Recon / OSINT": {"id": "osint"}, "Network": {"id": "network"}, "Web": {"id": "web-api"}, "API": {"id": "api"}, "Mobile": {"id": "mobile"}, "Reverse Engineering": {"id": "reverse"}, "Reverse": {"id": "reverse"}, "Malware Analysis": {"id": "malware"}, "Malware": {"id": "malware"}, "Hardware": {"id": "hardware"}, "Crypto & Passwords": {"id": "passwords"}, "Crypto": {"id": "passwords"}, "Cloud": {"id": "cloud"}, "Forensics & DFIR": {"id": "forensics"}, "Forensics": {"id": "forensics"}, "SAST": {"id": "sast"}, "SCA": {"id": "sca"}, "AI & Knowledge": {"id": "ai-knowledge"}, "AI": {"id": "ai-knowledge"}, "Exploitation & Post-Exploitation / AD": {"id": "exploitation"}, "الاستغلال و C2": {"id": "exploitation"}, "Fuzzing": {"id": "fuzzing"}};

const ITEMS = [
  {
    "name": "Subfinder",
    "note": "أساسية",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Amass",
    "note": "أساسية",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "httpx",
    "note": "أساسية",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Naabu",
    "note": "أساسية",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Nuclei",
    "note": "أساسية",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "theHarvester",
    "note": "أساسية",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Shodan",
    "note": "أساسية",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Censys",
    "note": "أساسية",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Maltego",
    "note": "أساسية",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Recon-ng",
    "note": "أساسية",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "SpiderFoot",
    "note": "أساسية",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Photon",
    "note": "أساسية",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Sherlock",
    "note": "أساسية",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Holehe",
    "note": "أساسية",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Ghunt",
    "note": "أساسية",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Metagoofil",
    "note": "أساسية",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "WhatWeb",
    "note": "أساسية",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "DNSRecon",
    "note": "أساسية",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "DNSenum",
    "note": "أساسية",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Fierce",
    "note": "أساسية",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Dig",
    "note": "أساسية",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Whois",
    "note": "أساسية",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Wappalyzer",
    "note": "أساسية",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Netcraft",
    "note": "أساسية",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Hunter",
    "note": "أساسية",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "FOCA",
    "note": "أساسية",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Interactsh",
    "note": "أساسية",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "DNSx",
    "note": "أساسية",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Subzy",
    "note": "أساسية",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Katana",
    "note": "أساسية",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Gowitness",
    "note": "أساسية",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Aquatone",
    "note": "أساسية",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Gospider",
    "note": "أساسية",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Waybackurls",
    "note": "أساسية",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Findomain",
    "note": "دفعة 3",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Sublist3r",
    "note": "دفعة 3",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Knockpy",
    "note": "دفعة 3",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Assetfinder",
    "note": "دفعة 3",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "CTFR",
    "note": "دفعة 3",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "CertSpotter",
    "note": "دفعة 3",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Chaos Dataset",
    "note": "دفعة 3",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "TruffleHog",
    "note": "دفعة 3",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Gitleaks",
    "note": "دفعة 3",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "GitRob",
    "note": "دفعة 3",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "GitGuardian",
    "note": "دفعة 3",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "SecurityTrails",
    "note": "دفعة 3",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "PassiveTotal",
    "note": "دفعة 3",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Httprobe",
    "note": "دفعة 4",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Unfurl",
    "note": "دفعة 4",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Anubis",
    "note": "دفعة 4",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Altdns",
    "note": "دفعة 4",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Dnsgen",
    "note": "دفعة 4",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Gotator",
    "note": "دفعة 4",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Puredns",
    "note": "دفعة 4",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "ShuffleDNS",
    "note": "دفعة 4",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Hakrawler",
    "note": "دفعة 4",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Hakrevdns",
    "note": "دفعة 4",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Subdomainizer",
    "note": "دفعة 5",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "S3Scanner",
    "note": "دفعة 5",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "CloudBrute",
    "note": "دفعة 5",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "DNSDumpster",
    "note": "دفعة 5",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "IntelX",
    "note": "دفعة 5",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "LeakIX",
    "note": "دفعة 5",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "BinaryEdge",
    "note": "دفعة 5",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "FOFA",
    "note": "دفعة 5",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "ZoomEye",
    "note": "دفعة 5",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "GreyNoise",
    "note": "دفعة 5",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "URLScan.io",
    "note": "دفعة 5",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Bbot",
    "note": "دفعة 6",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "ReconFTW",
    "note": "دفعة 6",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Osmedeus",
    "note": "دفعة 6",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Sudomy",
    "note": "دفعة 6",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "SubEnum",
    "note": "دفعة 6",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Subscraper",
    "note": "دفعة 6",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Domained",
    "note": "دفعة 6",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Dnsbrute",
    "note": "دفعة 6",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Crt.sh",
    "note": "دفعة 6",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "ViewDNS",
    "note": "دفعة 6",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "WhoisXML API",
    "note": "دفعة 6",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "DomainTools",
    "note": "دفعة 6",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "RiskIQ",
    "note": "دفعة 6",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "AlienVault OTX",
    "note": "دفعة 6",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "AbuseIPDB",
    "note": "دفعة 6",
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "all-tools"
  },
  {
    "name": "Nmap",
    "note": "أساسية",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Masscan",
    "note": "أساسية",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "RustScan",
    "note": "أساسية",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Socat",
    "note": "أساسية",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Hping3",
    "note": "أساسية",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Tshark",
    "note": "أساسية",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Arpspoof",
    "note": "أساسية",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Dsniff",
    "note": "أساسية",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "tcpdump",
    "note": "أساسية",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Zeek",
    "note": "أساسية",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Suricata",
    "note": "أساسية",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Snort",
    "note": "أساسية",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Netcat",
    "note": "أساسية",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Ettercap",
    "note": "أساسية",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Bettercap",
    "note": "أساسية",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Aircrack-ng",
    "note": "أساسية",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Airmon-ng",
    "note": "أساسية",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Airodump-ng",
    "note": "أساسية",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Aireplay-ng",
    "note": "أساسية",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Wifite",
    "note": "أساسية",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Reaver",
    "note": "أساسية",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Bully",
    "note": "أساسية",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Kismet",
    "note": "أساسية",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Wireshark",
    "note": "أساسية",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Scapy",
    "note": "دفعة 3",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Nping",
    "note": "دفعة 3",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Tcpreplay",
    "note": "دفعة 3",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Tcprewrite",
    "note": "دفعة 3",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Ostinato",
    "note": "دفعة 3",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "PackETH",
    "note": "دفعة 3",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Nemesis",
    "note": "دفعة 3",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Ntopng",
    "note": "دفعة 3",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Tcptrace",
    "note": "دفعة 3",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Cryptcat",
    "note": "دفعة 4",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Sbd",
    "note": "دفعة 4",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Pwncat",
    "note": "دفعة 4",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Termshark",
    "note": "دفعة 4",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Stenographer",
    "note": "دفعة 4",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Arkime",
    "note": "دفعة 4",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "ZMap",
    "note": "دفعة 5",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "ZGrab",
    "note": "دفعة 5",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Unicornscan",
    "note": "دفعة 5",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Fping",
    "note": "دفعة 5",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Arping",
    "note": "دفعة 5",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "NetworkMiner",
    "note": "دفعة 5",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Xplico",
    "note": "دفعة 5",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Iperf3",
    "note": "دفعة 6",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "MTR",
    "note": "دفعة 6",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "PRTG Network Monitor",
    "note": "دفعة 6",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Nagios",
    "note": "دفعة 6",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Zabbix",
    "note": "دفعة 6",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "SolarWinds Network Performance Monitor",
    "note": "دفعة 6",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "OpenVAS",
    "note": "أساسية",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Nessus Essentials",
    "note": "أساسية",
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "all-tools"
  },
  {
    "name": "Burp Suite",
    "note": "أساسية",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "OWASP ZAP",
    "note": "أساسية",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "Caido",
    "note": "أساسية",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "mitmproxy",
    "note": "أساسية",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "Fiddler",
    "note": "أساسية",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "ffuf",
    "note": "أساسية",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "Gobuster",
    "note": "أساسية",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "Dirsearch",
    "note": "أساسية",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "SQLmap",
    "note": "أساسية",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "XSStrike",
    "note": "أساسية",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "Dalfox",
    "note": "أساسية",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "Nikto",
    "note": "أساسية",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "PayloadAllTheThings",
    "note": "أساسية",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "Dirb",
    "note": "أساسية",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "Wfuzz",
    "note": "أساسية",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "WPScan",
    "note": "أساسية",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "JoomScan",
    "note": "أساسية",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "Commix",
    "note": "أساسية",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "SSRFmap",
    "note": "أساسية",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "Gopherus",
    "note": "أساسية",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "Wapiti",
    "note": "أساسية",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "Ghauri",
    "note": "دفعة 3",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "NoSQLMap",
    "note": "دفعة 3",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "ParamSpider",
    "note": "دفعة 3",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "LinkFinder",
    "note": "دفعة 3",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "SecretFinder",
    "note": "دفعة 3",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "Jaeles",
    "note": "دفعة 3",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "Skipfish",
    "note": "دفعة 3",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "W3af",
    "note": "دفعة 3",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "Arachni",
    "note": "دفعة 3",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "Vega",
    "note": "دفعة 3",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "Feroxbuster",
    "note": "دفعة 4",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "Dirbuster",
    "note": "دفعة 4",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "Sqlninja",
    "note": "دفعة 4",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "BBQSQL",
    "note": "دفعة 4",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "JSQL Injection",
    "note": "دفعة 4",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "XSSHunter",
    "note": "دفعة 4",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "Corsy",
    "note": "دفعة 4",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "CRLFsuite",
    "note": "دفعة 4",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "CMSeek",
    "note": "دفعة 5",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "DrupalScan",
    "note": "دفعة 5",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "Magescan",
    "note": "دفعة 5",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "AngryFuzzer",
    "note": "دفعة 5",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "LFI Suite",
    "note": "دفعة 5",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "Fimap",
    "note": "دفعة 5",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "Kadimus",
    "note": "دفعة 5",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "LFIFreak",
    "note": "دفعة 5",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "Acunetix",
    "note": "دفعة 6",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "Netsparker",
    "note": "دفعة 6",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "Invicti",
    "note": "دفعة 6",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "Qualys WAS",
    "note": "دفعة 6",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "Rapid7 InsightAppSec",
    "note": "دفعة 6",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "HCL AppScan",
    "note": "دفعة 6",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "WebInspect",
    "note": "دفعة 6",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "AppSpider",
    "note": "دفعة 6",
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "all-tools"
  },
  {
    "name": "Postman",
    "note": "أساسية",
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "all-tools"
  },
  {
    "name": "Insomnia",
    "note": "أساسية",
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "all-tools"
  },
  {
    "name": "InQL",
    "note": "أساسية",
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "all-tools"
  },
  {
    "name": "GraphQL Voyager",
    "note": "أساسية",
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "all-tools"
  },
  {
    "name": "JWT.io",
    "note": "أساسية",
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "all-tools"
  },
  {
    "name": "Autorize",
    "note": "أساسية",
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "all-tools"
  },
  {
    "name": "Param Miner",
    "note": "أساسية",
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "all-tools"
  },
  {
    "name": "Kiterunner",
    "note": "أساسية",
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "all-tools"
  },
  {
    "name": "Arjun",
    "note": "أساسية",
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "all-tools"
  },
  {
    "name": "JWT Tool",
    "note": "أساسية",
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "all-tools"
  },
  {
    "name": "Schemathesis",
    "note": "دفعة 3",
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "all-tools"
  },
  {
    "name": "GraphQLer",
    "note": "دفعة 3",
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "all-tools"
  },
  {
    "name": "GraphQL Cop",
    "note": "دفعة 3",
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "all-tools"
  },
  {
    "name": "Clairvoyance",
    "note": "دفعة 3",
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "all-tools"
  },
  {
    "name": "APIFuzzer",
    "note": "دفعة 3",
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "all-tools"
  },
  {
    "name": "RESTler",
    "note": "دفعة 3",
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "all-tools"
  },
  {
    "name": "APIEye",
    "note": "دفعة 4",
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "all-tools"
  },
  {
    "name": "VAmPI",
    "note": "دفعة 4",
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "all-tools"
  },
  {
    "name": "CrAPI",
    "note": "دفعة 4",
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "all-tools"
  },
  {
    "name": "DVGA",
    "note": "دفعة 4",
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "all-tools"
  },
  {
    "name": "GraphQL Map",
    "note": "دفعة 4",
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "all-tools"
  },
  {
    "name": "Hoppscotch",
    "note": "دفعة 5",
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "all-tools"
  },
  {
    "name": "Thunder Client",
    "note": "دفعة 5",
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "all-tools"
  },
  {
    "name": "HTTPie",
    "note": "دفعة 5",
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "all-tools"
  },
  {
    "name": "SoapUI",
    "note": "دفعة 6",
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "all-tools"
  },
  {
    "name": "Swagger UI",
    "note": "دفعة 6",
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "all-tools"
  },
  {
    "name": "OpenAPI Generator",
    "note": "دفعة 6",
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "all-tools"
  },
  {
    "name": "42Crunch",
    "note": "دفعة 6",
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "all-tools"
  },
  {
    "name": "Wallarm",
    "note": "دفعة 6",
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "all-tools"
  },
  {
    "name": "Salt Security",
    "note": "دفعة 6",
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "all-tools"
  },
  {
    "name": "Noname Security",
    "note": "دفعة 6",
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "all-tools"
  },
  {
    "name": "MobSF",
    "note": "أساسية",
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "all-tools"
  },
  {
    "name": "Frida",
    "note": "أساسية",
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "all-tools"
  },
  {
    "name": "Objection",
    "note": "أساسية",
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "all-tools"
  },
  {
    "name": "Jadx",
    "note": "أساسية",
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "all-tools"
  },
  {
    "name": "APKTool",
    "note": "أساسية",
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "all-tools"
  },
  {
    "name": "Genymotion",
    "note": "أساسية",
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "all-tools"
  },
  {
    "name": "APKSigner",
    "note": "أساسية",
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "all-tools"
  },
  {
    "name": "AndroGuard",
    "note": "أساسية",
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "all-tools"
  },
  {
    "name": "Scrcpy",
    "note": "أساسية",
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "all-tools"
  },
  {
    "name": "QARK",
    "note": "دفعة 3",
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "all-tools"
  },
  {
    "name": "AndroBugs",
    "note": "دفعة 3",
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "all-tools"
  },
  {
    "name": "DroidBox",
    "note": "دفعة 3",
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "all-tools"
  },
  {
    "name": "APKLeaks",
    "note": "دفعة 3",
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "all-tools"
  },
  {
    "name": "AndroPyTool",
    "note": "دفعة 3",
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "all-tools"
  },
  {
    "name": "Quark Engine",
    "note": "دفعة 3",
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "all-tools"
  },
  {
    "name": "Droidlysis",
    "note": "دفعة 3",
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "all-tools"
  },
  {
    "name": "R2frida",
    "note": "دفعة 4",
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "all-tools"
  },
  {
    "name": "Needle",
    "note": "دفعة 4",
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "all-tools"
  },
  {
    "name": "iNalyzer",
    "note": "دفعة 4",
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "all-tools"
  },
  {
    "name": "AppUse",
    "note": "دفعة 4",
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "all-tools"
  },
  {
    "name": "Runtime Mobile Security",
    "note": "دفعة 4",
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "all-tools"
  },
  {
    "name": "House",
    "note": "دفعة 4",
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "all-tools"
  },
  {
    "name": "Dex2Jar",
    "note": "دفعة 5",
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "all-tools"
  },
  {
    "name": "Smali",
    "note": "دفعة 5",
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "all-tools"
  },
  {
    "name": "Baksmali",
    "note": "دفعة 5",
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "all-tools"
  },
  {
    "name": "Apk2Gold",
    "note": "دفعة 5",
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "all-tools"
  },
  {
    "name": "AAPT",
    "note": "دفعة 5",
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "all-tools"
  },
  {
    "name": "AAPT2",
    "note": "دفعة 5",
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "all-tools"
  },
  {
    "name": "Zipalign",
    "note": "دفعة 5",
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "all-tools"
  },
  {
    "name": "Keytool",
    "note": "دفعة 5",
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "all-tools"
  },
  {
    "name": "Jarsigner",
    "note": "دفعة 5",
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "all-tools"
  },
  {
    "name": "Corellium",
    "note": "دفعة 6",
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "all-tools"
  },
  {
    "name": "NowSecure",
    "note": "دفعة 6",
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "all-tools"
  },
  {
    "name": "Guardsquare",
    "note": "دفعة 6",
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "all-tools"
  },
  {
    "name": "DexGuard",
    "note": "دفعة 6",
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "all-tools"
  },
  {
    "name": "ProGuard",
    "note": "دفعة 6",
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "all-tools"
  },
  {
    "name": "R8",
    "note": "دفعة 6",
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "all-tools"
  },
  {
    "name": "iOS App Signer",
    "note": "دفعة 6",
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "all-tools"
  },
  {
    "name": "Cydia Impactor",
    "note": "دفعة 6",
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "all-tools"
  },
  {
    "name": "AltStore",
    "note": "دفعة 6",
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "all-tools"
  },
  {
    "name": "Ghidra",
    "note": "أساسية",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "Radare2",
    "note": "أساسية",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "Rizin",
    "note": "أساسية",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "x64dbg",
    "note": "أساسية",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "dnSpy",
    "note": "أساسية",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "JD-GUI",
    "note": "أساسية",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "Binwalk",
    "note": "أساسية",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "OpenOCD",
    "note": "أساسية",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "CyberChef",
    "note": "أساسية",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "pwntools",
    "note": "أساسية",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "GDB GEF",
    "note": "أساسية",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "pwndbg",
    "note": "أساسية",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "ROPgadget",
    "note": "أساسية",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "ropper",
    "note": "أساسية",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "one_gadget",
    "note": "أساسية",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "checksec",
    "note": "أساسية",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "Peda",
    "note": "أساسية",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "Hopper",
    "note": "أساسية",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "IDA Pro",
    "note": "أساسية",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "Binary Ninja",
    "note": "أساسية",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "Cutter",
    "note": "دفعة 3",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "RetDec",
    "note": "دفعة 3",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "Snowman",
    "note": "دفعة 3",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "Boomerang",
    "note": "دفعة 3",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "Decompyle3",
    "note": "دفعة 3",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "Uncompyle6",
    "note": "دفعة 3",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "CFF Explorer",
    "note": "دفعة 3",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "PEStudio",
    "note": "دفعة 3",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "Detect It Easy",
    "note": "دفعة 3",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "Process Hacker",
    "note": "دفعة 3",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "Process Monitor",
    "note": "دفعة 3",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "Hollows Hunter",
    "note": "دفعة 3",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "Speakeasy",
    "note": "دفعة 3",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "UnpacMe",
    "note": "دفعة 3",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "Angr",
    "note": "دفعة 4",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "Manticore",
    "note": "دفعة 4",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "Triton",
    "note": "دفعة 4",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "BAP",
    "note": "دفعة 4",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "KLEE",
    "note": "دفعة 4",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "S2E",
    "note": "دفعة 4",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "Unicorn Engine",
    "note": "دفعة 4",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "Capstone",
    "note": "دفعة 4",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "Keystone",
    "note": "دفعة 4",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "OllyDbg",
    "note": "دفعة 5",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "Immunity Debugger",
    "note": "دفعة 5",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "WinDbg",
    "note": "دفعة 5",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "HxD",
    "note": "دفعة 5",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "010 Editor",
    "note": "دفعة 5",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "ImHex",
    "note": "دفعة 5",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "Bless",
    "note": "دفعة 5",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "GHex",
    "note": "دفعة 5",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "IDA Freeware",
    "note": "دفعة 6",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "Cheat Engine",
    "note": "دفعة 6",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "Process Explorer",
    "note": "دفعة 6",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "Autoruns",
    "note": "دفعة 6",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "Sysmon",
    "note": "دفعة 6",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "JEB",
    "note": "دفعة 6",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "Krakatau",
    "note": "دفعة 6",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "Procyon",
    "note": "دفعة 6",
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse Engineering",
    "category": "reverse",
    "part": "all-tools"
  },
  {
    "name": "YARA",
    "note": "أساسية",
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware Analysis",
    "category": "malware",
    "part": "all-tools"
  },
  {
    "name": "YARA-X",
    "note": "أساسية",
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware Analysis",
    "category": "malware",
    "part": "all-tools"
  },
  {
    "name": "Cuckoo",
    "note": "أساسية",
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware Analysis",
    "category": "malware",
    "part": "all-tools"
  },
  {
    "name": "VirusTotal",
    "note": "أساسية",
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware Analysis",
    "category": "malware",
    "part": "all-tools"
  },
  {
    "name": "REMnux",
    "note": "أساسية",
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware Analysis",
    "category": "malware",
    "part": "all-tools"
  },
  {
    "name": "Capa",
    "note": "أساسية",
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware Analysis",
    "category": "malware",
    "part": "all-tools"
  },
  {
    "name": "FLOSS",
    "note": "أساسية",
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware Analysis",
    "category": "malware",
    "part": "all-tools"
  },
  {
    "name": "Volatility",
    "note": "أساسية",
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware Analysis",
    "category": "malware",
    "part": "all-tools"
  },
  {
    "name": "Volatility3",
    "note": "أساسية",
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware Analysis",
    "category": "malware",
    "part": "all-tools"
  },
  {
    "name": "ClamAV",
    "note": "دفعة 4",
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware Analysis",
    "category": "malware",
    "part": "all-tools"
  },
  {
    "name": "Hybrid Analysis",
    "note": "دفعة 4",
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware Analysis",
    "category": "malware",
    "part": "all-tools"
  },
  {
    "name": "Any.Run",
    "note": "دفعة 4",
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware Analysis",
    "category": "malware",
    "part": "all-tools"
  },
  {
    "name": "Joe Sandbox",
    "note": "دفعة 4",
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware Analysis",
    "category": "malware",
    "part": "all-tools"
  },
  {
    "name": "DRAKVUF",
    "note": "دفعة 4",
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware Analysis",
    "category": "malware",
    "part": "all-tools"
  },
  {
    "name": "Limon",
    "note": "دفعة 4",
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware Analysis",
    "category": "malware",
    "part": "all-tools"
  },
  {
    "name": "Fakenet-NG",
    "note": "دفعة 5",
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware Analysis",
    "category": "malware",
    "part": "all-tools"
  },
  {
    "name": "INetSim",
    "note": "دفعة 5",
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware Analysis",
    "category": "malware",
    "part": "all-tools"
  },
  {
    "name": "ApateDNS",
    "note": "دفعة 5",
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware Analysis",
    "category": "malware",
    "part": "all-tools"
  },
  {
    "name": "FakeNet",
    "note": "دفعة 5",
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware Analysis",
    "category": "malware",
    "part": "all-tools"
  },
  {
    "name": "Noriben",
    "note": "دفعة 5",
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware Analysis",
    "category": "malware",
    "part": "all-tools"
  },
  {
    "name": "ProcDOT",
    "note": "دفعة 5",
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware Analysis",
    "category": "malware",
    "part": "all-tools"
  },
  {
    "name": "Tria.ge",
    "note": "دفعة 6",
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware Analysis",
    "category": "malware",
    "part": "all-tools"
  },
  {
    "name": "Intezer Analyze",
    "note": "دفعة 6",
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware Analysis",
    "category": "malware",
    "part": "all-tools"
  },
  {
    "name": "VMRay",
    "note": "دفعة 6",
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware Analysis",
    "category": "malware",
    "part": "all-tools"
  },
  {
    "name": "CAPE Sandbox",
    "note": "دفعة 6",
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware Analysis",
    "category": "malware",
    "part": "all-tools"
  },
  {
    "name": "Hatching Triage",
    "note": "دفعة 6",
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware Analysis",
    "category": "malware",
    "part": "all-tools"
  },
  {
    "name": "ChipWhisperer",
    "note": "أساسية",
    "catAr": "العتاد والأنظمة المدمجة",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "all-tools"
  },
  {
    "name": "Bus Pirate",
    "note": "أساسية",
    "catAr": "العتاد والأنظمة المدمجة",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "all-tools"
  },
  {
    "name": "Logic Analyzer",
    "note": "أساسية",
    "catAr": "العتاد والأنظمة المدمجة",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "all-tools"
  },
  {
    "name": "Flashrom",
    "note": "أساسية",
    "catAr": "العتاد والأنظمة المدمجة",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "all-tools"
  },
  {
    "name": "HackRF One",
    "note": "أساسية",
    "catAr": "العتاد والأنظمة المدمجة",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "all-tools"
  },
  {
    "name": "RTL-SDR",
    "note": "أساسية",
    "catAr": "العتاد والأنظمة المدمجة",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "all-tools"
  },
  {
    "name": "GreatFET",
    "note": "أساسية",
    "catAr": "العتاد والأنظمة المدمجة",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "all-tools"
  },
  {
    "name": "Proxmark3",
    "note": "أساسية",
    "catAr": "العتاد والأنظمة المدمجة",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "all-tools"
  },
  {
    "name": "Flipper Zero",
    "note": "أساسية",
    "catAr": "العتاد والأنظمة المدمجة",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "all-tools"
  },
  {
    "name": "Ubertooth",
    "note": "أساسية",
    "catAr": "العتاد والأنظمة المدمجة",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "all-tools"
  },
  {
    "name": "Crazyradio",
    "note": "أساسية",
    "catAr": "العتاد والأنظمة المدمجة",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "all-tools"
  },
  {
    "name": "JTAGulator",
    "note": "أساسية",
    "catAr": "العتاد والأنظمة المدمجة",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "all-tools"
  },
  {
    "name": "Firmwalker",
    "note": "أساسية",
    "catAr": "العتاد والأنظمة المدمجة",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "all-tools"
  },
  {
    "name": "Saleae Logic",
    "note": "دفعة 3",
    "catAr": "العتاد والأنظمة المدمجة",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "all-tools"
  },
  {
    "name": "Sigrok",
    "note": "دفعة 3",
    "catAr": "العتاد والأنظمة المدمجة",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "all-tools"
  },
  {
    "name": "JLink",
    "note": "دفعة 3",
    "catAr": "العتاد والأنظمة المدمجة",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "all-tools"
  },
  {
    "name": "STLink",
    "note": "دفعة 3",
    "catAr": "العتاد والأنظمة المدمجة",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "all-tools"
  },
  {
    "name": "HydraBus",
    "note": "دفعة 3",
    "catAr": "العتاد والأنظمة المدمجة",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "all-tools"
  },
  {
    "name": "Tigard",
    "note": "دفعة 3",
    "catAr": "العتاد والأنظمة المدمجة",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "all-tools"
  },
  {
    "name": "GoodFET",
    "note": "دفعة 3",
    "catAr": "العتاد والأنظمة المدمجة",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "all-tools"
  },
  {
    "name": "Facedancer",
    "note": "دفعة 3",
    "catAr": "العتاد والأنظمة المدمجة",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "all-tools"
  },
  {
    "name": "ChipShouter",
    "note": "دفعة 4",
    "catAr": "العتاد والأنظمة المدمجة",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "all-tools"
  },
  {
    "name": "Glitcher",
    "note": "دفعة 4",
    "catAr": "العتاد والأنظمة المدمجة",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "all-tools"
  },
  {
    "name": "PicoEMP",
    "note": "دفعة 4",
    "catAr": "العتاد والأنظمة المدمجة",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "all-tools"
  },
  {
    "name": "Lattice iCEstick",
    "note": "دفعة 4",
    "catAr": "العتاد والأنظمة المدمجة",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "all-tools"
  },
  {
    "name": "TinyFPGA",
    "note": "دفعة 4",
    "catAr": "العتاد والأنظمة المدمجة",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "all-tools"
  },
  {
    "name": "Shikra",
    "note": "دفعة 4",
    "catAr": "العتاد والأنظمة المدمجة",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "all-tools"
  },
  {
    "name": "FT232H",
    "note": "دفعة 5",
    "catAr": "العتاد والأنظمة المدمجة",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "all-tools"
  },
  {
    "name": "FT2232H",
    "note": "دفعة 5",
    "catAr": "العتاد والأنظمة المدمجة",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "all-tools"
  },
  {
    "name": "Logic Sniffer",
    "note": "دفعة 5",
    "catAr": "العتاد والأنظمة المدمجة",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "all-tools"
  },
  {
    "name": "DSLogic",
    "note": "دفعة 5",
    "catAr": "العتاد والأنظمة المدمجة",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "all-tools"
  },
  {
    "name": "I2C Tools",
    "note": "دفعة 5",
    "catAr": "العتاد والأنظمة المدمجة",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "all-tools"
  },
  {
    "name": "Arduino",
    "note": "دفعة 6",
    "catAr": "العتاد والأنظمة المدمجة",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "all-tools"
  },
  {
    "name": "Raspberry Pi Pico",
    "note": "دفعة 6",
    "catAr": "العتاد والأنظمة المدمجة",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "all-tools"
  },
  {
    "name": "ESP32",
    "note": "دفعة 6",
    "catAr": "العتاد والأنظمة المدمجة",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "all-tools"
  },
  {
    "name": "Teensy",
    "note": "دفعة 6",
    "catAr": "العتاد والأنظمة المدمجة",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "all-tools"
  },
  {
    "name": "ST Nucleo",
    "note": "دفعة 6",
    "catAr": "العتاد والأنظمة المدمجة",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "all-tools"
  },
  {
    "name": "Nordic nRF52",
    "note": "دفعة 6",
    "catAr": "العتاد والأنظمة المدمجة",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "all-tools"
  },
  {
    "name": "BladeRF",
    "note": "دفعة 6",
    "catAr": "العتاد والأنظمة المدمجة",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "all-tools"
  },
  {
    "name": "LimeSDR",
    "note": "دفعة 6",
    "catAr": "العتاد والأنظمة المدمجة",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "all-tools"
  },
  {
    "name": "Hashcat",
    "note": "أساسية",
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto & Passwords",
    "category": "passwords",
    "part": "all-tools"
  },
  {
    "name": "John",
    "note": "أساسية",
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto & Passwords",
    "category": "passwords",
    "part": "all-tools"
  },
  {
    "name": "OpenSSL",
    "note": "أساسية",
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto & Passwords",
    "category": "passwords",
    "part": "all-tools"
  },
  {
    "name": "GnuPG",
    "note": "أساسية",
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto & Passwords",
    "category": "passwords",
    "part": "all-tools"
  },
  {
    "name": "SageMath",
    "note": "أساسية",
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto & Passwords",
    "category": "passwords",
    "part": "all-tools"
  },
  {
    "name": "HashID",
    "note": "أساسية",
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto & Passwords",
    "category": "passwords",
    "part": "all-tools"
  },
  {
    "name": "Hash-Identifier",
    "note": "أساسية",
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto & Passwords",
    "category": "passwords",
    "part": "all-tools"
  },
  {
    "name": "CeWL",
    "note": "أساسية",
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto & Passwords",
    "category": "passwords",
    "part": "all-tools"
  },
  {
    "name": "Hydra",
    "note": "أساسية",
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto & Passwords",
    "category": "passwords",
    "part": "all-tools"
  },
  {
    "name": "Medusa",
    "note": "أساسية",
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto & Passwords",
    "category": "passwords",
    "part": "all-tools"
  },
  {
    "name": "RsaCtfTool",
    "note": "دفعة 3",
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto & Passwords",
    "category": "passwords",
    "part": "all-tools"
  },
  {
    "name": "HashExtender",
    "note": "دفعة 3",
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto & Passwords",
    "category": "passwords",
    "part": "all-tools"
  },
  {
    "name": "PkCrack",
    "note": "دفعة 3",
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto & Passwords",
    "category": "passwords",
    "part": "all-tools"
  },
  {
    "name": "Z3 Solver",
    "note": "دفعة 3",
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto & Passwords",
    "category": "passwords",
    "part": "all-tools"
  },
  {
    "name": "Cryptool",
    "note": "دفعة 3",
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto & Passwords",
    "category": "passwords",
    "part": "all-tools"
  },
  {
    "name": "Xortool",
    "note": "دفعة 3",
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto & Passwords",
    "category": "passwords",
    "part": "all-tools"
  },
  {
    "name": "PadBuster",
    "note": "دفعة 3",
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto & Passwords",
    "category": "passwords",
    "part": "all-tools"
  },
  {
    "name": "CrackStation",
    "note": "دفعة 4",
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto & Passwords",
    "category": "passwords",
    "part": "all-tools"
  },
  {
    "name": "HashBuster",
    "note": "دفعة 4",
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto & Passwords",
    "category": "passwords",
    "part": "all-tools"
  },
  {
    "name": "JWT Cracker",
    "note": "دفعة 4",
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto & Passwords",
    "category": "passwords",
    "part": "all-tools"
  },
  {
    "name": "Steghide",
    "note": "دفعة 4",
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto & Passwords",
    "category": "passwords",
    "part": "all-tools"
  },
  {
    "name": "Stegsolve",
    "note": "دفعة 4",
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto & Passwords",
    "category": "passwords",
    "part": "all-tools"
  },
  {
    "name": "Zsteg",
    "note": "دفعة 4",
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto & Passwords",
    "category": "passwords",
    "part": "all-tools"
  },
  {
    "name": "Patator",
    "note": "دفعة 5",
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto & Passwords",
    "category": "passwords",
    "part": "all-tools"
  },
  {
    "name": "Ncrack",
    "note": "دفعة 5",
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto & Passwords",
    "category": "passwords",
    "part": "all-tools"
  },
  {
    "name": "Crowbar",
    "note": "دفعة 5",
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto & Passwords",
    "category": "passwords",
    "part": "all-tools"
  },
  {
    "name": "Ophcrack",
    "note": "دفعة 5",
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto & Passwords",
    "category": "passwords",
    "part": "all-tools"
  },
  {
    "name": "RainbowCrack",
    "note": "دفعة 5",
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto & Passwords",
    "category": "passwords",
    "part": "all-tools"
  },
  {
    "name": "Cain and Abel",
    "note": "دفعة 5",
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto & Passwords",
    "category": "passwords",
    "part": "all-tools"
  },
  {
    "name": "VeraCrypt",
    "note": "دفعة 6",
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto & Passwords",
    "category": "passwords",
    "part": "all-tools"
  },
  {
    "name": "TrueCrypt",
    "note": "دفعة 6",
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto & Passwords",
    "category": "passwords",
    "part": "all-tools"
  },
  {
    "name": "LUKS",
    "note": "دفعة 6",
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto & Passwords",
    "category": "passwords",
    "part": "all-tools"
  },
  {
    "name": "BitLocker",
    "note": "دفعة 6",
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto & Passwords",
    "category": "passwords",
    "part": "all-tools"
  },
  {
    "name": "FileVault",
    "note": "دفعة 6",
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto & Passwords",
    "category": "passwords",
    "part": "all-tools"
  },
  {
    "name": "Age",
    "note": "دفعة 6",
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto & Passwords",
    "category": "passwords",
    "part": "all-tools"
  },
  {
    "name": "Minisign",
    "note": "دفعة 6",
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto & Passwords",
    "category": "passwords",
    "part": "all-tools"
  },
  {
    "name": "Sops",
    "note": "دفعة 6",
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto & Passwords",
    "category": "passwords",
    "part": "all-tools"
  },
  {
    "name": "ScoutSuite",
    "note": "أساسية",
    "catAr": "السحابة والحاويات",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "all-tools"
  },
  {
    "name": "Prowler",
    "note": "أساسية",
    "catAr": "السحابة والحاويات",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "all-tools"
  },
  {
    "name": "AWS CLI",
    "note": "أساسية",
    "catAr": "السحابة والحاويات",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "all-tools"
  },
  {
    "name": "GCP CLI",
    "note": "أساسية",
    "catAr": "السحابة والحاويات",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "all-tools"
  },
  {
    "name": "Pacu",
    "note": "أساسية",
    "catAr": "السحابة والحاويات",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "all-tools"
  },
  {
    "name": "CloudGoat",
    "note": "أساسية",
    "catAr": "السحابة والحاويات",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "all-tools"
  },
  {
    "name": "Kube-hunter",
    "note": "أساسية",
    "catAr": "السحابة والحاويات",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "all-tools"
  },
  {
    "name": "Falco",
    "note": "أساسية",
    "catAr": "السحابة والحاويات",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "all-tools"
  },
  {
    "name": "Checkov",
    "note": "أساسية",
    "catAr": "السحابة والحاويات",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "all-tools"
  },
  {
    "name": "CloudSploit",
    "note": "أساسية",
    "catAr": "السحابة والحاويات",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "all-tools"
  },
  {
    "name": "Trivy",
    "note": "أساسية",
    "catAr": "السحابة والحاويات",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "all-tools"
  },
  {
    "name": "Kube-bench",
    "note": "أساسية",
    "catAr": "السحابة والحاويات",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "all-tools"
  },
  {
    "name": "Cartography",
    "note": "دفعة 3",
    "catAr": "السحابة والحاويات",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "all-tools"
  },
  {
    "name": "Steampipe",
    "note": "دفعة 3",
    "catAr": "السحابة والحاويات",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "all-tools"
  },
  {
    "name": "CloudMapper",
    "note": "دفعة 3",
    "catAr": "السحابة والحاويات",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "all-tools"
  },
  {
    "name": "Kubesec",
    "note": "دفعة 3",
    "catAr": "السحابة والحاويات",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "all-tools"
  },
  {
    "name": "Kubeaudit",
    "note": "دفعة 3",
    "catAr": "السحابة والحاويات",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "all-tools"
  },
  {
    "name": "Popeye",
    "note": "دفعة 3",
    "catAr": "السحابة والحاويات",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "all-tools"
  },
  {
    "name": "KubeLinter",
    "note": "دفعة 3",
    "catAr": "السحابة والحاويات",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "all-tools"
  },
  {
    "name": "Cloud Custodian",
    "note": "دفعة 4",
    "catAr": "السحابة والحاويات",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "all-tools"
  },
  {
    "name": "Forseti Security",
    "note": "دفعة 4",
    "catAr": "السحابة والحاويات",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "all-tools"
  },
  {
    "name": "Wiz",
    "note": "دفعة 4",
    "catAr": "السحابة والحاويات",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "all-tools"
  },
  {
    "name": "Orca",
    "note": "دفعة 4",
    "catAr": "السحابة والحاويات",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "all-tools"
  },
  {
    "name": "Prisma Cloud",
    "note": "دفعة 5",
    "catAr": "السحابة والحاويات",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "all-tools"
  },
  {
    "name": "Lacework",
    "note": "دفعة 5",
    "catAr": "السحابة والحاويات",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "all-tools"
  },
  {
    "name": "Aqua Security",
    "note": "دفعة 5",
    "catAr": "السحابة والحاويات",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "all-tools"
  },
  {
    "name": "Sysdig",
    "note": "دفعة 5",
    "catAr": "السحابة والحاويات",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "all-tools"
  },
  {
    "name": "StackRox",
    "note": "دفعة 5",
    "catAr": "السحابة والحاويات",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "all-tools"
  },
  {
    "name": "NeuVector",
    "note": "دفعة 5",
    "catAr": "السحابة والحاويات",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "all-tools"
  },
  {
    "name": "Terraform",
    "note": "دفعة 6",
    "catAr": "السحابة والحاويات",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "all-tools"
  },
  {
    "name": "Terragrunt",
    "note": "دفعة 6",
    "catAr": "السحابة والحاويات",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "all-tools"
  },
  {
    "name": "Pulumi",
    "note": "دفعة 6",
    "catAr": "السحابة والحاويات",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "all-tools"
  },
  {
    "name": "CloudFormation",
    "note": "دفعة 6",
    "catAr": "السحابة والحاويات",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "all-tools"
  },
  {
    "name": "Azure CLI",
    "note": "دفعة 6",
    "catAr": "السحابة والحاويات",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "all-tools"
  },
  {
    "name": "AWS CDK",
    "note": "دفعة 6",
    "catAr": "السحابة والحاويات",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "all-tools"
  },
  {
    "name": "Helm",
    "note": "دفعة 6",
    "catAr": "السحابة والحاويات",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "all-tools"
  },
  {
    "name": "Kustomize",
    "note": "دفعة 6",
    "catAr": "السحابة والحاويات",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "all-tools"
  },
  {
    "name": "Autopsy",
    "note": "أساسية",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "Sleuth Kit",
    "note": "أساسية",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "FTK Imager",
    "note": "أساسية",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "ExifTool",
    "note": "أساسية",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "Foremost",
    "note": "أساسية",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "Bulk Extractor",
    "note": "أساسية",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "MISP",
    "note": "أساسية",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "OpenCTI",
    "note": "أساسية",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "TheHive",
    "note": "أساسية",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "Cortex",
    "note": "أساسية",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "Sigma",
    "note": "أساسية",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "Velociraptor",
    "note": "أساسية",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "KAPE",
    "note": "أساسية",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "GRR",
    "note": "أساسية",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "Osquery",
    "note": "أساسية",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "Plaso",
    "note": "دفعة 3",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "RegRipper",
    "note": "دفعة 3",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "EvtxECmd",
    "note": "دفعة 3",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "Timeline Explorer",
    "note": "دفعة 3",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "Chainsaw",
    "note": "دفعة 3",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "Hayabusa",
    "note": "دفعة 3",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "X-Ways Forensics",
    "note": "دفعة 4",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "EnCase",
    "note": "دفعة 4",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "Belkasoft Evidence Center",
    "note": "دفعة 4",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "Magnet AXIOM",
    "note": "دفعة 4",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "Cellebrite UFED",
    "note": "دفعة 4",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "SANS SIFT Workstation",
    "note": "دفعة 4",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "CAINE",
    "note": "دفعة 4",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "OSForensics",
    "note": "دفعة 5",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "Colasoft Capsa",
    "note": "دفعة 5",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "Passware Kit Forensic",
    "note": "دفعة 5",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "Elcomsoft Forensic Disk Decryptor",
    "note": "دفعة 5",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "BlackLight",
    "note": "دفعة 5",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "Oxygen Forensic",
    "note": "دفعة 5",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "Paraben E3",
    "note": "دفعة 5",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "Rekall",
    "note": "دفعة 6",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "LiME",
    "note": "دفعة 6",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "MemProcFS",
    "note": "دفعة 6",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "Volatility Workbench",
    "note": "دفعة 6",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "Redline",
    "note": "دفعة 6",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "CrowdStrike Falcon",
    "note": "دفعة 6",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "SentinelOne",
    "note": "دفعة 6",
    "catAr": "التحليل الجنائي والاستجابة",
    "catEn": "Forensics & DFIR",
    "category": "forensics",
    "part": "all-tools"
  },
  {
    "name": "Semgrep",
    "note": "أساسية",
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "all-tools"
  },
  {
    "name": "CodeQL",
    "note": "أساسية",
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "all-tools"
  },
  {
    "name": "SonarQube",
    "note": "أساسية",
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "all-tools"
  },
  {
    "name": "Bandit",
    "note": "أساسية",
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "all-tools"
  },
  {
    "name": "Brakeman",
    "note": "أساسية",
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "all-tools"
  },
  {
    "name": "ESLint Security",
    "note": "أساسية",
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "all-tools"
  },
  {
    "name": "Joern",
    "note": "دفعة 3",
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "all-tools"
  },
  {
    "name": "Horusec",
    "note": "دفعة 3",
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "all-tools"
  },
  {
    "name": "Bearer",
    "note": "دفعة 3",
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "all-tools"
  },
  {
    "name": "KICS",
    "note": "دفعة 3",
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "all-tools"
  },
  {
    "name": "Gosec",
    "note": "دفعة 3",
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "all-tools"
  },
  {
    "name": "Pysa",
    "note": "دفعة 3",
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "all-tools"
  },
  {
    "name": "Flow",
    "note": "دفعة 3",
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "all-tools"
  },
  {
    "name": "Checkmarx",
    "note": "دفعة 4",
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "all-tools"
  },
  {
    "name": "Veracode",
    "note": "دفعة 4",
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "all-tools"
  },
  {
    "name": "Fortify",
    "note": "دفعة 4",
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "all-tools"
  },
  {
    "name": "PMD",
    "note": "دفعة 4",
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "all-tools"
  },
  {
    "name": "SpotBugs",
    "note": "دفعة 4",
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "all-tools"
  },
  {
    "name": "FindSecBugs",
    "note": "دفعة 4",
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "all-tools"
  },
  {
    "name": "Infer",
    "note": "دفعة 4",
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "all-tools"
  },
  {
    "name": "Flawfinder",
    "note": "دفعة 5",
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "all-tools"
  },
  {
    "name": "RATS",
    "note": "دفعة 5",
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "all-tools"
  },
  {
    "name": "Cppcheck",
    "note": "دفعة 5",
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "all-tools"
  },
  {
    "name": "Clang Static Analyzer",
    "note": "دفعة 5",
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "all-tools"
  },
  {
    "name": "PVS-Studio",
    "note": "دفعة 5",
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "all-tools"
  },
  {
    "name": "Coverity",
    "note": "دفعة 5",
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "all-tools"
  },
  {
    "name": "Klocwork",
    "note": "دفعة 5",
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "all-tools"
  },
  {
    "name": "CodeChecker",
    "note": "دفعة 6",
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "all-tools"
  },
  {
    "name": "Clang-Tidy",
    "note": "دفعة 6",
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "all-tools"
  },
  {
    "name": "SonarLint",
    "note": "دفعة 6",
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "all-tools"
  },
  {
    "name": "DeepCode",
    "note": "دفعة 6",
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "all-tools"
  },
  {
    "name": "Codacy",
    "note": "دفعة 6",
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "all-tools"
  },
  {
    "name": "CodeClimate",
    "note": "دفعة 6",
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "all-tools"
  },
  {
    "name": "Snyk",
    "note": "أساسية",
    "catAr": "تحليل الاعتماديات",
    "catEn": "SCA",
    "category": "sca",
    "part": "all-tools"
  },
  {
    "name": "OWASP Dependency-Check",
    "note": "أساسية",
    "catAr": "تحليل الاعتماديات",
    "catEn": "SCA",
    "category": "sca",
    "part": "all-tools"
  },
  {
    "name": "Dependabot",
    "note": "أساسية",
    "catAr": "تحليل الاعتماديات",
    "catEn": "SCA",
    "category": "sca",
    "part": "all-tools"
  },
  {
    "name": "CycloneDX CLI",
    "note": "أساسية",
    "catAr": "تحليل الاعتماديات",
    "catEn": "SCA",
    "category": "sca",
    "part": "all-tools"
  },
  {
    "name": "SPDX Tools",
    "note": "أساسية",
    "catAr": "تحليل الاعتماديات",
    "catEn": "SCA",
    "category": "sca",
    "part": "all-tools"
  },
  {
    "name": "Syft",
    "note": "أساسية",
    "catAr": "تحليل الاعتماديات",
    "catEn": "SCA",
    "category": "sca",
    "part": "all-tools"
  },
  {
    "name": "Grype",
    "note": "أساسية",
    "catAr": "تحليل الاعتماديات",
    "catEn": "SCA",
    "category": "sca",
    "part": "all-tools"
  },
  {
    "name": "FOSSA",
    "note": "دفعة 3",
    "catAr": "تحليل الاعتماديات",
    "catEn": "SCA",
    "category": "sca",
    "part": "all-tools"
  },
  {
    "name": "Socket",
    "note": "دفعة 3",
    "catAr": "تحليل الاعتماديات",
    "catEn": "SCA",
    "category": "sca",
    "part": "all-tools"
  },
  {
    "name": "Phylum",
    "note": "دفعة 3",
    "catAr": "تحليل الاعتماديات",
    "catEn": "SCA",
    "category": "sca",
    "part": "all-tools"
  },
  {
    "name": "Mend",
    "note": "دفعة 3",
    "catAr": "تحليل الاعتماديات",
    "catEn": "SCA",
    "category": "sca",
    "part": "all-tools"
  },
  {
    "name": "Black Duck",
    "note": "دفعة 3",
    "catAr": "تحليل الاعتماديات",
    "catEn": "SCA",
    "category": "sca",
    "part": "all-tools"
  },
  {
    "name": "Renovate",
    "note": "دفعة 4",
    "catAr": "تحليل الاعتماديات",
    "catEn": "SCA",
    "category": "sca",
    "part": "all-tools"
  },
  {
    "name": "JFrog Xray",
    "note": "دفعة 4",
    "catAr": "تحليل الاعتماديات",
    "catEn": "SCA",
    "category": "sca",
    "part": "all-tools"
  },
  {
    "name": "Anchore",
    "note": "دفعة 4",
    "catAr": "تحليل الاعتماديات",
    "catEn": "SCA",
    "category": "sca",
    "part": "all-tools"
  },
  {
    "name": "Clair",
    "note": "دفعة 4",
    "catAr": "تحليل الاعتماديات",
    "catEn": "SCA",
    "category": "sca",
    "part": "all-tools"
  },
  {
    "name": "SonaType Nexus",
    "note": "دفعة 5",
    "catAr": "تحليل الاعتماديات",
    "catEn": "SCA",
    "category": "sca",
    "part": "all-tools"
  },
  {
    "name": "OSS Index",
    "note": "دفعة 5",
    "catAr": "تحليل الاعتماديات",
    "catEn": "SCA",
    "category": "sca",
    "part": "all-tools"
  },
  {
    "name": "OSV Scanner",
    "note": "دفعة 5",
    "catAr": "تحليل الاعتماديات",
    "catEn": "SCA",
    "category": "sca",
    "part": "all-tools"
  },
  {
    "name": "Deps.dev",
    "note": "دفعة 5",
    "catAr": "تحليل الاعتماديات",
    "catEn": "SCA",
    "category": "sca",
    "part": "all-tools"
  },
  {
    "name": "GuardDog",
    "note": "دفعة 6",
    "catAr": "تحليل الاعتماديات",
    "catEn": "SCA",
    "category": "sca",
    "part": "all-tools"
  },
  {
    "name": "Safety",
    "note": "دفعة 6",
    "catAr": "تحليل الاعتماديات",
    "catEn": "SCA",
    "category": "sca",
    "part": "all-tools"
  },
  {
    "name": "Pip-Audit",
    "note": "دفعة 6",
    "catAr": "تحليل الاعتماديات",
    "catEn": "SCA",
    "category": "sca",
    "part": "all-tools"
  },
  {
    "name": "NPM Audit",
    "note": "دفعة 6",
    "catAr": "تحليل الاعتماديات",
    "catEn": "SCA",
    "category": "sca",
    "part": "all-tools"
  },
  {
    "name": "Yarn Audit",
    "note": "دفعة 6",
    "catAr": "تحليل الاعتماديات",
    "catEn": "SCA",
    "category": "sca",
    "part": "all-tools"
  },
  {
    "name": "Bundler Audit",
    "note": "دفعة 6",
    "catAr": "تحليل الاعتماديات",
    "catEn": "SCA",
    "category": "sca",
    "part": "all-tools"
  },
  {
    "name": "Ollama",
    "note": "أساسية",
    "catAr": "الذكاء الاصطناعي والبحث المعرفي",
    "catEn": "AI & Knowledge",
    "category": "ai-knowledge",
    "part": "all-tools"
  },
  {
    "name": "LangChain",
    "note": "أساسية",
    "catAr": "الذكاء الاصطناعي والبحث المعرفي",
    "catEn": "AI & Knowledge",
    "category": "ai-knowledge",
    "part": "all-tools"
  },
  {
    "name": "ChromaDB",
    "note": "أساسية",
    "catAr": "الذكاء الاصطناعي والبحث المعرفي",
    "catEn": "AI & Knowledge",
    "category": "ai-knowledge",
    "part": "all-tools"
  },
  {
    "name": "FAISS",
    "note": "أساسية",
    "catAr": "الذكاء الاصطناعي والبحث المعرفي",
    "catEn": "AI & Knowledge",
    "category": "ai-knowledge",
    "part": "all-tools"
  },
  {
    "name": "Hugging Face",
    "note": "أساسية",
    "catAr": "الذكاء الاصطناعي والبحث المعرفي",
    "catEn": "AI & Knowledge",
    "category": "ai-knowledge",
    "part": "all-tools"
  },
  {
    "name": "LlamaIndex",
    "note": "دفعة 3",
    "catAr": "الذكاء الاصطناعي والبحث المعرفي",
    "catEn": "AI & Knowledge",
    "category": "ai-knowledge",
    "part": "all-tools"
  },
  {
    "name": "Weaviate",
    "note": "دفعة 3",
    "catAr": "الذكاء الاصطناعي والبحث المعرفي",
    "catEn": "AI & Knowledge",
    "category": "ai-knowledge",
    "part": "all-tools"
  },
  {
    "name": "Pinecone",
    "note": "دفعة 3",
    "catAr": "الذكاء الاصطناعي والبحث المعرفي",
    "catEn": "AI & Knowledge",
    "category": "ai-knowledge",
    "part": "all-tools"
  },
  {
    "name": "Qdrant",
    "note": "دفعة 3",
    "catAr": "الذكاء الاصطناعي والبحث المعرفي",
    "catEn": "AI & Knowledge",
    "category": "ai-knowledge",
    "part": "all-tools"
  },
  {
    "name": "Haystack",
    "note": "دفعة 3",
    "catAr": "الذكاء الاصطناعي والبحث المعرفي",
    "catEn": "AI & Knowledge",
    "category": "ai-knowledge",
    "part": "all-tools"
  },
  {
    "name": "Milvus",
    "note": "دفعة 3",
    "catAr": "الذكاء الاصطناعي والبحث المعرفي",
    "catEn": "AI & Knowledge",
    "category": "ai-knowledge",
    "part": "all-tools"
  },
  {
    "name": "LanceDB",
    "note": "دفعة 3",
    "catAr": "الذكاء الاصطناعي والبحث المعرفي",
    "catEn": "AI & Knowledge",
    "category": "ai-knowledge",
    "part": "all-tools"
  },
  {
    "name": "Elasticsearch",
    "note": "دفعة 4",
    "catAr": "الذكاء الاصطناعي والبحث المعرفي",
    "catEn": "AI & Knowledge",
    "category": "ai-knowledge",
    "part": "all-tools"
  },
  {
    "name": "OpenSearch",
    "note": "دفعة 4",
    "catAr": "الذكاء الاصطناعي والبحث المعرفي",
    "catEn": "AI & Knowledge",
    "category": "ai-knowledge",
    "part": "all-tools"
  },
  {
    "name": "Meilisearch",
    "note": "دفعة 4",
    "catAr": "الذكاء الاصطناعي والبحث المعرفي",
    "catEn": "AI & Knowledge",
    "category": "ai-knowledge",
    "part": "all-tools"
  },
  {
    "name": "Typesense",
    "note": "دفعة 4",
    "catAr": "الذكاء الاصطناعي والبحث المعرفي",
    "catEn": "AI & Knowledge",
    "category": "ai-knowledge",
    "part": "all-tools"
  },
  {
    "name": "ArangoDB",
    "note": "دفعة 4",
    "catAr": "الذكاء الاصطناعي والبحث المعرفي",
    "catEn": "AI & Knowledge",
    "category": "ai-knowledge",
    "part": "all-tools"
  },
  {
    "name": "JanusGraph",
    "note": "دفعة 4",
    "catAr": "الذكاء الاصطناعي والبحث المعرفي",
    "catEn": "AI & Knowledge",
    "category": "ai-knowledge",
    "part": "all-tools"
  },
  {
    "name": "Dgraph",
    "note": "دفعة 5",
    "catAr": "الذكاء الاصطناعي والبحث المعرفي",
    "catEn": "AI & Knowledge",
    "category": "ai-knowledge",
    "part": "all-tools"
  },
  {
    "name": "TigerGraph",
    "note": "دفعة 5",
    "catAr": "الذكاء الاصطناعي والبحث المعرفي",
    "catEn": "AI & Knowledge",
    "category": "ai-knowledge",
    "part": "all-tools"
  },
  {
    "name": "Kuzu",
    "note": "دفعة 5",
    "catAr": "الذكاء الاصطناعي والبحث المعرفي",
    "catEn": "AI & Knowledge",
    "category": "ai-knowledge",
    "part": "all-tools"
  },
  {
    "name": "DuckDB",
    "note": "دفعة 5",
    "catAr": "الذكاء الاصطناعي والبحث المعرفي",
    "catEn": "AI & Knowledge",
    "category": "ai-knowledge",
    "part": "all-tools"
  },
  {
    "name": "ClickHouse",
    "note": "دفعة 5",
    "catAr": "الذكاء الاصطناعي والبحث المعرفي",
    "catEn": "AI & Knowledge",
    "category": "ai-knowledge",
    "part": "all-tools"
  },
  {
    "name": "Apache Solr",
    "note": "دفعة 5",
    "catAr": "الذكاء الاصطناعي والبحث المعرفي",
    "catEn": "AI & Knowledge",
    "category": "ai-knowledge",
    "part": "all-tools"
  },
  {
    "name": "Vespa",
    "note": "دفعة 5",
    "catAr": "الذكاء الاصطناعي والبحث المعرفي",
    "catEn": "AI & Knowledge",
    "category": "ai-knowledge",
    "part": "all-tools"
  },
  {
    "name": "LangSmith",
    "note": "دفعة 6",
    "catAr": "الذكاء الاصطناعي والبحث المعرفي",
    "catEn": "AI & Knowledge",
    "category": "ai-knowledge",
    "part": "all-tools"
  },
  {
    "name": "Weights & Biases",
    "note": "دفعة 6",
    "catAr": "الذكاء الاصطناعي والبحث المعرفي",
    "catEn": "AI & Knowledge",
    "category": "ai-knowledge",
    "part": "all-tools"
  },
  {
    "name": "MLflow",
    "note": "دفعة 6",
    "catAr": "الذكاء الاصطناعي والبحث المعرفي",
    "catEn": "AI & Knowledge",
    "category": "ai-knowledge",
    "part": "all-tools"
  },
  {
    "name": "DVC",
    "note": "دفعة 6",
    "catAr": "الذكاء الاصطناعي والبحث المعرفي",
    "catEn": "AI & Knowledge",
    "category": "ai-knowledge",
    "part": "all-tools"
  },
  {
    "name": "Ray",
    "note": "دفعة 6",
    "catAr": "الذكاء الاصطناعي والبحث المعرفي",
    "catEn": "AI & Knowledge",
    "category": "ai-knowledge",
    "part": "all-tools"
  },
  {
    "name": "vLLM",
    "note": "دفعة 6",
    "catAr": "الذكاء الاصطناعي والبحث المعرفي",
    "catEn": "AI & Knowledge",
    "category": "ai-knowledge",
    "part": "all-tools"
  },
  {
    "name": "ART",
    "note": "أساسية",
    "catAr": "الذكاء الاصطناعي والبحث المعرفي",
    "catEn": "AI & Knowledge",
    "category": "ai-knowledge",
    "part": "all-tools"
  },
  {
    "name": "CleverHans",
    "note": "أساسية",
    "catAr": "الذكاء الاصطناعي والبحث المعرفي",
    "catEn": "AI & Knowledge",
    "category": "ai-knowledge",
    "part": "all-tools"
  },
  {
    "name": "TextAttack",
    "note": "أساسية",
    "catAr": "الذكاء الاصطناعي والبحث المعرفي",
    "catEn": "AI & Knowledge",
    "category": "ai-knowledge",
    "part": "all-tools"
  },
  {
    "name": "Garak",
    "note": "أساسية",
    "catAr": "الذكاء الاصطناعي والبحث المعرفي",
    "catEn": "AI & Knowledge",
    "category": "ai-knowledge",
    "part": "all-tools"
  },
  {
    "name": "Promptfoo",
    "note": "أساسية",
    "catAr": "الذكاء الاصطناعي والبحث المعرفي",
    "catEn": "AI & Knowledge",
    "category": "ai-knowledge",
    "part": "all-tools"
  },
  {
    "name": "PyRIT",
    "note": "أساسية",
    "catAr": "الذكاء الاصطناعي والبحث المعرفي",
    "catEn": "AI & Knowledge",
    "category": "ai-knowledge",
    "part": "all-tools"
  },
  {
    "name": "Counterfit",
    "note": "أساسية",
    "catAr": "الذكاء الاصطناعي والبحث المعرفي",
    "catEn": "AI & Knowledge",
    "category": "ai-knowledge",
    "part": "all-tools"
  },
  {
    "name": "Metasploit",
    "note": "أساسية",
    "catAr": "الاستغلال وما بعد الاختراق و Active Directory",
    "catEn": "Exploitation & Post-Exploitation / AD",
    "category": "exploitation",
    "part": "all-tools"
  },
  {
    "name": "Impacket",
    "note": "أساسية",
    "catAr": "الاستغلال وما بعد الاختراق و Active Directory",
    "catEn": "Exploitation & Post-Exploitation / AD",
    "category": "exploitation",
    "part": "all-tools"
  },
  {
    "name": "CrackMapExec",
    "note": "أساسية",
    "catAr": "الاستغلال وما بعد الاختراق و Active Directory",
    "catEn": "Exploitation & Post-Exploitation / AD",
    "category": "exploitation",
    "part": "all-tools"
  },
  {
    "name": "PowerSploit",
    "note": "أساسية",
    "catAr": "الاستغلال وما بعد الاختراق و Active Directory",
    "catEn": "Exploitation & Post-Exploitation / AD",
    "category": "exploitation",
    "part": "all-tools"
  },
  {
    "name": "BloodHound",
    "note": "أساسية",
    "catAr": "الاستغلال وما بعد الاختراق و Active Directory",
    "catEn": "Exploitation & Post-Exploitation / AD",
    "category": "exploitation",
    "part": "all-tools"
  },
  {
    "name": "SharpHound",
    "note": "أساسية",
    "catAr": "الاستغلال وما بعد الاختراق و Active Directory",
    "catEn": "Exploitation & Post-Exploitation / AD",
    "category": "exploitation",
    "part": "all-tools"
  },
  {
    "name": "Responder",
    "note": "أساسية",
    "catAr": "الاستغلال وما بعد الاختراق و Active Directory",
    "catEn": "Exploitation & Post-Exploitation / AD",
    "category": "exploitation",
    "part": "all-tools"
  },
  {
    "name": "Certipy",
    "note": "أساسية",
    "catAr": "الاستغلال وما بعد الاختراق و Active Directory",
    "catEn": "Exploitation & Post-Exploitation / AD",
    "category": "exploitation",
    "part": "all-tools"
  },
  {
    "name": "Coercer",
    "note": "أساسية",
    "catAr": "الاستغلال وما بعد الاختراق و Active Directory",
    "catEn": "Exploitation & Post-Exploitation / AD",
    "category": "exploitation",
    "part": "all-tools"
  },
  {
    "name": "Mimikatz",
    "note": "أساسية",
    "catAr": "الاستغلال وما بعد الاختراق و Active Directory",
    "catEn": "Exploitation & Post-Exploitation / AD",
    "category": "exploitation",
    "part": "all-tools"
  },
  {
    "name": "Ntdsutil",
    "note": "أساسية",
    "catAr": "الاستغلال وما بعد الاختراق و Active Directory",
    "catEn": "Exploitation & Post-Exploitation / AD",
    "category": "exploitation",
    "part": "all-tools"
  },
  {
    "name": "Enum4linux",
    "note": "أساسية",
    "catAr": "الاستغلال وما بعد الاختراق و Active Directory",
    "catEn": "Exploitation & Post-Exploitation / AD",
    "category": "exploitation",
    "part": "all-tools"
  },
  {
    "name": "Smbmap",
    "note": "أساسية",
    "catAr": "الاستغلال وما بعد الاختراق و Active Directory",
    "catEn": "Exploitation & Post-Exploitation / AD",
    "category": "exploitation",
    "part": "all-tools"
  },
  {
    "name": "Smbclient",
    "note": "أساسية",
    "catAr": "الاستغلال وما بعد الاختراق و Active Directory",
    "catEn": "Exploitation & Post-Exploitation / AD",
    "category": "exploitation",
    "part": "all-tools"
  },
  {
    "name": "Ldapsearch",
    "note": "أساسية",
    "catAr": "الاستغلال وما بعد الاختراق و Active Directory",
    "catEn": "Exploitation & Post-Exploitation / AD",
    "category": "exploitation",
    "part": "all-tools"
  },
  {
    "name": "Strings",
    "note": "أساسية",
    "catAr": "الاستغلال وما بعد الاختراق و Active Directory",
    "catEn": "Exploitation & Post-Exploitation / AD",
    "category": "exploitation",
    "part": "all-tools"
  },
  {
    "name": "LinPEAS",
    "note": "أساسية",
    "catAr": "الاستغلال وما بعد الاختراق و Active Directory",
    "catEn": "Exploitation & Post-Exploitation / AD",
    "category": "exploitation",
    "part": "all-tools"
  },
  {
    "name": "WinPEAS",
    "note": "أساسية",
    "catAr": "الاستغلال وما بعد الاختراق و Active Directory",
    "catEn": "Exploitation & Post-Exploitation / AD",
    "category": "exploitation",
    "part": "all-tools"
  },
  {
    "name": "Exploit-DB",
    "note": "أساسية",
    "catAr": "الاستغلال وما بعد الاختراق و Active Directory",
    "catEn": "Exploitation & Post-Exploitation / AD",
    "category": "exploitation",
    "part": "all-tools"
  },
  {
    "name": "SearchSploit",
    "note": "أساسية",
    "catAr": "الاستغلال وما بعد الاختراق و Active Directory",
    "catEn": "Exploitation & Post-Exploitation / AD",
    "category": "exploitation",
    "part": "all-tools"
  },
  {
    "name": "AFL++",
    "note": "أساسية",
    "catAr": "الاستغلال وما بعد الاختراق و Active Directory",
    "catEn": "Exploitation & Post-Exploitation / AD",
    "category": "exploitation",
    "part": "all-tools"
  },
  {
    "name": "libFuzzer",
    "note": "أساسية",
    "catAr": "الاستغلال وما بعد الاختراق و Active Directory",
    "catEn": "Exploitation & Post-Exploitation / AD",
    "category": "exploitation",
    "part": "all-tools"
  },
  {
    "name": "Honggfuzz",
    "note": "أساسية",
    "catAr": "الاستغلال وما بعد الاختراق و Active Directory",
    "catEn": "Exploitation & Post-Exploitation / AD",
    "category": "exploitation",
    "part": "all-tools"
  },
  {
    "name": "Boofuzz",
    "note": "أساسية",
    "catAr": "الاستغلال وما بعد الاختراق و Active Directory",
    "catEn": "Exploitation & Post-Exploitation / AD",
    "category": "exploitation",
    "part": "all-tools"
  },
  {
    "name": "Radamsa",
    "note": "أساسية",
    "catAr": "الاستغلال وما بعد الاختراق و Active Directory",
    "catEn": "Exploitation & Post-Exploitation / AD",
    "category": "exploitation",
    "part": "all-tools"
  },
  {
    "name": "Peach Fuzzer",
    "note": "أساسية",
    "catAr": "الاستغلال وما بعد الاختراق و Active Directory",
    "catEn": "Exploitation & Post-Exploitation / AD",
    "category": "exploitation",
    "part": "all-tools"
  },
  {
    "name": "Syzkaller",
    "note": "أساسية",
    "catAr": "الاستغلال وما بعد الاختراق و Active Directory",
    "catEn": "Exploitation & Post-Exploitation / AD",
    "category": "exploitation",
    "part": "all-tools"
  },
  {
    "name": "TriforceAFL",
    "note": "أساسية",
    "catAr": "الاستغلال وما بعد الاختراق و Active Directory",
    "catEn": "Exploitation & Post-Exploitation / AD",
    "category": "exploitation",
    "part": "all-tools"
  },
  {
    "name": "Sn1per",
    "note": null,
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "deeper-tools"
  },
  {
    "name": "AutoRecon",
    "note": null,
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "deeper-tools"
  },
  {
    "name": "Legion",
    "note": null,
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "deeper-tools"
  },
  {
    "name": "Sparta",
    "note": null,
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "deeper-tools"
  },
  {
    "name": "EyeWitness",
    "note": null,
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "deeper-tools"
  },
  {
    "name": "Datasploit",
    "note": null,
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "deeper-tools"
  },
  {
    "name": "ReconSpider",
    "note": null,
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "deeper-tools"
  },
  {
    "name": "FinalRecon",
    "note": null,
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "deeper-tools"
  },
  {
    "name": "Striker",
    "note": null,
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "deeper-tools"
  },
  {
    "name": "DnsTwist",
    "note": null,
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "deeper-tools"
  },
  {
    "name": "UrlCrazy",
    "note": null,
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "deeper-tools"
  },
  {
    "name": "CloudFlair",
    "note": null,
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "deeper-tools"
  },
  {
    "name": "CrimeFlare",
    "note": null,
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "deeper-tools"
  },
  {
    "name": "BuiltWith",
    "note": null,
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "deeper-tools"
  },
  {
    "name": "Infoga",
    "note": null,
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "deeper-tools"
  },
  {
    "name": "EmailHarvester",
    "note": null,
    "catAr": "الاستطلاع وجمع المعلومات",
    "catEn": "Recon / OSINT",
    "category": "osint",
    "part": "deeper-tools"
  },
  {
    "name": "Netdiscover",
    "note": null,
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "deeper-tools"
  },
  {
    "name": "Nbtscan",
    "note": null,
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "deeper-tools"
  },
  {
    "name": "Angry IP Scanner",
    "note": null,
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "deeper-tools"
  },
  {
    "name": "Advanced IP Scanner",
    "note": null,
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "deeper-tools"
  },
  {
    "name": "Fing",
    "note": null,
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "deeper-tools"
  },
  {
    "name": "Packet Sender",
    "note": null,
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "deeper-tools"
  },
  {
    "name": "Yersinia",
    "note": null,
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "deeper-tools"
  },
  {
    "name": "Loki",
    "note": null,
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "deeper-tools"
  },
  {
    "name": "MacChanger",
    "note": null,
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "deeper-tools"
  },
  {
    "name": "Fern WiFi Cracker",
    "note": null,
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "deeper-tools"
  },
  {
    "name": "Wifiphisher",
    "note": null,
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "deeper-tools"
  },
  {
    "name": "Fluxion",
    "note": null,
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "deeper-tools"
  },
  {
    "name": "Airgeddon",
    "note": null,
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "deeper-tools"
  },
  {
    "name": "Eaphammer",
    "note": null,
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "deeper-tools"
  },
  {
    "name": "Hostapd",
    "note": null,
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "deeper-tools"
  },
  {
    "name": "Dnsmasq",
    "note": null,
    "catAr": "الشبكات",
    "catEn": "Network",
    "category": "network",
    "part": "deeper-tools"
  },
  {
    "name": "Uniscan",
    "note": null,
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "deeper-tools"
  },
  {
    "name": "Grabber",
    "note": null,
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "deeper-tools"
  },
  {
    "name": "Smuggler",
    "note": null,
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "deeper-tools"
  },
  {
    "name": "XSSer",
    "note": null,
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "deeper-tools"
  },
  {
    "name": "XSpear",
    "note": null,
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "deeper-tools"
  },
  {
    "name": "BruteXSS",
    "note": null,
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "deeper-tools"
  },
  {
    "name": "XSSMap",
    "note": null,
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "deeper-tools"
  },
  {
    "name": "Mongo Audit",
    "note": null,
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "deeper-tools"
  },
  {
    "name": "NoSQLAttack",
    "note": null,
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "deeper-tools"
  },
  {
    "name": "SSRF Tester",
    "note": null,
    "catAr": "الويب",
    "catEn": "Web",
    "category": "web-api",
    "part": "deeper-tools"
  },
  {
    "name": "Bruno",
    "note": null,
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "deeper-tools"
  },
  {
    "name": "GraphQL Playground",
    "note": null,
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "deeper-tools"
  },
  {
    "name": "GraphiQL",
    "note": null,
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "deeper-tools"
  },
  {
    "name": "Altair GraphQL",
    "note": null,
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "deeper-tools"
  },
  {
    "name": "Apollo Studio",
    "note": null,
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "deeper-tools"
  },
  {
    "name": "Charles Proxy",
    "note": null,
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "deeper-tools"
  },
  {
    "name": "Proxyman",
    "note": null,
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "deeper-tools"
  },
  {
    "name": "HTTP Toolkit",
    "note": null,
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "deeper-tools"
  },
  {
    "name": "Requestly",
    "note": null,
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "deeper-tools"
  },
  {
    "name": "WireMock",
    "note": null,
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "deeper-tools"
  },
  {
    "name": "Mockoon",
    "note": null,
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "deeper-tools"
  },
  {
    "name": "Prism",
    "note": null,
    "catAr": "API",
    "catEn": "API",
    "category": "api",
    "part": "deeper-tools"
  },
  {
    "name": "Drozer",
    "note": null,
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "deeper-tools"
  },
  {
    "name": "Mercury",
    "note": null,
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "deeper-tools"
  },
  {
    "name": "Santoku Linux",
    "note": null,
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "deeper-tools"
  },
  {
    "name": "Android Tamer",
    "note": null,
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "deeper-tools"
  },
  {
    "name": "AppMon",
    "note": null,
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "deeper-tools"
  },
  {
    "name": "Cydia Substrate",
    "note": null,
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "deeper-tools"
  },
  {
    "name": "ClassyShark",
    "note": null,
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "deeper-tools"
  },
  {
    "name": "ApkAnalyser",
    "note": null,
    "catAr": "الموبايل",
    "catEn": "Mobile",
    "category": "mobile",
    "part": "deeper-tools"
  },
  {
    "name": "ILSpy",
    "note": null,
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse",
    "category": "reverse",
    "part": "deeper-tools"
  },
  {
    "name": "dotPeek",
    "note": null,
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse",
    "category": "reverse",
    "part": "deeper-tools"
  },
  {
    "name": "JustDecompile",
    "note": null,
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse",
    "category": "reverse",
    "part": "deeper-tools"
  },
  {
    "name": "CFR",
    "note": null,
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse",
    "category": "reverse",
    "part": "deeper-tools"
  },
  {
    "name": "Fernflower",
    "note": null,
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse",
    "category": "reverse",
    "part": "deeper-tools"
  },
  {
    "name": "Bytecode Viewer",
    "note": null,
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse",
    "category": "reverse",
    "part": "deeper-tools"
  },
  {
    "name": "HT Editor",
    "note": null,
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse",
    "category": "reverse",
    "part": "deeper-tools"
  },
  {
    "name": "Hiew",
    "note": null,
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse",
    "category": "reverse",
    "part": "deeper-tools"
  },
  {
    "name": "PE-Bear",
    "note": null,
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse",
    "category": "reverse",
    "part": "deeper-tools"
  },
  {
    "name": "PEview",
    "note": null,
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse",
    "category": "reverse",
    "part": "deeper-tools"
  },
  {
    "name": "Resource Hacker",
    "note": null,
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse",
    "category": "reverse",
    "part": "deeper-tools"
  },
  {
    "name": "Exeinfo PE",
    "note": null,
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse",
    "category": "reverse",
    "part": "deeper-tools"
  },
  {
    "name": "Dependency Walker",
    "note": null,
    "catAr": "الهندسة العكسية",
    "catEn": "Reverse",
    "category": "reverse",
    "part": "deeper-tools"
  },
  {
    "name": "Malwarebytes",
    "note": null,
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware",
    "category": "malware",
    "part": "deeper-tools"
  },
  {
    "name": "ESET",
    "note": null,
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware",
    "category": "malware",
    "part": "deeper-tools"
  },
  {
    "name": "Kaspersky",
    "note": null,
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware",
    "category": "malware",
    "part": "deeper-tools"
  },
  {
    "name": "Sophos",
    "note": null,
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware",
    "category": "malware",
    "part": "deeper-tools"
  },
  {
    "name": "McAfee",
    "note": null,
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware",
    "category": "malware",
    "part": "deeper-tools"
  },
  {
    "name": "Norton",
    "note": null,
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware",
    "category": "malware",
    "part": "deeper-tools"
  },
  {
    "name": "Avast",
    "note": null,
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware",
    "category": "malware",
    "part": "deeper-tools"
  },
  {
    "name": "AVG",
    "note": null,
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware",
    "category": "malware",
    "part": "deeper-tools"
  },
  {
    "name": "Bitdefender",
    "note": null,
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware",
    "category": "malware",
    "part": "deeper-tools"
  },
  {
    "name": "Trend Micro",
    "note": null,
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware",
    "category": "malware",
    "part": "deeper-tools"
  },
  {
    "name": "Sysinternals Suite",
    "note": null,
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware",
    "category": "malware",
    "part": "deeper-tools"
  },
  {
    "name": "Regshot",
    "note": null,
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware",
    "category": "malware",
    "part": "deeper-tools"
  },
  {
    "name": "CaptureBAT",
    "note": null,
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware",
    "category": "malware",
    "part": "deeper-tools"
  },
  {
    "name": "Sandboxie",
    "note": null,
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware",
    "category": "malware",
    "part": "deeper-tools"
  },
  {
    "name": "FLARE VM",
    "note": null,
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware",
    "category": "malware",
    "part": "deeper-tools"
  },
  {
    "name": "Commando VM",
    "note": null,
    "catAr": "تحليل البرمجيات الخبيثة",
    "catEn": "Malware",
    "category": "malware",
    "part": "deeper-tools"
  },
  {
    "name": "BeagleBoard",
    "note": null,
    "catAr": "العتاد",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "deeper-tools"
  },
  {
    "name": "BeagleBone Black",
    "note": null,
    "catAr": "العتاد",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "deeper-tools"
  },
  {
    "name": "Raspberry Pi",
    "note": null,
    "catAr": "العتاد",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "deeper-tools"
  },
  {
    "name": "Orange Pi",
    "note": null,
    "catAr": "العتاد",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "deeper-tools"
  },
  {
    "name": "Banana Pi",
    "note": null,
    "catAr": "العتاد",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "deeper-tools"
  },
  {
    "name": "STM32 Discovery",
    "note": null,
    "catAr": "العتاد",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "deeper-tools"
  },
  {
    "name": "ESP8266",
    "note": null,
    "catAr": "العتاد",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "deeper-tools"
  },
  {
    "name": "NodeMCU",
    "note": null,
    "catAr": "العتاد",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "deeper-tools"
  },
  {
    "name": "Pine64",
    "note": null,
    "catAr": "العتاد",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "deeper-tools"
  },
  {
    "name": "Odroid",
    "note": null,
    "catAr": "العتاد",
    "catEn": "Hardware",
    "category": "hardware",
    "part": "deeper-tools"
  },
  {
    "name": "fcrackzip",
    "note": null,
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto",
    "category": "passwords",
    "part": "deeper-tools"
  },
  {
    "name": "Pdfcrack",
    "note": null,
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto",
    "category": "passwords",
    "part": "deeper-tools"
  },
  {
    "name": "RarCrack",
    "note": null,
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto",
    "category": "passwords",
    "part": "deeper-tools"
  },
  {
    "name": "ZipCrack",
    "note": null,
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto",
    "category": "passwords",
    "part": "deeper-tools"
  },
  {
    "name": "7zCrack",
    "note": null,
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto",
    "category": "passwords",
    "part": "deeper-tools"
  },
  {
    "name": "OutGuess",
    "note": null,
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto",
    "category": "passwords",
    "part": "deeper-tools"
  },
  {
    "name": "OpenStego",
    "note": null,
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto",
    "category": "passwords",
    "part": "deeper-tools"
  },
  {
    "name": "SilentEye",
    "note": null,
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto",
    "category": "passwords",
    "part": "deeper-tools"
  },
  {
    "name": "OpenPuff",
    "note": null,
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto",
    "category": "passwords",
    "part": "deeper-tools"
  },
  {
    "name": "Xiao Steganography",
    "note": null,
    "catAr": "التشفير وكلمات السر",
    "catEn": "Crypto",
    "category": "passwords",
    "part": "deeper-tools"
  },
  {
    "name": "Kubescape",
    "note": null,
    "catAr": "السحابة",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "deeper-tools"
  },
  {
    "name": "KubeArmor",
    "note": null,
    "catAr": "السحابة",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "deeper-tools"
  },
  {
    "name": "Kyverno",
    "note": null,
    "catAr": "السحابة",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "deeper-tools"
  },
  {
    "name": "OPA Gatekeeper",
    "note": null,
    "catAr": "السحابة",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "deeper-tools"
  },
  {
    "name": "Conftest",
    "note": null,
    "catAr": "السحابة",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "deeper-tools"
  },
  {
    "name": "TFLint",
    "note": null,
    "catAr": "السحابة",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "deeper-tools"
  },
  {
    "name": "TFSec",
    "note": null,
    "catAr": "السحابة",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "deeper-tools"
  },
  {
    "name": "Terrascan",
    "note": null,
    "catAr": "السحابة",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "deeper-tools"
  },
  {
    "name": "Kubeval",
    "note": null,
    "catAr": "السحابة",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "deeper-tools"
  },
  {
    "name": "KubeScore",
    "note": null,
    "catAr": "السحابة",
    "catEn": "Cloud",
    "category": "cloud",
    "part": "deeper-tools"
  },
  {
    "name": "PhotoRec",
    "note": null,
    "catAr": "التحليل الجنائي",
    "catEn": "Forensics",
    "category": "forensics",
    "part": "deeper-tools"
  },
  {
    "name": "TestDisk",
    "note": null,
    "catAr": "التحليل الجنائي",
    "catEn": "Forensics",
    "category": "forensics",
    "part": "deeper-tools"
  },
  {
    "name": "Scalpel",
    "note": null,
    "catAr": "التحليل الجنائي",
    "catEn": "Forensics",
    "category": "forensics",
    "part": "deeper-tools"
  },
  {
    "name": "Guymager",
    "note": null,
    "catAr": "التحليل الجنائي",
    "catEn": "Forensics",
    "category": "forensics",
    "part": "deeper-tools"
  },
  {
    "name": "ddrescue",
    "note": null,
    "catAr": "التحليل الجنائي",
    "catEn": "Forensics",
    "category": "forensics",
    "part": "deeper-tools"
  },
  {
    "name": "dc3dd",
    "note": null,
    "catAr": "التحليل الجنائي",
    "catEn": "Forensics",
    "category": "forensics",
    "part": "deeper-tools"
  },
  {
    "name": "dcfldd",
    "note": null,
    "catAr": "التحليل الجنائي",
    "catEn": "Forensics",
    "category": "forensics",
    "part": "deeper-tools"
  },
  {
    "name": "Pylint",
    "note": null,
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "deeper-tools"
  },
  {
    "name": "Flake8",
    "note": null,
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "deeper-tools"
  },
  {
    "name": "MyPy",
    "note": null,
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "deeper-tools"
  },
  {
    "name": "Ruff",
    "note": null,
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "deeper-tools"
  },
  {
    "name": "RuboCop",
    "note": null,
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "deeper-tools"
  },
  {
    "name": "Checkstyle",
    "note": null,
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "deeper-tools"
  },
  {
    "name": "TSLint",
    "note": null,
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "deeper-tools"
  },
  {
    "name": "JSHint",
    "note": null,
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "deeper-tools"
  },
  {
    "name": "JSLint",
    "note": null,
    "catAr": "تحليل الشيفرة",
    "catEn": "SAST",
    "category": "sast",
    "part": "deeper-tools"
  },
  {
    "name": "Retire.js",
    "note": null,
    "catAr": "تحليل الاعتماديات",
    "catEn": "SCA",
    "category": "sca",
    "part": "deeper-tools"
  },
  {
    "name": "AuditJS",
    "note": null,
    "catAr": "تحليل الاعتماديات",
    "catEn": "SCA",
    "category": "sca",
    "part": "deeper-tools"
  },
  {
    "name": "LicenseChecker",
    "note": null,
    "catAr": "تحليل الاعتماديات",
    "catEn": "SCA",
    "category": "sca",
    "part": "deeper-tools"
  },
  {
    "name": "Nsp",
    "note": null,
    "catAr": "تحليل الاعتماديات",
    "catEn": "SCA",
    "category": "sca",
    "part": "deeper-tools"
  },
  {
    "name": "Langfuse",
    "note": null,
    "catAr": "الذكاء الاصطناعي",
    "catEn": "AI",
    "category": "ai-knowledge",
    "part": "deeper-tools"
  },
  {
    "name": "Helicone",
    "note": null,
    "catAr": "الذكاء الاصطناعي",
    "catEn": "AI",
    "category": "ai-knowledge",
    "part": "deeper-tools"
  },
  {
    "name": "Portkey",
    "note": null,
    "catAr": "الذكاء الاصطناعي",
    "catEn": "AI",
    "category": "ai-knowledge",
    "part": "deeper-tools"
  },
  {
    "name": "LiteLLM",
    "note": null,
    "catAr": "الذكاء الاصطناعي",
    "catEn": "AI",
    "category": "ai-knowledge",
    "part": "deeper-tools"
  },
  {
    "name": "OpenRouter",
    "note": null,
    "catAr": "الذكاء الاصطناعي",
    "catEn": "AI",
    "category": "ai-knowledge",
    "part": "deeper-tools"
  },
  {
    "name": "Together AI",
    "note": null,
    "catAr": "الذكاء الاصطناعي",
    "catEn": "AI",
    "category": "ai-knowledge",
    "part": "deeper-tools"
  },
  {
    "name": "Replicate",
    "note": null,
    "catAr": "الذكاء الاصطناعي",
    "catEn": "AI",
    "category": "ai-knowledge",
    "part": "deeper-tools"
  },
  {
    "name": "Cobalt Strike",
    "note": null,
    "catAr": "الاستغلال و C2",
    "catEn": "الاستغلال و C2",
    "category": "exploitation",
    "part": "deeper-tools"
  },
  {
    "name": "Brute Ratel",
    "note": null,
    "catAr": "الاستغلال و C2",
    "catEn": "الاستغلال و C2",
    "category": "exploitation",
    "part": "deeper-tools"
  },
  {
    "name": "Havoc",
    "note": null,
    "catAr": "الاستغلال و C2",
    "catEn": "الاستغلال و C2",
    "category": "exploitation",
    "part": "deeper-tools"
  },
  {
    "name": "Sliver",
    "note": null,
    "catAr": "الاستغلال و C2",
    "catEn": "الاستغلال و C2",
    "category": "exploitation",
    "part": "deeper-tools"
  },
  {
    "name": "Mythic",
    "note": null,
    "catAr": "الاستغلال و C2",
    "catEn": "الاستغلال و C2",
    "category": "exploitation",
    "part": "deeper-tools"
  },
  {
    "name": "Covenant",
    "note": null,
    "catAr": "الاستغلال و C2",
    "catEn": "الاستغلال و C2",
    "category": "exploitation",
    "part": "deeper-tools"
  },
  {
    "name": "Empire",
    "note": null,
    "catAr": "الاستغلال و C2",
    "catEn": "الاستغلال و C2",
    "category": "exploitation",
    "part": "deeper-tools"
  },
  {
    "name": "Merlin",
    "note": null,
    "catAr": "الاستغلال و C2",
    "catEn": "الاستغلال و C2",
    "category": "exploitation",
    "part": "deeper-tools"
  },
  {
    "name": "PsExec",
    "note": null,
    "catAr": "الاستغلال و C2",
    "catEn": "الاستغلال و C2",
    "category": "exploitation",
    "part": "deeper-tools"
  },
  {
    "name": "Rubeus",
    "note": null,
    "catAr": "الاستغلال و C2",
    "catEn": "الاستغلال و C2",
    "category": "exploitation",
    "part": "deeper-tools"
  },
  {
    "name": "Kekeo",
    "note": null,
    "catAr": "الاستغلال و C2",
    "catEn": "الاستغلال و C2",
    "category": "exploitation",
    "part": "deeper-tools"
  },
  {
    "name": "SharpDPAPI",
    "note": null,
    "catAr": "الاستغلال و C2",
    "catEn": "الاستغلال و C2",
    "category": "exploitation",
    "part": "deeper-tools"
  },
  {
    "name": "SharpChisel",
    "note": null,
    "catAr": "الاستغلال و C2",
    "catEn": "الاستغلال و C2",
    "category": "exploitation",
    "part": "deeper-tools"
  },
  {
    "name": "Chisel",
    "note": null,
    "catAr": "الاستغلال و C2",
    "catEn": "الاستغلال و C2",
    "category": "exploitation",
    "part": "deeper-tools"
  },
  {
    "name": "Ligolo-ng",
    "note": null,
    "catAr": "الاستغلال و C2",
    "catEn": "الاستغلال و C2",
    "category": "exploitation",
    "part": "deeper-tools"
  },
  {
    "name": "FRP",
    "note": null,
    "catAr": "الاستغلال و C2",
    "catEn": "الاستغلال و C2",
    "category": "exploitation",
    "part": "deeper-tools"
  },
  {
    "name": "Fuzzilli",
    "note": null,
    "catAr": "Fuzzing",
    "catEn": "Fuzzing",
    "category": "fuzzing",
    "part": "deeper-tools"
  },
  {
    "name": "ClusterFuzz",
    "note": null,
    "catAr": "Fuzzing",
    "catEn": "Fuzzing",
    "category": "fuzzing",
    "part": "deeper-tools"
  },
  {
    "name": "OSS-Fuzz",
    "note": null,
    "catAr": "Fuzzing",
    "catEn": "Fuzzing",
    "category": "fuzzing",
    "part": "deeper-tools"
  },
  {
    "name": "FuzzBench",
    "note": null,
    "catAr": "Fuzzing",
    "catEn": "Fuzzing",
    "category": "fuzzing",
    "part": "deeper-tools"
  },
  {
    "name": "Sulley",
    "note": null,
    "catAr": "Fuzzing",
    "catEn": "Fuzzing",
    "category": "fuzzing",
    "part": "deeper-tools"
  }
];

module.exports = Object.freeze({
  ETHICS,
  CATEGORY_MAP: Object.freeze(CATEGORY_MAP),
  ITEMS: Object.freeze(ITEMS),
  COUNT: ITEMS.length
});
