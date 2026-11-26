import React, { useMemo } from 'react';
import { useCurrentFrame } from 'remotion';
import { WordTimingProp } from '../types';

export type CaptionVariant = 'ugc' | 'promo' | 'editorial';

interface WordChunk {
  words: WordTimingProp[];
  startFrame: number;
  endFrame: number;
}

function buildWordChunks(words: WordTimingProp[], maxWords = 4, maxChars = 24): WordChunk[] {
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
  bottomPx?: number;
}> = ({ words, variant, fontFamily, bottomPx = 375 }) => {
  const frame = useCurrentFrame();
  const chunks = useMemo(() => buildWordChunks(words, variant === 'promo' ? 3 : 4, 24), [words, variant]);

  if (!chunks.length) return null;

  const linger = 10;
  const activeChunk =
    chunks.find((c) => frame >= c.startFrame - 2 && frame <= c.endFrame + linger) || null;

  if (!activeChunk) return null;

  const containerBase: React.CSSProperties = {
    position: 'absolute',
    left: 44,
    right: 132,
    bottom: bottomPx,
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    pointerEvents: 'none',
    zIndex: 30,
  };

  if (variant === 'ugc') {
    return (
      <div style={containerBase}>
        <div
          style={{
            backgroundColor: 'rgba(28, 25, 23, 0.76)',
            backdropFilter: 'blur(10px)',
            border: '1px solid rgba(255, 247, 237, 0.2)',
            borderRadius: 24,
            padding: '14px 26px',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: '8px 12px',
            boxShadow: '0 10px 30px rgba(0,0,0,0.28)',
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
                  fontSize: 40,
                  fontWeight: isActive ? 800 : 600,
                  lineHeight: 1.25,
                  color: isActive ? '#FDBA74' : isPast ? '#FAF6F0' : 'rgba(250, 246, 240, 0.85)',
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
            gap: '8px 14px',
            padding: '14px 24px',
            borderRadius: 18,
            background: 'rgba(17, 17, 17, 0.94)',
            border: '2px solid rgba(255, 214, 0, 0.35)',
            boxShadow: '0 10px 28px rgba(0,0,0,0.55)',
          }}
        >
          {activeChunk.words.map((w, idx) => {
            const isActive = frame >= w.startFrame && frame <= w.endFrame + 2;
            return (
              <span
                key={`${w.startFrame}-${idx}`}
                style={{
                  fontFamily,
                  fontSize: 48,
                  fontWeight: 900,
                  textTransform: 'uppercase',
                  letterSpacing: '0.02em',
                  lineHeight: 1.18,
                  color: isActive ? '#FFD600' : '#FFFFFF',
                  backgroundColor: isActive ? '#EE4D2D' : 'transparent',
                  padding: isActive ? '2px 12px' : '2px 4px',
                  borderRadius: 12,
                  textShadow: '0 4px 12px rgba(0,0,0,0.9), 0 0 4px rgba(0,0,0,0.9)',
                  transform: isActive ? 'scale(1.1)' : 'scale(1)',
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
  return (
    <div style={containerBase}>
      <div
        style={{
          backgroundColor: 'rgba(11, 18, 32, 0.90)',
          border: '1.5px solid rgba(56, 189, 248, 0.42)',
          borderRadius: 18,
          padding: '12px 24px',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          gap: '8px 12px',
          boxShadow: '0 12px 28px rgba(0,0,0,0.38)',
        }}
      >
        {activeChunk.words.map((w, idx) => {
          const isActive = frame >= w.startFrame && frame <= w.endFrame + 2;
          return (
            <span
              key={`${w.startFrame}-${idx}`}
              style={{
                fontFamily,
                fontSize: 38,
                fontWeight: isActive ? 800 : 600,
                lineHeight: 1.25,
                color: isActive ? '#38BDF8' : '#F8FAFC',
                borderBottom: isActive ? '3px solid #38BDF8' : '3px solid transparent',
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
