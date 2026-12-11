import React from 'react';

export const CinematicSplitLayout: React.FC<{
  left: React.ReactNode;
  right: React.ReactNode;
  gap?: number;
  paddingX?: number;
}> = ({ left, right, gap = 72, paddingX = 96 }) => {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        paddingLeft: paddingX,
        paddingRight: paddingX,
        boxSizing: 'border-box',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap,
      }}
    >
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          justifyContent: 'center',
          gap: 24,
          minWidth: 0,
        }}
      >
        {left}
      </div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        {right}
      </div>
    </div>
  );
};
