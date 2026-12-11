export const PR_STATUS_MARKER: string;
export const READY_TO_MERGE_LABEL: string;
export const NEEDS_FIXES_LABEL: string;
export function summarizeChangedFiles(files: any[]): {
  areas: Record<string, any[]>;
  totalFiles: number;
  additions: number;
  deletions: number;
};
export function formatPrSummaryComment(params: {
  conclusion: string;
  jobs: any[];
  filesSummary: any;
  runUrl?: string;
}): string;
export function syncPrStatusAndSummary(params: {
  github: any;
  owner: string;
  repo: string;
  workflowRun: any;
}): Promise<{ updatedPrs: number[]; conclusion?: string; skippedReason?: string }>;
