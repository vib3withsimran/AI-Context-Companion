import type { ProviderId } from '../types';

export type ArtifactStatus = 'created' | 'modified' | 'unchanged';
export type ArtifactSource = 'chat-block' | 'zip' | 'artifact';
export type ArtifactBudgetMode = 'full' | 'changed_regions' | 'omitted';
export type CapsuleDensity = 'lean' | 'full';

export interface CodeArtifact {
  id: string;
  path: string;
  lang: string;
  content: string;
  source: ArtifactSource;
  messageIndex?: number;
  version: number;
  status: ArtifactStatus;
  /** One-line summary of changes vs previous version (e.g. "+12/-3 lines"). */
  changeSummary?: string;
  /** Changed line ranges (0-based inclusive) when modified from a prior version. */
  changedLineRanges?: Array<{ start: number; end: number }>;
  updatedAt: number;
}

export interface ProgressState {
  goal: string;
  stack: string[];
  done: string[];
  inProgress: string[];
  remaining: string[];
  errors: Array<{ summary: string; lastCommand?: string }>;
  decisions: string[];
  runInstructions: string[];
  source: 'ui-reader' | 'checkpoint-reply' | 'heuristic';
  confidence: 'high' | 'medium' | 'low';
  capturedAt: number;
  isStale?: boolean;
  messagesSinceCheckpoint?: number;
}

export interface CodingCapsuleEntry {
  artifact: CodeArtifact;
  mode: ArtifactBudgetMode;
  renderedContent: string;
  tokens: number;
}

export interface CodingCapsule {
  chatId: string;
  provider: ProviderId;
  targetProvider: ProviderId;
  density: CapsuleDensity;
  progress: ProgressState;
  tree: string;
  files: CodingCapsuleEntry[];
  tokenEstimate: number;
  budgetTokens: number;
  redactedCount: number;
  budgetApproximate: true;
  text: string;
}

export interface SelectorHealthReport {
  provider: ProviderId;
  ok: boolean;
  status: 'healthy' | 'selectors_broken' | 'idle';
  matchedMessages: number;
  matchedCodeBlocks: number;
  missedArtifactCards: number;
  broken: string[];
  checkedAt: number;
}

export interface CodingSnapshot {
  chatId: string;
  provider: ProviderId;
  title: string;
  artifacts: CodeArtifact[];
  health: SelectorHealthReport;
  messageCount: number;
  updatedAt: number;
}
