import React from 'react';
import { CAMPAIGN_COLORS, CAMPAIGN_TYPOGRAPHY } from '../tokens';
import { BUDGET_COMPARISON_FIXTURE } from './fixtures';

export const CinematicBudgetComparison: React.FC<{
  activeMode: 'full' | 'lean';
}> = ({ activeMode }) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, fontFamily: CAMPAIGN_TYPOGRAPHY.sans }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
        <div
          style={{
            borderRadius: 18,
            padding: 18,
            background: CAMPAIGN_COLORS.glassSurface,
            border:
              activeMode === 'lean'
                ? `1.5px solid ${CAMPAIGN_COLORS.accentTeal}`
                : '1px solid rgba(255,255,255,0.12)',
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
          }}
        >
          <span style={{ fontSize: 22, fontWeight: 800, color: CAMPAIGN_COLORS.accentTealSoft }}>
            Lean
          </span>
          <span style={{ fontSize: 16, color: '#f8fafc', fontWeight: 500 }}>
            Prioritize essential context.
          </span>
          <span style={{ fontSize: 13.5, color: 'rgba(255,255,255,0.65)', marginTop: 4 }}>
            ~{BUDGET_COMPARISON_FIXTURE.leanTokens.toLocaleString()} /{' '}
            {BUDGET_COMPARISON_FIXTURE.leanBudget.toLocaleString()} tok (approx)
          </span>
        </div>

        <div
          style={{
            borderRadius: 18,
            padding: 18,
            background: CAMPAIGN_COLORS.glassSurface,
            border:
              activeMode === 'full'
                ? `1.5px solid ${CAMPAIGN_COLORS.accentLavenderSoft}`
                : '1px solid rgba(255,255,255,0.12)',
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
          }}
        >
          <span style={{ fontSize: 22, fontWeight: 800, color: CAMPAIGN_COLORS.accentLavenderSoft }}>
            Full
          </span>
          <span style={{ fontSize: 16, color: '#f8fafc', fontWeight: 500 }}>
            Carry more file detail.
          </span>
          <span style={{ fontSize: 13.5, color: 'rgba(255,255,255,0.65)', marginTop: 4 }}>
            ~{BUDGET_COMPARISON_FIXTURE.fullTokens.toLocaleString()} /{' '}
            {BUDGET_COMPARISON_FIXTURE.fullBudget.toLocaleString()} tok (approx)
          </span>
        </div>
      </div>

      <div style={{ fontSize: 18, color: CAMPAIGN_COLORS.accentBlue, fontWeight: 600 }}>
        Provider-aware context budgets · Approximate token estimates
      </div>
    </div>
  );
};
