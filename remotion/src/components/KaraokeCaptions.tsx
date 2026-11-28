import React, { useMemo } from 'react';
import { useCurrentFrame } from 'remotion';
import { WordTimingProp } from '../types';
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
}> = ({ words, variant, fontFamily, accentColor, bottomPx = 310 }) => {
  const frame = useCurrentFrame();
  const chunks = useMemo(() => buildWordChunks(words, 3, 21), [words]);

  if (!chunks.length) return null;

  const linger = 10;
  const activeChunk =
    chunks.find((c) => frame >= c.startFrame - 2 && frame <= c.endFrame + linger) || null;

  if (!activeChunk) return null;

  const containerBase: React.CSSProperties = {
    position: 'absolute',
    left: 38,
    right: 118,
    bottom: bottomPx,
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    pointerEvents: 'none',
    zIndex: 45,
  };

  if (variant === 'ugc') {
    const activeBg = accentColor || NEO_COLORS.magenta;
    const activeIsLight =
      activeBg.toUpperCase() === NEO_COLORS.lime ||
      activeBg.toUpperCase() === NEO_COLORS.limeLight ||
      activeBg.toUpperCase() === NEO_COLORS.yellowCard ||
      activeBg.toUpperCase() === NEO_COLORS.ribbonYellow;

    return (
      <div style={containerBase}>
        <div
          style={{
            backgroundColor: NEO_COLORS.cream,
            border: `3.5px solid ${NEO_COLORS.ink}`,
            borderRadius: 20,
            padding: '14px 26px',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            alignItems: 'center',
            gap: '6px 12px',
            boxShadow: `7px 7px 0 ${NEO_COLORS.ink}`,
          }}
        >
          {activeChunk.words.map((w, idx) => {
            const isActive = frame >= w.startFrame && frame <= w.endFrame + 2;
            return (
              <span
                key={`${w.startFrame}-${idx}`}
                style={{
                  fontFamily,
                  fontSize: 52,
                  fontWeight: 900,
                  lineHeight: 1.12,
                  letterSpacing: '-0.015em',
                  color: isActive
                    ? activeIsLight
                      ? NEO_COLORS.ink
                      : NEO_COLORS.white
                    : NEO_COLORS.ink,
                  backgroundColor: isActive ? activeBg : 'transparent',
                  padding: isActive ? '2px 14px' : '2px 3px',
                  borderRadius: 10,
                  transform: isActive ? 'scale(1.06)' : 'scale(1)',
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
    return (
      <div style={containerBase}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            alignItems: 'center',
            gap: '6px 12px',
            padding: '14px 26px',
            borderRadius: 16,
            backgroundColor: NEO_COLORS.ink,
            border: `3.5px solid ${NEO_COLORS.cream}`,
            boxShadow: `8px 8px 0 ${NEO_COLORS.magenta}`,
          }}
        >
          {activeChunk.words.map((w, idx) => {
            const isActive = frame >= w.startFrame && frame <= w.endFrame + 2;
            return (
              <span
                key={`${w.startFrame}-${idx}`}
                style={{
                  fontFamily,
                  fontSize: 54,
                  fontWeight: 900,
                  textTransform: 'uppercase',
                  letterSpacing: '-0.01em',
                  lineHeight: 1.1,
                  color: isActive ? NEO_COLORS.ink : NEO_COLORS.white,
                  backgroundColor: isActive ? NEO_COLORS.lime : 'transparent',
                  padding: isActive ? '3px 14px' : '3px 4px',
                  borderRadius: 8,
                  transform: isActive ? 'scale(1.06)' : 'scale(1)',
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

  // editorial variant — crisp cream poster bar with acid-lime / cyan highlight
  const edHighlight = accentColor || NEO_COLORS.cyan;
  return (
    <div style={containerBase}>
      <div
        style={{
          backgroundColor: NEO_COLORS.cream,
          border: `3.5px solid ${NEO_COLORS.ink}`,
          borderRadius: 16,
          padding: '14px 26px',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          alignItems: 'center',
          gap: '6px 12px',
          boxShadow: `7px 7px 0 ${edHighlight}`,
        }}
      >
        {activeChunk.words.map((w, idx) => {
          const isActive = frame >= w.startFrame && frame <= w.endFrame + 2;
          return (
            <span
              key={`${w.startFrame}-${idx}`}
              style={{
                fontFamily,
                fontSize: 50,
                fontWeight: 900,
                lineHeight: 1.14,
                letterSpacing: '-0.015em',
                color: NEO_COLORS.ink,
                backgroundColor: isActive ? NEO_COLORS.limeLight : 'transparent',
                borderBottom: isActive
                  ? `5px solid ${NEO_COLORS.magenta}`
                  : '5px solid transparent',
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
