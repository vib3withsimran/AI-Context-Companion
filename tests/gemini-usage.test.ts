import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { backgroundMessageListeners, browser } from './mocks/wxt-imports';
import {
  GEMINI_FRESH_TTL_MS,
  GEMINI_USAGE_SCHEMA_VERSION,
  computeGeminiUsageView,
  createDefaultGeminiUsage,
  detectGeminiAccountSlot,
  extractGeminiUsageFromHtml,
  fingerprintGeminiWindows,
  geminiUsageItem,
  geminiUsagePathFor,
  geminiUsageUrlForSlot,
  getGeminiUsageState,
  getGeminiUsageTabSlot,
  isGeminiUsagePath,
  mergeGeminiUsageSnapshot,
  mutateGeminiUsage,
  parseGeminiPercentage,
  parseGeminiUsagePayload,
  parseIsoResetTimestamp,
  reconcileGeminiAccount,
  resolveGeminiUsageResponse,
  sanitizeGeminiWindows,
  scrapeGeminiUsagePage,
  toGeminiBucketReadings,
  type GeminiUsageSnapshot,
} from '@/lib/gemini-usage';

vi.mock('#imports', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./mocks/wxt-imports')>()),
  defineContentScript: (def: unknown) => def,
}));
vi.mock('@/lib/site', () => ({ SITE_URLS: { uninstall: 'https://example.test/uninstall' } }));

const BASE_TIME = Date.parse('2027-01-01T12:00:00.000Z');

const LIVE_PRO_HTML = `
  <div data-usage-island-root>
    <div>
      <h1>Usage limits</h1>
      <span class="x1badge">PRO</span>
    </div>
    <p id="freshness">Updated just now</p>
    <div role="list" aria-label="Usage windows">
      <div role="listitem">
        <div>
          <strong>Current usage</strong>
          <button aria-label="Information about usage limits">i</button>
          <strong>0% used</strong>
        </div>
        <div class="xtrack"><div class="xfill"></div></div>
        <span>Resets at 10:06 PM</span>
      </div>
      <div role="listitem">
        <div>
          <strong>Weekly limit</strong>
          <span>Resets Jan 6 at 4:06 PM</span>
        </div>
        <strong>1% used</strong>
      </div>
    </div>
    <section aria-label="Upgrade offer">Get 5x more usage with AI Ultra</section>
    <section aria-label="Usage settings"><span>Extra usage</span><span>Off</span></section>
    <a href="https://one.google.com/ai?authuser=0">Manage</a>
  </div>
`;

