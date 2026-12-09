import type { CodeArtifact } from './types';

const PY_SIG_RE = /^\s*(?:async\s+def\s+|def\s+|class\s+)/;
const JS_SIG_RE =
  /^\s*(?:export\s+(?:default\s+)?(?:async\s+)?(?:function|class|interface|type|const|enum)|(?:async\s+)?function\s+|class\s+)/;

/**
 * Extract lightweight regex-based signatures (ts/js/py) for repo mapping & oversized files.
 */
export function extractSignatures(content: string, lang: string): string[] {
  const isPy = lang === 'py' || lang === 'python';
  const re = isPy ? PY_SIG_RE : JS_SIG_RE;
  const sigs: string[] = [];
  for (const line of content.split('\n')) {
    if (re.test(line)) {
      sigs.push(line.trim().slice(0, 140));
    }
  }
  return sigs.slice(0, 60);
}

export function buildRepoTree(artifacts: CodeArtifact[]): string {
  if (artifacts.length === 0) return '(no code files captured)';
  return artifacts
    .slice()
    .sort((a, b) => a.path.localeCompare(b.path))
    .map((a) => {
      const tag = a.status === 'modified' && a.changeSummary ? ` [${a.status}: ${a.changeSummary}]` : ` [${a.status}]`;
      return `├── ${a.path} (v${a.version})${tag}`;
    })
    .join('\n');
}
