import { beforeEach, describe, expect, it } from 'vitest';
import { buildHandoff, extractHandoffSections, renderCapsule, type HandoffSections } from '@/lib/handoff';
import { DEFAULT_CAPSULE_OPTIONS, type Conversation, type Message } from '@/lib/types';
import { scrapeMessages } from '@/lib/scrapers';
import { DEFAULT_SETTINGS } from '@/lib/storage';

const TRANSCRIPT_LIMIT = 40_000;

function transcriptFor(messages: Message[]): string {
  const conversation: Conversation = {
    provider: 'chatgpt',
    title: 'Transcript boundary test',
    url: 'https://example.com',
    model: null,
    messages,
    structured: true,
  };
  return extractHandoffSections(conversation).transcript;
}

function hasUnpairedSurrogate(text: string): boolean {
  return Array.from(text).some((char) => {
    const code = char.codePointAt(0) ?? 0;
    return code >= 0xd800 && code <= 0xdfff;
  });
}

const FULL_SECTIONS: HandoffSections = {
  title: 'Capsule Section Test',
  providerName: 'Claude',
  problem: 'UNIQUE_PROBLEM_TEXT: Fix token refresh race condition.',
  tried: ['UNIQUE_TRIED_TEXT: Added mutex around refresh call.'],
  decisions: ['UNIQUE_DECISION_TEXT: Keep refresh logic in background worker.'],
  code: ['```ts\n// UNIQUE_CODE_TEXT\nexport const refreshOnce = () => true;\n```'],
  next: ['UNIQUE_NEXT_TEXT: Add regression test for concurrent tabs.'],
  latest: 'UNIQUE_LATEST_TEXT: Verify all existing auth tests still pass.',
  transcript: 'UNIQUE_TRANSCRIPT_TEXT: Full raw conversation transcript.',
};

