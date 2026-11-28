import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';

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
  pattern: 'rings' | 'bokeh' | 'stripes' | 'dots' | 'waves' | 'diamonds' | 'grid' | 'sparkles' | 'ribbons' | 'halos';
}

export const BACKDROP_PALETTES: BackdropPalette[] = [
  {
    id: 0,
    name: 'Rose Velvet Silk',
    baseGradient: 'linear-gradient(155deg, #2D1422 0%, #4A1C33 40%, #24101B 78%, #140910 100%)',
    orb1: 'radial-gradient(circle, rgba(244, 114, 182, 0.36) 0%, rgba(219, 39, 119, 0.14) 48%, transparent 72%)',
    orb2: 'radial-gradient(circle, rgba(251, 191, 146, 0.30) 0%, rgba(244, 114, 182, 0.10) 50%, transparent 74%)',
    orb3: 'radial-gradient(circle, rgba(255, 228, 240, 0.20) 0%, transparent 70%)',
    accent: '#F472B6',
    accentSoft: 'rgba(244, 114, 182, 0.25)',
    borderGlow: 'rgba(249, 168, 212, 0.72)',
    frameBg: 'linear-gradient(145deg, rgba(255, 245, 250, 0.96) 0%, rgba(253, 231, 243, 0.92) 100%)',
    pattern: 'rings',
  },
  {
    id: 1,
    name: 'Champagne Pearl Glow',
    baseGradient: 'linear-gradient(160deg, #2A1F1A 0%, #432C22 42%, #211714 78%, #140E0C 100%)',
    orb1: 'radial-gradient(circle, rgba(253, 186, 116, 0.38) 0%, rgba(217, 119, 87, 0.14) 48%, transparent 72%)',
    orb2: 'radial-gradient(circle, rgba(254, 215, 170, 0.30) 0%, rgba(180, 83, 9, 0.12) 50%, transparent 74%)',
    orb3: 'radial-gradient(circle, rgba(255, 247, 237, 0.22) 0%, transparent 70%)',
    accent: '#FDBA74',
    accentSoft: 'rgba(253, 186, 116, 0.25)',
    borderGlow: 'rgba(253, 186, 116, 0.75)',
    frameBg: 'linear-gradient(145deg, rgba(255, 251, 245, 0.96) 0%, rgba(254, 240, 226, 0.92) 100%)',
    pattern: 'bokeh',
  },
  {
    id: 2,
    name: 'Berry Sunset Mesh',
    baseGradient: 'linear-gradient(150deg, #290F2E 0%, #581C4F 38%, #3B122C 74%, #19091A 100%)',
    orb1: 'radial-gradient(circle, rgba(251, 113, 133, 0.40) 0%, rgba(225, 29, 72, 0.15) 48%, transparent 72%)',
    orb2: 'radial-gradient(circle, rgba(253, 164, 175, 0.32) 0%, rgba(192, 38, 211, 0.14) 50%, transparent 74%)',
    orb3: 'radial-gradient(circle, rgba(254, 205, 211, 0.20) 0%, transparent 70%)',
    accent: '#FB7185',
    accentSoft: 'rgba(251, 113, 133, 0.26)',
    borderGlow: 'rgba(253, 164, 175, 0.75)',
    frameBg: 'linear-gradient(145deg, rgba(45, 16, 36, 0.95) 0%, rgba(24, 10, 24, 0.98) 100%)',
    pattern: 'ribbons',
  },
  {
    id: 3,
    name: 'Midnight Sapphire Studio',
    baseGradient: 'linear-gradient(160deg, #070D19 0%, #0F2142 46%, #0B152C 80%, #060A14 100%)',
    orb1: 'radial-gradient(circle, rgba(56, 189, 248, 0.34) 0%, rgba(14, 165, 233, 0.12) 50%, transparent 72%)',
    orb2: 'radial-gradient(circle, rgba(129, 140, 248, 0.30) 0%, rgba(56, 189, 248, 0.08) 52%, transparent 74%)',
    orb3: 'radial-gradient(circle, rgba(186, 230, 253, 0.18) 0%, transparent 70%)',
    accent: '#38BDF8',
    accentSoft: 'rgba(56, 189, 248, 0.24)',
    borderGlow: 'rgba(56, 189, 248, 0.72)',
    frameBg: 'linear-gradient(145deg, rgba(22, 35, 60, 0.95) 0%, rgba(11, 18, 32, 0.97) 100%)',
    pattern: 'dots',
  },
  {
    id: 4,
    name: 'Coral Flash Kinetic',
    baseGradient: 'linear-gradient(160deg, #1B0B08 0%, #38140C 44%, #1A0B12 80%, #0D090C 100%)',
    orb1: 'radial-gradient(circle, rgba(238, 77, 45, 0.42) 0%, rgba(238, 77, 45, 0.14) 48%, transparent 72%)',
    orb2: 'radial-gradient(circle, rgba(255, 214, 0, 0.28) 0%, rgba(238, 77, 45, 0.10) 50%, transparent 74%)',
    orb3: 'radial-gradient(circle, rgba(255, 237, 213, 0.18) 0%, transparent 70%)',
    accent: '#FFD600',
    accentSoft: 'rgba(255, 214, 0, 0.22)',
    borderGlow: 'rgba(255, 214, 0, 0.78)',
    frameBg: 'linear-gradient(145deg, rgba(32, 18, 16, 0.96) 0%, rgba(16, 12, 12, 0.98) 100%)',
    pattern: 'stripes',
  },
  {
    id: 5,
    name: 'Emerald Botanical Mist',
    baseGradient: 'linear-gradient(155deg, #071D1B 0%, #0F3834 45%, #092422 80%, #051211 100%)',
    orb1: 'radial-gradient(circle, rgba(52, 211, 153, 0.34) 0%, rgba(16, 185, 129, 0.12) 48%, transparent 72%)',
    orb2: 'radial-gradient(circle, rgba(250, 204, 21, 0.22) 0%, rgba(45, 212, 191, 0.10) 50%, transparent 74%)',
    orb3: 'radial-gradient(circle, rgba(209, 250, 229, 0.18) 0%, transparent 70%)',
    accent: '#34D399',
    accentSoft: 'rgba(52, 211, 153, 0.24)',
    borderGlow: 'rgba(110, 231, 183, 0.72)',
    frameBg: 'linear-gradient(145deg, rgba(14, 42, 38, 0.95) 0%, rgba(7, 22, 20, 0.97) 100%)',
    pattern: 'waves',
  },
  {
    id: 6,
    name: 'Lavender Dream Prism',
    baseGradient: 'linear-gradient(155deg, #1A1033 0%, #2E1B5B 44%, #1E113A 78%, #100920 100%)',
    orb1: 'radial-gradient(circle, rgba(192, 132, 252, 0.38) 0%, rgba(147, 51, 234, 0.14) 48%, transparent 72%)',
    orb2: 'radial-gradient(circle, rgba(244, 114, 182, 0.28) 0%, rgba(168, 85, 247, 0.10) 50%, transparent 74%)',
    orb3: 'radial-gradient(circle, rgba(243, 232, 255, 0.20) 0%, transparent 70%)',
    accent: '#C084FC',
    accentSoft: 'rgba(192, 132, 252, 0.25)',
    borderGlow: 'rgba(216, 180, 254, 0.75)',
    frameBg: 'linear-gradient(145deg, rgba(34, 21, 64, 0.95) 0%, rgba(17, 10, 34, 0.97) 100%)',
    pattern: 'diamonds',
  },
  {
    id: 7,
    name: 'Sunset Terracotta Warmth',
    baseGradient: 'linear-gradient(160deg, #2B130B 0%, #522312 42%, #2F150F 78%, #180A07 100%)',
    orb1: 'radial-gradient(circle, rgba(251, 146, 60, 0.38) 0%, rgba(234, 88, 12, 0.14) 48%, transparent 72%)',
    orb2: 'radial-gradient(circle, rgba(253, 186, 116, 0.30) 0%, rgba(244, 63, 94, 0.10) 50%, transparent 74%)',
    orb3: 'radial-gradient(circle, rgba(255, 237, 213, 0.20) 0%, transparent 70%)',
    accent: '#FB923C',
    accentSoft: 'rgba(251, 146, 60, 0.26)',
    borderGlow: 'rgba(253, 186, 116, 0.75)',
    frameBg: 'linear-gradient(145deg, rgba(255, 248, 240, 0.96) 0%, rgba(254, 232, 214, 0.92) 100%)',
    pattern: 'sparkles',
  },
  {
    id: 8,
    name: 'Mocha Gold Editorial',
    baseGradient: 'linear-gradient(155deg, #1B1510 0%, #36281A 45%, #201811 80%, #110D09 100%)',
    orb1: 'radial-gradient(circle, rgba(245, 198, 92, 0.34) 0%, rgba(202, 138, 4, 0.13) 48%, transparent 72%)',
    orb2: 'radial-gradient(circle, rgba(254, 240, 138, 0.24) 0%, rgba(161, 98, 7, 0.10) 50%, transparent 74%)',
    orb3: 'radial-gradient(circle, rgba(255, 251, 235, 0.18) 0%, transparent 70%)',
    accent: '#FACC15',
    accentSoft: 'rgba(250, 204, 21, 0.22)',
    borderGlow: 'rgba(253, 224, 71, 0.72)',
    frameBg: 'linear-gradient(145deg, rgba(36, 28, 20, 0.96) 0%, rgba(18, 14, 10, 0.98) 100%)',
    pattern: 'grid',
  },
  {
    id: 9,
    name: 'Cherry Blossom Neon',
    baseGradient: 'linear-gradient(160deg, #1E0A1B 0%, #441236 42%, #240B24 78%, #100511 100%)',
    orb1: 'radial-gradient(circle, rgba(255, 92, 168, 0.40) 0%, rgba(236, 72, 153, 0.15) 48%, transparent 72%)',
    orb2: 'radial-gradient(circle, rgba(255, 180, 218, 0.30) 0%, rgba(244, 63, 94, 0.12) 50%, transparent 74%)',
    orb3: 'radial-gradient(circle, rgba(255, 240, 248, 0.22) 0%, transparent 70%)',
    accent: '#FF5CA8',
    accentSoft: 'rgba(255, 92, 168, 0.26)',
    borderGlow: 'rgba(255, 166, 212, 0.78)',
    frameBg: 'linear-gradient(145deg, rgba(40, 14, 34, 0.95) 0%, rgba(20, 7, 18, 0.98) 100%)',
    pattern: 'halos',
  },
];

