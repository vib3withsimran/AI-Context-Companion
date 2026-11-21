# AI Context Companion
Never lose your AI workflow. Chrome extension (WXT + React + Tailwind) with a minimal glassmorphism UI, plus a Next.js landing page.

## Run the extension
Requires Node 18+.

    npm install
    cp .env.example .env      # optional, see below
    npm run dev               # opens Chrome with the extension loaded + hot reload

Manual load: `npm run build`, open `chrome://extensions`, enable Developer mode, click "Load unpacked", pick `.output/chrome-mv3`.
Store zip: `npm run zip` (creates `.output/*.zip`).

After installing, reload any already-open ChatGPT/Claude/Gemini tabs once so the content script attaches.

## Optional services
- Anthropic API key: paste in Settings for AI-quality prompt improvement and handoffs. Without it, local heuristics are used.
- Supabase: create a project, run `supabase/schema.sql`, put URL + anon key in `.env` (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY). Enables sign-in and handoff sync.
- PostHog / Sentry: set VITE_POSTHOG_KEY / VITE_SENTRY_DSN. Event names only, never chat content. Users can opt out in Settings.

## Landing page
    cd landing && npm install && cp .env.example .env.local && npm run dev
Deploy by importing the `landing` folder into Vercel and adding the env vars. Payments use Razorpay (order + signature verification routes in `app/api/razorpay`). Use test keys first.

## Notes
- Site selectors live in `lib/scrapers.ts`. AI sites change markup often; fix selectors there if capture/usage stops working.
- Provider limits are editable estimates, not official numbers.
- Storage uses chrome.storage.local (unlimitedStorage). Swap `lib/storage.ts` for IndexedDB if handoff history grows large.
