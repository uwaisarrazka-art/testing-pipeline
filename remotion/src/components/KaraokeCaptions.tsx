import React, { useMemo } from 'react';
import { useCurrentFrame } from 'remotion';
import { WordTimingProp } from '../types';
import { SAFE_ZONE } from './SafeZone';
import { NEO_COLORS } from './NeoY2kAccents';

export type CaptionVariant = 'ugc' | 'promo' | 'editorial';

interface WordChunk {
  words: WordTimingProp[];
  startFrame: number;
  endFrame: number;
}

function buildWordChunks(words: WordTimingProp[], maxWords = 3, maxChars = 20): WordChunk[] {
  const chunks: WordChunk[] = [];
  let current: WordTimingProp[] = [];
  let charCount = 0;

  for (const w of words) {
    const clean = (w.text || '').trim();
    if (!clean) continue;
    const nextChars = charCount + (current.length > 0 ? 1 : 0) + clean.length;
    if (current.length >= maxWords || (current.length > 0 && nextChars > maxChars)) {
      chunks.push({
        words: current,
        startFrame: current[0].startFrame,
        endFrame: current[current.length - 1].endFrame,
      });
      current = [w];
      charCount = clean.length;
    } else {
      current.push(w);
      charCount = nextChars;
    }
  }
  if (current.length > 0) {
    chunks.push({
      words: current,
      startFrame: current[0].startFrame,
      endFrame: current[current.length - 1].endFrame,
    });
  }
  return chunks;
}

export const KaraokeCaptions: React.FC<{
  words: WordTimingProp[];
  variant: CaptionVariant;
  fontFamily: string;
  accentColor?: string;
  bottomPx?: number;
}> = ({ words, variant, fontFamily, accentColor, bottomPx = SAFE_ZONE.CAPTION_BOTTOM }) => {
  const frame = useCurrentFrame();
  const chunks = useMemo(() => buildWordChunks(words, 3, 21), [words]);

  if (!chunks.length) return null;

  const linger = 10;
  const activeChunk =
    chunks.find((c) => frame >= c.startFrame - 2 && frame <= c.endFrame + linger) || null;

  if (!activeChunk) return null;

  const containerBase: React.CSSProperties = {
    position: 'absolute',
    left: SAFE_ZONE.LEFT,
    right: SAFE_ZONE.RIGHT_LOWER,
    bottom: bottomPx,
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    pointerEvents: 'none',
    zIndex: 45,
  };

  if (variant === 'ugc') {
    const activeBg = accentColor || '#FF5C77';
    const activeIsLight =
      activeBg.toUpperCase() === '#FFE600' ||
      activeBg.toUpperCase() === '#B8FF2C' ||
      activeBg.toUpperCase() === '#F4A261';

    return (
      <div style={containerBase}>
        <div
          style={{
            backgroundColor: 'rgba(255, 249, 242, 0.96)',
            border: '2px solid rgba(255, 92, 119, 0.30)',
            borderRadius: 24,
            padding: '11px 22px',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            alignItems: 'center',
            gap: '5px 10px',
            boxShadow: '0 14px 32px rgba(42, 30, 27, 0.18)',
          }}
        >
          {activeChunk.words.map((w, idx) => {
            const isActive = frame >= w.startFrame && frame <= w.endFrame + 2;
            return (
              <span
                key={`${w.startFrame}-${idx}`}
                style={{
                  fontFamily,
                  fontSize: 44,
                  fontWeight: 800,
                  lineHeight: 1.12,
                  letterSpacing: '-0.015em',
                  color: isActive
                    ? activeIsLight
                      ? '#2A1E1B'
                      : '#FFFFFF'
                    : '#2A1E1B',
                  backgroundColor: isActive ? activeBg : 'transparent',
                  padding: isActive ? '2px 13px' : '2px 3px',
                  borderRadius: 999,
                  transform: isActive ? 'scale(1.05)' : 'scale(1)',
                  display: 'inline-block',
                }}
              >
                {w.text}
              </span>
            );
          })}
        </div>
      </div>
    );
  }

  if (variant === 'promo') {
    const highlightBg = accentColor || '#FFE600';
    const isBright =
      highlightBg.toUpperCase() === '#FFE600' ||
      highlightBg.toUpperCase() === '#B8FF2C';
    return (
      <div style={containerBase}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            alignItems: 'center',
            gap: '5px 10px',
            padding: '11px 22px',
            borderRadius: 8,
            backgroundColor: '#0E0E12',
            border: `4px solid ${highlightBg}`,
            boxShadow: '7px 7px 0 #FF3B30',
          }}
        >
          {activeChunk.words.map((w, idx) => {
            const isActive = frame >= w.startFrame && frame <= w.endFrame + 2;
            return (
              <span
                key={`${w.startFrame}-${idx}`}
                style={{
                  fontFamily,
                  fontSize: 46,
                  fontWeight: 900,
                  textTransform: 'uppercase',
                  letterSpacing: '-0.01em',
                  lineHeight: 1.08,
                  color: isActive ? (isBright ? '#0E0E12' : '#FFFFFF') : '#FFFFFF',
                  backgroundColor: isActive ? highlightBg : 'transparent',
                  padding: isActive ? '2px 12px' : '2px 3px',
                  borderRadius: 4,
                  transform: isActive ? 'scale(1.05)' : 'scale(1)',
                  display: 'inline-block',
                }}
              >
                {w.text}
              </span>
            );
          })}
        </div>
      </div>
    );
  }

  // editorial variant — crisp architectural magazine card with navy border & emerald/teal highlight
  const edHighlight = accentColor || '#00A878';
  return (
    <div style={containerBase}>
      <div
        style={{
          backgroundColor: '#FFFFFF',
          border: '2.5px solid #0F1D3A',
          borderRadius: 12,
          padding: '11px 22px',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          alignItems: 'center',
          gap: '5px 10px',
          boxShadow: `6px 6px 0 ${edHighlight}`,
        }}
      >
        {activeChunk.words.map((w, idx) => {
          const isActive = frame >= w.startFrame && frame <= w.endFrame + 2;
          return (
            <span
              key={`${w.startFrame}-${idx}`}
              style={{
                fontFamily,
                fontSize: 43,
                fontWeight: 700,
                lineHeight: 1.12,
                letterSpacing: '-0.02em',
                color: isActive ? '#FFFFFF' : '#0F1D3A',
                backgroundColor: isActive ? edHighlight : 'transparent',
                padding: isActive ? '2px 12px' : '2px 3px',
                borderRadius: 8,
                display: 'inline-block',
              }}
            >
              {w.text}
            </span>
          );
        })}
      </div>
    </div>
  );
};