export function resolveBackdropPalette(variant?: number, fallbackTheme?: BackdropTheme): BackdropPalette {
  if (typeof variant === 'number' && Number.isFinite(variant)) {
    const idx = ((Math.floor(variant) % BACKDROP_PALETTES.length) + BACKDROP_PALETTES.length) % BACKDROP_PALETTES.length;
    return BACKDROP_PALETTES[idx];
  }
  if (fallbackTheme === 'promo') return BACKDROP_PALETTES[4];
  if (fallbackTheme === 'editorial') return BACKDROP_PALETTES[3];
  return BACKDROP_PALETTES[0];
}

export const AnimatedBackdrop: React.FC<{
  theme?: BackdropTheme;
  variant?: number;
}> = ({ theme = 'beauty', variant }) => {
  const frame = useCurrentFrame();
  const palette = resolveBackdropPalette(variant, theme);

  const phaseOffset = palette.id * 0.95;
  const t = frame * 0.024 + phaseOffset;

  const orb1X = Math.sin(t * 0.85) * 95;
  const orb1Y = Math.cos(t * 0.65) * 75;
  const orb2X = Math.cos(t * 0.72) * 110;
  const orb2Y = Math.sin(t * 0.88) * 90;
  const orb3X = Math.sin(t * 0.55 + 1.4) * 80;
  const orb3Y = Math.cos(t * 0.6 + 0.8) * 100;
  const shimmerX = ((frame * 6 + palette.id * 210) % 2400) - 650;

  return (
    <AbsoluteFill
      style={{
        background: palette.baseGradient,
        overflow: 'hidden',
      }}
    >
      {/* Ambient floating light orbs */}
      <div
        style={{
          position: 'absolute',
          top: 70 + orb1Y,
          left: palette.id % 2 === 0 ? -130 + orb1X : undefined,
          right: palette.id % 2 === 1 ? -130 + orb1X : undefined,
          width: 720,
          height: 720,
          borderRadius: '50%',
          background: palette.orb1,
          filter: 'blur(38px)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: 200 + orb2Y,
          right: palette.id % 2 === 0 ? -140 + orb2X : undefined,
          left: palette.id % 2 === 1 ? -140 + orb2X : undefined,
          width: 740,
          height: 740,
          borderRadius: '50%',
          background: palette.orb2,
          filter: 'blur(42px)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          top: 780 + orb3Y,
          left: 250 + orb3X,
          width: 520,
          height: 520,
          borderRadius: '50%',
          background: palette.orb3,
          filter: 'blur(32px)',
        }}
      />

      {/* Pattern layer unique to each of the 10 variants */}
      {palette.pattern === 'stripes' && (
        <AbsoluteFill
          style={{
            backgroundImage: `repeating-linear-gradient(-35deg, ${palette.accentSoft} 0px, ${palette.accentSoft} 2px, transparent 2px, transparent 36px)`,
            transform: `translateY(${(frame * 1.3) % 72}px)`,
            opacity: 0.45,
          }}
        />
      )}

      {palette.pattern === 'dots' && (
        <AbsoluteFill
          style={{
            backgroundImage: `radial-gradient(${palette.accent}44 2px, transparent 2px)`,
            backgroundSize: '42px 42px',
            backgroundPosition: `${(frame * 0.45) % 42}px ${(frame * 0.45) % 42}px`,
            opacity: 0.55,
          }}
        />
      )}

      {palette.pattern === 'grid' && (
        <AbsoluteFill
          style={{
            backgroundImage: `linear-gradient(${palette.accent}1E 1px, transparent 1px), linear-gradient(90deg, ${palette.accent}1E 1px, transparent 1px)`,
            backgroundSize: '64px 64px',
            backgroundPosition: `${(frame * 0.35) % 64}px ${(frame * 0.35) % 64}px`,
            opacity: 0.6,
          }}
        />
      )}

      {(palette.pattern === 'rings' || palette.pattern === 'halos') && (
        <svg width="1080" height="1920" style={{ position: 'absolute', inset: 0, opacity: 0.24 }}>
          <circle cx={140 + orb3X * 0.45} cy={310 + orb1Y * 0.4} r={145} fill="none" stroke={palette.accent} strokeWidth={2} />
          <circle cx={930 + orb2X * 0.35} cy={1480 + orb2Y * 0.35} r={195} fill="none" stroke={palette.accent} strokeWidth={2} />
          <circle cx={920 - orb1X * 0.25} cy={420 + orb3Y * 0.3} r={95} fill="none" stroke="#FFFFFF" strokeWidth={1.5} opacity={0.5} />
          {palette.pattern === 'halos' && (
            <circle cx={150 + orb2X * 0.3} cy={1380 - orb1Y * 0.3} r={120} fill="none" stroke="#FFFFFF" strokeWidth={1.5} opacity={0.45} />
          )}
        </svg>
      )}

      {(palette.pattern === 'bokeh' || palette.pattern === 'sparkles') && (
        <svg width="1080" height="1920" style={{ position: 'absolute', inset: 0, opacity: 0.32 }}>
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
            const bx = ((i * 157 + 90) % 980) + Math.sin(t + i) * 28;
            const by = ((i * 251 + 140 - frame * (0.7 + (i % 3) * 0.35)) % 1920 + 1920) % 1920;
            const r = palette.pattern === 'bokeh' ? 18 + (i % 4) * 14 : 5 + (i % 3) * 4;
            return (
              <circle
                key={i}
                cx={bx}
                cy={by}
                r={r}
                fill={i % 2 === 0 ? palette.accent : '#FFFFFF'}
                opacity={0.35 + (i % 3) * 0.18}
              />
            );
          })}
        </svg>
      )}

      {(palette.pattern === 'waves' || palette.pattern === 'ribbons') && (
        <svg width="1080" height="1920" style={{ position: 'absolute', inset: 0, opacity: 0.26 }}>
          {[0, 1, 2, 3].map((row) => {
            const baseY = 260 + row * 440;
            const shift = Math.sin(t * 0.9 + row * 1.1) * 55;
            return (
              <path
                key={row}
                d={`M -60 ${baseY + shift} Q 270 ${baseY - 90 - shift}, 540 ${baseY + shift} T 1140 ${baseY - shift}`}
                fill="none"
                stroke={row % 2 === 0 ? palette.accent : '#FFFFFF'}
                strokeWidth={palette.pattern === 'ribbons' ? 4 : 2.2}
                opacity={0.6}
              />
            );
          })}
        </svg>
      )}

      {palette.pattern === 'diamonds' && (
        <svg width="1080" height="1920" style={{ position: 'absolute', inset: 0, opacity: 0.24 }}>
          {[
            { cx: 110, cy: 360, s: 75 },
            { cx: 960, cy: 620, s: 90 },
            { cx: 120, cy: 1380, s: 85 },
            { cx: 940, cy: 1560, s: 70 },
          ].map((d, i) => {
            const rot = (frame * 0.4 + i * 25) % 360;
            return (
              <rect
                key={i}
                x={d.cx - d.s / 2}
                y={d.cy - d.s / 2}
                width={d.s}
                height={d.s}
                rx={14}
                fill="none"
                stroke={i % 2 === 0 ? palette.accent : '#FFFFFF'}
                strokeWidth={2}
                transform={`rotate(${rot} ${d.cx} ${d.cy})`}
              />
            );
          })}
        </svg>
      )}

      {/* Subtle diagonal sheen sweep */}
      <div
        style={{
          position: 'absolute',
          top: -220,
          left: shimmerX,
          width: 320,
          height: 2450,
          transform: 'rotate(22deg)',
          background:
            'linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.08) 50%, transparent 100%)',
        }}
      />
    </AbsoluteFill>
  );
};
