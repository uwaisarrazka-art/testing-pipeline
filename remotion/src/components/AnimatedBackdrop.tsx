import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { NEO_COLORS, NeoIconName } from './NeoY2kAccents';
import {
  LegacyThemeAlias,
  StyleThemePalette,
  normalizeVisualStyle,
  resolveStyleTheme,
} from './StyleThemes';

export type BackdropTheme = LegacyThemeAlias;

export interface BackdropPalette {
  id: number;
  name: string;
  baseGradient: string;
  orb1: string;
  orb2: string;
  orb3: string;
  accent: string;
  accentSoft: string;
  borderGlow: string;
  frameBg: string;
  inkColor: string;
  chipBg: string;
  chipText: string;
  iconGlyph: NeoIconName;
  pattern:
    | 'spiral'
    | 'wavyTop'
    | 'concentric'
    | 'dashedRule'
    | 'halos'
    | 'ribbonArc'
    | 'dots'
    | 'stripes'
    | 'waves'
    | 'diamonds';
}

export function resolveStyleBackdrop(
  theme?: LegacyThemeAlias,
  variant?: number
): StyleThemePalette {
  return resolveStyleTheme(theme, variant);
}

/**
 * Backwards-compatible adapter mapping Visual Engine v5 style themes into BackdropPalette.
 */
export function resolveBackdropPalette(
  variant?: number,
  fallbackTheme?: BackdropTheme
): BackdropPalette {
  const t = resolveStyleTheme(fallbackTheme, variant);
  return {
    id: t.variantId,
    name: t.name,
    baseGradient: t.baseGradient,
    orb1: t.orb1,
    orb2: t.orb2,
    orb3: t.orb3,
    accent: t.style === 'street_promo' ? t.primary : t.secondary,
    accentSoft: t.surfaceAlt,
    borderGlow: t.borderColor,
    frameBg: t.surfaceBg,
    inkColor: t.ink,
    chipBg: t.primary,
    chipText: t.primaryText,
    iconGlyph:
      t.style === 'street_promo'
        ? 'bowtie'
        : t.style === 'editorial_mag'
        ? 'doubleChevron'
        : 'sunburst',
    pattern:
      t.style === 'street_promo'
        ? 'stripes'
        : t.style === 'editorial_mag'
        ? 'dashedRule'
        : 'halos',
  };
}

