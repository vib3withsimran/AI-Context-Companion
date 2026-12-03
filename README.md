# AI Context Companion 🧠✨

[![CI/CD Pipeline](https://github.com/vib3withsimran/AI-Context-Companion/actions/workflows/ci.yml/badge.svg)](https://github.com/vib3withsimran/AI-Context-Companion/actions/workflows/ci.yml)
[![Manifest V3](https://img.shields.io/badge/Chrome%20Extension-Manifest%20V3-blue?logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/mv3/intro/)
[![Framework](https://img.shields.io/badge/Built%20With-WXT%20%2B%20React-61dafb?logo=react&logoColor=black)](https://wxt.dev)
[![Styling](https://img.shields.io/badge/Styled%20With-Tailwind%20CSS-38bdf8?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

> **Never lose your AI workflow.** Seamlessly preserve context, code, decisions, and attempted fixes across Claude, ChatGPT, Gemini, and DeepSeek without repetitive prompt typing.

---

## 📌 The Problem
When working with AI assistants—especially for coding, debugging, or complex research—you frequently run into **provider message limits**, hallucinated loops, or need a second opinion from a different model.
- Switching from Claude to ChatGPT (or vice versa) means copy-pasting massive raw transcripts or typing out 15 minutes of project background from scratch.
- Blindly dumping raw conversation logs confuses the destination model and wastes valuable token context.
- Users have zero honest visibility into session limits or context pressure.

---

## 🚀 Key Features

- **🔄 Modular Context Handoff**: Captures your current thread and generates a clean, structured Markdown **Context Capsule** with selective toggles (Goal, Decisions, What Failed, Relevant Code, Next Actions).
- **⚡ 1-Click Cross-Model Auto-Transfer**: Copies your curated handoff, launches your target AI assistant (Claude, ChatGPT, Gemini, DeepSeek), and automatically injects the context into the prompt box.
- **✨ In-Chat Split Floating Bar (`✨ Improve | 🧠 Companion ▾`)**: Non-intrusive Shadow DOM bar inside Claude, ChatGPT, Gemini, and DeepSeek for 1-click in-place prompt rewriting (`Alt+I` with instant Undo), Context Capsule copying, and cross-model transfers.
- **🪄 Prompt Improver v2**: 4 rewrite presets (`Clear`, `Code`, `Structured`, `Concise`), model-aware formatting (Claude XML vs. Markdown), automatic unformatted code fencing, and pre-call secret redaction before BYOK requests.
- **📊 Claude Usage Radar & Smart Alerts**:
  - **Claude Usage Radar**: Tracks 5-hour session, 7-day weekly, and per-model limits with multi-organization support. Reads paid `/usage` APIs automatically when opted in, and supports Free-plan accounts via an optional runtime-registered reply reader (`As of last reply`) that extracts only numeric utilization & reset timestamps.
  - **Claude-Only Toolbar Badge & Alerts**: Displays the percentage strictly when `claude.ai` is active with 3-tier colors, plus customizable threshold and automatic `0%` window-reset notifications for all supported tools.
- **⚡ Live Token Estimator**: Analyzes scraped chat conversations with weighted prose/code heuristics, alerting you to context window pressure before handoffs.
- **🛡️ Local-First & Privacy Conscious**: 
  - Works 100% locally out-of-the-box without requiring an account or email signup.
  - Zero chat transcripts, prompts, or code are sent to external analytics.
  - Automated client-side secret sanitizer to strip sensitive API keys, tokens, and credentials before transfer.
- **🧠 Multi-Provider BYOK (Bring Your Own Key)**:
  - Free heuristic summaries out-of-the-box ($0 cost, 100% offline).
  - Optional AI synthesis using your own Google Gemini (Free tier), Groq (Ultra-fast Llama 3.3 70B), OpenAI (GPT-4o / mini), or Anthropic (Claude 3.5 Sonnet / Haiku) API key.
- **🎨 Custom Themed Glass UI**:
  - Full native dark mode (`color-scheme: dark`) with custom glass dropdowns and smooth vertical scrolling.
- **⌨️ Instant Global Keyboard Shortcuts**: Quick-capture active threads at any time with `Alt+H` (`Cmd+Shift+H` on macOS).
- **💌 In-App Feedback Channel**: Direct feedback integration in Settings storing suggestions and bug reports securely into Supabase.
- **☁️ Optional Cloud Sync**: Optional Supabase authentication & storage for synchronizing saved handoffs across your workstations.

---

## 🏗️ Technical Architecture

```
ai-context-companion/
├── entrypoints/
│   ├── background.ts             # Service worker for lifecycle, quota telemetry, and alarms
│   ├── content.ts                # Content script injected on supported AI web apps (scrapers, floating pill)
│   ├── claude-stream.content.ts  # Optional runtime-registered MAIN-world reader for Claude Free-plan limits
│   ├── welcome/                  # Interactive step-by-step onboarding page opened on install
│   └── popup/                    # Minimal glassmorphism React popup UI (lazy-loaded tabs)
│       ├── App.tsx               # Tab navigation, version pill, & 24h "What's new" badge
│       └── tabs/                 # Feature view controllers
├── lib/
│   ├── analytics.ts              # Lightweight no-op hooks (zero third-party telemetry)
│   ├── claude-org.ts             # Multi-organization picker & pinning for Claude accounts
│   ├── estimator.ts              # Anchored usage projection & EWMA calibration engine
│   ├── handoff.ts                # Context Capsule builder & secret sanitizer
│   ├── improve.ts                # Prompt enhancement & structuring engine
│   ├── llm.ts                    # Multi-provider BYOK client (Anthropic / OpenAI / Gemini / Groq)
│   ├── providers.ts              # Target provider definitions & URL match patterns
│   ├── scrapers.ts               # Resilient DOM scrapers & banner detectors
│   ├── storage.ts                # chrome.storage.local wrapper & reactive settings
│   ├── stream-permission.ts      # Runtime optional `scripting` permission helper
│   ├── stream-proto.ts           # Connect/Protobuf timeline decoder for Claude limit windows
│   ├── supabase.ts               # Supabase client & session persistence
│   ├── tab.ts                    # activeTab communication bridge
│   ├── tokens.ts                 # Token estimation heuristics
│   ├── types.ts                  # Shared domain types & model configurations
│   ├── usage-engine.ts           # Multi-bucket usage engine, tolerant parser, and EWA calibration
│   ├── usage-types.ts            # Usage engine domain types
│   └── usage.ts                  # Sliding window usage calculator
├── tests/                  # Comprehensive Vitest test suite
├── landing/                # Next.js 14 marketing & Razorpay checkout application
└── supabase/
    └── schema.sql          # Postgres schema with Row Level Security (RLS)
```

---

## 🛠️ Getting Started

### Prerequisites
- **Node.js**: v20.19.0 or higher
- **pnpm**: v9.0.0 or higher (or npm)
- Google Chrome, Brave, Edge, or any Chromium-based browser

### 1. Clone & Install
```bash
git clone https://github.com/vib3withsimran/AI-Context-Companion.git
cd AI-Context-Companion
pnpm install
```

### 2. Run in Development Mode
```bash
pnpm run dev
```

### 3. Build & Package for Production
```bash
# Typecheck TypeScript
pnpm run compile

# Build production bundles into .output/chrome-mv3
pnpm run build

# Package store-ready zip into .output/*.zip
pnpm run zip
```

### 4. Manual Loading in Chrome
1. Navigate to `chrome://extensions/` in your browser.
2. Toggle on **Developer mode** in the top-right corner.
3. Click **Load unpacked**.
4. Select the `.output/chrome-mv3` directory.
5. *Note: Reload any existing ChatGPT, Claude, or Gemini tabs once so the content script attaches.*

---

## 🔒 Privacy & Permissions

AI Context Companion adheres to strict Chrome Web Store security guidelines:
- **`storage`**: To persist your saved handoffs, custom limits, and preferences locally on your machine.
- **`activeTab` & `clipboardWrite`**: To extract context on user action and copy sanitized Context Capsules to your clipboard.
- **`alarms`**: To refresh background usage timers and toolbar badge indicators.
- **`scripting` (Optional)**: Requested at runtime only if you opt in to the Claude Free-plan reply reader. Registers a lightweight reader that extracts only numeric utilization and reset timestamps (never prompt or reply text), and unregisters immediately when disabled.
- **Host Permissions**: Restricted strictly to supported AI chat domains (`chatgpt.com`, `claude.ai`, `gemini.google.com`, `chat.deepseek.com`, etc.) and optional BYOK AI gateways.
- **Zero Content Telemetry**: Your conversations, prompts, code snippets, and handoffs never leave your browser unless you explicitly provide your own LLM API key.

Detailed privacy information is available in our [Privacy Policy](PRIVACY.md).

---

## 📄 License

Distributed under the [MIT License](LICENSE).
