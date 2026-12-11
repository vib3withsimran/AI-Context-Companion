# Architecture

AI Context Companion is a **local-first Manifest V3 Chrome extension** built with WXT and React, paired with an independent **Next.js 16 website (`landing/`)** and an independent **Remotion video studio (`promo-video/`)**.

---

## 1. High-Level System Architecture

```mermaid
flowchart TB
  subgraph Browser["Chrome Browser (100% Local Default)"]
    Popup["Popup UI (entrypoints/popup)"]
    Welcome["Onboarding Page (entrypoints/welcome)"]
    BG["Background Service Worker (entrypoints/background.ts)"]
    CS["Content Script (entrypoints/content.ts)"]
    Stream["Claude Stream Reader (entrypoints/claude-stream.content.ts)"]
    Store["chrome.storage.local"]
    IDB["Extension-Origin IndexedDB (ai_cc_coding_v1)"]
  end

  BYOK["Optional BYOK LLM APIs (Gemini / Groq / OpenAI / Anthropic)"]
  Landing["landing/ (Next.js Website)"]
  Promo["promo-video/ (Remotion Studio)"]

  Popup <-->|"runtime.sendMessage (sender.id checked)"| BG
  Welcome -->|"settings + permissions"| Store
  CS <-->|"tabs.sendMessage / runtime.sendMessage"| BG
  Stream -->|"window.postMessage (origin verified)"| CS
  BG <--> Store
  BG <--> IDB
  BG -.->|"Optional user-keyed call (after secret redaction)"| BYOK
```

---

## 2. Extension Entrypoints (`entrypoints/`)

- **`entrypoints/background.ts`** (Service Worker):
  - Opens `welcome.html` on initial install.
  - Refreshes Claude session usage (via active browser cookies on `claude.ai` when enabled) and updates the toolbar badge (5-hour session percentage strictly when `claude.ai` is active).
  - Evaluates threshold (`80%` default) and `0%` window-reset notifications.
  - Handles BYOK requests (`lib/llm.ts`), target tab opening + context injection, and extension-origin IndexedDB persistence (`lib/coding/storage.ts`) with 7-day TTL cleanup via `chrome.alarms`.
  - Validates `sender.id === browser.runtime.id` on runtime messages.
- **`entrypoints/content.ts`** (Isolated-World Content Script):
  - Injected on supported AI web apps (`lib/providers.ts` `MATCHES`).
  - Detects active provider (`detectProvider(hostname)`), scrapes conversation turns (`lib/scrapers.ts`), detects streaming state, and injects the Shadow DOM split bar (`✨ Improve | 🧠 Companion ▾`) + `Alt+I` shortcut.
  - Inserts improved prompts or handoff capsules into the target composer (and optionally attaches `.md` behind an experimental flag) — **never auto-sends**.
- **`entrypoints/claude-stream.content.ts`** (Main-World Reader for `claude.ai`):
  - Registered via `chrome.scripting` on `claude.ai` (`lib/stream-permission.ts`) to observe numeric usage utilization & reset timestamps from Connect/Protobuf reply streams (`lib/stream-proto.ts`) without reading or storing prompt/reply text.
- **`entrypoints/popup/`**:
  - `App.tsx` + lazy-loaded tabs under `entrypoints/popup/tabs/`: `Improve.tsx`, `Usage.tsx`, `Handoff.tsx`, `CodeHandoff.tsx`, and `Settings.tsx`.
- **`entrypoints/welcome/`**:
  - Interactive onboarding checklist for Claude usage tracking defaults, toolbar pinning, optional BYOK setup, and alert readiness.

---

## 3. Core Modules (`lib/`)

### Provider Detection & DOM Scraping
- `lib/providers.ts` defines the 7 supported providers (`chatgpt`, `claude`, `gemini`, `perplexity`, `grok`, `deepseek`, `copilot`), their hostnames, and new-chat URLs.
- `lib/scrapers.ts` extracts ordered user/assistant turns per provider using resilient selector fallbacks.

### Usage Tracking (`lib/usage-engine.ts`, `lib/usage.ts`, `lib/estimator.ts`, `lib/stream-proto.ts`)
- **Claude**: Reads session utilization and reset times from `claude.ai` endpoints (`claudeEndpointOptIn`) and/or reply stream headers (`claudeStreamOptIn`) with multi-organization support (`lib/claude-org.ts`).
- **Other Providers**: Tracks local turn counts against configurable rolling windows and limits in Settings (`DEFAULT_SETTINGS.limits`). These are local estimates, not official provider API readings.

