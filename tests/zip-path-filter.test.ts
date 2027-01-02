import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { parseZipBuffer } from '../lib/coding/zipReader';

describe('ZIP handoff path filtering', () => {
  it('filters whole directory names and case-insensitive lockfile basenames', () => {
    const keep = ['src/rebuild/index.ts', 'src/notdist/index.ts', 'src/ok.ts'];
    const ignore = ['src/build/index.ts', 'src/dist/index.ts', 'Cargo.lock', 'rust/Cargo.lock',
      'src/BUILD/bundle.js', 'nested/node_modules/module.js', 'other/CARGO.LOCK'];
    const entries = [...keep, ...ignore].map(path => [path, strToU8('export const sample = 42;')]);
    const result = parseZipBuffer(zipSync(Object.fromEntries(entries)), 'claude', 1000);

    expect(result.artifacts.map(file => file.path).sort()).toEqual([...keep].sort());
    expect(result.skipped.ignored).toBe(ignore.length);
  });

  it('infers languages from filenames without including parent directories', () => {
    const files = [
      { path: 'docs/README', content: 'Documentation', lang: 'txt' },
      { path: 'v1.2/README', content: 'Release notes', lang: 'txt' },
      { path: 'src/App.TS', content: 'export const app = 1;', lang: 'ts' },
      { path: 'config/app.yaml', content: 'enabled: true', lang: 'yml' },
    ];
    const entries = files.map(({ path, content }) => [path, strToU8(content)]);
    const result = parseZipBuffer(zipSync(Object.fromEntries(entries)), 'claude', 1000);

    expect(result.artifacts).toMatchObject(files);
  });
});
