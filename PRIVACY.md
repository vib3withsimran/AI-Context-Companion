# Privacy Policy for AI Context Companion

**Last updated:** November 21, 2026

AI Context Companion ("we", "our", or "the extension") is committed to protecting your privacy. This Privacy Policy explains our local-first data architecture, our permissions, and how we handle user data.

---

## 1. Core Principle: Local-First by Design

AI Context Companion operates primarily as a **local-first browser extension**. 

- **No Remote Telemetry of Conversations:** Your conversation contents, prompts, generated summaries, code snippets, and Context Capsules remain strictly on your local machine within `chrome.storage.local`. They are never transmitted to our servers or third-party analytics providers.
- **No Mandatory Account or Registration:** You can use all core features (conversation scraping, context capsule generation, cross-model handoffs, usage tracking) without creating an account or logging in.

---

## 2. Permissions & Why We Need Them

To function properly across supported AI websites, AI Context Companion requests the following permissions under Chrome's Manifest V3 standard:

| Permission | Purpose |
| :--- | :--- |
| `storage` & `unlimitedStorage` | Stores your saved Context Capsules, turn metrics, and user preferences locally on your browser. |
| `tabs` | Allows the extension to read the URL of your active AI tab and open the target provider's website during a 1-click context transfer. |
| `clipboardWrite` | Enables 1-click copying of curated Context Capsules to your system clipboard. |
| `alarms` | Schedules lightweight background badge updates and rolling window calculations without keeping background scripts permanently awake. |
| `cookies` | Used in the background service worker to read session identifier cookies (such as Claude organization tokens) so the extension can fetch rolling usage telemetry without requiring you to log in to the extension. |
| `host_permissions` | Restricted strictly to supported AI chat web applications (`chatgpt.com`, `claude.ai`, `gemini.google.com`, `chat.deepseek.com`, `perplexity.ai`, `grok.com`, `copilot.microsoft.com`) and optional BYOK API gateways (`api.anthropic.com`, `api.openai.com`, `api.groq.com`, `generativelanguage.googleapis.com`). |

---

## 3. Client-Side Secret Sanitization

Before generating a Context Capsule or executing a transfer, AI Context Companion automatically runs an in-browser secret detection and scrubbing engine. It redacts:
- OpenAI, Anthropic, Gemini, and Groq API keys
- GitHub, GitLab, and Slack tokens
- Private SSH keys and Bearer authentication headers
- Generic high-entropy credential tokens

Sanitization occurs entirely client-side before any clipboard write or transfer action.

---

## 4. Optional Third-Party Services (User-Configured Only)

### Bring Your Own Key (BYOK)
If you optionally choose to configure your own API key for Google Gemini, Groq, OpenAI, or Anthropic in the Settings tab:
- Your API key is stored securely in your browser's `chrome.storage.local`.
- When generating an AI summary, the extension communicates directly with the respective provider's official API endpoint. We do not proxy, inspect, or log your API keys or queries.

### Optional Cloud Sync & Feedback (Supabase)
- If you voluntarily sign in with Supabase to sync your handoffs across devices, your encrypted session tokens and handoff records are stored in your dedicated Supabase database table protected by Row Level Security (RLS).
- If you submit in-app feedback via the Settings tab, your feedback message and an optional email (if provided) are stored securely in a dedicated feedback database.

---

## 5. Data Disclosure & Chrome Web Store Compliance

- We do not sell, rent, or monetize user data.
- We do not transfer user data to data brokers or advertising networks.
- We do not use user data for creditworthiness or lending purposes.

---

## 6. Contact Us

If you have questions or feedback regarding this Privacy Policy, please open an issue on our official GitHub repository:
- **GitHub:** [https://github.com/vib3withsimran/AI-Context-Companion](https://github.com/vib3withsimran/AI-Context-Companion)
- **Support Channel:** Via the in-app feedback form in the extension Settings tab.
