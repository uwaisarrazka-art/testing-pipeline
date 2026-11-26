import React from 'react';

export const SAFE_ZONE = {
  WIDTH: 1080,
  HEIGHT: 1920,
  TOP: 168,
  BOTTOM: 350,
  LEFT: 54,
  RIGHT: 152,
} as const;

export const SafeZoneOverlay: React.FC<{
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ children, style }) => {
  return (
    <div
      style={{
        position: 'absolute',
        top: SAFE_ZONE.TOP,
        left: SAFE_ZONE.LEFT,
        right: SAFE_ZONE.RIGHT,
        bottom: SAFE_ZONE.BOTTOM,
        display: 'flex',
        flexDirection: 'column',
        pointerEvents: 'none',
        ...style,
      }}
    >
      {children}
    </div>
  );
};
