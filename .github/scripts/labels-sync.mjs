function stripQuotes(val) {
  const trimmed = val.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

/**
 * Parses and validates `.github/labels.yml` without external YAML dependencies.
 */
export function parseAndValidateLabelsYaml(yamlText) {
  const labels = [];
  let current = null;

  for (const rawLine of yamlText.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    if (trimmed.startsWith('- name:')) {
      if (current) labels.push(current);
      current = { name: stripQuotes(trimmed.slice('- name:'.length)), color: '', description: '' };
    } else if (trimmed.startsWith('color:') && current) {
      current.color = stripQuotes(trimmed.slice('color:'.length)).replace(/^#/, '').toLowerCase();
    } else if (trimmed.startsWith('description:') && current) {
      current.description = stripQuotes(trimmed.slice('description:'.length));
    } else {
      throw new Error(`Unexpected line in .github/labels.yml: "${trimmed}"`);
    }
  }
  if (current) labels.push(current);

  if (labels.length === 0) {
    throw new Error('No labels found in .github/labels.yml.');
  }

  const seen = new Set();
  for (const l of labels) {
    if (!l.name) throw new Error('Label entry is missing a name.');
    const key = l.name.toLowerCase();
    if (seen.has(key)) throw new Error(`Duplicate label name: "${l.name}"`);
    seen.add(key);
    if (!/^[0-9a-f]{6}$/.test(l.color)) {
      throw new Error(`Invalid hex color "${l.color}" for label "${l.name}".`);
    }
    if (l.description.length > 100) {
      throw new Error(`Description for "${l.name}" exceeds GitHub's 100-character limit.`);
    }
  }

  return labels;
}

/**
 * Creates missing labels and updates changed configured labels while preserving unrelated labels.
 */
export async function syncLabels({ github, owner, repo, yamlText, dryRun = false }) {
  const desired = parseAndValidateLabelsYaml(yamlText);
  const existing = await github.paginate(github.rest.issues.listLabelsForRepo, {
    owner,
    repo,
    per_page: 100,
  });

  const existingByLower = new Map(existing.map((e) => [e.name.toLowerCase(), e]));
  const created = [];
  const updated = [];
  const unchanged = [];

  for (const label of desired) {
    const match = existingByLower.get(label.name.toLowerCase());
    if (!match) {
      if (!dryRun) {
        await github.rest.issues.createLabel({
          owner,
          repo,
          name: label.name,
          color: label.color,
          description: label.description,
        });
      }
      created.push(label.name);
    } else if (
      match.name !== label.name ||
      (match.color || '').toLowerCase() !== label.color ||
      (match.description || '') !== label.description
    ) {
      if (!dryRun) {
        await github.rest.issues.updateLabel({
          owner,
          repo,
          name: match.name,
          new_name: label.name,
          color: label.color,
          description: label.description,
        });
      }
      updated.push(label.name);
    } else {
      unchanged.push(label.name);
    }
  }

  return { created, updated, unchanged, preservedCount: Math.max(0, existing.length - updated.length - unchanged.length) };
}
