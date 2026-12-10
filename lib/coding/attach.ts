import { findInput, setInputText } from '../scrapers';

const CHIP_SELECTOR =
  '[data-testid*="attachment"], [data-testid*="file-thumbnail"], [data-testid*="uploaded"], [aria-label*="handoff-context"], [class*="attachment-chip"]';

function countAttachmentChips(doc: Document): number {
  return doc.querySelectorAll(CHIP_SELECTOR).length;
}

/**
 * Experimental DataTransfer .md attachment (Phase C).
 * Waits up to 1.8s for an attachment chip to appear; never both attaches AND pastes.
 */
export async function attachMarkdownOrPaste(
  text: string,
  filename = 'handoff-context.md',
  doc: Document = document,
): Promise<{ ok: boolean; mode: 'attached' | 'pasted' | 'failed' }> {
  const beforeChips = countAttachmentChips(doc);
  const fileInput = doc.querySelector<HTMLInputElement>('input[type="file"]');

  if (fileInput && typeof DataTransfer !== 'undefined') {
    try {
      const file = new File([text], filename, { type: 'text/markdown' });
      const dt = new DataTransfer();
      dt.items.add(file);
      fileInput.files = dt.files;
      fileInput.dispatchEvent(new Event('change', { bubbles: true }));

      // Poll up to 1.8s for the site's attachment chip to render
      for (let i = 0; i < 12; i++) {
        await new Promise((r) => setTimeout(r, 150));
        if (countAttachmentChips(doc) > beforeChips) {
          return { ok: true, mode: 'attached' };
        }
      }
    } catch {
      /* fall back to paste below */
    }
  }

  const input = findInput();
  if (input) {
    setInputText(input, text);
    return { ok: true, mode: 'pasted' };
  }
  return { ok: false, mode: 'failed' };
}