describe('Gemini usage paths and account slot detection', () => {
  it('recognizes primary and multi-account usage paths and resolves response/tab account slots', () => {
    expect(isGeminiUsagePath('/usage')).toBe(true);
    expect(isGeminiUsagePath('/usage/')).toBe(true);
    expect(isGeminiUsagePath('/u/1/usage')).toBe(true);
    expect(isGeminiUsagePath('/u/2/usage/')).toBe(true);
    expect(isGeminiUsagePath('/app')).toBe(false);
    expect(isGeminiUsagePath('/settings')).toBe(false);
    expect(geminiUsagePathFor('/app')).toBe('/usage');
    expect(geminiUsagePathFor('/u/2/app')).toBe('/u/2/usage');
    expect(geminiUsagePathFor('/app', 'u:1')).toBe('/u/1/usage');
    expect(geminiUsagePathFor('/app', 'u:0')).toBe('/usage');
    expect(geminiUsagePathFor('/u/0/app', 'u:0')).toBe('/u/0/usage');
    expect(geminiUsageUrlForSlot('u:2')).toBe('https://gemini.google.com/u/2/usage');
    expect(geminiUsageUrlForSlot('u:0')).toBe('https://gemini.google.com/usage');
    expect(geminiUsageUrlForSlot(null)).toBe('https://gemini.google.com/usage');

    expect(resolveGeminiUsageResponse('https://gemini.google.com/u/1/usage')).toEqual({
      isGeminiHost: true,
      isUsagePath: true,
      accountSlot: 'u:1',
    });
    expect(resolveGeminiUsageResponse('https://gemini.google.com/usage')).toEqual({
      isGeminiHost: true,
      isUsagePath: true,
      accountSlot: 'u:0',
    });
    expect(resolveGeminiUsageResponse('https://gemini.google.com/usage?authuser=2')).toEqual({
      isGeminiHost: true,
      isUsagePath: true,
      accountSlot: 'u:2',
    });
    expect(resolveGeminiUsageResponse('https://gemini.google.com/app')).toEqual({
      isGeminiHost: true,
      isUsagePath: false,
      accountSlot: 'u:0',
    });
    expect(resolveGeminiUsageResponse('https://accounts.google.com/ServiceLogin')).toEqual({
      isGeminiHost: false,
      isUsagePath: false,
      accountSlot: null,
    });
    expect(resolveGeminiUsageResponse('not-a-url')).toBeNull();

    expect(getGeminiUsageTabSlot('https://gemini.google.com/usage')).toBe('u:0');
    expect(getGeminiUsageTabSlot('https://gemini.google.com/u/0/usage')).toBe('u:0');
    expect(getGeminiUsageTabSlot('https://gemini.google.com/u/2/usage')).toBe('u:2');
    expect(getGeminiUsageTabSlot('https://gemini.google.com/usage?authuser=2')).toBe('u:2');
    expect(getGeminiUsageTabSlot('https://gemini.google.com/u/2/app')).toBeNull();
  });

  it('detects account slots from path, query, google links, or signed-in DOM without reading PII', () => {
    expect(detectGeminiAccountSlot('https://gemini.google.com/u/1/usage')).toBe('u:1');
    expect(detectGeminiAccountSlot('https://gemini.google.com/usage?authuser=3')).toBe('u:3');

    document.body.innerHTML = '<a href="https://one.google.com/ai?authuser=2">Upgrade</a><div>alice@example.com</div>';
    expect(detectGeminiAccountSlot('https://gemini.google.com/usage', document)).toBe('u:2');

    document.body.innerHTML = '<div data-usage-island-root></div>';
    expect(detectGeminiAccountSlot('https://gemini.google.com/usage', document)).toBe('u:0');

    document.body.innerHTML = '<div>Signed out</div>';
    expect(detectGeminiAccountSlot('https://gemini.google.com/usage', document)).toBeNull();
    expect(detectGeminiAccountSlot('https://example.com/u/1/usage', document)).toBeNull();
  });

  it('ignores account-switcher links and returns null for conflicting authuser links on root URLs', () => {
    document.body.innerHTML = `
      <div data-usage-island-root>
        <a href="https://gemini.google.com/u/1/usage">Switch account</a>
        <a href="https://accounts.google.com/SignOutOptions?continue=https://gemini.google.com&authuser=2">Manage</a>
      </div>
    `;
    expect(detectGeminiAccountSlot('https://gemini.google.com/usage', document)).toBe('u:0');

    document.body.innerHTML = `
      <div data-usage-island-root>
        <a href="https://one.google.com/ai?authuser=1">One A</a>
        <a href="https://one.google.com/ai?authuser=2">One B</a>
      </div>
    `;
    expect(detectGeminiAccountSlot('https://gemini.google.com/usage', document)).toBeNull();
  });

  it('ignores authuser links inside user-query and model-response conversation elements', () => {
    document.body.innerHTML = `
      <main>
        <user-query>Check <a href="https://drive.google.com/drive/u/3/">this doc</a></user-query>
        <model-response>See <a href="https://docs.google.com/?authuser=2">this link</a></model-response>
      </main>
    `;
    expect(detectGeminiAccountSlot('https://gemini.google.com/app', document)).toBe('u:0');

    document.body.innerHTML = `
      <header><a href="https://one.google.com/ai?authuser=1">Upgrade</a></header>
      <model-response><a href="https://docs.google.com/?authuser=2">Link</a></model-response>
    `;
    expect(detectGeminiAccountSlot('https://gemini.google.com/app', document)).toBe('u:1');
  });
});

