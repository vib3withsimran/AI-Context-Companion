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

- **🔄 Modular Context Handoff**: Captures your current thread and generates a clean, structured Markdown **Context Capsule** with selective toggles (Goal, Decisions, What Failed, Relevant Code, Next Actions).
- **⚡ 1-Click Cross-Model Auto-Transfer**: Copies your curated handoff, launches your target AI assistant (Claude, ChatGPT, Gemini, DeepSeek), and automatically injects the context into the prompt box.
- **✨ In-Chat Floating Quick-Handoff Pill (`🧠 Quick Handoff`)**: Sleek, non-intrusive floating pill mounted via Shadow DOM directly inside Claude, ChatGPT, Gemini, and DeepSeek for 1-click context copying and instant cross-model transfers without opening the popup.
- **🎯 100% Accurate Real Quota & Limit Detection (Zero Extension Login)**:
  - **Claude Rolling 5-Hour Session Meter**: Automatically connects with your active browser session (`/api/organizations/${orgId}/usage`) to calculate rolling 5-hour utilization percentage and exact reset countdown.
  - **Active Conversation Message Scanning**: Instantly counts user messages in existing threads (`15 / 45 messages`) instead of showing 0.
  - **Multi-Layer Warning & Countdown Radar**: Real-time detection for *"You have X messages remaining until HH:MM"*, limit reached banners, model fallbacks, and disabled input states.
- **🛡️ Local-First & Privacy Conscious**: 
  - Works 100% locally out-of-the-box without requiring an account or email signup.
  - Zero chat transcripts, prompts, or code are sent to external analytics.
  - Automated client-side secret sanitizer to strip sensitive API keys, tokens, and credentials before transfer.
- **🧠 Multi-Provider BYOK (Bring Your Own Key)**:
  - Free heuristic summaries out-of-the-box ($0 cost, 100% offline).
  - Optional AI synthesis using your own Google Gemini (Free tier), Groq (Ultra-fast Llama 3.3 70B), OpenAI (GPT-4o / mini), or Anthropic (Claude 3.5 Sonnet / Haiku) API key.
- **🎨 Custom Themed Glass UI**:
  - Full native dark mode (`color-scheme: dark`) with smooth animations and custom glass dropdowns.
  - Fixed-height flex layout guaranteeing smooth vertical scrolling across all tabs.
- **⌨️ Instant Global Keyboard Shortcuts**: Quick-capture active threads at any time with `Alt+H` (`Cmd+Shift+H` on macOS).
- **💌 In-App Feedback Channel**: Direct feedback integration in Settings storing suggestions and bug reports securely into Supabase (`mssimran54321@gmail.com`).
- **☁️ Optional Cloud Sync**: Optional Supabase authentication & storage for synchronizing saved handoffs across your workstations.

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
- **`storage` / `unlimitedStorage`**: To persist your saved handoffs and preferences locally on your machine.
- **`cookies`**: Read-only access to active session tokens (`lastActiveOrg`) to query real-time session limits without asking you to sign in to the extension.
- **Host Permissions**: Restricted strictly to supported AI chat domains (`chatgpt.com`, `claude.ai`, `gemini.google.com`, `chat.deepseek.com`, etc.) and optional BYOK AI gateways.
- **No Content Telemetry**: Your conversations, prompts, code snippets, and handoffs never leave your browser unless you explicitly provide your own LLM API key.

---

## 🗺️ Roadmap to v1.0 Launch (Completed ✅)

- [x] **WXT + React + Tailwind MV3 architecture**: Modern production-grade extension foundation.
- [x] **Resilient Multi-Provider DOM Scrapers**: Multi-layer fallbacks for ChatGPT, Claude 3.5/3.7, Gemini, and DeepSeek.
- [x] **Automated CI/CD Pipeline**: GitHub Actions validating TypeScript, build artifacts, and packaging on every commit.
- [x] **Modular Context Capsule UI**: Granular section toggles (Goal, Decisions, What Failed, Relevant Code, Next Actions).
- [x] **Zero-Config Privacy & Secret Scrubbing**: Client-side regex engine stripping API keys and tokens before handoffs.
- [x] **Global Keyboard Shortcuts**: `Alt+H` (`Cmd+Shift+H` on macOS) for instant thread capturing.
- [x] **Multi-Model BYOK Engine**: Support for Groq (Llama 3.3 70B), Google Gemini, OpenAI, and Anthropic alongside offline local heuristics.
- [x] **In-Chat Floating Quick-Handoff Pill**: Injected via Shadow DOM on Claude, ChatGPT, Gemini, and DeepSeek.
- [x] **100% Accurate Real Quota & Limit Detection**: Rolling 5-hour Claude session integration, active thread message scanning, and live countdown radar.
- [x] **Custom Glass Theme & Scroll Engine**: Full dark-mode compatibility (`color-scheme: dark`) and smooth vertical scrolling.
- [x] **v1.0.0 Packaging**: Verified `.zip` artifact built and ready for Chrome Web Store distribution.

---

## 📄 License

Distributed under the [MIT License](LICENSE).
