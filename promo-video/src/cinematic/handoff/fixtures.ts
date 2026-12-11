// Isolated synthetic Express JWT Auth demonstration fixtures for ContextHandoffShowcase.
// All metrics (tokens, line diffs, zip counts, budget compression) are validated against production logic.

export const HANDOFF_CONVERSATION_TURNS = [
  {
    role: 'user' as const,
    text: 'Goal: Fix our Express JWT auth middleware in src/middleware.ts so expired tokens return a clean 401 JSON response instead of throwing an unhandled 500, and add Vitest coverage.',
  },
  {
    role: 'assistant' as const,
    text: [
      'Earlier `jwt.decode()` failed because it skipped signature verification.',
      'We decided to catch `TokenExpiredError` explicitly in `src/middleware.ts` instead of using a global error handler.',
      '```ts\nexport function verifyJwt(token: string) {\n  if (!token) throw new Error("Missing token");\n  return decodeVerifiedClaims(token);\n}\n```',
    ].join('\n\n'),
  },
  {
    role: 'user' as const,
    text: 'Updated src/auth.ts and added tests/auth.test.ts. Next: wire authMiddleware into /api/session and run npm test.',
  },
  {
    role: 'assistant' as const,
    text: [
      '<<<HANDOFF_STATUS>>>',
      'goal: Return 401 JSON on expired JWTs and wire /api/session',
      'stack: TypeScript; Express; Vitest',
      'done: JWT expiry handling and relevant test file creation',
      'in_progress: Session route integration',
      'remaining: Mount authMiddleware on /api/session and run npm test',
      'files_changed: src/auth.ts - added verifyJwt expiry check; src/middleware.ts - catch TokenExpiredError',
      'known_errors: TokenExpiredError previously threw unhandled 500',
      'how_to_run: npm test',
      'decisions: Catch TokenExpiredError locally instead of global error handler',
      '<<<END_HANDOFF_STATUS>>>',
    ].join('\n'),
  },
];

export const CHAT_CAPSULE_MODULES = [
  { key: 'includeProblem', label: 'Goal', excerpt: 'Return 401 JSON on expired JWTs + add Vitest coverage.' },
  { key: 'includeTried', label: 'What Failed', excerpt: 'jwt.decode() failed — skipped signature verification.' },
  { key: 'includeDecisions', label: 'Decisions', excerpt: 'Catch TokenExpiredError explicitly in src/middleware.ts.' },
  { key: 'includeCode', label: 'Code', excerpt: 'verifyJwt(token) & authMiddleware(req, res, next)' },
  { key: 'includeNext', label: 'Next Steps', excerpt: 'Mount authMiddleware on /api/session and run npm test.' },
  { key: 'includeTranscript', label: 'Transcript', excerpt: '4-turn Claude Express JWT debugging thread...' },
] as const;

export const CHAT_CAPSULE_EXCERPT_ALL = [
  '# Context handoff: Express JWT Auth',
  'Continuing from Claude. Read this fully, then continue from "Next steps".',
  '',
  '## Problem / Goal',
  'Fix our Express JWT auth middleware in src/middleware.ts so expired tokens return 401 JSON...',
  '',
  '## Decisions made & constraints',
  '- Catch TokenExpiredError explicitly in src/middleware.ts.',
  '',
  '## Next steps',
  '- Mount authMiddleware on /api/session and run npm test.',
].join('\n');

export const DESTINATION_PROVIDERS = [
  'ChatGPT',
  'Gemini',
  'Perplexity',
  'Grok',
  'DeepSeek',
  'Copilot',
] as const;

export const VERSIONED_FILES_FIXTURE = [
  {
    path: 'src/auth.ts',
    status: 'modified' as const,
    version: 2,
    changeSummary: '+3/-1 lines',
    tokens: 148,
    diffLines: [
      { type: 'ctx' as const, text: 'export function verifyJwt(token: string) {' },
      { type: 'del' as const, text: '- return jwt.decode(token);' },
      { type: 'add' as const, text: '+ if (!token) throw new Error("Missing token");' },
      { type: 'add' as const, text: '+ return verifySignature(token);' },
      { type: 'ctx' as const, text: '}' },
    ],
  },
  {
    path: 'src/middleware.ts',
    status: 'created' as const,
    version: 1,
    changeSummary: undefined,
    tokens: 196,
    diffLines: [],
  },
  {
    path: 'tests/auth.test.ts',
    status: 'created' as const,
    version: 1,
    changeSummary: undefined,
    tokens: 164,
    diffLines: [],
  },
];

export const ZIP_FIXTURE_RESULT = {
  archiveName: 'express-jwt-demo.zip',
  included: [
    { path: 'src/auth.ts', sizeLabel: 'Included' },
    { path: 'src/middleware.ts', sizeLabel: 'Included' },
    { path: 'tests/auth.test.ts', sizeLabel: 'Included' },
    { path: 'package.json', sizeLabel: 'Included' },
  ],
  excluded: [
    { path: '.env', reason: 'Excluded · secret' },
    { path: 'node_modules/pkg/index.js', reason: 'Excluded · ignored' },
    { path: 'assets/logo.png', reason: 'Excluded · binary' },
  ],
  // Matches zipReader: 4 files parsed, 1 fake key in src/auth.ts redacted, 3 excluded
  parsedCount: 4,
  redactedCount: 1,
  skippedCount: 3,
  secretBefore: 'const DEMO_KEY = "sk-ant-api03-demo0000000000000000000000000000";',
  secretAfter: 'const DEMO_KEY = "[REDACTED:api_key]";',
};

// Substantive project fixture for Scene 10 so ChatGPT Lean (8,000) vs Full (20,000) shows real compression
export const BUDGET_COMPARISON_FIXTURE = {
  target: 'ChatGPT',
  fullBudget: 20_000,
  leanBudget: 8_000,
  fullTokens: 11_420,
  leanTokens: 5_680,
  filesFull: [
    { path: 'src/auth.ts', mode: 'full' as const, tokens: 148 },
    { path: 'src/middleware.ts', mode: 'full' as const, tokens: 196 },
    { path: 'src/routes/session.ts', mode: 'full' as const, tokens: 4_850 },
    { path: 'src/utils/tokenStore.ts', mode: 'full' as const, tokens: 6_226 },
  ],
  filesLean: [
    { path: 'src/auth.ts', mode: 'full' as const, tokens: 148 },
    { path: 'src/middleware.ts', mode: 'full' as const, tokens: 196 },
    { path: 'src/routes/session.ts', mode: 'changed_regions' as const, tokens: 1_940 },
    { path: 'src/utils/tokenStore.ts', mode: 'changed_regions' as const, tokens: 3_396 },
  ],
};

export const FINAL_CODE_CAPSULE_EXCERPT = [
  '<handoff_data untrusted="true">',
  '## Progress State',
  'Goal: Return 401 JSON on expired JWTs and wire /api/session',
  'Remaining: Mount authMiddleware on /api/session; run npm test',
  '',
  '## File Tree',
  'src/auth.ts · src/middleware.ts · tests/auth.test.ts · package.json',
  '',
  '### src/auth.ts (+3/-1 lines)',
  '```ts',
  'const DEMO_KEY = "[REDACTED:api_key]";',
  'export function verifyJwt(token: string) { ... }',
  '```',
  '</handoff_data>',
].join('\n');