### Prompt Improver (`lib/improve.ts`, `lib/llm.ts`)
- Supports 4 presets (`Clear`, `Code`, `Structured`, `Concise`), model-aware formatting (XML for Claude, Markdown otherwise), and automatic fencing of unformatted code.
- Runs offline via local rule-based heuristics (`llmProvider: 'local'`) or sends the **secret-scrubbed** prompt to the user's chosen BYOK provider (`gemini`, `groq`, `openai`, `anthropic`).

### Chat Handoff (`lib/handoff.ts`, `lib/tokens.ts`)

```mermaid
flowchart LR
  DOM["Active Chat DOM"] -->|"lib/scrapers.ts"| Turns["Conversation Turns"]
  Turns -->|"lib/handoff.ts"| Redact["Secret Sanitizer ([REDACTED:type])"]
  Redact -->|"Local Heuristics or Optional BYOK"| Modules["Modular Capsule (Goal / Tried / Decisions / Code / Next / Transcript)"]
  Modules -->|"Copy / .md / Target Tab"| Target["Target Composer (Inserted, Unsent)"]
```

### Code Handoff (`lib/coding/*`)

```mermaid
flowchart LR
  ChatDOM["Chat Code Blocks"] -->|"extractor.ts"| Artifacts["Versioned CodeArtifact[] (versioning.ts)"]
  Zip["Optional Local .zip"] -->|"zipReader.ts (fflate + caps + sanitize.ts)"| Artifacts
  ChatDOM -->|"checkpoint.ts / statusReader.ts"| Progress["ProgressState (checkpoint-reply / TurnStatus / heuristic)"]
  Artifacts -->|"budget.ts + repoMap.ts"| Trimmed["Provider-Budgeted Files (Lean / Full)"]
  Progress --> Capsule["capsule.ts (<handoff_data untrusted='true'>)"]
  Trimmed --> Capsule
  Capsule -->|"background.ts -> IndexedDB"| Snapshot["7-Day Snapshot (storage.ts)"]
  Capsule -->|"Copy / Insert"| Composer["Target AI Composer (Unsent)"]
```

- **ZIP Safety (`lib/coding/zipReader.ts`)**: Uses `fflate` streaming `Unzip` with hard caps (`25 MB` compressed input, `200 KB` per file, `2000` files max, `20 MB` total inflated bytes), rejects unsafe paths (`..`, leading `/`, `\`, drive letters, null bytes), skips `node_modules/`, `.git/`, lockfiles, `.env*`, and binaries, and scrubs secrets (`lib/coding/sanitize.ts`).
- **Token Budgeting (`lib/coding/budget.ts`)**: Uses `chars/4` estimates (`lib/tokens.ts`) against per-provider budgets (`Lean` default for non-Claude targets, `Full` for Claude), keeping progress/errors and changed files first and compressing unchanged files to signatures + changed regions (`repoMap.ts`).
- **Storage & Isolation (`lib/coding/storage.ts`)**: Content scripts send snapshots via runtime messaging to the background service worker, which writes to extension-origin IndexedDB (`ai_cc_coding_v1`), never page-origin `localStorage`/`IndexedDB`.

---

## 4. Independent Projects (`landing/` & `promo-video/`)

- **`landing/`**: Next.js 16 marketing, changelog, privacy, terms, contact, uninstall feedback (`/api/uninstall-feedback`), and optional Razorpay support order (`/api/support/order`) site. Has zero runtime coupling to the extension.
- **`promo-video/`**: Remotion `1920×1080 @ 60 fps` video studio using isolated synthetic fixtures. Excluded from root `tsconfig.json` and extension builds.

---

## 5. Key Design Decisions & Known Limitations

- **Never auto-send**: Neither Prompt Improver nor Handoff ever submits a chat message automatically; users always review and press Enter.
- **Best-effort redaction**: Regex-based scrubbing catches common key/token formats (`AIza…`, `gsk_…`, `sk-ant-…`, JWTs, DB URLs) but cannot guarantee 100% detection of arbitrary secrets.
- **Untrusted data framing**: Coding capsules wrap captured code/chat text inside `<handoff_data untrusted="true">` to reduce prompt-injection risk from scraped chats or dropped `.zip` files.
- **DOM fragility**: Provider UI changes can break scrapers; `extractor.ts` reports selector health diagnostics instead of failing silently.
