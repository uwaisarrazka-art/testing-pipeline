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

const CalloutIcon: React.FC<{
  event: CalloutEvent;
  localFrame: number;
  accentColor: string;
}> = ({ event, localFrame, accentColor }) => {
  const pulse = 1 + Math.sin(localFrame * 0.35) * 0.08;
  const iconProps = { size: 38, strokeWidth: 2.5, color: '#FFFFFF' };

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
        width: 66,
        height: 66,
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
  accentOverride?: string;
  topPx?: number;
}> = ({ words, theme, fontFamily, accentOverride, topPx = 1230 }) => {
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
    config: { damping: 13, stiffness: 210, mass: 0.7 },
  });
  const exit = interpolate(localFrame, [totalDur - 10, totalDur], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const scale = interpolate(enter, [0, 1], [0.6, 1]) * interpolate(exit, [0, 1], [0.8, 1]);
  const slideX = interpolate(enter, [0, 1], [-85, 0]);
  const floatY = Math.sin(localFrame * 0.2) * 3.5;
  const opacity = Math.min(1, localFrame / 4) * exit;

  const basePalette = {
    beauty: {
      bg: 'rgba(20, 14, 18, 0.92)',
      border: `2.5px solid ${accentOverride || '#F472B6'}`,
      accent: accentOverride || '#E07A5F',
      headline: '#FFFFFF',
      sub: accentOverride || '#FDBA74',
    },
    promo: {
      bg: 'rgba(14, 14, 16, 0.95)',
      border: '3px solid #FFD600',
      accent: '#EE4D2D',
      headline: '#FFD600',
      sub: '#FFFFFF',
    },
    editorial: {
      bg: 'rgba(10, 16, 30, 0.94)',
      border: `2.5px solid ${accentOverride || '#38BDF8'}`,
      accent: accentOverride || '#0EA5E9',
      headline: '#F8FAFC',
      sub: accentOverride || '#38BDF8',
    },
  }[theme];

  return (
    <div
      style={{
        position: 'absolute',
        top: topPx,
        left: 44,
        zIndex: 42,
        opacity,
        transform: `translate(${slideX}px, ${floatY}px) scale(${scale})`,
        transformOrigin: 'left center',
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 16,
          padding: '14px 24px 14px 16px',
          borderRadius: 24,
          backgroundColor: basePalette.bg,
          border: basePalette.border,
          backdropFilter: 'blur(12px)',
          boxShadow: '0 18px 44px rgba(0, 0, 0, 0.58)',
          maxWidth: 520,
        }}
      >
        <CalloutIcon
          event={active}
          localFrame={localFrame}
          accentColor={basePalette.accent}
        />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <div
            style={{
              fontFamily,
              fontSize: 38,
              fontWeight: 900,
              color: basePalette.headline,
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
              fontSize: 21,
              fontWeight: 800,
              color: basePalette.sub,
              letterSpacing: '0.05em',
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
