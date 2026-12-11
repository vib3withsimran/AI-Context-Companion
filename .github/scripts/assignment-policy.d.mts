export const MAX_ACTIVE_ASSIGNMENTS: number;
export const REMINDER_DAYS: number;
export const EXPIRY_DAYS: number;
export const EXTENSION_DAYS: number;
export const REASSIGN_COOLDOWN_HOURS: number;

export function handleIssueCommentCommand(opts: {
  github: any;
  owner: string;
  repo: string;
  issueNumber: number;
  requester: string;
  authorAssociation: string;
  commentBody: string;
  now?: Date;
}): Promise<any>;

export function runAssignmentExpiry(opts: {
  github: any;
  owner: string;
  repo: string;
  now?: Date;
  dryRun?: boolean;
}): Promise<{
  reminders: Array<{ issue: number; login: string }>;
  expired: Array<{ issue: number; logins: string[] }>;
  skippedLinkedPr: Array<{ issue: number; login: string }>;
  errors: Array<{ issue: number; message: string }>;
}>;
