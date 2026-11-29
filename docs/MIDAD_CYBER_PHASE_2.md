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

### Local model adapter

- Connects only to http://127.0.0.1:11434.
- Supports local model discovery through /api/tags and local question answering through /api/chat.
- Requires the requested model to already be installed locally.
- No remote URL configuration, cloud fallback, tool calling, or persistent chat history. The Windows process can retain a bounded four-message context in memory; it is not durable history and is cleared on explicit clear or process exit.
- Requests and responses are size-limited and time-limited.
- The system prompt instructs the model to identify incomplete records, distinguish evidence from assumptions, and remain within defensive research explanations.

### Renderer and IPC boundary

- The preload exposes only named operations for tool catalogue search and local model requests.
- IPC handlers validate that requests originate from the trusted local main frame.
- Chromium network requests are denied at the Electron session layer; CSP independently sets connect-src none.
- The main-process model adapter uses a fixed loopback endpoint.

## Offline and security boundary

The application is designed for offline use after dependencies and models have been staged locally. This does not automatically make the Windows machine air-gapped. For stronger isolation, configure Ollama with OLLAMA_NO_CLOUD=1 and OLLAMA_HOST=127.0.0.1:11434, restart it, and apply Windows Firewall and institutional endpoint controls to block outbound connections. Verify the host binding and network policy on the actual workstation.

Model files, tool binaries, rules, and vulnerability databases must be imported through an approved process with provenance and SHA-256 verification. Midad does not download or update these assets.

## Limitations

- The local assistant is an adapter to an installed model; no fine-tuning is claimed or performed in this phase.
- The tool inventory is not a complete review of all 209 tools. Only entries with reviewed summaries are described in detail.
- Tool execution, network scanning, project code execution, exploitation, credential access, and automatic remediation remain disabled.
- Model answers can be wrong. Researchers must verify conclusions against primary documentation and evidence.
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

Automated tests cover retrieval of representative Arabic/English questions, no-match behavior, ambiguous concepts such as Token, local model discovery, fixed loopback access, request limits, and IPC/UI wiring.

These tests do not prove that a particular installed LLM will always answer correctly. Live answer quality must be measured on the actual workstation using the selected model and a reviewed question/answer benchmark. The Windows assistant supports a bounded transient four-message context only; durable history, cross-session memory, and robust multi-turn state tracking are not implemented. The application must not be described as trained or fine-tuned: this phase uses retrieval-augmented prompting with a pre-existing local model.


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
