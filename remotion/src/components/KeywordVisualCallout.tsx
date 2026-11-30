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
import { SAFE_ZONE } from './SafeZone';
import { NEO_COLORS } from './NeoY2kAccents';

export type CalloutTheme = 'beauty' | 'promo' | 'editorial';

const CalloutIcon: React.FC<{
  event: CalloutEvent;
  localFrame: number;
  badgeBg: string;
  iconColor: string;
}> = ({ event, localFrame, badgeBg, iconColor }) => {
  const pulse = 1 + Math.sin(localFrame * 0.32) * 0.07;
  const iconProps = { size: 34, strokeWidth: 2.6, color: iconColor };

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
        return <Star {...iconProps} fill={iconColor} />;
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
        width: 58,
        height: 58,
        borderRadius: 12,
        backgroundColor: badgeBg,
        border: `2.5px solid ${NEO_COLORS.ink}`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        transform: `scale(${pulse})`,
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
  suppressAfterFrame?: number;
}> = ({
  words,
  theme,
  fontFamily,
  accentOverride,
  topPx = SAFE_ZONE.CALLOUT_TOP,
  suppressAfterFrame,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const events = useMemo(() => extractKeywordCallouts(words), [words]);
  if (typeof suppressAfterFrame === 'number' && frame >= suppressAfterFrame) {
    return null;
  }
  const active = events.find((e) => frame >= e.startFrame && frame <= e.endFrame);
  if (!active) return null;

  const localFrame = frame - active.startFrame;
  const totalDur = active.endFrame - active.startFrame;

  const enter = spring({
    frame: localFrame,
    fps,
    config: { damping: 14, stiffness: 200, mass: 0.75 },
  });
  const exit = interpolate(localFrame, [totalDur - 10, totalDur], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const scale = interpolate(enter, [0, 1], [0.7, 1]) * interpolate(exit, [0, 1], [0.85, 1]);
  const slideX = interpolate(enter, [0, 1], [-75, 0]);
  const floatY = Math.sin(localFrame * 0.18) * 3;
  const opacity = Math.min(1, localFrame / 4) * exit;

  const palette = {
    beauty: {
      chipBg: '#FFF9F2',
      headline: '#2A1E1B',
      tabBg: accentOverride || '#FF5C77',
      tabColor: '#FFFFFF',
      badgeBg: accentOverride || '#FF5C77',
      iconColor: '#FFFFFF',
      border: '2px solid rgba(255, 92, 119, 0.35)',
      radius: 22,
      tabRadius: 999,
      shadow: '0 12px 28px rgba(42, 30, 27, 0.16)',
    },
    promo: {
      chipBg: '#0E0E12',
      headline: '#FFFFFF',
      tabBg: accentOverride || '#FFE600',
      tabColor: '#0E0E12',
      badgeBg: '#FF3B30',
      iconColor: '#FFFFFF',
      border: `3.5px solid ${accentOverride || '#FFE600'}`,
      radius: 6,
      tabRadius: 4,
      shadow: '7px 7px 0 #FF3B30',
    },
    editorial: {
      chipBg: '#FFFFFF',
      headline: '#0F1D3A',
      tabBg: '#0F1D3A',
      tabColor: '#FFFFFF',
      badgeBg: accentOverride || '#00A878',
      iconColor: '#FFFFFF',
      border: '2.5px solid #0F1D3A',
      radius: 10,
      tabRadius: 6,
      shadow: `6px 6px 0 ${accentOverride || '#00A878'}`,
    },
  }[theme];

  return (
    <div
      style={{
        position: 'absolute',
        top: topPx,
        left: SAFE_ZONE.LEFT,
        zIndex: 42,
        opacity,
        transform: `translate(${slideX}px, ${floatY}px) scale(${scale})`,
        transformOrigin: 'left center',
        pointerEvents: 'none',
      }}
    >
      <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-start', gap: theme === 'beauty' ? 6 : 0 }}>
        <div
          style={{
            backgroundColor: palette.tabBg,
            color: palette.tabColor,
            fontFamily,
            fontSize: 18,
            fontWeight: 800,
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
            padding: '5px 16px',
            borderRadius: palette.tabRadius,
            lineHeight: 1.05,
          }}
        >
          {active.sublabel}
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            padding: '12px 22px 12px 14px',
            backgroundColor: palette.chipBg,
            border: palette.border,
            borderRadius: palette.radius,
            boxShadow: palette.shadow,
            maxWidth: 540,
          }}
        >
          <CalloutIcon
            event={active}
            localFrame={localFrame}
            badgeBg={palette.badgeBg}
            iconColor={palette.iconColor}
          />
          <div
            style={{
              fontFamily,
              fontSize: 35,
              fontWeight: 900,
              color: palette.headline,
              lineHeight: 1.04,
              letterSpacing: '-0.01em',
              textTransform: 'uppercase',
              whiteSpace: 'nowrap',
            }}
          >
            {active.headline}
          </div>
        </div>
      </div>
    </div>
  );
};