describe('scrapeGeminiUsagePage', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('extracts Current usage and Weekly limit from the live-shaped island DOM without progressbar roles', () => {
    document.body.innerHTML = LIVE_PRO_HTML;
    const result = scrapeGeminiUsagePage(document, 'https://gemini.google.com/usage', BASE_TIME);

    expect(result.isUsagePage).toBe(true);
    expect(result.accountSlot).toBe('u:0');
    expect(result.planTier).toBe('PRO');
    expect(result.windows).toEqual([
      {
        bucketId: 'five_hour',
        kind: 'session',
        label: 'Current usage',
        pct: 0,
        rawPct: 0,
        resetsAt: null,
        resetText: 'Resets at 10:06 PM',
        source: 'provider_ui',
        fetchedAt: BASE_TIME,
      },
      {
        bucketId: 'seven_day',
        kind: 'weekly_all',
        label: 'Weekly limit',
        pct: 1,
        rawPct: 1,
        resetsAt: null,
        resetText: 'Resets Jan 6 at 4:06 PM',
        source: 'provider_ui',
        fetchedAt: BASE_TIME,
      },
    ]);
  });

  it('preserves 100% limited states and ignores non-usage pages', () => {
    document.body.innerHTML = `
      <div data-usage-island-root>
        <ul aria-label="Usage windows">
          <li><strong>Current usage</strong><strong>100% used</strong><span>Resets at 9:00 PM</span></li>
          <li><strong>Weekly limit</strong><strong>100% used</strong><span>Resets Jan 7 at 9:00 PM</span></li>
        </ul>
      </div>
    `;

    expect(scrapeGeminiUsagePage(document, 'https://gemini.google.com/app', BASE_TIME).isUsagePage).toBe(false);

    const res = scrapeGeminiUsagePage(document, 'https://gemini.google.com/u/1/usage', BASE_TIME);
    expect(res.isUsagePage).toBe(true);
    expect(res.accountSlot).toBe('u:1');
    expect(res.windows.map((w) => [w.bucketId, w.pct])).toEqual([
      ['five_hour', 100],
      ['seven_day', 100],
    ]);
  });

  it('supports localized labels, fullwidth digits/percent, strict numeric tokens, and qualifier-scoped polarity', () => {
    expect(parseGeminiPercentage('４２％ used')).toEqual({ pct: 42, rawPct: 42 });
    expect(parseGeminiPercentage('25% remaining')).toEqual({ pct: 75, rawPct: 75 });
    expect(parseGeminiPercentage('25% left')).toEqual({ pct: 75, rawPct: 75 });
    expect(parseGeminiPercentage('Remaining: 25%')).toEqual({ pct: 75, rawPct: 75 });
    expect(parseGeminiPercentage('37,5% used')).toEqual({ pct: 38, rawPct: 37.5 });
    expect(parseGeminiPercentage('150% used')).toBeNull();
    expect(parseGeminiPercentage('1000% used')).toBeNull();
    expect(parseGeminiPercentage('-5% used')).toBeNull();
    expect(parseGeminiPercentage('−5% used')).toBeNull();
    expect(parseGeminiPercentage('1,000% used')).toBeNull();
    expect(parseGeminiPercentage('12.34.5% used')).toBeNull();

    // Qualifier polarity must not be confused by row labels ("使用") or reset phrases ("3 hours left").
    expect(parseGeminiPercentage('現在の使用量 残り 25%')).toEqual({ pct: 75, rawPct: 75 });
    expect(parseGeminiPercentage('Current usage 12% 3 hours left')).toEqual({ pct: 12, rawPct: 12 });
    expect(parseGeminiPercentage('현재 사용 25% 남음')).toEqual({ pct: 75, rawPct: 75 });
    expect(parseGeminiPercentage('現在の使用量 25% 残り3時間')).toEqual({ pct: 25, rawPct: 25 });

    // Verify full DOM row scraping handles these polarity and invalid-token edge cases accurately.
    document.body.innerHTML = `
      <div data-usage-island-root>
        <div role="list" aria-label="使用量の上限">
          <div role="listitem"><strong>現在の使用量</strong><strong>残り 25%</strong><span>22:00 にリセット</span></div>
          <div role="listitem"><strong>Weekly limit</strong><strong>12%</strong><span>3 hours left</span></div>
        </div>
      </div>
    `;
    const polarityScrape = scrapeGeminiUsagePage(document, 'https://gemini.google.com/usage', BASE_TIME);
    expect(polarityScrape.windows.map((w) => [w.bucketId, w.pct])).toEqual([
      ['five_hour', 75],
      ['seven_day', 12],
    ]);

    document.body.innerHTML = `
      <div data-usage-island-root>
        <div role="list" aria-label="Usage windows">
          <div role="listitem"><strong>Current usage</strong><strong>25% remaining</strong><span>Resets at 9:00 PM</span></div>
          <div role="listitem"><strong>Weekly limit</strong><strong>1000% used</strong><span>Resets Jan 7</span></div>
        </div>
      </div>
    `;
    const adjacentAndInvalid = scrapeGeminiUsagePage(document, 'https://gemini.google.com/usage', BASE_TIME);
    expect(adjacentAndInvalid.windows.map((w) => [w.bucketId, w.pct])).toEqual([['five_hour', 75]]);

    document.body.innerHTML = `
      <div data-usage-island-root>
        <div role="list" aria-label="Usage windows">
          <div role="listitem"><strong>Current usage</strong><strong>-5% used</strong></div>
        </div>
      </div>
    `;
    expect(scrapeGeminiUsagePage(document, 'https://gemini.google.com/usage', BASE_TIME).windows).toEqual([]);

    const cases = [
      {
        aria: 'Nutzungslimits',
        cur: 'Aktuelle Nutzung',
        curPct: '18% verwendet',
        curReset: 'Wird um 20:00 zurückgesetzt',
        wk: 'Wöchentliches Limit',
        wkPct: '64% verwendet',
        wkReset: 'Wird am 6. Jan. zurückgesetzt',
      },
      {
        aria: 'Limites d’utilisation',
        cur: 'Utilisation actuelle',
        curPct: '12% utilisé',
        curReset: 'Réinitialisation à 21:00',
        wk: 'Limite hebdomadaire',
        wkPct: '55% utilisé',
        wkReset: 'Réinitialisation le 6 janv.',
      },
      {
        aria: 'Límites de uso',
        cur: 'Uso actual',
        curPct: '30% usado',
        curReset: 'Se restablece a las 22:00',
        wk: 'Límite semanal',
        wkPct: '80% usado',
        wkReset: 'Se restablece el 6 ene',
      },
      {
        aria: '使用量の上限',
        cur: '現在の使用量',
        curPct: '２２％ 使用',
        curReset: '22:00 にリセット',
        wk: '週間制限',
        wkPct: '90％ 使用',
        wkReset: '1月6日にリセット',
      },
    ];

    for (const c of cases) {
      document.body.innerHTML = `
        <div data-usage-island-root>
          <div role="list" aria-label="${c.aria}">
            <div role="listitem"><strong>${c.cur}</strong><strong>${c.curPct}</strong><span>${c.curReset}</span></div>
            <div role="listitem"><strong>${c.wk}</strong><strong>${c.wkPct}</strong><span>${c.wkReset}</span></div>
          </div>
        </div>
      `;
      const res = scrapeGeminiUsagePage(document, 'https://gemini.google.com/usage', BASE_TIME);
      expect(res.windows.length).toBe(2);
      expect(res.windows[0].bucketId).toBe('five_hour');
      expect(res.windows[0].resetsAt).toBeNull();
      expect(res.windows[0].resetText).toBe(c.curReset);
      expect(res.windows[1].bucketId).toBe('seven_day');
      expect(res.windows[1].resetText).toBe(c.wkReset);
    }
  });

  it('omits missing or invalid windows instead of inventing 0%', () => {
    document.body.innerHTML = `
      <div data-usage-island-root>
        <div role="list" aria-label="Usage windows">
          <div role="listitem"><strong>Current usage</strong><strong>14% used</strong><span>Resets at 5:00 PM</span></div>
          <div role="listitem"><strong>Weekly limit</strong><span>Unavailable</span></div>
        </div>
      </div>
    `;
    const partial = scrapeGeminiUsagePage(document, 'https://gemini.google.com/usage', BASE_TIME);
    expect(partial.windows.map((w) => w.bucketId)).toEqual(['five_hour']);

    document.body.innerHTML = '<div data-usage-island-root><h1>Usage limits</h1><p>Not available for Workspace</p></div>';
    const workspace = scrapeGeminiUsagePage(document, 'https://gemini.google.com/usage', BASE_TIME);
    expect(workspace.windows).toEqual([]);
  });

  it('extracts localized reset text via digit fallback while ignoring buttons and percentages', () => {
    document.body.innerHTML = `
      <div data-usage-island-root>
        <div role="list" aria-label="Usage windows">
          <div role="listitem">
            <strong>Current usage</strong>
            <button>Info 1</button>
            <strong>25% used</strong>
            <span>रात 10:06 बजे रीसेट होगा</span>
          </div>
        </div>
      </div>
    `;
    const res = scrapeGeminiUsagePage(document, 'https://gemini.google.com/usage', BASE_TIME);
    expect(res.windows).toHaveLength(1);
    expect(res.windows[0]).toMatchObject({
      bucketId: 'five_hour',
      pct: 25,
      resetsAt: null,
      resetText: 'रात 10:06 बजे रीसेट होगा',
    });
  });

  it('falls back to ARIA progressbar rows when present', () => {
    document.body.innerHTML = `
      <div data-usage-island-root>
        <div>
          <span>Current usage</span>
          <div role="progressbar" aria-valuenow="3" aria-valuemin="0" aria-valuemax="10"></div>
          <span>Resets at 7:00 PM</span>
        </div>
      </div>
    `;
    const res = scrapeGeminiUsagePage(document, 'https://gemini.google.com/usage', BASE_TIME);
    expect(res.windows).toEqual([
      {
        bucketId: 'five_hour',
        kind: 'session',
        label: 'Current usage',
        pct: 30,
        rawPct: 30,
        resetsAt: null,
        resetText: 'Resets at 7:00 PM',
        source: 'provider_ui',
        fetchedAt: BASE_TIME,
      },
    ]);
  });
});

