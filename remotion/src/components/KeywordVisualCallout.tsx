import React, { useMemo } from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import {
  Award,
  Briefcase,
  Droplets,
  Flame,
  Leaf,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Star,
  Tag,
} from 'lucide-react';
import { WordTimingProp } from '../types';
import { CalloutEvent, extractKeywordCallouts } from './keywordMatcher';

export type CalloutTheme = 'beauty' | 'promo' | 'editorial';

const BottleFillIllustration: React.FC<{
  fillPercent: number;
  localFrame: number;
  accentColor: string;
}> = ({ fillPercent, localFrame, accentColor }) => {
  const animFill = interpolate(localFrame, [2, 18], [10, fillPercent], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const bodyTop = 18;
  const bodyHeight = 42;
  const fillH = (bodyHeight * animFill) / 100;
  const fillY = bodyTop + bodyHeight - fillH;
  const waveShift = Math.sin(localFrame * 0.35) * 2.5;

  return (
    <svg width="56" height="68" viewBox="0 0 56 68" fill="none">
      {/* Cap */}
      <rect x="20" y="3" width="16" height="8" rx="3" fill={accentColor} />
      {/* Neck */}
      <rect x="22" y="11" width="12" height="6" rx="2" fill="rgba(255,255,255,0.85)" />
      {/* Bottle outline */}
      <rect
        x="11"
        y={bodyTop}
        width="34"
        height={bodyHeight}
        rx="10"
        fill="rgba(255,255,255,0.12)"
        stroke="rgba(255,255,255,0.85)"
        strokeWidth="2.5"
      />
      {/* Clip liquid inside bottle */}
      <clipPath id="bottle-clip">
        <rect x="13" y={bodyTop + 2} width="30" height={bodyHeight - 4} rx="8" />
      </clipPath>
      <g clipPath="url(#bottle-clip)">
        <path
          d={`M 10 ${fillY} Q 20 ${fillY + waveShift} 28 ${fillY} T 46 ${fillY} L 46 66 L 10 66 Z`}
          fill={accentColor}
          opacity={0.92}
        />
      </g>
      {/* Measurement ticks */}
      <line x1="16" y1="28" x2="22" y2="28" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity={0.75} />
      <line x1="16" y1="38" x2="24" y2="38" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity={0.75} />
      <line x1="16" y1="48" x2="22" y2="48" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity={0.75} />
    </svg>
  );
};

const CalloutIcon: React.FC<{
  event: CalloutEvent;
  localFrame: number;
  accentColor: string;
}> = ({ event, localFrame, accentColor }) => {
  const pulse = 1 + Math.sin(localFrame * 0.35) * 0.08;

  if (event.category === 'capacity') {
    return (
      <BottleFillIllustration
        fillPercent={event.fillPercent || 65}
        localFrame={localFrame}
        accentColor={accentColor}
      />
    );
  }

  const iconProps = { size: 36, strokeWidth: 2.5, color: '#FFFFFF' };
  const iconEl = (() => {
    switch (event.category) {
      case 'safety':
        return <ShieldCheck {...iconProps} />;
      case 'leakproof':
        return <Droplets {...iconProps} />;
      case 'strainer':
        return <Leaf {...iconProps} />;
      case 'portable':
        return <Briefcase {...iconProps} />;
      case 'rating':
        return <Star {...iconProps} fill="#FFD600" color="#FFD600" />;
      case 'sold':
        return <Award {...iconProps} />;
      case 'lifestyle':
        return <Flame {...iconProps} />;
      case 'aesthetic':
        return <Sparkles {...iconProps} />;
      case 'promo':
        return <Tag {...iconProps} />;
      case 'cart':
        return <ShoppingCart {...iconProps} />;
      default:
        return <Sparkles {...iconProps} />;
    }
  })();

  return (
    <div
      style={{
        width: 62,
        height: 62,
        borderRadius: 18,
        background: `linear-gradient(135deg, ${accentColor} 0%, rgba(255,255,255,0.18) 160%)`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        transform: `scale(${pulse})`,
        boxShadow: `0 8px 22px ${accentColor}66`,
        flexShrink: 0,
      }}
    >
      {iconEl}
    </div>
  );
};

export const KeywordVisualCallout: React.FC<{
  words: WordTimingProp[];
  theme: CalloutTheme;
  fontFamily: string;
  topPx?: number;
}> = ({ words, theme, fontFamily, topPx = 760 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const events = useMemo(() => extractKeywordCallouts(words), [words]);
  const active = events.find((e) => frame >= e.startFrame && frame <= e.endFrame);
  if (!active) return null;

  const localFrame = frame - active.startFrame;
  const totalDur = active.endFrame - active.startFrame;

  const enter = spring({
    frame: localFrame,
    fps,
    config: { damping: 12, stiffness: 220, mass: 0.7 },
  });
  const exit = interpolate(localFrame, [totalDur - 10, totalDur], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const scale = interpolate(enter, [0, 1], [0.55, 1]) * interpolate(exit, [0, 1], [0.75, 1]);
  const slideX =
    active.side === 'right'
      ? interpolate(enter, [0, 1], [90, 0])
      : interpolate(enter, [0, 1], [-90, 0]);
  const floatY = Math.sin(localFrame * 0.2) * 4;
  const opacity = Math.min(1, localFrame / 4) * exit;

  const themePalette = {
    beauty: {
      bg: 'rgba(34, 24, 22, 0.92)',
      border: '2px solid rgba(253, 186, 116, 0.85)',
      accent: '#E07A5F',
      headline: '#FFF7ED',
      sub: '#FDBA74',
    },
    promo: {
      bg: 'rgba(17, 17, 17, 0.95)',
      border: '2.5px solid #FFD600',
      accent: '#EE4D2D',
      headline: '#FFD600',
      sub: '#FFFFFF',
    },
    editorial: {
      bg: 'rgba(11, 18, 32, 0.94)',
      border: '2px solid rgba(56, 189, 248, 0.85)',
      accent: '#0EA5E9',
      headline: '#F8FAFC',
      sub: '#38BDF8',
    },
  }[theme];

  return (
    <div
      style={{
        position: 'absolute',
        top: topPx,
        left: active.side === 'left' ? 54 : undefined,
        right: active.side === 'right' ? 152 : undefined,
        zIndex: 45,
        opacity,
        transform: `translate(${slideX}px, ${floatY}px) scale(${scale})`,
        transformOrigin: active.side === 'right' ? 'right center' : 'left center',
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 16,
          padding: '14px 22px 14px 16px',
          borderRadius: 24,
          backgroundColor: themePalette.bg,
          border: themePalette.border,
          backdropFilter: 'blur(12px)',
          boxShadow: '0 18px 44px rgba(0, 0, 0, 0.55)',
          maxWidth: 440,
        }}
      >
        <CalloutIcon
          event={active}
          localFrame={localFrame}
          accentColor={themePalette.accent}
        />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <div
            style={{
              fontFamily,
              fontSize: 34,
              fontWeight: 900,
              color: themePalette.headline,
              lineHeight: 1.08,
              letterSpacing: '0.02em',
              whiteSpace: 'nowrap',
            }}
          >
            {active.headline}
          </div>
          <div
            style={{
              fontFamily,
              fontSize: 17,
              fontWeight: 700,
              color: themePalette.sub,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              whiteSpace: 'nowrap',
            }}
          >
            {active.sublabel}
          </div>
        </div>
      </div>
    </div>
  );
};
