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

## Pull Request Guidelines
1. Branch off `main` using a descriptive name (`fix/...`, `feat/...`).
2. Keep extension changes strictly local-first — never transmit chat content to unapproved endpoints.
3. Run `pnpm compile && pnpm test && pnpm build` before opening a PR.
4. Update `PRIVACY.md` and `landing/app/privacy/page.tsx` if permissions or network behavior change.
