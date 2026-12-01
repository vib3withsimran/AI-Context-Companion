import { describe, it, expect, beforeEach } from 'vitest';
import { scrapeMessages, detectLimitWarning } from '@/lib/scrapers';

describe('Provider DOM Scrapers & Radar', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  describe('ChatGPT Scraper', () => {
    it('scrapes conversation turns via data-message-author-role attributes', () => {
      document.body.innerHTML = `
        <main>
          <div data-message-author-role="user">
            <div>How do I reverse a string in Python?</div>
          </div>
          <div data-message-author-role="assistant">
            <div>You can use slicing: <code>s[::-1]</code></div>
          </div>
        </main>
      `;

      const { messages, structured } = scrapeMessages('chatgpt');
      expect(structured).toBe(true);
      expect(messages.length).toBe(2);
      expect(messages[0]).toEqual({ role: 'user', text: 'How do I reverse a string in Python?' });
      expect(messages[1].text).toContain('s[::-1]');
    });

    it('detects ChatGPT rate limit error turn', () => {
      document.body.innerHTML = `
        <div data-testid="conversation-turn-error">
          You've reached your limit for GPT-4o. Responses will use another model until your limit resets at 3:30 PM.
        </div>
      `;

      const warning = detectLimitWarning('chatgpt');
      expect(warning).not.toBeNull();
      expect(warning?.detected).toBe(true);
      expect(warning?.percentage).toBe(100);
      expect(warning?.resetsIn).toBe('Resets at 3:30 PM');
    });
  });

  describe('Claude Scraper', () => {
    it('scrapes Claude messages via data-testid selectors', () => {
      document.body.innerHTML = `
        <div>
          <div data-testid="user-message">Explain ACID transactions</div>
          <div data-testid="assistant-message">ACID stands for Atomicity, Consistency, Isolation, Durability.</div>
        </div>
      `;

      const { messages, structured } = scrapeMessages('claude');
      expect(structured).toBe(true);
      expect(messages.length).toBe(2);
      expect(messages[0].role).toBe('user');
      expect(messages[1].role).toBe('assistant');
    });

    it('detects Claude message countdown warning in banner', () => {
      document.body.innerHTML = `
        <div role="alert">You have 5 messages remaining until 6:00 PM</div>
      `;

      const warning = detectLimitWarning('claude');
      expect(warning).not.toBeNull();
      expect(warning?.detected).toBe(true);
      expect(warning?.message).toContain('5 messages remaining');
      expect(warning?.resetsIn).toBe('Resets at 6:00 PM');
      expect(warning?.percentage).toBeNull();
    });

    it('never triggers limit warning from assistant response text', () => {
      document.body.innerHTML = `
        <div data-testid="assistant-message">
          <div class="banner">You have 5 messages remaining until 6:00 PM</div>
        </div>
      `;

      const warning = detectLimitWarning('claude');
      expect(warning).toBeNull();
    });
  });

  describe('Gemini Scraper', () => {
    it('scrapes Gemini custom elements', () => {
      document.body.innerHTML = `
        <user-query>What is Quantum Computing?</user-query>
        <model-response>Quantum computing uses qubits instead of classical bits.</model-response>
      `;

      const { messages, structured } = scrapeMessages('gemini');
      expect(structured).toBe(true);
      expect(messages.length).toBe(2);
      expect(messages[0].role).toBe('user');
      expect(messages[1].role).toBe('assistant');
    });
  });

  describe('DeepSeek Scraper', () => {
    it('scrapes DeepSeek markdown containers', () => {
      document.body.innerHTML = `
        <div class="ds-user-message">Write a quicksort in C</div>
        <div class="ds-markdown">void quicksort(int arr[], int low, int high) { ... }</div>
      `;

      const { messages, structured } = scrapeMessages('deepseek');
      expect(structured).toBe(true);
      expect(messages.length).toBe(2);
      expect(messages[0].role).toBe('user');
      expect(messages[1].role).toBe('assistant');
    });
  });
});
