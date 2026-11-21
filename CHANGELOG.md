# Changelog

All notable changes to the AI Context Companion project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [1.0.0] - 2026-11-21

### Added
- **Modular Context Handoff**: 1-click chat capture generating structured Markdown Context Capsules with granular section toggles (Goal, What Failed, Decisions, Relevant Code, Next Steps, Transcript).
- **1-Click Cross-Model Auto-Transfer**: Seamlessly transfer context across Claude, ChatGPT, Gemini, and DeepSeek with automatic input injection.
- **In-Chat Floating Quick-Handoff Pill**: Injected via Shadow DOM inside Claude, ChatGPT, Gemini, and DeepSeek for instant copying and target model switching without opening the extension popup.
- **Multi-Tier Anchored Usage Engine**:
  - Telemetry reader connecting to active Claude sessions (`/api/organizations/${org.uuid}/usage`).
  - Observed DOM banner radar detecting message limits, model downgrades, and cooldown timers.
  - Calibrated anchored estimator projecting session usage using an EWMA learning rate with confidence intervals (`lo% – hi%`).
- **Live Token Estimator**: Heuristic character and code block token counter (~4 chars/prose token, ~3 chars/code token) displaying real-time context pressure in handoffs.
- **Client-Side Secret Sanitizer**: Automatic regex-based scrubbing of API keys (OpenAI, Anthropic, Gemini, Groq), GitHub tokens, Bearer headers, and private SSH keys prior to clipboard copying.
- **Multi-Model BYOK Engine**: Free offline heuristic summaries, plus optional AI summarization via user-provided keys for Groq (Llama 3.3 70B), Google Gemini 1.5, OpenAI GPT-4o, or Anthropic Claude 3.5.
- **Custom Themed Glass UI**: Modern dark-mode popup interface with custom glass dropdowns, interactive sliders, and smooth vertical scrolling.
- **Global Keyboard Shortcut**: `Alt+H` (`Cmd+Shift+H` on macOS) for instant thread capturing from any active browser tab.
- **In-App Feedback**: Dedicated feedback form in Settings saving user comments and bug reports into Supabase.

### Fixed
- Fixed Claude organization UUID parsing in usage telemetry (switching from numeric account IDs to 32-character UUIDs).
- Fixed popup layout height constraints preventing vertical scrolling on Windows Chromium.
- Fixed native select dropdown styling rendering unreadable white-on-white text in dark mode.
- Fixed service worker fetch credential handling under Manifest V3 host permissions.

### Security
- Audited manifest permissions to guarantee zero content telemetry.
- Published dedicated [PRIVACY.md](PRIVACY.md).
- Sanitized public documentation to remove personal emails and credentials.