export const AnimatedBackdrop: React.FC<{
  theme?: BackdropTheme;
  variant?: number;
}> = ({ theme = 'ugc_warm', variant }) => {
  const frame = useCurrentFrame();
  const styleId = normalizeVisualStyle(theme);
  const palette = resolveStyleTheme(styleId, variant);

  const phase = palette.variantId * 1.15;
  const t = frame * 0.02 + phase;
  const orb1X = Math.sin(t * 0.8) * 28;
  const orb1Y = Math.cos(t * 0.65) * 24;
  const orb2X = Math.cos(t * 0.72) * 32;
  const orb2Y = Math.sin(t * 0.85) * 26;
  const orb3X = Math.sin(t * 0.55 + 1.4) * 24;
  const orb3Y = Math.cos(t * 0.6 + 0.8) * 30;

  // === THEME 1: WARM AESTHETIC / SOFT UGC ===
  if (styleId === 'ugc_warm') {
    const patternMode = (palette.variantId ?? 0) % 3;
    return (
      <AbsoluteFill style={{ background: palette.baseGradient, overflow: 'hidden' }}>
        {patternMode === 1 && (
          <AbsoluteFill
            style={{
              backgroundImage: `radial-gradient(${palette.primary} 1.5px, transparent 1.5px)`,
              backgroundSize: '42px 42px',
              opacity: 0.08,
            }}
          />
        )}
        {patternMode === 2 && (
          <AbsoluteFill
            style={{
              backgroundImage: `repeating-linear-gradient(135deg, ${palette.secondary} 0px, ${palette.secondary} 1px, transparent 1px, transparent 54px)`,
              opacity: 0.07,
            }}
          />
        )}
        <div
          style={{
            position: 'absolute',
            top: -140 + orb1Y,
            right: -130 + orb1X,
            width: 720,
            height: 720,
            borderRadius: '50%',
            background: palette.orb1,
            filter: 'blur(48px)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            bottom: -140 + orb2Y,
            left: -150 + orb2X,
            width: 780,
            height: 780,
            borderRadius: '50%',
            background: palette.orb2,
            filter: 'blur(54px)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            top: 720 + orb3Y,
            left: 240 + orb3X,
            width: 560,
            height: 560,
            borderRadius: '50%',
            background: palette.orb3,
            filter: 'blur(46px)',
          }}
        />
        {/* Soft organic rings */}
        <svg width="1080" height="1920" style={{ position: 'absolute', inset: 0, opacity: 0.24 }}>
          <circle
            cx={120 + orb1X * 0.4}
            cy={310 + orb1Y * 0.4}
            r={185}
            fill="none"
            stroke={palette.primary}
            strokeWidth={2}
          />
          <circle
            cx={940 + orb2X * 0.4}
            cy={1380 + orb2Y * 0.4}
            r={235}
            fill="none"
            stroke={palette.secondary}
            strokeWidth={2}
          />
          <path
            d={`M -60 ${1410 + orb3Y * 0.5} Q 340 ${1320 - orb1Y * 0.5}, 720 ${1430 + orb2Y * 0.4} T 1160 ${1360}`}
            fill="none"
            stroke={palette.ink}
            strokeWidth={1.6}
            strokeOpacity={0.35}
          />
        </svg>
      </AbsoluteFill>
    );
  }

  // === THEME 2: BOLD STREET FLASH-PROMO (DARK + ELECTRIC YELLOW/RED/LIME) ===
  if (styleId === 'street_promo') {
    const stripeShift = (frame * 1.6) % 96;
    const streetPattern = (palette.variantId ?? 0) % 3;
    const stripeAngle = streetPattern === 1 ? '32deg' : streetPattern === 2 ? '0deg' : '-32deg';
    return (
      <AbsoluteFill style={{ background: palette.baseGradient, overflow: 'hidden' }}>
        {/* High-energy diagonal/horizontal speed stripes */}
        <AbsoluteFill
          style={{
            backgroundImage:
              `repeating-linear-gradient(${stripeAngle}, rgba(255, 255, 255, 0.05) 0px, rgba(255, 255, 255, 0.05) 3px, transparent 3px, transparent 48px)`,
            transform: `translateY(${stripeShift}px)`,
          }}
        />
        {/* Corner neon punch glows */}
        <div
          style={{
            position: 'absolute',
            top: -120 + orb1Y,
            left: -130 + orb1X,
            width: 680,
            height: 680,
            borderRadius: '50%',
            background: palette.orb1,
            filter: 'blur(52px)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            bottom: -140 + orb2Y,
            right: -130 + orb2X,
            width: 720,
            height: 720,
            borderRadius: '50%',
            background: palette.orb2,
            filter: 'blur(56px)',
          }}
        />
        {/* Halftone dot band near bottom-left and top-right */}
        <div
          style={{
            position: 'absolute',
            top: 24,
            right: 24,
            width: 220,
            height: 160,
            backgroundImage: `radial-gradient(${palette.primary} 2.2px, transparent 2.2px)`,
            backgroundSize: '20px 20px',
            opacity: 0.24,
          }}
        />
        <div
          style={{
            position: 'absolute',
            bottom: 210,
            left: 24,
            width: 240,
            height: 160,
            backgroundImage: `radial-gradient(${palette.secondary} 2.2px, transparent 2.2px)`,
            backgroundSize: '22px 22px',
            opacity: 0.22,
          }}
        />
      </AbsoluteFill>
    );
  }

  // === THEME 3: MODERN EDITORIAL MAGAZINE (CRISP WHITE + NAVY + EMERALD/TEAL) ===
  const edMode = (palette.variantId ?? 0) % 3;
  return (
    <AbsoluteFill style={{ background: palette.baseGradient, overflow: 'hidden' }}>
      {/* Subtle architectural hairline grid / dot-matrix */}
      <AbsoluteFill
        style={{
          backgroundImage:
            edMode === 1
              ? `radial-gradient(rgba(15, 29, 58, 0.085) 1.5px, transparent 1.5px)`
              : edMode === 2
              ? `linear-gradient(to right, rgba(15, 29, 58, 0.045) 1px, transparent 1px)`
              : `
                linear-gradient(to right, rgba(15, 29, 58, 0.045) 1px, transparent 1px),
                linear-gradient(to bottom, rgba(15, 29, 58, 0.045) 1px, transparent 1px)
              `,
          backgroundSize: edMode === 1 ? '36px 36px' : edMode === 2 ? '72px 72px' : '90px 90px',
        }}
      />
      <div
        style={{
          position: 'absolute',
          top: -120 + orb1Y,
          right: -120 + orb1X,
          width: 680,
          height: 680,
          borderRadius: '50%',
          background: palette.orb1,
          filter: 'blur(56px)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: -140 + orb2Y,
          left: -120 + orb2X,
          width: 700,
          height: 700,
          borderRadius: '50%',
          background: palette.orb2,
          filter: 'blur(56px)',
        }}
      />
      {/* Clean editorial margin framing lines inside 20:9 safe zone */}
      <svg width="1080" height="1920" style={{ position: 'absolute', inset: 0, opacity: 0.28 }}>
        <line x1="110" y1="166" x2="970" y2="166" stroke={palette.ink} strokeWidth="1.5" />
        <line x1="110" y1="1434" x2="970" y2="1434" stroke={palette.ink} strokeWidth="1.5" />
        <circle
          cx={880}
          cy={390 + orb1Y * 0.3}
          r={128}
          fill="none"
          stroke={palette.secondary}
          strokeWidth="1.8"
          strokeDasharray="6 6"
        />
      </svg>
    </AbsoluteFill>
  );
};

