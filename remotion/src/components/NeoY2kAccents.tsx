import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';

export const NEO_COLORS = {
  cream: '#F6F3D9',
  creamSoft: '#FAF8EA',
  ink: '#0E0907',
  white: '#FFFFFF',
  magenta: '#EF22C7',
  purple: '#C753E1',
  purpleDeep: '#B653EC',
  limeLight: '#B4FE7C',
  lime: '#90FC41',
  ribbonGreen: '#8CFF3D',
  ribbonYellow: '#F9FF15',
  cyan: '#1FC1F9',
  hotPink: '#F1449A',
  pinkRed: '#EC577E',
  yellowCard: '#EBDE53',
} as const;

export type NeoIconName =
  | 'sunburst'
  | 'flower'
  | 'asterisk'
  | 'hourglass'
  | 'bowtie'
  | 'infinity'
  | 'doubleChevron'
  | 'arrow';

export const NeoIconGlyph: React.FC<{
  name: NeoIconName;
  size?: number;
  color?: string;
  animate?: boolean;
  style?: React.CSSProperties;
}> = ({ name, size = 64, color = NEO_COLORS.ink, animate = true, style }) => {
  const frame = useCurrentFrame();
  const rot =
    animate && (name === 'sunburst' || name === 'flower' || name === 'asterisk')
      ? (frame * 0.55) % 360
      : 0;
  const bob =
    animate && (name === 'arrow' || name === 'doubleChevron' || name === 'hourglass')
      ? Math.sin(frame * 0.14) * 3.5
      : 0;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      style={{
        display: 'block',
        flexShrink: 0,
        transform: `translateY(${bob}px) rotate(${rot}deg)`,
        transformOrigin: 'center center',
        ...style,
      }}
    >
      {name === 'sunburst' &&
        Array.from({ length: 12 }).map((_, i) => {
          const angle = (i * 360) / 12;
          return (
            <line
              key={i}
              x1="32"
              y1="6"
              x2="32"
              y2="24"
              stroke={color}
              strokeWidth="4.4"
              strokeLinecap="round"
              transform={`rotate(${angle} 32 32)`}
            />
          );
        })}

      {name === 'flower' && (
        <g stroke={color} strokeWidth="3.2" fill="none">
          {Array.from({ length: 8 }).map((_, i) => (
            <ellipse
              key={i}
              cx="32"
              cy="17"
              rx="4.6"
              ry="13"
              transform={`rotate(${i * 45} 32 32)`}
            />
          ))}
        </g>
      )}

      {name === 'asterisk' &&
        [0, 45, 90, 135].map((deg) => (
          <line
            key={deg}
            x1="32"
            y1="8"
            x2="32"
            y2="56"
            stroke={color}
            strokeWidth="7.2"
            strokeLinecap="butt"
            transform={`rotate(${deg} 32 32)`}
          />
        ))}

      {name === 'hourglass' && (
        <g stroke={color} strokeWidth="3.6" strokeLinejoin="round" fill="none">
          <path d="M14 10 H50 C50 22 39 28 32 32 C25 28 14 22 14 10 Z" />
          <path d="M14 54 H50 C50 42 39 36 32 32 C25 36 14 42 14 54 Z" />
        </g>
      )}

      {name === 'bowtie' && (
        <g fill={color}>
          <path d="M8 14 C16 14 26 22 32 32 C26 42 16 50 8 50 Z" />
          <path d="M56 14 C48 14 38 22 32 32 C38 42 48 50 56 50 Z" />
        </g>
      )}

      {name === 'infinity' && (
        <g stroke={color} strokeWidth="4.2" fill="none">
          <circle cx="21" cy="32" r="12" />
          <circle cx="43" cy="32" r="12" />
        </g>
      )}

      {name === 'doubleChevron' && (
        <g
          stroke={color}
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        >
          <polyline points="14,14 32,32 14,50" />
          <polyline points="32,14 50,32 32,50" />
        </g>
      )}

      {name === 'arrow' && (
        <g
          stroke={color}
          strokeWidth="5.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        >
          <line x1="10" y1="32" x2="52" y2="32" />
          <polyline points="36,16 52,32 36,48" />
        </g>
      )}
    </svg>
  );
};

export type RibbonCorner =
  | 'topRight'
  | 'bottomLeft'
  | 'bottomRight'
  | 'topLeft';