describe('renderCapsule optional sections (#69)', () => {
  it('includes all six summary sections by default and omits full transcript', () => {
    const { text } = renderCapsule(FULL_SECTIONS);

    expect(text).toContain('# Context handoff: Capsule Section Test');
    expect(text).toContain('## Problem / Goal');
    expect(text).toContain('UNIQUE_PROBLEM_TEXT');
    expect(text).toContain('## What has been tried & outcomes');
    expect(text).toContain('UNIQUE_TRIED_TEXT');
    expect(text).toContain('## Decisions made & constraints');
    expect(text).toContain('UNIQUE_DECISION_TEXT');
    expect(text).toContain('## Relevant code');
    expect(text).toContain('UNIQUE_CODE_TEXT');
    expect(text).toContain('## Next steps');
    expect(text).toContain('UNIQUE_NEXT_TEXT');
    expect(text).toContain('## Latest request');
    expect(text).toContain('UNIQUE_LATEST_TEXT');

    expect(text).not.toContain('## Full conversation transcript');
    expect(text).not.toContain('UNIQUE_TRANSCRIPT_TEXT');
  });

  it('omits code or decisions heading and text when individually disabled', () => {
    const withoutCode = renderCapsule(FULL_SECTIONS, {
      ...DEFAULT_CAPSULE_OPTIONS,
      includeCode: false,
    });
    expect(withoutCode.text).not.toContain('## Relevant code');
    expect(withoutCode.text).not.toContain('UNIQUE_CODE_TEXT');
    expect(withoutCode.text).toContain('## Decisions made & constraints');
    expect(withoutCode.text).toContain('UNIQUE_DECISION_TEXT');

    const withoutDecisions = renderCapsule(FULL_SECTIONS, {
      ...DEFAULT_CAPSULE_OPTIONS,
      includeDecisions: false,
    });
    expect(withoutDecisions.text).not.toContain('## Decisions made & constraints');
    expect(withoutDecisions.text).not.toContain('UNIQUE_DECISION_TEXT');
    expect(withoutDecisions.text).toContain('## Relevant code');
    expect(withoutDecisions.text).toContain('UNIQUE_CODE_TEXT');
  });

  it('includes nonempty transcript when enabled and omits heading when transcript is empty', () => {
    const withTranscript = renderCapsule(FULL_SECTIONS, {
      ...DEFAULT_CAPSULE_OPTIONS,
      includeTranscript: true,
    });
    expect(withTranscript.text).toContain('## Full conversation transcript');
    expect(withTranscript.text).toContain('UNIQUE_TRANSCRIPT_TEXT');

    const emptyTranscript = renderCapsule(
      { ...FULL_SECTIONS, transcript: '' },
      { ...DEFAULT_CAPSULE_OPTIONS, includeTranscript: true },
    );
    expect(emptyTranscript.text).not.toContain('## Full conversation transcript');
  });

  it('closes unterminated backtick and tilde fences before later sections', () => {
    const { text } = renderCapsule({
      ...FULL_SECTIONS,
      code: ['```ts\nconst first = 1;', '~~~js\nconst second = 2;'],
    });

    expect(text).toContain('## Relevant code\n```ts\nconst first = 1;\n```\n\n~~~js\nconst second = 2;\n~~~');
    expect(text).toContain('\n\n## Next steps\n- UNIQUE_NEXT_TEXT: Add regression test for concurrent tabs.');
  });

  it('keeps an unterminated extracted fence as code and closes it in the capsule', () => {
    const sections = extractHandoffSections({
      provider: 'chatgpt',
      title: 'Truncated code',
      url: '',
      model: null,
      messages: [{ role: 'assistant', text: '~~~ts\nconst value = 1;' }],
      structured: true,
    });

    expect(sections.code).toEqual(['~~~ts\nconst value = 1;']);
    expect(renderCapsule(sections).text).toContain('## Relevant code\n~~~ts\nconst value = 1;\n~~~\n\n## Next steps');
  });

  it('closes unterminated fences in clipped Problem and Latest sections before later headings', () => {
    const firstUser = `Debug this snippet:\n\n\`\`\`ts\n${'const a = 1;\n'.repeat(120)}\`\`\``;
    const lastUser = `Also check this:\n\n~~~~py\n${'x = 1\n'.repeat(180)}~~~~`;
    const sections = extractHandoffSections({
      provider: 'chatgpt',
      title: 'Clipped fenced user prompts',
      url: '',
      model: null,
      messages: [
        { role: 'user', text: firstUser },
        { role: 'assistant', text: 'Investigated the first snippet and isolated the bug.' },
        { role: 'user', text: lastUser },
      ],
      structured: true,
    });

    const { text } = renderCapsule(sections, {
      ...DEFAULT_CAPSULE_OPTIONS,
      includeTranscript: true,
    });

    expect(text).toContain('…\n```\n\n## What has been tried & outcomes');
    expect(text).toContain('…\n~~~~\n\n## Full conversation transcript');
  });

  it('uses fallback wording for empty enabled sections', () => {
    const emptySections: HandoffSections = {
      title: 'Empty Sections',
      providerName: 'ChatGPT',
      problem: 'Not detected.',
      tried: [],
      decisions: [],
      code: [],
      next: [],
      latest: '_None._',
      transcript: '',
    };

    const { text } = renderCapsule(emptySections);
    expect(text).toContain('Nothing captured.');
    expect(text).toContain('No explicit decisions detected.');
    expect(text).toContain('_No code captured._');
    expect(text).toContain('Continue from the latest request below.');
  });
});

