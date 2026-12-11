import { describe, expect, it, vi } from 'vitest';
import {
  NEEDS_FIXES_LABEL,
  PR_STATUS_MARKER,
  READY_TO_MERGE_LABEL,
  summarizeChangedFiles,
  syncPrStatusAndSummary,
} from '../.github/scripts/pr-status.mjs';

describe('PR Summary & Status Labels', () => {
  it('groups changed files by project area and totals additions/deletions', () => {
    const summary = summarizeChangedFiles([
      { filename: 'entrypoints/popup/App.tsx', additions: 10, deletions: 2 },
      { filename: 'landing/app/page.tsx', additions: 5, deletions: 1 },
      { filename: '.github/workflows/ci.yml', additions: 20, deletions: 4 },
      { filename: 'README.md', additions: 3, deletions: 0 },
    ]);

    expect(summary.totalFiles).toBe(4);
    expect(summary.additions).toBe(38);
    expect(summary.deletions).toBe(7);
    expect(summary.areas['Extension']).toHaveLength(1);
    expect(summary.areas['Landing Website']).toHaveLength(1);
    expect(summary.areas['GitHub / CI']).toHaveLength(1);
    expect(summary.areas['Docs & Config']).toHaveLength(1);
  });

  it('adds ready-to-merge, removes needs-fixes, and posts summary on CI success', async () => {
    const addLabels = vi.fn(async () => {});
    const removeLabel = vi.fn(async () => {});
    const createComment = vi.fn(async () => {});

    const github = {
      paginate: vi.fn(async (fn: any, p: any) => fn(p)),
      rest: {
        pulls: {
          get: vi.fn(async () => ({
            data: {
              number: 23,
              state: 'open',
              labels: [{ name: NEEDS_FIXES_LABEL }],
            },
          })),
          listFiles: vi.fn(async () => [
            { filename: 'entrypoints/popup/App.tsx', status: 'modified', additions: 12, deletions: 3 },
          ]),
        },
        actions: {
          listJobsForWorkflowRun: vi.fn(async () => ({
            data: {
              jobs: [
                { name: 'Build, Test & Package Extension', conclusion: 'success' },
                { name: 'CI Summary', conclusion: 'success' },
              ],
            },
          })),
        },
        issues: {
          addLabels,
          removeLabel,
          listComments: vi.fn(async () => []),
          createComment,
          updateComment: vi.fn(async () => {}),
        },
      },
    };

    const res = await syncPrStatusAndSummary({
      github,
      owner: 'vib3withsimran',
      repo: 'AI-Context-Companion',
      workflowRun: {
        id: 1001,
        conclusion: 'success',
        head_sha: 'abc123',
        html_url: 'https://github.com/vib3withsimran/AI-Context-Companion/actions/runs/1001',
        pull_requests: [{ number: 23 }],
      },
    });

    expect(res.updatedPrs).toEqual([23]);
    expect(addLabels).toHaveBeenCalledWith(
      expect.objectContaining({ issue_number: 23, labels: [READY_TO_MERGE_LABEL] }),
    );
    expect(removeLabel).toHaveBeenCalledWith(
      expect.objectContaining({ issue_number: 23, name: NEEDS_FIXES_LABEL }),
    );
    expect(createComment).toHaveBeenCalledTimes(1);
    const body = (createComment.mock.calls[0] as any)[0].body as string;
    expect(body).toContain(PR_STATUS_MARKER);
    expect(body).toContain('Ready to merge');
    expect(body).toContain('entrypoints/popup/App.tsx');
  });

  it('adds needs-fixes and updates existing summary comment on CI failure for fork PRs', async () => {
    const addLabels = vi.fn(async () => {});
    const removeLabel = vi.fn(async () => {});
    const updateComment = vi.fn(async () => {});

    const github = {
      paginate: vi.fn(async (fn: any, p: any) => fn(p)),
      rest: {
        pulls: {
          list: vi.fn(async () => ({
            data: [
              {
                number: 25,
                state: 'open',
                head: { sha: 'fork-sha-99' },
                labels: [{ name: READY_TO_MERGE_LABEL }],
              },
            ],
          })),
          listFiles: vi.fn(async () => [
            { filename: 'landing/app/page.tsx', status: 'modified', additions: 4, deletions: 2 },
          ]),
        },
        actions: {
          listJobsForWorkflowRun: vi.fn(async () => ({
            data: {
              jobs: [{ name: 'Build Landing Page', conclusion: 'failure' }],
            },
          })),
        },
        issues: {
          addLabels,
          removeLabel,
          listComments: vi.fn(async () => [{ id: 555, body: `${PR_STATUS_MARKER}\nold` }]),
          createComment: vi.fn(async () => {}),
          updateComment,
        },
      },
    };

    const res = await syncPrStatusAndSummary({
      github,
      owner: 'vib3withsimran',
      repo: 'AI-Context-Companion',
      workflowRun: {
        id: 1002,
        conclusion: 'failure',
        head_sha: 'fork-sha-99',
        html_url: 'https://github.com/vib3withsimran/AI-Context-Companion/actions/runs/1002',
        pull_requests: [],
      },
    });

    expect(res.updatedPrs).toEqual([25]);
    expect(addLabels).toHaveBeenCalledWith(
      expect.objectContaining({ issue_number: 25, labels: [NEEDS_FIXES_LABEL] }),
    );
    expect(removeLabel).toHaveBeenCalledWith(
      expect.objectContaining({ issue_number: 25, name: READY_TO_MERGE_LABEL }),
    );
    expect(updateComment).toHaveBeenCalledWith(
      expect.objectContaining({
        comment_id: 555,
        body: expect.stringContaining('Needs fixes'),
      }),
    );
  });
});
