// Lightweight no-op monitoring/analytics hooks (Sentry & PostHog removed for smaller bundle & faster popup load).
export async function initMonitoring() {}

export async function track(_event: string, _properties: Record<string, unknown> = {}) {}