describe('Structured payload and SSR HTML parsing', () => {
  it('validates ISO timestamps and rejects unzoned or out-of-range values', () => {
    expect(parseIsoResetTimestamp('2027-01-01T16:36:19.075Z', BASE_TIME)).toBe(Date.parse('2027-01-01T16:36:19.075Z'));
    expect(parseIsoResetTimestamp('2027-01-01T22:06:19+05:30', BASE_TIME)).toBe(
      Date.parse('2027-01-01T22:06:19+05:30'),
    );
    expect(parseIsoResetTimestamp('2027-01-01T16:36:19', BASE_TIME)).toBeNull();
    expect(parseIsoResetTimestamp('2026-12-01T00:00:00Z', BASE_TIME)).toBeNull();
    expect(parseIsoResetTimestamp('2027-02-01T00:00:00Z', BASE_TIME)).toBeNull();
  });

  it('parses getUsageInfo payloads and ignores non-window pools', () => {
    const payload = {
      data: {
        viewer: {
          if_can_see_usage_limits: {
            rpcs: {
              getUsageInfo: {
                subscriptionTier: 'TIER1',
                pools: [
                  { poolType: 'BOUNDED_CAP_DAILY', percentageUsed: 0.5, gxu: null },
                  {
                    poolType: 'GXU_WEEKLY',
                    percentageUsed: 0.00561164,
                    gxu: { windowRefreshesAt: '2027-01-06T10:36:19.075389Z' },
                  },
                  {
                    poolType: 'GXU_FIVE_HOURLY',
                    percentageUsed: 0.24,
                    gxu: { windowRefreshesAt: '2027-01-01T16:36:19.075275Z' },
                  },
                ],
              },
            },
          },
        },
      },
    };

    const parsed = parseGeminiUsagePayload(payload, BASE_TIME);
    expect(parsed.planTier).toBe('TIER1');
    expect(parsed.windows).toHaveLength(2);
    expect(parsed.windows[0]).toMatchObject({ bucketId: 'seven_day', pct: 1 });
    expect(parsed.windows[1]).toMatchObject({ bucketId: 'five_hour', pct: 24 });
  });

  it('extracts plain and backslash-escaped SSR JSON safely without throwing on bad HTML', () => {
    const plainHtml = `<script>window.__DATA__ = {"subscriptionTier":"TIER1","pools":[{"poolType":"GXU_WEEKLY","percentageUsed":0.00561164,"gxu":{"windowRefreshesAt":"2027-01-06T10:36:19Z"}},{"poolType":"GXU_FIVE_HOURLY","percentageUsed":0.0,"gxu":{"windowRefreshesAt":"2027-01-01T16:36:19Z"}}]};</script>`;
    const plain = extractGeminiUsageFromHtml(plainHtml, BASE_TIME);
    expect(plain.planTier).toBe('TIER1');
    expect(plain.windows.map((w) => [w.bucketId, w.pct])).toEqual([
      ['five_hour', 0],
      ['seven_day', 1],
    ]);

    const escaped = `<script>hydrate("{\\"subscriptionTier\\":\\"TIER2\\",\\"pools\\":[{\\"poolType\\":\\"GXU_FIVE_HOURLY\\",\\"percentageUsed\\":0.42,\\"gxu\\":{\\"windowRefreshesAt\\":\\"2027-01-01T16:00:00Z\\"}}]}");</script>`;
    const fromEscaped = extractGeminiUsageFromHtml(escaped, BASE_TIME);
    expect(fromEscaped.planTier).toBe('TIER2');
    expect(fromEscaped.windows).toHaveLength(1);
    expect(fromEscaped.windows[0]).toMatchObject({
      bucketId: 'five_hour',
      pct: 42,
      resetsAt: Date.parse('2027-01-01T16:00:00Z'),
    });

    expect(extractGeminiUsageFromHtml('<html>{{broken GXU_FIVE_HOURLY', BASE_TIME)).toEqual({
      planTier: null,
      windows: [],
    });
  });

  it('does not bleed reset timestamps across adjacent pools and supports reordered JSON keys', () => {
    const html = `<script>window.__DATA__ = {"subscriptionTier":"TIER1","pools":[{"poolType":"GXU_WEEKLY","percentageUsed":0.15,"gxu":null},{"percentageUsed":0.5,"gxu":{"windowRefreshesAt":"2027-01-01T16:36:19Z"},"poolType":"GXU_FIVE_HOURLY"}]};</script>`;
    const parsed = extractGeminiUsageFromHtml(html, BASE_TIME);
    const weekly = parsed.windows.find((w) => w.bucketId === 'seven_day');
    const fiveHour = parsed.windows.find((w) => w.bucketId === 'five_hour');

    expect(weekly).toMatchObject({ bucketId: 'seven_day', pct: 15, resetsAt: null });
    expect(fiveHour).toMatchObject({
      bucketId: 'five_hour',
      pct: 50,
      resetsAt: Date.parse('2027-01-01T16:36:19Z'),
    });
  });
});

