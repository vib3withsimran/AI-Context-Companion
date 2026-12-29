import type { Confidence } from './usage-types';

export type ProviderId = 'chatgpt' | 'claude' | 'gemini' | 'perplexity' | 'grok' | 'deepseek' | 'copilot';

export type LLMProvider = 'local' | 'gemini' | 'openai' | 'anthropic' | 'groq';

export type ImprovePreset = 'clear' | 'code' | 'structured' | 'concise';

export interface Message { role: 'user' | 'assistant'; text: string }

export interface Limit { messages: number; windowHours: number }

export interface Settings {
  threshold: number; // 0.5 - 1.0
  limits: Record<ProviderId, Limit>;
  llmProvider: LLMProvider;
  geminiKey: string;
  openaiKey: string;
  anthropicKey: string;
  groqKey: string;
  version: 2;
  models: Record<LLMProvider, string>;
  showFloatingPill: boolean;
  notificationsEnabled?: boolean;
  claudeEndpointOptIn?: boolean;
  claudeStreamOptIn?: boolean;
  improvePreset: ImprovePreset;
  codingBudgets?: Partial<Record<ProviderId, number>>;
  attachMdExperimental?: boolean;
  codingMode?: boolean;
}

export interface UsageEvent { t: number; provider: ProviderId; model: string | null; session: string }

export interface Session {
  id: string; provider: ProviderId; model: string | null; title: string;
  startedAt: number; lastActive: number; messages: number;
}

export interface Handoff { id: string; title: string; provider: ProviderId | null; content: string; createdAt: number }

export interface Pending { provider: ProviderId; text: string; expires: number }

/** Raw notification from a page or API. Some banners contain only text. */
export interface LimitWarning {
  detected: boolean;
  fetchedAt?: number;
  message: string;
  resetsIn?: string | null;
  percentage?: number | null;
  isRealQuota?: boolean;
  confidence?: Confidence;
  lo?: number;
  hi?: number;
  remaining?: number;
  source?: 'api' | 'stream' | 'dom' | 'banner' | 'estimate';
}

export interface Conversation {
  provider: ProviderId;
  title: string;
  url: string;
  model: string | null;
  messages: Message[];
  structured: boolean;
  limitWarning?: LimitWarning | null;
}

export interface CapsuleOptions {
  includeProblem: boolean;
  includeTried: boolean;
  includeDecisions: boolean;
  includeCode: boolean;
  includeNext: boolean;
  includeLatest: boolean;
  includeTranscript: boolean;
}

export const DEFAULT_CAPSULE_OPTIONS: CapsuleOptions = {
  includeProblem: true,
  includeTried: true,
  includeDecisions: true,
  includeCode: true,
  includeNext: true,
  includeLatest: true,
  includeTranscript: false,
};
