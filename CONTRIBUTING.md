# Contributing to AI Context Companion

Thank you for your interest in contributing!

## Local Development

### Extension (Root)
```bash
pnpm install
pnpm compile   # TypeScript check
pnpm test      # Vitest unit tests
pnpm build     # Production MV3 build (.output/chrome-mv3)
```

### Landing Website (`landing/`)
```bash
cd landing
npm install
npm run dev
```

## Issue-First Policy & Workflow

1. **Search existing issues** before opening a new one.
2. **Choose the matching issue form**:
   - **Bug Report** (`bug` + `needs-triage`)
   - **Feature Request** (`enhancement` + `needs-triage`)
   - **Documentation Improvement** (`documentation` + `needs-triage`)
   - **Design & Motion Improvement** (`design` + `needs-triage`)
3. **Wait for approval**: New issues start with `needs-triage`. Once the maintainer reviews and approves the scope, the issue is marked `ready-for-contribution`.
4. **Work only after assignment**: Comment on an approved `ready-for-contribution` issue to request assignment from `@vib3withsimran` (automated `/assign` is planned for a future phase and is **not active yet**).

## Pull Request Guidelines
1. Branch off `main` using a descriptive name (`fix/...`, `feat/...`).
2. Link your PR with `Closes #<issue-number>`, keep changes within the approved scope, and include screenshots for UI changes.
3. Keep extension changes strictly local-first — never transmit chat content to unapproved endpoints.
4. Run `pnpm compile && pnpm test && pnpm build` before opening a PR.
5. Update `PRIVACY.md` and `landing/app/privacy/page.tsx` if permissions or network behavior change.
