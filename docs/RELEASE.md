# Release Guide

AI Context Companion uses a semi-automated release pipeline: pushing a semantic version tag builds, tests, and packages the Chrome extension into a **draft** GitHub Release, while Chrome Web Store publishing remains manual.

---

## 1. Pre-Release Checklist

1. Ensure `main` is green in GitHub Actions (**CI Summary** passed).
2. Update the version in:
   - [package.json](../package.json) (`"version": "X.Y.Z"`)
   - [CHANGELOG.md](../CHANGELOG.md) (add a `## [X.Y.Z] - YYYY-MM-DD` section header)
3. Verify locally:
   ```powershell
   pnpm run compile; if ($LASTEXITCODE -eq 0) { pnpm test }; if ($LASTEXITCODE -eq 0) { pnpm run build }; if ($LASTEXITCODE -eq 0) { pnpm run zip }
   ```
4. Merge the version bump PR into `main`.

---

## 2. Create & Push the Release Tag

Only tag commits that are already on `origin/main` (enforced by [.github/workflows/release.yml](../.github/workflows/release.yml)):

```bash
git checkout main
git pull origin main
git tag -a vX.Y.Z -m "Release vX.Y.Z"
git push origin vX.Y.Z
```

### What `release.yml` Verifies Automatically
1. Tag matches semantic versioning (`vX.Y.Z` or `vX.Y.Z-prerelease`).
2. Tagged commit is an ancestor of `origin/main`.
3. `package.json` `"version"` equals the tag version (without `v`).
4. `CHANGELOG.md` contains a matching `## [X.Y.Z]` section.
5. `pnpm install --frozen-lockfile`, `pnpm run compile`, `pnpm test`, `pnpm run build`, and `pnpm run zip` all pass.
6. The packaged `.zip` contains `manifest.json` and excludes `.env*`, `.map`, `landing/`, `promo-video/`, `node_modules/`, and `.git/`.
7. Generates `<zip-name>.sha256` and creates (or updates) a **draft** GitHub Release with the `.zip`, `.sha256`, and extracted changelog notes.

---

## 3. Publish the Release & Chrome Web Store Package

1. Open **GitHub → Releases** and inspect the new **draft** release:
   - Verify the release notes, `.zip` asset, and `.sha256` checksum.
   - Click **Publish release** when ready.
2. Download the `.zip` from the release (or use `.output/ai-context-companion-X.Y.Z-chrome.zip`) and upload it manually to the **Chrome Web Store Developer Dashboard**.
3. If `release.yml` fails or you need to fix a release before publishing:
   - Delete the draft release and remote/local tag (`git tag -d vX.Y.Z && git push origin :refs/tags/vX.Y.Z`), fix on `main`, and tag again—or bump to `vX.Y.Z+1` / patch version if already published.
