# AI Context Companion 🧠✨

[![CI/CD Pipeline](https://github.com/vib3withsimran/AI-Context-Companion/actions/workflows/ci.yml/badge.svg)](https://github.com/vib3withsimran/AI-Context-Companion/actions/workflows/ci.yml)
[![Manifest V3](https://img.shields.io/badge/Chrome%20Extension-Manifest%20V3-blue?logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/mv3/intro/)
[![Framework](https://img.shields.io/badge/Built%20With-WXT%20%2B%20React-61dafb?logo=react&logoColor=black)](https://wxt.dev)
[![Styling](https://img.shields.io/badge/Styled%20With-Tailwind%20CSS-38bdf8?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

> **Never lose your AI workflow.** Seamlessly preserve context, code, decisions, and attempted fixes across Claude, ChatGPT, and Gemini without repetitive prompt typing.

---

## 📌 The Problem
When working with AI assistants—especially for coding, debugging, or complex research—you frequently run into **provider message limits**, hallucinated loops, or need a second opinion from a different model.
- Switching from Claude to ChatGPT (or vice versa) means copy-pasting massive raw transcripts or typing out 15 minutes of project background from scratch.
- Blindly dumping raw conversation logs confuses the destination model and wastes valuable token context.
- Users have zero honest visibility into session limits or context pressure.

## 🚀 Key Features

- **🔄 Modular Context Handoff**: Captures your current thread and generates a clean, structured Markdown **Context Capsule** (Goal, Decisions, What Failed, Relevant Code, Next Actions).
- **⚡ 1-Click Cross-Model Auto-Transfer**: Copies your curated handoff, launches your target AI assistant (Claude, ChatGPT, or Gemini), and automatically injects the context into the prompt box.
- **🛡️ Local-First & Privacy Conscious**: 
  - Works 100% locally out-of-the-box without requiring an account or email signup.
  - Zero chat transcripts, prompts, or code are sent to external analytics.
  - Client-side secret sanitizer to strip API keys/tokens before transfer.
- **🧠 Multi-Provider BYOK (Bring Your Own Key)**:
  - Free heuristic summaries out-of-the-box ($0 cost, 100% offline).
  - Optional AI synthesis using your own Google Gemini (Free tier), Groq (Ultra-fast Llama 3.3), OpenAI, or Anthropic API key.
- **✨ In-Chat Floating Quick-Handoff Pill**: Sleek, non-intrusive floating pill injected on Claude, ChatGPT, Gemini, and DeepSeek for 1-click context copying and transfers directly inside your chat tabs.
- **📊 Real-World Usage Awareness**: Tracks message activity and alerts you when you approach provider session thresholds.
- **☁️ Optional Cloud Sync**: Optional Supabase integration for synchronizing saved handoffs across your workstations.

---

## 🏗️ Technical Architecture

AI Context Companion is built with a modern, high-performance browser extension stack:

```
ai-context-companion/
├── entrypoints/
│   ├── background.ts       # Service worker for lifecycle, alarms, and badge updates
│   ├── content.ts          # Content script injected on supported AI web apps
│   └── popup/              # Minimal glassmorphism React popup UI
│       ├── App.tsx         # Tab navigation (Handoff, Usage, Improve, Settings)
│       └── tabs/           # Feature view controllers
├── lib/
│   ├── handoff.ts          # Context Capsule builder & summarizer
│   ├── improve.ts          # Prompt enhancement & structuring engine
│   ├── llm.ts              # Multi-provider client (Anthropic / OpenAI / Gemini)
│   ├── providers.ts        # Target provider definitions & URL match patterns
│   ├── scrapers.ts         # Resilient DOM scrapers & message extractors
│   ├── storage.ts          # chrome.storage.local wrapper (unlimitedStorage)
│   └── usage.ts            # Sliding window usage calculator
├── landing/                # Next.js 14 marketing & Razorpay checkout application
└── supabase/
    └── schema.sql          # Postgres schema for authenticated multi-device sync
```

---

## 🛠️ Getting Started

### Prerequisites
- **Node.js**: v18.0.0 or higher
- **npm**: v9.0.0 or higher
- Google Chrome, Brave, Edge, or any Chromium-based browser

### 1. Clone & Install
```bash
git clone https://github.com/vib3withsimran/AI-Context-Companion.git
cd AI-Context-Companion
npm install
```

### 2. Run in Development Mode
```bash
npm run dev
```
*This starts the WXT development server and automatically opens a new Chrome instance with the extension loaded and Hot Module Replacement (HMR) active.*

### 3. Build & Package for Production
```bash
# Typecheck TypeScript
npm run compile

# Build production bundles into .output/chrome-mv3
npm run build

# Package store-ready zip into .output/*.zip
npm run zip
```

### 4. Manual Loading in Chrome
1. Navigate to `chrome://extensions/` in your browser.
2. Toggle on **Developer mode** in the top-right corner.
3. Click **Load unpacked**.
4. Select the `.output/chrome-mv3` directory.
5. *Note: Reload any existing ChatGPT, Claude, or Gemini tabs once so the content script attaches.*

---

## ⚙️ Configuration & Optional Services

Copy `.env.example` to `.env` to configure optional cloud services:

| Variable | Description |
| :--- | :--- |
| `VITE_SUPABASE_URL` | Your Supabase project URL (for handoff cloud sync) |
| `VITE_SUPABASE_ANON_KEY` | Your Supabase public anonymous key |
| `VITE_POSTHOG_KEY` | Optional privacy-friendly analytics (events only, never chat data) |
| `VITE_SENTRY_DSN` | Optional error reporting |

*All core handoff, extraction, and local storage capabilities operate without any environment variables.*

---

## 🌐 Marketing Landing Page

The landing page lives in the `landing/` directory (Next.js 14 + Tailwind CSS + Razorpay):

```bash
cd landing
npm install
cp .env.example .env.local
npm run dev
```

---

## 🔒 Privacy & Permissions

AI Context Companion adheres to strict Chrome Web Store security guidelines:
- **`storage` / `unlimitedStorage`**: To persist your saved handoffs locally on your machine.
- **Host Permissions**: Restricted strictly to supported AI chat domains (`chatgpt.com`, `claude.ai`, `gemini.google.com`).
- **No Content Telemetry**: Your conversations, prompts, code snippets, and handoffs never leave your browser unless you explicitly provide your own LLM API key.

---

## 🗺️ Roadmap to v1.0 Launch

- [x] WXT + React + Tailwind MV3 architecture
- [x] Initial DOM scrapers for ChatGPT and Claude
- [x] Automated CI/CD pipeline with GitHub Actions
- [x] Root TypeScript exclusion & build stability
- [ ] Comprehensive Gemini DOM scraper & DeepSeek support
- [ ] Modular Context Capsule UI with selective toggles (Goal, Decisions, Code, Errors)
- [ ] Client-side API key & token sanitization filter
- [ ] Keyboard shortcut trigger (`Alt+H` / `Cmd+Shift+H`)
- [ ] Multi-provider BYOK (OpenAI + Google Gemini API)

---

## 📄 License

Distributed under the [MIT License](LICENSE).
