import React from 'react';

/**
 * Shopee Video Safe Zone calibrated for 1080x1920 renders played on
 * 9:16 through 20:9/21:9 phones with Keranjang Kuning product card active.
 *
 * - Horizontal crop on 20:9 Android (~1.178x cover): ~82px each side (up to ~104px on 21:9).
 *   LEFT=110 and RIGHT=110 keep full-width headers 100% unclipped on 9:16..21:9.
 * - Top status bar + iPhone Dynamic Island + Shopee Cari/+ bar end by y~177px -> TOP=180.
 * - Bottom Keranjang Kuning card + Garansi banner reach y~1451px (bottom=469px) -> CAPTION_BOTTOM=500.
 * - Right-side Like/Comment/Avatar bar sits at x>=895px -> RIGHT_LOWER=190.
 */
export const SAFE_ZONE = {
  WIDTH: 1080,
  HEIGHT: 1920,
  TOP: 180,
  BOTTOM: 500,
  LEFT: 110,
  RIGHT: 110,
  RIGHT_LOWER: 190,
  SAFE_WIDTH: 860,
  LOWER_MAX_WIDTH: 780,
  HERO_TOP: 380,
  HERO_HEIGHT: 1040,
  CALLOUT_TOP: 1010,
  CTA_BOTTOM: 645,
  CAPTION_BOTTOM: 500,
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
