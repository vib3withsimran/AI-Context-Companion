# AI Context Companion

[![CI/CD Pipeline](https://github.com/vib3withsimran/AI-Context-Companion/actions/workflows/ci.yml/badge.svg)](https://github.com/vib3withsimran/AI-Context-Companion/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Manifest V3](https://img.shields.io/badge/Chrome%20Extension-Manifest%20V3-blue)](https://developer.chrome.com/docs/extensions/mv3/intro/)

**100% Free & Open Source · No Login Required.**

AI Context Companion helps developers, researchers, and everyday AI users track usage limits, improve rough prompts, and hand off structured conversation and coding context across AI assistants — locally in the browser, with optional Bring Your Own Key (BYOK) AI synthesis.

- **Website**: [www.ai-context-companion.cv](https://www.ai-context-companion.cv)
- **Chrome Web Store**: [Install AI Context Companion](https://chromewebstore.google.com/detail/ai-context-companion/dchpdeefnchcehnjjeggbamkmehhmahp)

---

## 🎬 Official Launch Trailer

[![Watch the Context Companion launch trailer](https://img.youtube.com/vi/gCRyzfxDDdk/maxresdefault.jpg)](https://www.youtube.com/watch?v=gCRyzfxDDdk)

Discover how Context Companion helps you track AI usage,
improve prompts and transfer context across AI assistants.
---

## Core Features

### 1. Usage Tracker
Monitor estimated local turn counts across supported AI web chats, plus Claude 5-hour session and 7-day weekly usage windows with reset countdowns, threshold notifications (`80%` default and `0%` window-reset alerts), and a toolbar percentage badge when `claude.ai` is active.

- Claude session/reply tracking relies on your active browser session and optional page-reply reader; other assistants use local turn-count estimates against configurable defaults in Settings.
- [![Watch Usage Tracker Video ShowCase](https://img.youtube.com/vi/XhnZQ-K3LaE/maxresdefault.jpg)](https://www.youtube.com/watch?v=XhnZQ-K3LaE)

### 2. Prompt Improver
Rewrite rough prompts into clear, actionable requests using four presets (`Clear`, `Code`, `Structured`, `Concise`) with Before/After comparison and an in-chat floating bar (`Alt+I` with Undo).

- **Local presets (`improveLocal`)**: Works 100% offline by default. `Clear`, `Code`, and `Concise` return cleaned plain prose (removing filler, fixing capitalization/punctuation, turning multi-step chains into numbered lists, and wrapping unformatted code in fences) regardless of target provider; `Concise` also strips filler phrases such as `in order to` and `make sure to`. Only `Structured` adds explicit section wrappers—`<task>` and `<output_format>` XML tags for Claude, or `**Task:**` and `**Output Format:**` Markdown sections for other providers.
- **Optional AI (BYOK) formatting**: When an AI provider is configured, the system prompt passes a format preference (`claude_xml` for Claude, `markdown` for non-Claude `Structured`/`Code` presets, or `plain` for non-Claude `Clear`/`Concise` presets) as guidance rather than a guaranteed AI response.
- **Synthetic example (`outline a sorting function`)**:
  - `Clear`, `Code`, and `Concise` (Claude or ChatGPT): `Outline a sorting function.`
  - `Structured` (Claude): `<task>` / `<output_format>` XML blocks wrapping the prompt and output instruction.
  - `Structured` (ChatGPT): `**Task:**` / `**Output Format:**` Markdown sections wrapping the prompt and output instruction.
- [![Watch Prompt Improver Video ShowCase](https://img.youtube.com/vi/B5h8ArNfOig/maxresdefault.jpg)](https://www.youtube.com/watch?v=B5h8ArNfOig)

### 3. Chat Handoff
Turn an active thread into a modular **Context Capsule** (`Goal`, `What Failed`, `Decisions`, `Code`, `Next Steps`, `Transcript`):

1. On a supported chat page, press `Alt+H` on Windows/Linux, or `Command+Shift+H` on macOS, to open the popup. If it doesn't open, click the extension icon.
2. Select the **Handoff** tab and use **Chat Handoff**.
3. Select **Capture this chat** to generate the capsule.

Copy the capsule to the clipboard, export it as a `.md` file, or insert it directly into another AI chat composer — **never auto-sent**; you review and press Enter.

**Saved history limits:** The **Saved handoffs** list keeps up to 50 entries, newest first. A handoff exactly 365 days old is still eligible for retention; entries older than 365 days are filtered out. Filtering happens when the popup reads the list and when a save or delete updates it. This does not mean expired entries are removed from storage at a scheduled time. To keep an independent copy, select a saved handoff and use **Export .md** while it is still listed. These limits apply only to saved Chat Handoffs, not to the seven-day [Code Handoff](#4-code-handoff) snapshots.

- [![Watch Chat Handoff Video ShowCase](https://img.youtube.com/vi/65OYVfCaSvY/maxresdefault.jpg)](https://www.youtube.com/watch?v=65OYVfCaSvY)

### 4. Code Handoff
Preserve mid-project coding state when an assistant hits a limit:
- Extracts named and unnamed code blocks from chats and tracks file versions (`created`, `modified`, `unchanged` with 1-line change summaries).
- Inserts a `<<<HANDOFF_STATUS>>>` checkpoint prompt (manual send) or reads Claude `TurnStatus` progress UI.
- Parses local project `.zip` archives in-browser via `fflate` (skipping `node_modules/`, `.git/`, `.env*`, lockfiles, and binaries, enforcing `25 MB` compressed / `200 KB` per-file / `2000` files / `20 MB` inflated caps).
- Trims context to provider-keyed approximate token budgets (`Lean` / `Full`) and wraps output in `<handoff_data untrusted="true">` framing.

---

## Supported AI Assistants & Compatibility

| Provider | Chat Handoff & In-Chat Bar | Local Turn Tracking | Usage API / Reply Reader | Source Code Capture |
|---|---|---|---|---|
| **Claude** (`claude.ai`) | Supported | Supported | Supported (session + reply reader) | Passive by default + manual |
| **ChatGPT** (`chatgpt.com`) | Supported | Supported | — | Manual by default; automatic with Coding Mode |
| **Gemini** (`gemini.google.com`) | Supported | Supported | — | Manual by default; automatic with Coding Mode |
| **DeepSeek** (`chat.deepseek.com`) | Supported | Supported | — | Manual by default; automatic with Coding Mode |
| **Perplexity** (`perplexity.ai`) | Supported | Supported | — | Experimental · Manual by default; automatic with Coding Mode |
| **Grok** (`grok.com`) | Supported | Supported | — | Experimental · Manual by default; automatic with Coding Mode |
| **Copilot** (`copilot.microsoft.com`) | Supported | Supported | — | Experimental · Manual by default; automatic with Coding Mode |

**Source Code Capture notes:** Manual capture is available for all seven providers. Claude supports passive capture by default. The other six providers become eligible for automatic capture when Coding Mode is enabled. Perplexity, Grok and Copilot remain experimental because their source-code selectors are not verified. Automatic-capture eligibility does not guarantee successful extraction on every page.

---

## Local-First, BYOK & Privacy

- **Zero Content Telemetry**: Conversations, prompts, code snippets, and handoffs stay in your browser (`chrome.storage.local` and extension-origin IndexedDB for 7-day coding snapshots).
- **Best-Effort Secret Sanitization**: Client-side pattern scrubbing redacts detected API keys, tokens, JWTs, and connection strings (`[REDACTED:<type>]`) before copying or calling a BYOK provider.
- **Optional BYOK**: Choose **Local** (`$0`, offline) or supply your own key for **Google Gemini**, **Groq**, **OpenAI**, or **Anthropic**.
- **Manifest V3 Permissions**:
  - `storage`: Local settings, handoff history, and usage state.
  - `activeTab` & `clipboardWrite`: Extract active thread on user action and copy Context Capsules.
  - `alarms`: Background usage refresh and 7-day coding snapshot TTL cleanup.
  - `scripting`: Required in v1.3.0 to register the `claude.ai` reply-limit reader (`claude-stream.content.ts`) that reads only numeric utilization and reset timestamps.

See [PRIVACY.md](PRIVACY.md) and [SECURITY.md](SECURITY.md) for full details.

---

## Quick Start (Extension Development)

```bash
git clone [https://github.com/vib3withsimran/AI-Context-Companion.git](https://github.com/vib3withsimran/AI-Context-Companion.git)
cd AI-Context-Companion
pnpm install
pnpm run dev