describe('nested fenced code in Chat Handoff (#192)', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  function captureAssistant(html: string) {
    document.body.innerHTML = html;
    const { messages, structured } = scrapeMessages('chatgpt');
    return extractHandoffSections({
      provider: 'chatgpt',
      title: 'Fence parsing',
      url: '',
      model: null,
      messages,
      structured,
    });
  }

  it('generates a correct capsule from the reported DOM fixture', async () => {
    document.body.innerHTML =
      '<div data-message-author-role="assistant"><pre><code class="language-markdown">Example usage:\n```ts\nconst result = calculateTotal();\n// Next step: run the example locally.\n```\nEnd of example.</code></pre></div>';

    const { messages, structured } = scrapeMessages('chatgpt');
    expect(messages).toHaveLength(1);
    expect(messages[0].text).toBe(
      '````markdown\nExample usage:\n```ts\nconst result = calculateTotal();\n// Next step: run the example locally.\n```\nEnd of example.\n````',
    );

    const result = await buildHandoff(
      {
        provider: 'chatgpt',
        title: 'Issue 192 fixture',
        url: '',
        model: null,
        messages,
        structured,
      },
      DEFAULT_SETTINGS,
    );
    const sections = result.sections;
    expect(result.mode).toBe('local');
    expect(sections.code).toEqual([messages[0].text]);
    expect(sections.tried).toEqual([]);
    expect(sections.decisions).toEqual([]);
    expect(sections.next).toEqual([]);
    expect(result.text).toContain('## Relevant code\n' + messages[0].text);
    expect(result.text).toContain('## What has been tried & outcomes\n- Nothing captured.');
    expect(result.text).toContain('## Next steps\n- Continue from the latest request below.');
  });

  it('keeps a Markdown example with an embedded fence intact and out of prose sections', () => {
    const sections = captureAssistant(
      '<div data-message-author-role="assistant"><p>Before the example, review the inputs.</p><pre><code class="language-markdown">Example usage:\n```ts\nconst result = calculateTotal();\n// Next step: run the example locally.\n```\nEnd of example.</code></pre><p>After the example, next run the test suite.</p></div>',
    );

    expect(sections.code).toEqual([
      '````markdown\nExample usage:\n```ts\nconst result = calculateTotal();\n// Next step: run the example locally.\n```\nEnd of example.\n````\n',
    ]);
    expect(sections.tried).toContain('Before the example, review the inputs.');
    expect(sections.next).toContain('After the example, next run the test suite.');
    const proseSections = [...sections.tried, ...sections.decisions, ...sections.next].join('\n');
    expect(proseSections).not.toMatch(
      /calculateTotal|Next step: run the example locally|```|Example usage|End of example/,
    );

    const capsule = renderCapsule(sections).text;
    expect(capsule).toContain('Before the example, review the inputs.');
    expect(capsule).toContain('After the example, next run the test suite.');
    expect(capsule).toContain('const result = calculateTotal();');
  });

  it('captures normal and adjacent fenced blocks, including tilde fences', () => {
    const sections = captureAssistant(
      '<div data-message-author-role="assistant"><pre><code class="language-ts">\n  const first = 1;  \n\n</code></pre><pre><code class="language-ts">const second = 2;\n````\ninner\n````</code></pre><p>~~~js</p><p>const third = 3;</p><p>~~~</p></div>',
    );

    expect(sections.code).toHaveLength(3);
    expect(sections.code[0]).toContain('const first = 1;');
    expect(sections.code[0]).toContain('\n\n  const first = 1;  \n\n```');
    expect(sections.code[1]).toContain('const second = 2;');
    expect(sections.code[1].startsWith('`````ts\n')).toBe(true);
    expect(sections.code[1]).toContain('````\ninner\n````');
    expect(sections.code[2]).toBe('~~~js\nconst third = 3;\n~~~');
  });

  it('restores marker-like and dollar text literally across adjacent blocks', () => {
    const firstCode = "const marker = '__AICC_CODE_BLOCK_1__';\nconst tokens = \"$& $' $$ $` $1\";";
    const secondCode = 'const later = true;';
    document.body.innerHTML = `<div data-message-author-role="assistant"><pre><code>${firstCode}</code></pre><pre><code>${secondCode}</code></pre></div>`;

    const { messages } = scrapeMessages('chatgpt');
    const sections = extractHandoffSections({
      provider: 'chatgpt',
      title: 'Marker restoration',
      url: '',
      model: null,
      messages,
      structured: true,
    });

    expect(sections.code).toHaveLength(2);
    expect(sections.code[0]).toContain(firstCode);
    expect(sections.code[1]).toContain(secondCode);
    expect(renderCapsule(sections).text).toContain(firstCode);
  });

  it('retains the existing three-block limit', () => {
    const sections = captureAssistant(
      '<div data-message-author-role="assistant"><pre><code>block one</code></pre><pre><code>block two</code></pre><pre><code>block three</code></pre><pre><code>block four</code></pre></div>',
    );

    expect(sections.code).toHaveLength(3);
    expect(sections.code.join('\n')).not.toContain('block one');
    expect(sections.code.join('\n')).toContain('block four');
  });

  it('preserves short normal replies and ignores empty assistant messages', () => {
    const sections = captureAssistant(
      '<div data-message-author-role="assistant"></div><div data-message-author-role="assistant">Short reply.</div><div data-message-author-role="assistant">A normal response without fenced code.</div>',
    );

    expect(sections.tried).toEqual(['Short reply.', 'A normal response without fenced code.']);
    expect(sections.code).toEqual([]);

    const emptySections = extractHandoffSections({
      provider: 'chatgpt',
      title: 'Empty message',
      url: '',
      model: null,
      messages: [{ role: 'assistant', text: '' }],
      structured: true,
    });
    expect(emptySections.tried).toEqual([]);
    expect(emptySections.code).toEqual([]);
  });
});

