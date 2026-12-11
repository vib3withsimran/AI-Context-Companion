# Contributing to AI Context Companion

Thank you for helping make **AI Context Companion** better! This project is maintained by a single maintainer (`@vib3withsimran`) and welcomes focused, well-tested contributions.

---

## Issue-First Contribution Policy

To avoid duplicate work and wasted effort, please follow this workflow before writing code:

1. **Search existing issues** first to check whether your bug or idea is already tracked.
2. **Always start with an issue** before opening a Pull Request (PR). Choose the matching form in the issue chooser:
   - **Bug Report** (`bug` + `needs-triage`)
   - **Feature Request** (`enhancement` + `needs-triage`)
   - **Documentation Improvement** (`documentation` + `needs-triage`)
   - **Design & Motion Improvement** (`design` + `needs-triage`)
3. **Wait for maintainer approval** of the issue scope before implementing. New issues start with `needs-triage`; once the maintainer approves the scope, the issue is marked `ready-for-contribution`.
4. **Work only after you are assigned** to the issue. Do not work on issues assigned to someone else.
   - *Manual assignment (current)*: Comment on an approved `ready-for-contribution` issue asking to be assigned and wait for `@vib3withsimran` to assign you.
   - *Planned `/assign` automation*: Automated `/assign` bot commands on approved issues are **planned** for a future phase and are **not active yet**.
5. **Communicate early**: If you hit a blocker or need to step away from an assigned issue, leave a short update on the issue so others know its status.

---

## Pull Request Workflow

1. **Fork** the repository, **clone** your fork, and create a descriptive branch off `main` (`fix/...`, `feat/...`, `docs/...`, `chore/...`).
2. **Keep changes within the approved issue scope** — avoid unrelated refactors or formatting sweeps.
3. **Verify your changes locally** (run TypeScript checks, unit tests, and production builds).
4. **Understand and test AI-assisted code**: If you use AI tools while coding, review every line, verify behavior with tests, and ensure no unintended changes are included.
5. **Never include secrets or private data**: Never commit `.env` files, real API keys, personal screenshots, or real chat transcripts.
6. **Link your PR** to the approved issue using `Closes #<issue-number>` in the PR description.
7. **Include screenshots or screen recordings** for any popup, welcome page, landing page, or video UI change.
8. **Use Conventional Commits** (for example: `feat(handoff): ...`, `fix(usage): ...`, `docs: ...`, `test(coding): ...`).

---

## Where You Can Contribute

| Area | Directory | Local Check Commands |
|---|---|---|
| **Browser Extension** | `entrypoints/`, `lib/`, `tests/` | `pnpm run compile && pnpm test && pnpm run build` |
| **Landing Website** | `landing/` | `cd landing && npm install && npm run build` |
| **Cinematic Video Studio** | `promo-video/` | `cd promo-video && npm ci && npx tsc --noEmit` (see [promo-video/README.md](promo-video/README.md)) |
| **Docs & Tests** | `README.md`, `docs/`, `tests/` | Verify links, Mermaid syntax, and `pnpm test` |

*Note*: Extension and landing contributors do **not** need to install Remotion or dependencies in `promo-video/`.

### Privacy & Permission Rule
Keep extension features strictly local-first. Never transmit chat content or capsule data to unapproved endpoints. If a PR changes permissions, host patterns, or network behavior, update [PRIVACY.md](PRIVACY.md) and `landing/app/privacy/page.tsx` in the same PR.

See [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) for full setup instructions and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) for community standards.
