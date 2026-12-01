# Privacy Policy for AI Context Companion

**Last updated:** November 24, 2026  
**Effective date:** November 24, 2026

AI Context Companion ("we", "our", or "the extension") is an independent productivity extension and web platform dedicated to user privacy and control over personal workflows. This Privacy Policy outlines our local-first data architecture, requested browser permissions, data processing practices, and third-party interactions in strict accordance with the Google Chrome Web Store Developer Program Policies.

---

## 1. Core Principle: Local-First by Design

AI Context Companion operates fundamentally as a **local-first browser extension**:

- **No Remote Telemetry of Conversations:** Your prompts, chat conversations, generated summaries, code snippets, and mental model handoffs remain strictly within your local browser storage (`chrome.storage.local`). They are never recorded, harvested, or transmitted to our servers or third-party advertising brokers.
- **Client-Side Secret Sanitization:** Before any Context Capsule is saved, copied, transferred, or processed by an AI model, a local regex sanitization engine redacts sensitive credentials client-side. This engine scrubs API keys (Google Gemini `AIza…`, OpenAI `sk-…`, Anthropic `sk-ant-…`, Groq `gsk_…`), version control tokens (GitHub `ghp_…`, GitLab `glpat-…`), communication tokens (Slack `xox…`), payment tokens (Stripe `sk_live_…`), AWS keys, JWTs, database connection strings, and private SSH/cryptographic keys.
- **Pre-Call AI Scrubbing:** When Bring-Your-Own-Key (BYOK) AI summarization is invoked, the raw conversation transcript is sanitized on your device *before* being transmitted to the selected model provider, with a second sanitization pass applied to the generated output.
- **No Mandatory Account:** You can use all core capabilities (in-chat floating handoff pill, context extraction, cross-model transfer, turn tracking radar) completely offline without creating an account or logging in.

---

## 2. Browser Permissions & Purpose

Under Chrome's Manifest V3 standard, AI Context Companion requests only the minimal permissions necessary to deliver its core functionality:

| Permission | Purpose & Scope |
| :--- | :--- |
| `activeTab` | Grants temporary, user-initiated access to read the URL and scrape conversation turns on the currently active AI tab when you click the extension popup, use the floating action pill, or press the shortcut (`Alt+H`). We do not use persistent broad browsing history (`tabs`) permissions. |
| `storage` | Stores your saved Context Capsules, turn metrics, user-configured rate limit thresholds, and local preferences securely inside your browser profile (`chrome.storage.local`). |
| `clipboardWrite` | Enables 1-click copying of sanitized Context Capsules to your system clipboard upon explicit user action. |
| `alarms` | Schedules lightweight background badge updates and rolling quota window resets without running resource-heavy continuous background scripts. |
| `cookies` | Used exclusively by the background service worker to read session identifier cookies on `claude.ai` (such as active organization tokens) to fetch your remaining 5-hour quota directly from Claude's official endpoint without requiring extension login. |
| `host_permissions` | Restricted strictly to supported AI chat web applications (`chatgpt.com`, `claude.ai`, `gemini.google.com`, `chat.deepseek.com`, `perplexity.ai`, `grok.com`, `copilot.microsoft.com`), direct BYOK API endpoints (`api.anthropic.com`, `api.openai.com`, `api.groq.com`, `generativelanguage.googleapis.com`), optional cloud sync infrastructure (`*.supabase.co`), and opt-in diagnostic reporting (`us.i.posthog.com`). |

---

## 3. Optional Services & Third-Party Processing

Data leaves your browser only in specific, user-controlled scenarios:

### A. Bring Your Own Key (BYOK) External Model APIs
If you optionally enter your own API key for Google Gemini, OpenAI, Anthropic, or Groq:
- Your API keys are saved locally in `chrome.storage.local` and are never accessible to our servers.
- Requests are dispatched directly from your browser to the respective provider's official API endpoint over encrypted HTTPS.
- Sensitive credentials are redacted from your prompt *before* network transmission.