describe('Freshness, account isolation, storage recovery, and BucketReading conversion', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('does not refresh lastSyncAt or fetchedAt on passive updates when only relative age text changes', () => {
    document.body.innerHTML = LIVE_PRO_HTML;
    const firstScrape = scrapeGeminiUsagePage(document, 'https://gemini.google.com/usage', BASE_TIME);
    const initial = mergeGeminiUsageSnapshot(
      createDefaultGeminiUsage(),
      {
        accountSlot: firstScrape.accountSlot,
        planTier: firstScrape.planTier,
        windows: firstScrape.windows,
        mode: 'explicit_sync',
      },
      BASE_TIME,
    );

    // Simulate Gemini ticking "Updated just now" -> "Updated 3 min ago" without changing usage values.
    document.getElementById('freshness')!.textContent = 'Updated 3 min ago';
    const laterTime = BASE_TIME + 3 * 60_000;
    const secondScrape = scrapeGeminiUsagePage(document, 'https://gemini.google.com/usage', laterTime);

    expect(fingerprintGeminiWindows(secondScrape.windows)).toBe(fingerprintGeminiWindows(firstScrape.windows));

    const passiveMerged = mergeGeminiUsageSnapshot(
      initial,
      {
        accountSlot: secondScrape.accountSlot,
        planTier: secondScrape.planTier,
        windows: secondScrape.windows,
        mode: 'passive',
      },
      laterTime,
    );
    expect(passiveMerged.lastSyncAt).toBe(BASE_TIME);
    expect(passiveMerged.windows.five_hour?.fetchedAt).toBe(BASE_TIME);

    // An explicit sync updates timestamps even when values are unchanged.
    const explicitMerged = mergeGeminiUsageSnapshot(
      initial,
      {
        accountSlot: secondScrape.accountSlot,
        planTier: secondScrape.planTier,
        windows: secondScrape.windows,
        mode: 'explicit_sync',
      },
      laterTime,
    );
    expect(explicitMerged.lastSyncAt).toBe(laterTime);
    expect(explicitMerged.windows.five_hour?.fetchedAt).toBe(laterTime);
  });

  it('transitions windows cleanly between fresh, stale, expired, and unavailable states', () => {
    const resetAt = BASE_TIME + 10 * 60_000;
    const state = mergeGeminiUsageSnapshot(
      createDefaultGeminiUsage(),
      {
        accountSlot: 'u:0',
        planTier: 'PRO',
        mode: 'explicit_sync',
        windows: [
          {
            bucketId: 'five_hour',
            kind: 'session',
            label: 'Current usage',
            pct: 40,
            rawPct: 40,
            resetsAt: resetAt,
            resetText: 'Resets at 12:10 PM',
            source: 'provider_ui',
            fetchedAt: BASE_TIME,
          },
        ],
      },
      BASE_TIME,
    );

    const freshView = computeGeminiUsageView(state, BASE_TIME + 60_000);
    expect(freshView.hasData).toBe(true);
    expect(freshView.windows.five_hour).toMatchObject({ status: 'fresh', pct: 40 });
    expect(freshView.windows.seven_day).toMatchObject({ status: 'unavailable', pct: null });

    const staleView = computeGeminiUsageView(state, BASE_TIME + GEMINI_FRESH_TTL_MS);
    expect(staleView.windows.five_hour).toMatchObject({ status: 'stale', pct: 40 });

    const expiredView = computeGeminiUsageView(state, resetAt);
    expect(expiredView.windows.five_hour).toMatchObject({ status: 'expired', pct: null, resetsAt: resetAt });
  });

  it('clears cached readings on account switch or unidentifiable account and stores zero PII', () => {
    const seeded = mergeGeminiUsageSnapshot(
      createDefaultGeminiUsage(),
      {
        accountSlot: 'u:0',
        planTier: 'PRO',
        mode: 'explicit_sync',
        windows: [
          {
            bucketId: 'five_hour',
            kind: 'session',
            label: 'Current usage',
            pct: 25,
            rawPct: 25,
            resetsAt: null,
            resetText: 'Resets at 8:00 PM',
            source: 'provider_ui',
            fetchedAt: BASE_TIME,
          },
        ],
      },
      BASE_TIME,
    );

    expect(JSON.stringify(seeded)).not.toContain('@');

    const switched = reconcileGeminiAccount(seeded, 'u:1');
    expect(switched.accountSlot).toBe('u:1');
    expect(switched.windows).toEqual({});
    expect(switched.lastSyncAt).toBe(0);
    expect(switched.unavailableReason).toBe('account_switched');

    const unknown = reconcileGeminiAccount(seeded, null);
    expect(unknown.accountSlot).toBeNull();
    expect(unknown.windows).toEqual({});
    expect(unknown.lastSyncAt).toBe(0);
    expect(unknown.unavailableReason).toBe('account_unidentified');
  });

  it('recovers cleanly from missing or outdated storage schemas and converts to BucketReading', async () => {
    vi.spyOn(geminiUsageItem, 'getValue').mockResolvedValue({
      schemaVersion: GEMINI_USAGE_SCHEMA_VERSION - 1,
      accountSlot: 'u:0',
      windows: {
        five_hour: {
          bucketId: 'five_hour',
          kind: 'session',
          label: 'Current usage',
          pct: 55,
          rawPct: 55,
          resetsAt: null,
          resetText: null,
          source: 'provider_ui',
          fetchedAt: BASE_TIME,
        },
      },
      planTier: 'PRO',
      lastSyncAt: BASE_TIME,
      contentFingerprint: 'old',
    } as GeminiUsageSnapshot);

    const recovered = await getGeminiUsageState();
    expect(recovered).toEqual(createDefaultGeminiUsage());

    // Malformed individual window entries are dropped without discarding valid ones.
    vi.spyOn(geminiUsageItem, 'getValue').mockResolvedValue({
      schemaVersion: GEMINI_USAGE_SCHEMA_VERSION,
      accountSlot: 'u:0',
      windows: {
        five_hour: {
          bucketId: 'five_hour',
          kind: 'session',
          label: 'Current usage',
          pct: 20,
          rawPct: 20,
          resetsAt: null,
          resetText: 'Resets at 8:00 PM',
          source: 'provider_ui',
          fetchedAt: BASE_TIME,
        },
        seven_day: { pct: 'bad' } as unknown as GeminiUsageSnapshot['windows']['seven_day'],
      },
      planTier: 'PRO',
      lastSyncAt: BASE_TIME,
      contentFingerprint: 'partial',
    });
    const sanitized = await getGeminiUsageState();
    expect(sanitized.windows.five_hour?.pct).toBe(20);
    expect(sanitized.windows.seven_day).toBeUndefined();

    vi.restoreAllMocks();
    const updated = await mutateGeminiUsage((st) =>
      mergeGeminiUsageSnapshot(
        st,
        {
          accountSlot: 'u:0',
          planTier: 'PRO',
          mode: 'explicit_sync',
          windows: sanitizeGeminiWindows(
            [
              { bucketId: 'five_hour', pct: 12, rawPct: 12, resetsAt: null, resetText: 'Resets at 5:00 PM' },
              { bucketId: 'bogus', pct: 99 },
            ],
            BASE_TIME,
          ),
        },
        BASE_TIME,
      ),
    );
    expect(toGeminiBucketReadings(updated)).toEqual([
      {
        accountKey: 'u:0',
        bucketId: 'five_hour',
        kind: 'session',
        label: 'Current usage',
        pct: 12,
        rawPct: 12,
        resetsAt: null,
        source: 'provider_ui',
        fetchedAt: BASE_TIME,
      },
    ]);
  });
});

