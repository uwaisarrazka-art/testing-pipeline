import React, { useMemo } from 'react';
import { useCurrentFrame } from 'remotion';
import { WordTimingProp } from '../types';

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
}> = ({ words, variant, fontFamily, accentColor, bottomPx = 315 }) => {
  const frame = useCurrentFrame();
  const chunks = useMemo(() => buildWordChunks(words, 3, 21), [words]);

  if (!chunks.length) return null;

  const linger = 10;
  const activeChunk =
    chunks.find((c) => frame >= c.startFrame - 2 && frame <= c.endFrame + linger) || null;

  if (!activeChunk) return null;

  const containerBase: React.CSSProperties = {
    position: 'absolute',
    left: 36,
    right: 118,
    bottom: bottomPx,
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    pointerEvents: 'none',
    zIndex: 40,
  };

  if (variant === 'ugc') {
    const activeCol = accentColor || '#FDBA74';
    return (
      <div style={containerBase}>
        <div
          style={{
            backgroundColor: 'rgba(14, 12, 16, 0.88)',
            backdropFilter: 'blur(12px)',
            border: `2.5px solid ${activeCol}99`,
            borderRadius: 26,
            padding: '16px 28px',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: '8px 14px',
            boxShadow: '0 14px 36px rgba(0,0,0,0.58)',
          }}
        >
          {activeChunk.words.map((w, idx) => {
            const isActive = frame >= w.startFrame && frame <= w.endFrame + 2;
            const isPast = frame > w.endFrame + 2;
            return (
              <span
                key={`${w.startFrame}-${idx}`}
                style={{
                  fontFamily,
                  fontSize: 54,
                  fontWeight: isActive ? 900 : 800,
                  lineHeight: 1.18,
                  color: isActive ? activeCol : isPast ? '#FFFFFF' : 'rgba(255, 255, 255, 0.88)',
                  textShadow: '0 3px 10px rgba(0,0,0,0.85)',
                  transform: isActive ? 'scale(1.07)' : 'scale(1)',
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
            gap: '8px 14px',
            padding: '16px 26px',
            borderRadius: 22,
            background: 'rgba(12, 12, 14, 0.94)',
            border: '3px solid rgba(255, 214, 0, 0.72)',
            boxShadow: '0 14px 36px rgba(0,0,0,0.68)',
          }}
        >
          {activeChunk.words.map((w, idx) => {
            const isActive = frame >= w.startFrame && frame <= w.endFrame + 2;
            return (
              <span
                key={`${w.startFrame}-${idx}`}
                style={{
                  fontFamily,
                  fontSize: 58,
                  fontWeight: 900,
                  textTransform: 'uppercase',
                  letterSpacing: '0.01em',
                  lineHeight: 1.15,
                  color: isActive ? '#FFD600' : '#FFFFFF',
                  backgroundColor: isActive ? '#EE4D2D' : 'transparent',
                  padding: isActive ? '3px 14px' : '3px 4px',
                  borderRadius: 14,
                  textShadow: '0 4px 12px rgba(0,0,0,0.95)',
                  transform: isActive ? 'scale(1.08)' : 'scale(1)',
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

  // editorial variant
  const edCol = accentColor || '#38BDF8';
  return (
    <div style={containerBase}>
      <div
        style={{
          backgroundColor: 'rgba(9, 15, 28, 0.92)',
          border: `2.5px solid ${edCol}99`,
          borderRadius: 22,
          padding: '16px 28px',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          gap: '8px 14px',
          boxShadow: '0 14px 36px rgba(0,0,0,0.58)',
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
                fontWeight: isActive ? 900 : 700,
                lineHeight: 1.18,
                color: isActive ? edCol : '#F8FAFC',
                borderBottom: isActive ? `4px solid ${edCol}` : '4px solid transparent',
                textShadow: '0 3px 10px rgba(0,0,0,0.85)',
                paddingBottom: 2,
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