### B. Optional Cloud Backup & Sync (Supabase)
If you voluntarily authenticate with a Supabase account to sync your capsules across devices:
- Your capsules are stored in a dedicated PostgreSQL database hosted by Supabase (encrypted at rest by cloud infrastructure).
- Access is strictly governed by Row Level Security (RLS) policies where only your authenticated user ID (`auth.uid() = user_id`) can read, write, or modify your capsules.

### C. Anonymous Usage Diagnostics & Crash Reporting (Opt-In)
- **PostHog & Sentry:** To diagnose browser incompatibilities and understand aggregate feature adoption (e.g., pill clicks vs. keyboard shortcuts), anonymous, content-free event counts (via PostHog) and crash traces (via Sentry) are supported.
- **Strict Opt-In Control:** Diagnostics are gated behind the *"Share anonymous usage diagnostics (never chats)"* setting. If this toggle is disabled, monitoring is completely halted and zero diagnostic network requests are made.
- **Zero Content Policy:** Chat prompts, message contents, conversation transcripts, and user emails are never attached to diagnostic events.

### D. Landing Website & Payment Processing
- **Razorpay:** For users purchasing optional paid tier passes on our marketing site, payment processing is handled entirely by Razorpay. We do not store credit card numbers, CVVs, or banking credentials on our servers.
- **Web3Forms:** Inquiries submitted through our website contact form are transmitted securely via Web3Forms to our support team.
- **Vercel Analytics:** Our marketing website (`ai-context-companion.vercel.app`) collects privacy-friendly, cookieless traffic metrics.

---

### Optional: Claude reply reader (off by default)

If you turn on **Read Claude limits from replies** in Settings, the extension asks for the optional `scripting` permission and then runs a small script on claude.ai. It only looks for the usage-limit values Claude includes with its replies:

- For classic chat streams, only short lines that belong to a limit event (or name `message_limit`) are parsed. All other reply lines are skipped without being parsed or stored, and lines longer than 64 KB are ignored.
- For the newer chat route, only frames that contain the window labels `5h` or `7d` are decoded, and compressed frames are never decoded.
- Only numbers are kept: utilization, reset time, and the organization id taken from the request URL. Prompts and replies are never stored or sent anywhere.
- For troubleshooting, the extension keeps the names of the Claude routes the page uses (identifiers removed) and the structure of limit frames (field names and types only). This stays on your device and is only shared if you copy it yourself.
- Turning the setting off, or revoking the permission, unregisters the script immediately.

## 4. Chrome Web Store Compliance Warranties

In accordance with the Google Chrome Web Store Developer Program Policies:
1. **No Data Selling:** We do not sell, rent, monetize, or trade user data to third parties, data brokers, or advertising exchanges.
2. **No Advertising Use:** We do not use or transfer user data for serving personalized, contextual, or behavioral advertisements.
3. **No Credit Lending:** We do not use or transfer user data for determining creditworthiness, lending eligibility, or financial profiling.
4. **Single Purpose:** All requested permissions and collected data are strictly necessary for the single purpose of managing AI context handoffs, prompt drafting, and rate limit tracking.

---

## 5. Data Retention & Deletion

- **Local Data:** You can delete all locally stored capsules, custom instructions, and metrics at any time by clearing extension data in your browser settings or using the Reset button in the Settings tab.
- **Cloud Data:** If you have synced capsules to Supabase, deleting a capsule in the extension or deleting your account instantly cascades deletion across all cloud tables.

---

## 6. Grievance Officer & Contact Information

For any inquiries, feedback, or data privacy requests regarding this Privacy Policy, please contact our designated Grievance Officer:

- **Developer / Grievance Officer:** Simran Gupta (AI Context Companion)
- **Official Privacy Email:** [mssimran54321@gmail.com](mailto:mssimran54321@gmail.com)
- **Repository Issues:** [https://github.com/vib3withsimran/AI-Context-Companion](https://github.com/vib3withsimran/AI-Context-Companion)
- **Website:** [https://ai-context-companion.vercel.app](https://ai-context-companion.vercel.app)
- **Response Window:** Inquiries are acknowledged within 48 business hours.