describe('Gemini content and background sync flows', () => {
  const createdObservers: MutationObserver[] = [];
  const RealMutationObserver = globalThis.MutationObserver;
  const originalFetch = globalThis.fetch;
  const originalSendMessage = browser.runtime.sendMessage;
  const originalTabs = browser.tabs;

  beforeEach(() => {
    document.body.innerHTML = '';
    globalThis.MutationObserver = class extends RealMutationObserver {
      constructor(cb: MutationCallback) {
        super(cb);
        createdObservers.push(this);
      }
    } as typeof MutationObserver;
  });

  afterEach(() => {
    createdObservers.splice(0).forEach((o) => o.disconnect());
    globalThis.MutationObserver = RealMutationObserver;
    globalThis.fetch = originalFetch;
    browser.runtime.sendMessage = originalSendMessage;
    browser.tabs = originalTabs;
    vi.restoreAllMocks();
  });

  async function mountContentListener(url: string, html: string) {
    const contentListeners: Array<(...args: unknown[]) => unknown> = [];
    const sendMessage = vi.fn(async () => undefined);
    browser.runtime.sendMessage = sendMessage;
    const origAdd = browser.runtime.onMessage.addListener;
    browser.runtime.onMessage.addListener = (fn: (...args: unknown[]) => unknown) => contentListeners.push(fn);

    (window as unknown as { happyDOM: { setURL: (u: string) => void } }).happyDOM.setURL(url);
    document.body.innerHTML = html;

    const { default: content } = await import('@/entrypoints/content');
    (content.main as () => void)();
    browser.runtime.onMessage.addListener = origAdd;

    const listener = contentListeners[contentListeners.length - 1];
    return {
      sendMessage,
      invokeSync: () =>
        new Promise<Record<string, unknown>>((resolve) => {
          listener({ type: 'SYNC_GEMINI_SAME_ORIGIN' }, { id: browser.runtime.id }, (resp: Record<string, unknown>) =>
            resolve(resp),
          );
        }),
    };
  }

  it('requests account-qualified usage URL for /app?authuser=1 and validates response account slot', async () => {
    const ssrHtml = `<script>window.__DATA__ = {"subscriptionTier":"PRO","pools":[{"poolType":"GXU_FIVE_HOURLY","percentageUsed":0.3,"gxu":null}]};</script>`;
    const fetchMock = vi.fn(async () => ({
      ok: true,
      url: 'https://gemini.google.com/u/1/usage',
      text: async () => ssrHtml,
    }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const { invokeSync } = await mountContentListener(
      'https://gemini.google.com/app?authuser=1',
      '<user-query>hi</user-query>',
    );
    const matched = await invokeSync();
    expect(fetchMock).toHaveBeenCalledWith('/u/1/usage', expect.objectContaining({ credentials: 'include' }));
    expect(matched).toMatchObject({
      ok: true,
      accountSlot: 'u:1',
      mode: 'explicit_sync',
      fallbackToTab: false,
    });
    expect((matched.windows as Array<{ pct: number }>)[0].pct).toBe(30);

    // If the response redirects to the default account (/usage -> u:0), reject it rather than saving under u:1.
    globalThis.fetch = vi.fn(async () => ({
      ok: true,
      url: 'https://gemini.google.com/usage',
      text: async () => ssrHtml,
    })) as unknown as typeof fetch;

    const mismatched = await invokeSync();
    expect(mismatched).toMatchObject({
      ok: false,
      accountSlot: 'u:1',
      windows: [],
      fallbackToTab: true,
    });
  });

  it('falls back to passive DOM scraping and preserves detected accountSlot when res.text() rejects', async () => {
    globalThis.fetch = vi.fn(async () => ({
      ok: true,
      url: 'https://gemini.google.com/u/1/usage',
      text: async () => {
        throw new Error('stream aborted');
      },
    })) as unknown as typeof fetch;

    const onUsagePage = await mountContentListener('https://gemini.google.com/u/1/usage', LIVE_PRO_HTML);
    const domFallback = await onUsagePage.invokeSync();
    expect(domFallback).toMatchObject({
      ok: true,
      accountSlot: 'u:1',
      mode: 'passive',
      fallbackToTab: false,
    });
    expect((domFallback.windows as unknown[]).length).toBe(2);

    const onAppPage = await mountContentListener(
      'https://gemini.google.com/u/1/app',
      '<user-query>hello</user-query>',
    );
    const appFallback = await onAppPage.invokeSync();
    expect(appFallback).toMatchObject({
      ok: false,
      accountSlot: 'u:1',
      windows: [],
      fallbackToTab: true,
    });
  });

  it('retains target account slot when selecting or creating fallback usage tabs and preserves cached readings on transient failure', async () => {
    await import('@/entrypoints/background');
    const bgListener = backgroundMessageListeners[0];
    const sendBg = (msg: Record<string, unknown>) =>
      new Promise<Record<string, unknown>>((resolve) => {
        bgListener(msg, { id: browser.runtime.id }, (resp: Record<string, unknown>) => resolve(resp));
      });

    // Seed cached readings for u:2 so we can verify transient sync failures don't wipe them.
    await geminiUsageItem.setValue(
      mergeGeminiUsageSnapshot(
        createDefaultGeminiUsage(),
        {
          accountSlot: 'u:2',
          planTier: 'PRO',
          mode: 'explicit_sync',
          windows: [
            {
              bucketId: 'five_hour',
              kind: 'session',
              label: 'Current usage',
              pct: 44,
              rawPct: 44,
              resetsAt: null,
              resetText: 'Resets at 9:00 PM',
              source: 'provider_ui',
              fetchedAt: Date.now(),
            },
          ],
        },
        Date.now(),
      ),
    );

    const tabsCreate = vi.fn(async () => ({ id: 99 }));
    const tabsUpdate = vi.fn(async () => undefined);
    const tabsReload = vi.fn(async () => undefined);
    const windowsUpdate = vi.fn(async () => undefined);
    const tabsSendMessage = vi.fn(async () => ({
      ok: false,
      accountSlot: 'u:2',
      planTier: null,
      windows: [],
      mode: 'passive',
      fallbackToTab: true,
    }));

    (browser as unknown as Record<string, unknown>).windows = { update: windowsUpdate };
    browser.tabs = {
      query: vi.fn(async () => [
        { id: 10, windowId: 1, url: 'https://gemini.google.com/u/2/app', active: true },
        { id: 11, windowId: 1, url: 'https://gemini.google.com/usage', active: false },
      ]),
      sendMessage: tabsSendMessage,
      create: tabsCreate,
      update: tabsUpdate,
      reload: tabsReload,
    } as unknown as typeof browser.tabs;

    // Syncing from /u/2/app fails -> must NOT reuse /usage (u:0); must open /u/2/usage and preserve u:2 readings.
    const syncResp = await sendBg({ type: 'SYNC_GEMINI_USAGE', openTabIfNeeded: true });
    expect(syncResp.ok).toBe(false);
    expect(tabsCreate).toHaveBeenCalledWith({ url: 'https://gemini.google.com/u/2/usage' });
    expect(tabsReload).not.toHaveBeenCalled();
    expect((await getGeminiUsageState()).windows.five_hour?.pct).toBe(44);

    // When a matching /u/2/usage tab exists, reuse and reload ONLY that matching tab.
    tabsCreate.mockClear();
    tabsReload.mockClear();
    tabsUpdate.mockClear();
    (browser.tabs as unknown as { query: ReturnType<typeof vi.fn> }).query.mockResolvedValue([
      { id: 10, windowId: 1, url: 'https://gemini.google.com/u/2/app', active: true },
      { id: 11, windowId: 1, url: 'https://gemini.google.com/usage', active: false },
      { id: 12, windowId: 2, url: 'https://gemini.google.com/u/2/usage', active: false },
    ]);

    await sendBg({ type: 'SYNC_GEMINI_USAGE', openTabIfNeeded: true });
    expect(tabsCreate).not.toHaveBeenCalled();
    expect(windowsUpdate).toHaveBeenCalledWith(2, { focused: true });
    expect(tabsUpdate).toHaveBeenCalledWith(12, { active: true });
    expect(tabsReload).toHaveBeenCalledWith(12);

    // OPEN_GEMINI_USAGE while on /u/2/app also selects only a matching u:2 usage tab.
    tabsUpdate.mockClear();
    const openResp = await sendBg({ type: 'OPEN_GEMINI_USAGE' });
    expect(openResp).toEqual({ ok: true, reusedTab: true });
    expect(tabsUpdate).toHaveBeenCalledWith(12, { active: true });
  });
});
