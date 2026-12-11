import React from 'react';
import { interpolate } from 'remotion';
import { CAMPAIGN_COLORS, CAMPAIGN_TYPOGRAPHY } from '../tokens';

export const CinematicConversationPanel: React.FC<{
  paused?: boolean;
  pauseProgress?: number; // 0..1
  checkpointInserted?: boolean;
  checkpointReplyVisible?: boolean;
  width?: number;
  opacity?: number;
  scale?: number;
}> = ({
  paused = false,
  pauseProgress = 0,
  checkpointInserted = false,
  checkpointReplyVisible = false,
  width = 820,
  opacity = 1,
  scale = 1,
}) => {
  return (
    <div
      style={{
        width,
        maxWidth: '92%',
        borderRadius: 24,
        padding: 1.5,
        background: paused
          ? 'linear-gradient(135deg, rgba(251, 191, 36, 0.42), rgba(147, 197, 253, 0.22))'
          : CAMPAIGN_COLORS.iridescentBorder,
        opacity,
        transform: `scale(${scale})`,
        boxShadow: '0 32px 80px rgba(0,0,0,0.6)',
        fontFamily: CAMPAIGN_TYPOGRAPHY.sans,
      }}
    >
        <div
          style={{
            borderRadius: 22.5,
            padding: 30,
            background: CAMPAIGN_COLORS.glassSurface,
            backdropFilter: 'blur(28px) saturate(165%)',
            display: 'flex',
            flexDirection: 'column',
            gap: 18,
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          {/* Plain-text provider header (no official logos) */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 18, fontWeight: 700, color: CAMPAIGN_COLORS.accentLavenderSoft }}>
              Claude · Express JWT Auth Session
            </span>
            <span style={{ fontSize: 15, color: 'rgba(255,255,255,0.58)' }}>4 turns · TypeScript</span>
          </div>

          {/* Thread messages */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
              opacity: paused ? interpolate(pauseProgress, [0, 1], [1, 0.52]) : 1,
            }}
          >
            <div
              style={{
                alignSelf: 'flex-end',
                maxWidth: '86%',
                borderRadius: 16,
                padding: '14px 18px',
                backgroundColor: 'rgba(167, 139, 250, 0.16)',
                border: '1px solid rgba(196, 181, 253, 0.25)',
                fontSize: 18.5,
                color: '#f8fafc',
                lineHeight: 1.45,
              }}
            >
              Fix Express JWT auth middleware so expired tokens return 401 JSON instead of 500, and add Vitest tests.
            </div>

            <div
              style={{
                alignSelf: 'flex-start',
                maxWidth: '92%',
                borderRadius: 16,
                padding: '14px 18px',
                backgroundColor: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                fontSize: 18,
                color: 'rgba(226, 232, 240, 0.9)',
                lineHeight: 1.45,
              }}
            >
              <div>
                Caught <code style={{ color: CAMPAIGN_COLORS.accentTealSoft }}>TokenExpiredError</code> in{' '}
                <code>src/middleware.ts</code> after rejecting <code>jwt.decode()</code>.
              </div>
              <div
                style={{
                  marginTop: 10,
                  padding: '12px 14px',
                  borderRadius: 12,
                  backgroundColor: 'rgba(10, 14, 24, 0.85)',
                  fontFamily: 'ui-monospace, monospace',
                  fontSize: 16,
                  color: CAMPAIGN_COLORS.accentBlue,
                }}
              >
                export function verifyJwt(token: string) {'{'} return verifySignature(token); {'}'}
              </div>
            </div>
          </div>

          {/* Illustrative limit interruption banner (Scene 01) */}
          {paused && (
            <div
              style={{
                borderRadius: 16,
                padding: '16px 20px',
                backgroundColor: 'rgba(245, 158, 11, 0.18)',
                border: '1.5px solid rgba(251, 191, 36, 0.45)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 14,
                opacity: pauseProgress,
                transform: `translateY(${interpolate(pauseProgress, [0, 1], [10, 0])}px)`,
              }}
            >
              <span style={{ fontSize: 20, fontWeight: 700, color: '#fde68a' }}>
                Session limit reached — progress paused mid-task
              </span>
              <span style={{ fontSize: 15.5, fontWeight: 600, color: 'rgba(253, 230, 138, 0.85)', whiteSpace: 'nowrap' }}>
                Illustrative limit
              </span>
            </div>
          )}

          {/* Checkpoint prompt inserted in composer (Scene 08) */}
          {checkpointInserted && (
            <div
              style={{
                borderRadius: 16,
                padding: '14px 18px',
                backgroundColor: 'rgba(12, 16, 28, 0.9)',
                border: `1px solid ${CAMPAIGN_COLORS.sessionBorder}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 14,
              }}
            >
              <span
                style={{
                  fontFamily: 'ui-monospace, monospace',
                  fontSize: 16,
                  color: CAMPAIGN_COLORS.accentTealSoft,
                }}
              >
                &lt;&lt;&lt;HANDOFF_STATUS&gt;&gt;&gt; prompt inserted (manual Send)
              </span>
              <span
                style={{
                  borderRadius: 10,
                  padding: '6px 14px',
                  backgroundColor: 'rgba(94, 234, 212, 0.2)',
                  color: '#ffffff',
                  fontSize: 15,
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                }}
              >
                Send ↵
              </span>
            </div>
          )}

          {checkpointReplyVisible && (
            <div
              style={{
                borderRadius: 14,
                padding: '14px 18px',
                backgroundColor: 'rgba(45, 212, 191, 0.10)',
                border: `1px solid ${CAMPAIGN_COLORS.sessionBorder}`,
                fontFamily: 'ui-monospace, monospace',
                fontSize: 15.5,
                color: 'rgba(226, 232, 240, 0.92)',
                lineHeight: 1.45,
              }}
            >
              done: JWT expiry handling &amp; test file · in_progress: Session route · remaining: Mount /api/session &amp; npm test
            </div>
          )}
        </div>
    </div>
  );
};
