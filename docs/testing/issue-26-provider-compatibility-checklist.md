# Issue #26 – AI Provider Compatibility Testing Checklist

## 1. Test Environment

- Operating System: Windows 11
- Browser: Google Chrome 158.0.8127.108 (Official Build) (64-bit)
- Extension Version: v1.3.0
- Test Date: 2026-12-15
- Test Data: Synthetic conversation and sample Python project
- Repository: AI-Context-Companion

## 2. AI Providers

The following providers are included in the manual compatibility tests:

- [ ] ChatGPT
- [ ] Claude
- [ ] Gemini
- [ ] DeepSeek
- [ ] Perplexity
- [ ] Grok
- [ ] Copilot

## 3. Provider Detection Testing

For each provider:

- [ ] Open the provider website.
- [ ] Open the Context Companion extension.
- [ ] Select the Improve interface.
- [ ] Verify that the displayed provider label matches the current provider.
- [ ] Record PASS, FAIL, or UNTESTED.
- [ ] Document any unexpected behavior and reproduction steps.

## 4. Chat Handoff Testing

For each provider:

- [ ] Open a synthetic conversation.
- [ ] Capture the conversation using Chat Handoff.
- [ ] Verify that the capsule is generated.
- [ ] Verify that the current capsule can be copied to the clipboard.
- [ ] Export the capsule as a Markdown (`.md`) file.
- [ ] Verify that the downloaded Markdown file opens and shows the capsule content.
- [ ] Verify that transcript inclusion works.
- [ ] Select the provider as the destination.
- [ ] Verify that the destination chat opens.
- [ ] Verify that the capsule is inserted into the message composer.
- [ ] Confirm that the message is not sent automatically.

## 5. Code Handoff Testing

Use a synthetic ZIP project containing `code-handoff-test/main.py`.

- [ ] Upload the ZIP file.
- [ ] Verify that the archive is parsed.
- [ ] Verify that the Python source file is extracted.
- [ ] Verify that the generated capsule contains the file tree.
- [ ] Verify that the capsule includes the Python source code.
- [ ] Verify that Copy Capsule works.
- [ ] Verify that Open in ChatGPT inserts the capsule.
- [ ] Test transfer to Claude.
- [ ] Test transfer to Gemini.
- [ ] Test transfer to DeepSeek.
- [ ] Test transfer to Perplexity.
- [ ] Test transfer to Grok.
- [ ] Test transfer to Copilot.

## 6. Checkpoint Testing

- [ ] Click Checkpoint.
- [ ] Verify that checkpoint content is inserted into the active chat composer.
- [ ] Verify that the message is not sent automatically.
- [ ] Test supported destination providers.
- [ ] Record any provider-specific insertion failures.

## 7. Clear Testing

Use two small synthetic ZIP archives with different file names, unique sample text and different parsed or skipped file counts.

For example:
- `project-a.zip` containing one supported source file: `src/alpha.ts` with sample text "alpha".
- `project-b.zip` containing two supported source files: `src/beta.ts` and `src/gamma.ts` with unique sample text.

### 7.1 Successful clear

- [ ] Import the first synthetic ZIP (`project-a.zip`).
- [ ] Verify that the extracted file details appear (for example, `src/alpha.ts`).
- [ ] Verify that the generated capsule appears and includes the first project's content.
- [ ] Verify that the uploaded ZIP summary is visible and record its parsed/skipped counts.
- [ ] Create or load a saved snapshot associated with a non-empty `chatId` before testing Clear.
- [ ] Before clicking Clear, select a non-default target provider.
- [ ] After selecting the target provider, select a non-default density.
- [ ] Record whether the Attach .md option is visible.
- [ ] Click Clear.
- [ ] Verify that the previous project's files, capsule and ZIP summary all disappear.
- [ ] Verify that the empty state returns (the start-a-handoff guidance is shown).

### 7.2 Importing a second ZIP after clear

- [ ] Import the second synthetic ZIP (`project-b.zip`) with a different file name and unique sample text.
- [ ] Verify that the second project has its own goal and content (for example, the file list and capsule reflect `src/beta.ts` and `src/gamma.ts` only, not the first project).
- [ ] Verify that the ZIP summary reflects the second archive.
- [ ] Verify that the parsed/skipped counts in the second ZIP summary are different from the first archive's recorded counts.
- [ ] Verify that no files, capsule details or ZIP summary from the first project remain.
- [ ] Verify that the previously selected target provider and density preferences are retained.
- [ ] Verify that the Attach .md option retains its previously recorded visibility/state.

### 7.3 Failed deletion and retry

Deletion failure and retry behaviour are covered by the existing offline tests:

- `tests/code-handoff-clear.test.tsx`
- `tests/coding-storage.test.ts`

Do not induce a live deletion failure.

- [ ] Confirm that the offline tests cover the retry case: when snapshot deletion fails, the current project stays available for retry.
- [ ] If a Clear operation fails naturally during manual testing, verify that the project is still shown and can be cleared by retrying Clear.
- [ ] If no failure occurs during manual testing, rely on the existing offline tests for the failed-deletion and retry scenario.

## 8. Usage Tracking

- [ ] Verify local turn tracking.
- [ ] Verify that the turn count updates after a synthetic prompt.
- [ ] Record the displayed usage estimate.
- [ ] Check provider-specific usage support.

## 9. Result Classification

Use the following statuses:

- **PASS:** Feature works as expected.
- **FAIL:** Feature does not work as expected and the failure is reproducible.
- **UNSUPPORTED:** Feature is not supported by the provider or documented implementation.
- **UNTESTED:** Feature has not been tested or could not be verified.

## 10. Privacy and Safety

- Use synthetic conversations and sample code only.
- Never include real credentials, API keys, or private conversations.
- Do not send transferred handoff content automatically.
- Do not expose sensitive information in screenshots or reports.

## 11. Final Review

- [ ] Record browser and extension versions.
- [ ] Document reproduction steps for failures.
- [ ] Include observed behavior rather than assumptions.
- [ ] Compare results with the documented provider compatibility matrix.
- [ ] Review the final compatibility report before submitting the PR.