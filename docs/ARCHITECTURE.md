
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
