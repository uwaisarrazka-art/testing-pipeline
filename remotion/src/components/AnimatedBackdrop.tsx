import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { NEO_COLORS, NeoIconName } from './NeoY2kAccents';

export type BackdropTheme = 'beauty' | 'promo' | 'editorial';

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

/**
 * 10 curated Neo-Y2K Acid-Pop Editorial palettes derived directly from remotion_video_analysis.json.
 * Base canvas is always warm editorial cream (#F6F3D9) bathed in vibrant neon edge gradients,
 * iridescent corner metaballs, and fine-line graphic geometry.
 */
export const BACKDROP_PALETTES: BackdropPalette[] = [
  {
    id: 0,
    name: 'Purple Cream Glow',
    baseGradient:
      'linear-gradient(0deg, #C753E1 0%, #DF9BF2 24%, #F6F3D9 62%, #F6F3D9 100%)',
    orb1: 'radial-gradient(circle, rgba(239, 34, 199, 0.44) 0%, rgba(182, 83, 236, 0.20) 52%, transparent 74%)',
    orb2: 'radial-gradient(circle, rgba(31, 193, 249, 0.36) 0%, rgba(199, 83, 225, 0.16) 52%, transparent 75%)',
    orb3: 'radial-gradient(circle, rgba(236, 87, 126, 0.30) 0%, transparent 70%)',
    accent: NEO_COLORS.magenta,
    accentSoft: 'rgba(239, 34, 199, 0.20)',
    borderGlow: NEO_COLORS.purple,
    frameBg: NEO_COLORS.cream,
    inkColor: NEO_COLORS.ink,
    chipBg: NEO_COLORS.magenta,
    chipText: NEO_COLORS.white,
    iconGlyph: 'sunburst',
    pattern: 'dashedRule',
  },
  {
    id: 1,
    name: 'Acid Lime Spiral',
    baseGradient:
      'radial-gradient(circle at 50% 45%, #B4FE7C 0%, #C2FF8E 46%, #F6F3D9 92%)',
    orb1: 'radial-gradient(circle, rgba(144, 252, 65, 0.46) 0%, rgba(180, 254, 124, 0.18) 54%, transparent 74%)',
    orb2: 'radial-gradient(circle, rgba(182, 83, 236, 0.34) 0%, rgba(241, 68, 154, 0.16) 52%, transparent 75%)',
    orb3: 'radial-gradient(circle, rgba(31, 193, 249, 0.30) 0%, transparent 70%)',
    accent: NEO_COLORS.magenta,
    accentSoft: 'rgba(144, 252, 65, 0.28)',
    borderGlow: NEO_COLORS.lime,
    frameBg: NEO_COLORS.cream,
    inkColor: NEO_COLORS.ink,
    chipBg: NEO_COLORS.magenta,
    chipText: NEO_COLORS.white,
    iconGlyph: 'flower',
    pattern: 'spiral',
  },
  {
    id: 2,
    name: 'Hot Pink Berry Pop',
    baseGradient:
      'linear-gradient(165deg, #F6F3D9 0%, #FDE2EE 34%, #EC577E 76%, #EF3088 100%)',
    orb1: 'radial-gradient(circle, rgba(239, 48, 136, 0.44) 0%, rgba(236, 87, 126, 0.18) 52%, transparent 74%)',
    orb2: 'radial-gradient(circle, rgba(140, 255, 61, 0.42) 0%, rgba(180, 254, 124, 0.14) 54%, transparent 75%)',
    orb3: 'radial-gradient(circle, rgba(249, 255, 21, 0.32) 0%, transparent 70%)',
    accent: NEO_COLORS.lime,
    accentSoft: 'rgba(239, 48, 136, 0.22)',
    borderGlow: NEO_COLORS.hotPink,
    frameBg: NEO_COLORS.cream,
    inkColor: NEO_COLORS.ink,
    chipBg: NEO_COLORS.ink,
    chipText: NEO_COLORS.ribbonYellow,
    iconGlyph: 'infinity',
    pattern: 'halos',
  },
  {
    id: 3,
    name: 'Sunny Yellow Acid',
    baseGradient:
      'linear-gradient(180deg, #B4FE7C 0%, #EBDE53 26%, #F6F3D9 64%, #F6F3D9 100%)',
    orb1: 'radial-gradient(circle, rgba(249, 255, 21, 0.44) 0%, rgba(144, 252, 65, 0.18) 52%, transparent 74%)',
    orb2: 'radial-gradient(circle, rgba(31, 193, 249, 0.34) 0%, rgba(239, 34, 199, 0.14) 54%, transparent 75%)',
    orb3: 'radial-gradient(circle, rgba(241, 68, 154, 0.28) 0%, transparent 70%)',
    accent: NEO_COLORS.magenta,
    accentSoft: 'rgba(235, 222, 83, 0.30)',
    borderGlow: NEO_COLORS.lime,
    frameBg: NEO_COLORS.cream,
    inkColor: NEO_COLORS.ink,
    chipBg: NEO_COLORS.magenta,
    chipText: NEO_COLORS.white,
    iconGlyph: 'hourglass',
    pattern: 'wavyTop',
  },
  {
    id: 4,
    name: 'Lilac Sunset Prism',
    baseGradient:
      'radial-gradient(circle at 50% 44%, #C753E1 0%, #E0A8F5 38%, #F6F3D9 84%)',
    orb1: 'radial-gradient(circle, rgba(255, 107, 53, 0.44) 0%, rgba(239, 34, 199, 0.20) 52%, transparent 74%)',
    orb2: 'radial-gradient(circle, rgba(140, 255, 61, 0.40) 0%, rgba(180, 254, 124, 0.14) 54%, transparent 75%)',
    orb3: 'radial-gradient(circle, rgba(31, 193, 249, 0.28) 0%, transparent 70%)',
    accent: NEO_COLORS.magenta,
    accentSoft: 'rgba(199, 83, 225, 0.24)',
    borderGlow: NEO_COLORS.purpleDeep,
    frameBg: NEO_COLORS.cream,
    inkColor: NEO_COLORS.ink,
    chipBg: NEO_COLORS.magenta,
    chipText: NEO_COLORS.white,
    iconGlyph: 'asterisk',
    pattern: 'concentric',
  },
  {
    id: 5,
    name: 'Cyan Lime Mint',
    baseGradient:
      'linear-gradient(175deg, #F6F3D9 0%, #F6F3D9 42%, #C2FF8E 78%, #90FC41 100%)',
    orb1: 'radial-gradient(circle, rgba(31, 193, 249, 0.44) 0%, rgba(140, 255, 61, 0.18) 52%, transparent 74%)',
    orb2: 'radial-gradient(circle, rgba(241, 68, 154, 0.36) 0%, rgba(239, 34, 199, 0.14) 52%, transparent 75%)',
    orb3: 'radial-gradient(circle, rgba(249, 255, 21, 0.32) 0%, transparent 70%)',
    accent: NEO_COLORS.cyan,
    accentSoft: 'rgba(31, 193, 249, 0.24)',
    borderGlow: NEO_COLORS.cyan,
    frameBg: NEO_COLORS.cream,
    inkColor: NEO_COLORS.ink,
    chipBg: NEO_COLORS.magenta,
    chipText: NEO_COLORS.white,
    iconGlyph: 'arrow',
    pattern: 'waves',
  },
  {
    id: 6,
    name: 'Rainbow Top Editorial',
    baseGradient:
      'linear-gradient(180deg, #B653EC 0%, #EF74C8 18%, #F6F3D9 48%, #F6F3D9 100%)',
    orb1: 'radial-gradient(circle, rgba(31, 193, 249, 0.42) 0%, rgba(249, 255, 21, 0.22) 52%, transparent 74%)',
    orb2: 'radial-gradient(circle, rgba(239, 34, 199, 0.38) 0%, rgba(182, 83, 236, 0.16) 54%, transparent 75%)',
    orb3: 'radial-gradient(circle, rgba(144, 252, 65, 0.30) 0%, transparent 70%)',
    accent: NEO_COLORS.purpleDeep,
    accentSoft: 'rgba(182, 83, 236, 0.24)',
    borderGlow: NEO_COLORS.magenta,
    frameBg: NEO_COLORS.cream,
    inkColor: NEO_COLORS.ink,
    chipBg: NEO_COLORS.magenta,
    chipText: NEO_COLORS.white,
    iconGlyph: 'asterisk',
    pattern: 'ribbonArc',
  },
  {
    id: 7,
    name: 'Lime Magenta Punch',
    baseGradient:
      'linear-gradient(155deg, #90FC41 0%, #C2FF8E 26%, #F6F3D9 62%, #F6F3D9 100%)',
    orb1: 'radial-gradient(circle, rgba(144, 252, 65, 0.48) 0%, rgba(180, 254, 124, 0.20) 52%, transparent 74%)',
    orb2: 'radial-gradient(circle, rgba(31, 193, 249, 0.36) 0%, rgba(249, 255, 21, 0.18) 54%, transparent 75%)',
    orb3: 'radial-gradient(circle, rgba(239, 34, 199, 0.32) 0%, transparent 70%)',
    accent: NEO_COLORS.magenta,
    accentSoft: 'rgba(144, 252, 65, 0.28)',
    borderGlow: NEO_COLORS.magenta,
    frameBg: NEO_COLORS.cream,
    inkColor: NEO_COLORS.ink,
    chipBg: NEO_COLORS.magenta,
    chipText: NEO_COLORS.white,
    iconGlyph: 'flower',
    pattern: 'dots',
  },
  {
    id: 8,
    name: 'Cream Minimal Blush',
    baseGradient:
      'linear-gradient(180deg, #F6F3D9 0%, #F6F3D9 58%, #E6B4F7 84%, #C753E1 100%)',
    orb1: 'radial-gradient(circle, rgba(31, 193, 249, 0.42) 0%, rgba(199, 83, 225, 0.18) 54%, transparent 74%)',
    orb2: 'radial-gradient(circle, rgba(236, 87, 126, 0.38) 0%, rgba(241, 68, 154, 0.14) 54%, transparent 75%)',
    orb3: 'radial-gradient(circle, rgba(249, 255, 21, 0.26) 0%, transparent 70%)',
    accent: NEO_COLORS.cyan,
    accentSoft: 'rgba(199, 83, 225, 0.22)',
    borderGlow: NEO_COLORS.purple,
    frameBg: NEO_COLORS.cream,
    inkColor: NEO_COLORS.ink,
    chipBg: NEO_COLORS.magenta,
    chipText: NEO_COLORS.white,
    iconGlyph: 'hourglass',
    pattern: 'stripes',
  },
  {
    id: 9,
    name: 'Electric Violet Pop',
    baseGradient:
      'linear-gradient(150deg, #B653EC 0%, #D99BF5 30%, #F6F3D9 68%, #EFE9C6 100%)',
    orb1: 'radial-gradient(circle, rgba(182, 83, 236, 0.45) 0%, rgba(199, 83, 225, 0.18) 52%, transparent 74%)',
    orb2: 'radial-gradient(circle, rgba(249, 255, 21, 0.40) 0%, rgba(140, 255, 61, 0.20) 54%, transparent 75%)',
    orb3: 'radial-gradient(circle, rgba(31, 193, 249, 0.36) 0%, transparent 70%)',
    accent: NEO_COLORS.lime,
    accentSoft: 'rgba(182, 83, 236, 0.24)',
    borderGlow: NEO_COLORS.lime,
    frameBg: NEO_COLORS.cream,
    inkColor: NEO_COLORS.ink,
    chipBg: NEO_COLORS.magenta,
    chipText: NEO_COLORS.white,
    iconGlyph: 'doubleChevron',
    pattern: 'diamonds',
  },
];