export const RainbowCornerRibbon: React.FC<{
  corner: RibbonCorner;
  uid: string;
  scale?: number;
  opacity?: number;
}> = ({ corner, uid, scale = 1, opacity = 0.96 }) => {
  const frame = useCurrentFrame();
  const driftX = Math.sin(frame * 0.045 + uid.length) * 8;
  const driftY = Math.cos(frame * 0.038 + uid.length * 0.7) * 7;

  const gradId = `neo-rib-${uid}-${corner}`;

  if (corner === 'topRight') {
    return (
      <svg
        width={340 * scale}
        height={320 * scale}
        viewBox="0 0 340 320"
        fill="none"
        style={{
          position: 'absolute',
          top: -28 + driftY,
          right: -34 + driftX,
          pointerEvents: 'none',
          opacity,
          zIndex: 22,
        }}
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={NEO_COLORS.magenta} />
            <stop offset="48%" stopColor={NEO_COLORS.purpleDeep} />
            <stop offset="100%" stopColor={NEO_COLORS.cyan} />
          </linearGradient>
        </defs>
        <path
          d="M 110 -20 C 120 120, 210 210, 360 215"
          stroke={`url(#${gradId})`}
          strokeWidth="76"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (corner === 'bottomLeft') {
    return (
      <svg
        width={300 * scale}
        height={300 * scale}
        viewBox="0 0 300 300"
        fill="none"
        style={{
          position: 'absolute',
          bottom: -24 + driftY,
          left: -26 + driftX,
          pointerEvents: 'none',
          opacity,
          zIndex: 22,
        }}
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={NEO_COLORS.cyan} />
            <stop offset="48%" stopColor={NEO_COLORS.magenta} />
            <stop offset="100%" stopColor="#FF6B35" />
          </linearGradient>
        </defs>
        <path
          d="M 190 250 C 90 265, 22 195, 34 115 C 46 38, 138 24, 178 78 C 214 126, 152 198, 72 192"
          stroke={`url(#${gradId})`}
          strokeWidth="36"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (corner === 'bottomRight') {
    return (
      <svg
        width={340 * scale}
        height={320 * scale}
        viewBox="0 0 340 320"
        fill="none"
        style={{
          position: 'absolute',
          bottom: -36 + driftY,
          right: -28 + driftX,
          pointerEvents: 'none',
          opacity,
          zIndex: 22,
        }}
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={NEO_COLORS.cyan} />
            <stop offset="42%" stopColor={NEO_COLORS.ribbonGreen} />
            <stop offset="76%" stopColor={NEO_COLORS.ribbonYellow} />
            <stop offset="100%" stopColor={NEO_COLORS.hotPink} />
          </linearGradient>
        </defs>
        <path
          d="M 54 275 C 32 165, 118 96, 178 158 C 228 210, 178 272, 232 140 C 266 56, 326 88, 336 228"
          stroke={`url(#${gradId})`}
          strokeWidth="44"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  // topLeft
  return (
    <svg
      width={300 * scale}
      height={260 * scale}
      viewBox="0 0 300 260"
      fill="none"
      style={{
        position: 'absolute',
        top: -22 + driftY,
        left: -24 + driftX,
        pointerEvents: 'none',
        opacity,
        zIndex: 22,
      }}
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={NEO_COLORS.hotPink} />
          <stop offset="50%" stopColor={NEO_COLORS.ribbonYellow} />
          <stop offset="100%" stopColor={NEO_COLORS.ribbonGreen} />
        </linearGradient>
      </defs>
      <path
        d="M 28 -10 C 12 110, 96 184, 152 108 C 194 52, 212 12, 244 102 C 266 164, 286 112, 286 -8"
        stroke={`url(#${gradId})`}
        strokeWidth="36"
        strokeLinecap="round"
      />
    </svg>
  );
};

export const HolographicBlob: React.FC<{
  position: 'topRight' | 'bottomLeft' | 'bottomRight' | 'topLeft';
  variant?: 'rainbow' | 'limeCyan' | 'pinkPurple';
  size?: number;
  opacity?: number;
}> = ({ position, variant = 'rainbow', size = 280, opacity = 0.92 }) => {
  const frame = useCurrentFrame();
  const dx = Math.sin(frame * 0.04 + size) * 7;
  const dy = Math.cos(frame * 0.035 + size * 0.3) * 6;

  const bgMap = {
    rainbow: `radial-gradient(circle at 28% 28%, ${NEO_COLORS.cyan} 0%, ${NEO_COLORS.purpleDeep} 48%, ${NEO_COLORS.hotPink} 82%, #FF6B35 100%)`,
    limeCyan: `radial-gradient(circle at 30% 30%, ${NEO_COLORS.ribbonYellow} 0%, ${NEO_COLORS.ribbonGreen} 48%, ${NEO_COLORS.cyan} 100%)`,
    pinkPurple: `radial-gradient(circle at 30% 30%, ${NEO_COLORS.magenta} 0%, ${NEO_COLORS.purple} 52%, ${NEO_COLORS.cyan} 100%)`,
  };

  const posStyle: React.CSSProperties =
    position === 'topRight'
      ? { top: -size * 0.28 + dy, right: -size * 0.24 + dx }
      : position === 'bottomLeft'
      ? { bottom: -size * 0.26 + dy, left: -size * 0.24 + dx }
      : position === 'bottomRight'
      ? { bottom: -size * 0.28 + dy, right: -size * 0.22 + dx }
      : { top: -size * 0.26 + dy, left: -size * 0.24 + dx };

  return (
    <div
      style={{
        position: 'absolute',
        width: size,
        height: size * 0.92,
        borderRadius: '44% 56% 62% 38% / 46% 42% 58% 54%',
        background: bgMap[variant],
        filter: 'blur(4px)',
        opacity,
        pointerEvents: 'none',
        zIndex: 21,
        ...posStyle,
      }}
    />
  );
};

export const WavyTopRule: React.FC<{
  color?: string;
  top?: number;
  opacity?: number;
}> = ({ color = NEO_COLORS.ink, top = 28, opacity = 0.78 }) => {
  const frame = useCurrentFrame();
  const shift = (frame * 1.4) % 120;
  return (
    <svg
      width="1200"
      height="78"
      viewBox="0 0 1200 78"
      fill="none"
      style={{
        position: 'absolute',
        top,
        left: -shift,
        pointerEvents: 'none',
        opacity,
        zIndex: 12,
      }}
    >
      <path
        d="M 0 39 Q 30 6, 60 39 T 120 39 T 180 39 T 240 39 T 300 39 T 360 39 T 420 39 T 480 39 T 540 39 T 600 39 T 660 39 T 720 39 T 780 39 T 840 39 T 900 39 T 960 39 T 1020 39 T 1080 39 T 1140 39 T 1200 39"
        stroke={color}
        strokeWidth="4.2"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
};

export const StackedLabelChip: React.FC<{
  tabText: string;
  chipText: string;
  fontFamily: string;
  chipBg?: string;
  chipColor?: string;
  tabBg?: string;
  tabColor?: string;
  chipFontSize?: number;
  tabFontSize?: number;
  icon?: React.ReactNode;
  style?: React.CSSProperties;
}> = ({
  tabText,
  chipText,
  fontFamily,
  chipBg = NEO_COLORS.magenta,
  chipColor = NEO_COLORS.white,
  tabBg = NEO_COLORS.ink,
  tabColor = NEO_COLORS.white,
  chipFontSize = 36,
  tabFontSize = 21,
  icon,
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({
    frame,
    fps,
    config: { damping: 16, stiffness: 160, mass: 0.9 },
  });
  const scale = interpolate(pop, [0, 1], [0.92, 1]);

  return (
    <div
      style={{
        display: 'inline-flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        transform: `scale(${scale})`,
        transformOrigin: 'left bottom',
        ...style,
      }}
    >
      <div
        style={{
          backgroundColor: tabBg,
          color: tabColor,
          fontFamily,
          fontSize: tabFontSize,
          fontWeight: 800,
          letterSpacing: '0.08em',
          textTransform: 'uppercase',
          padding: '6px 18px',
          lineHeight: 1.05,
        }}
      >
        {tabText}
      </div>
      <div
        style={{
          backgroundColor: chipBg,
          color: chipColor,
          fontFamily,
          fontSize: chipFontSize,
          fontWeight: 900,
          letterSpacing: '-0.01em',
          textTransform: 'uppercase',
          padding: '13px 26px',
          lineHeight: 1.04,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 12,
          boxShadow: '6px 6px 0 rgba(14, 9, 7, 0.22)',
        }}
      >
        {icon}
        <span>{chipText}</span>
      </div>
    </div>
  );
};
