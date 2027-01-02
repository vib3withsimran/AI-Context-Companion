import { describe, expect, it } from 'vitest';
import type { CodeArtifact } from './types';
import { renameArtifact, versionArtifacts } from './versioning';
import { extractCodeArtifacts } from './extractor';

function makeArtifact(content: string, version = 1, id = 'art-1'): CodeArtifact {
	return {
		id,
		path: 'x.ts',
		lang: 'ts',
		content,
		source: 'chat-block',
		version,
		status: 'created',
		updatedAt: 1000,
	};
}

describe('versionArtifacts', () => {
	const capture = (values: number[]) => {
		const html = values.map((value) => `<div data-message-author-role="assistant"><p>src/a.ts</p><pre><code>export const x = ${value};</code></pre></div>`).join('');
		return extractCodeArtifacts('chatgpt', new DOMParser().parseFromString(html, 'text/html'), 1000).artifacts;
	};

	it('keeps only the latest repeated path and counts appended edits and reverts', () => {
		const batch = capture([1, 2]);
		let saved = versionArtifacts([], batch);
		expect(saved).toHaveLength(1);
		expect(saved[0]).toMatchObject({ content: 'export const x = 2;', version: 1, status: 'created' });
		for (let i = 0; i < 3; i++) saved = versionArtifacts(saved, batch);
		expect(saved[0]).toMatchObject({ content: 'export const x = 2;', version: 1, status: 'unchanged' });
		saved = versionArtifacts(saved, capture([1, 2, 3]));
		expect(saved[0]).toMatchObject({ content: 'export const x = 3;', version: 2, status: 'modified' });
		saved = versionArtifacts(saved, capture([1, 2, 3, 1]));
		expect(saved[0]).toMatchObject({ content: 'export const x = 1;', version: 3, status: 'modified' });
	});

	it('clears stale change details when an unchanged capture repeats', () => {
		const saved = versionArtifacts([], capture([1, 2]));
		const modified = versionArtifacts(saved, capture([1, 2, 3]));
		expect(modified[0].changeSummary).toBeDefined();
		expect(modified[0].changedLineRanges).toBeDefined();

		const unchanged = versionArtifacts(modified, capture([1, 2, 3]));
		expect(unchanged[0]).toMatchObject({ status: 'unchanged', version: 2 });
		expect(unchanged[0].changeSummary).toBeUndefined();
		expect(unchanged[0].changedLineRanges).toBeUndefined();
	});

	it('keeps last duplicate snapshot content and id with the highest version', () => {
		const first = { ...makeArtifact('old', 4, 'first'), path: 'same.ts' };
		const last = { ...makeArtifact('saved', 2, 'last'), path: 'same.ts' };
		const [result] = versionArtifacts([first, last], []);
		expect(result).toMatchObject({ id: 'last', content: 'saved', version: 4, status: 'unchanged' });
	});

	it('keeps interleaved latest paths and unrelated saved files', () => {
		const file = (path: string, content: string) => ({ ...makeArtifact(content, 1, path), path });
		const result = versionArtifacts([file('keep.ts', 'keep')], [file('a.ts', 'a1'), file('b.ts', 'b'), file('a.ts', 'a2')]);
		expect(result.map(({ path, content }) => [path, content])).toEqual([['keep.ts', 'keep'], ['a.ts', 'a2'], ['b.ts', 'b']]);
	});

	it('leaves a saved file unchanged when it changes and returns between captures', () => {
		const saved = versionArtifacts([], capture([2]));
		const roundTrip = versionArtifacts(saved, capture([2, 1, 2]));
		expect(roundTrip[0]).toMatchObject({ content: 'export const x = 2;', version: 1, status: 'unchanged' });
	});

	it('counts duplicate line additions', () => {
		const prev = [makeArtifact('run();', 1, 'art-1')];
		const next = [makeArtifact('run();\nrun();', 1, 'incoming-1')];
		const [res] = versionArtifacts(prev, next);

		expect(res.id).toBe('art-1');
		expect(res.status).toBe('modified');
		expect(res.version).toBe(2);
		expect(res.changeSummary).toBe('+1/-0 lines');
		expect(res.changedLineRanges).toEqual([{ start: 1, end: 1 }]);
	});

	it('counts duplicate line removals', () => {
		const prev = [makeArtifact('run();\nrun();', 1)];
		const next = [makeArtifact('run();', 2)];
		const [res] = versionArtifacts(prev, next);

		expect(res.status).toBe('modified');
		expect(res.changeSummary).toBe('+0/-1 lines');
	});

	it('counts replacements', () => {
		const prev = [makeArtifact('const a = 1;\nconst b = 2;', 1)];
		const next = [makeArtifact('const a = 1;\nconst b = 3;', 2)];
		const [res] = versionArtifacts(prev, next);

		expect(res.status).toBe('modified');
		expect(res.changeSummary).toBe('+1/-1 lines');
		expect(res.changedLineRanges).toEqual([{ start: 1, end: 1 }]);
	});

	it('marks unchanged input without incrementing version', () => {
		const prev = [makeArtifact('run();', 1)];
		const next = [makeArtifact('run();', 1)];
		const [res] = versionArtifacts(prev, next);

		expect(res.status).toBe('unchanged');
		expect(res.version).toBe(1);
	});

	it('handles a 5,000-line synthetic file with repeated lines', () => {
		const baseLines = Array.from({ length: 5000 }, (_, i) => `line_${i % 100}();`);
		const nextLines = [...baseLines, 'line_0();', 'line_0();'];
		const prev = [makeArtifact(baseLines.join('\n'), 1)];
		const next = [makeArtifact(nextLines.join('\n'), 2)];

		const [res] = versionArtifacts(prev, next);
		expect(res.status).toBe('modified');
		expect(res.changeSummary).toBe('+2/-0 lines');
	});
});

describe('renameArtifact', () => {
	it('strips repeated ./ prefixes, normalizes backslashes, and collapses duplicate slashes', () => {
		const artifacts = [makeArtifact('a', 1, 'art-1')];
		expect(renameArtifact(artifacts, 'art-1', '././src//app.ts')[0].path).toBe('src/app.ts');
		expect(renameArtifact(artifacts, 'art-1', 'src\\utils\\index.ts')[0].path).toBe('src/utils/index.ts');
	});

	it('prevents collisions when the target path uses repeated ./ or backslashes', () => {
		const artifacts = [
			{ ...makeArtifact('a', 1, 'art-1'), path: 'src/a.ts' },
			{ ...makeArtifact('b', 1, 'art-2'), path: 'src/b.ts' },
		];
		expect(renameArtifact(artifacts, 'art-1', '././src/b.ts')).toBe(artifacts);
		expect(renameArtifact(artifacts, 'art-1', 'src\\b.ts')).toBe(artifacts);
	});
});