export function resolveBackdropPalette(
  variant?: number,
  fallbackTheme?: BackdropTheme
): BackdropPalette {
  if (typeof variant === 'number' && Number.isFinite(variant)) {
    const idx =
      ((Math.floor(variant) % BACKDROP_PALETTES.length) +
        BACKDROP_PALETTES.length) %
      BACKDROP_PALETTES.length;
    return BACKDROP_PALETTES[idx];
  }
  if (fallbackTheme === 'promo') return BACKDROP_PALETTES[7];
  if (fallbackTheme === 'editorial') return BACKDROP_PALETTES[1];
  return BACKDROP_PALETTES[0];
}

export const AnimatedBackdrop: React.FC<{
  theme?: BackdropTheme;
  variant?: number;
}> = ({ theme = 'beauty', variant }) => {
  const frame = useCurrentFrame();
  const palette = resolveBackdropPalette(variant, theme);

  // Gentle micro-float drift (~4-6 px/s) matching remotion_video_analysis.json hold spec
  const phase = palette.id * 1.1;
  const t = frame * 0.022 + phase;
  const orb1X = Math.sin(t * 0.8) * 32;
  const orb1Y = Math.cos(t * 0.65) * 28;
  const orb2X = Math.cos(t * 0.72) * 36;
  const orb2Y = Math.sin(t * 0.85) * 30;
  const orb3X = Math.sin(t * 0.55 + 1.4) * 28;
  const orb3Y = Math.cos(t * 0.6 + 0.8) * 34;

  return (
    <AbsoluteFill
      style={{
        background: palette.baseGradient,
        overflow: 'hidden',
      }}
    >
      {/* Soft edge-bleeding neon orbs (never muddy, always bright & editorial) */}
      <div
        style={{
          position: 'absolute',
          top: -120 + orb1Y,
          left: palette.id % 2 === 0 ? -150 + orb1X : undefined,
          right: palette.id % 2 === 1 ? -150 + orb1X : undefined,
          width: 720,
          height: 720,
          borderRadius: '50%',
          background: palette.orb1,
          filter: 'blur(42px)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: -110 + orb2Y,
          right: palette.id % 2 === 0 ? -140 + orb2X : undefined,
          left: palette.id % 2 === 1 ? -140 + orb2X : undefined,
          width: 760,
          height: 760,
          borderRadius: '50%',
          background: palette.orb2,
          filter: 'blur(46px)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          top: 760 + orb3Y,
          left: 260 + orb3X,
          width: 540,
          height: 540,
          borderRadius: '50%',
          background: palette.orb3,
          filter: 'blur(40px)',
        }}
      />

      {/* Editorial fine-line graphic geometry inspired by reference sets A–E */}
      {(palette.pattern === 'spiral' || palette.pattern === 'concentric') && (
        <svg
          width="1080"
          height="1920"
          style={{ position: 'absolute', inset: 0, opacity: 0.32 }}
        >
          {[220, 340, 470, 610].map((r, i) => (
            <circle
              key={i}
              cx={540 + Math.sin(t + i) * 14}
              cy={960 + Math.cos(t + i) * 14}
              r={r}
              fill="none"
              stroke={NEO_COLORS.ink}
              strokeWidth={1.8}
            />
          ))}
        </svg>
      )}

      {palette.pattern === 'wavyTop' && (
        <svg
          width="1260"
          height="110"
          viewBox="0 0 1260 110"
          style={{
            position: 'absolute',
            top: 26,
            left: -((frame * 1.1) % 120),
            opacity: 0.65,
          }}
        >
          <path
            d="M 0 55 Q 30 12, 60 55 T 120 55 T 180 55 T 240 55 T 300 55 T 360 55 T 420 55 T 480 55 T 540 55 T 600 55 T 660 55 T 720 55 T 780 55 T 840 55 T 900 55 T 960 55 T 1020 55 T 1080 55 T 1140 55 T 1200 55 T 1260 55"
            fill="none"
            stroke={NEO_COLORS.ink}
            strokeWidth="4"
            strokeLinecap="round"
          />
        </svg>
      )}

      {palette.pattern === 'dashedRule' && (
        <svg
          width="1080"
          height="1920"
          style={{ position: 'absolute', inset: 0, opacity: 0.25 }}
        >
          <line
            x1="44"
            y1="305"
            x2="1036"
            y2="305"
            stroke={NEO_COLORS.ink}
            strokeWidth="2.4"
            strokeDasharray="12 10"
          />
          <line
            x1="44"
            y1="1540"
            x2="1036"
            y2="1540"
            stroke={NEO_COLORS.ink}
            strokeWidth="2.4"
            strokeDasharray="12 10"
          />
        </svg>
      )}

      {palette.pattern === 'halos' && (
        <svg
          width="1080"
          height="1920"
          style={{ position: 'absolute', inset: 0, opacity: 0.28 }}
        >
          <circle
            cx={120 + orb1X * 0.4}
            cy={340 + orb1Y * 0.4}
            r={170}
            fill="none"
            stroke={NEO_COLORS.ink}
            strokeWidth={2}
          />
          <circle
            cx={940 + orb2X * 0.4}
            cy={1480 + orb2Y * 0.4}
            r={220}
            fill="none"
            stroke={NEO_COLORS.ink}
            strokeWidth={2}
          />
        </svg>
      )}

      {palette.pattern === 'ribbonArc' && (
        <svg
          width="1080"
          height="1920"
          style={{ position: 'absolute', inset: 0, opacity: 0.26 }}
        >
          <path
            d={`M -60 ${320 + orb1Y} Q 340 ${160 - orb1Y}, 680 ${380 + orb2Y} T 1160 ${260 - orb2Y}`}
            fill="none"
            stroke={NEO_COLORS.ink}
            strokeWidth="2.5"
          />
          <path
            d={`M -60 ${1580 - orb2Y} Q 380 ${1720 + orb1Y}, 740 ${1490 - orb1Y} T 1160 ${1640 + orb2Y}`}
            fill="none"
            stroke={NEO_COLORS.ink}
            strokeWidth="2.5"
          />
        </svg>
      )}

      {palette.pattern === 'dots' && (
        <AbsoluteFill
          style={{
            backgroundImage: `radial-gradient(rgba(14, 9, 7, 0.14) 2px, transparent 2px)`,
            backgroundSize: '42px 42px',
            backgroundPosition: `${(frame * 0.35) % 42}px ${(frame * 0.35) % 42}px`,
          }}
        />
      )}

      {palette.pattern === 'stripes' && (
        <AbsoluteFill
          style={{
            backgroundImage:
              'repeating-linear-gradient(-35deg, rgba(14, 9, 7, 0.06) 0px, rgba(14, 9, 7, 0.06) 2px, transparent 2px, transparent 40px)',
            transform: `translateY(${(frame * 0.9) % 80}px)`,
          }}
        />
      )}

      {palette.pattern === 'waves' && (
        <svg
          width="1080"
          height="1920"
          style={{ position: 'absolute', inset: 0, opacity: 0.24 }}
        >
          {[0, 1, 2].map((row) => {
            const baseY = 360 + row * 560;
            const shift = Math.sin(t * 0.8 + row) * 32;
            return (
              <path
                key={row}
                d={`M -60 ${baseY + shift} Q 270 ${baseY - 60 - shift}, 540 ${baseY + shift} T 1140 ${baseY - shift}`}
                fill="none"
                stroke={NEO_COLORS.ink}
                strokeWidth="2.2"
              />
            );
          })}
        </svg>
      )}

      {palette.pattern === 'diamonds' && (
        <svg
          width="1080"
          height="1920"
          style={{ position: 'absolute', inset: 0, opacity: 0.22 }}
        >
          {[
            { cx: 110, cy: 360, s: 72 },
            { cx: 960, cy: 620, s: 84 },
            { cx: 120, cy: 1420, s: 78 },
            { cx: 950, cy: 1580, s: 68 },
          ].map((d, i) => {
            const rot = (frame * 0.35 + i * 25) % 360;
            return (
              <rect
                key={i}
                x={d.cx - d.s / 2}
                y={d.cy - d.s / 2}
                width={d.s}
                height={d.s}
                rx={14}
                fill="none"
                stroke={NEO_COLORS.ink}
                strokeWidth={2}
                transform={`rotate(${rot} ${d.cx} ${d.cy})`}
              />
            );
          })}
        </svg>
      )}
    </AbsoluteFill>
  );
};