describe('local transcript size limit (#148)', () => {
  it('preserves short transcripts and transcript content exactly at the limit', () => {
    const short = transcriptFor([{ role: 'user', text: 'Short transcript.' }]);
    expect(short).toBe('**USER**:\nShort transcript.');

    const label = '**ASSISTANT**:\n';
    const exact = transcriptFor([{ role: 'assistant', text: 'x'.repeat(TRANSCRIPT_LIMIT - label.length) }]);
    expect(exact).toHaveLength(TRANSCRIPT_LIMIT);
    expect(exact).not.toContain('omitted');
  });

  it('keeps the newest contiguous complete messages in chronological order', () => {
    const transcript = transcriptFor([
      { role: 'user', text: `oldest-${'a'.repeat(13_500)}` },
      { role: 'assistant', text: `middle-${'b'.repeat(13_500)}` },
      { role: 'user', text: `newest-${'c'.repeat(13_500)}` },
    ]);

    expect(transcript.length).toBeLessThanOrEqual(TRANSCRIPT_LIMIT);
    expect(transcript).toContain('omitted');
    expect(transcript).not.toContain('oldest-');
    expect(transcript).toContain('middle-');
    expect(transcript).toContain('newest-');
    expect(transcript.indexOf('middle-')).toBeLessThan(transcript.indexOf('newest-'));
  });

  it('does not skip an oversized message to include an older one', () => {
    const transcript = transcriptFor([
      { role: 'user', text: 'older message must remain omitted' },
      { role: 'assistant', text: 'x'.repeat(TRANSCRIPT_LIMIT) },
      { role: 'user', text: 'newest complete message' },
    ]);

    expect(transcript.length).toBeLessThanOrEqual(TRANSCRIPT_LIMIT);
    expect(transcript).toContain('newest complete message');
    expect(transcript).not.toContain('older message');
    expect(transcript).not.toContain('x'.repeat(20));
  });

  it('bounds an oversized newest assistant message without including older messages', () => {
    const transcript = transcriptFor([
      { role: 'user', text: 'older message that must not be re-included' },
      { role: 'assistant', text: 'z'.repeat(TRANSCRIPT_LIMIT + 1) },
    ]);

    expect(transcript.length).toBeLessThanOrEqual(TRANSCRIPT_LIMIT);
    expect(transcript.startsWith('_[Transcript content omitted')).toBe(true);
    expect(transcript).toContain('**ASSISTANT**:\n');
    expect(transcript).not.toContain('older message');
    expect(transcript).toContain('shortened');
  });

  it('does not split Unicode surrogate pairs at the truncation boundary', () => {
    const transcript = transcriptFor([
      { role: 'assistant', text: `🧪${'u'.repeat(39_845)}😀${'x'.repeat(200)}` },
    ]);

    expect(transcript.length).toBeLessThanOrEqual(TRANSCRIPT_LIMIT);
    expect(transcript).toContain('🧪');
    expect(transcript).not.toContain('😀');
    expect(hasUnpairedSurrogate(transcript)).toBe(false);
  });

  it.each([
    ['LF', '\n', '```'],
    ['LF', '\n', '~~~'],
    ['CRLF', '\r\n', '```'],
    ['CRLF', '\r\n', '~~~'],
    ['CRLF', '\r\n', '````'],
    ['LF', '\n', '~~~~'],
  ])('closes a truncated %s block with its matching marker (%j, %s)', (_, eol, marker) => {
    const inner = marker.length > 3 ? marker.slice(0, 3) + eol : '';
    const start = marker + 'ts' + eol + inner;
    const text = start + 'x'.repeat(42_000) + eol + marker;
    const transcript = transcriptFor([{ role: 'assistant', text }]);

    expect(transcript.length).toBeLessThanOrEqual(TRANSCRIPT_LIMIT);
    expect(transcript).toContain('**ASSISTANT**:\n' + start + 'x'.repeat(100));
    expect(transcript).toContain('x\n' + marker + '\n\n[Newest message shortened');
  });

  it('preserves short fenced transcripts with Windows line endings', () => {
    const text = '~~~js\r\nconst x = 42;\r\n~~~';
    expect(transcriptFor([{ role: 'assistant', text }])).toBe('**ASSISTANT**:\n' + text);
  });
});
