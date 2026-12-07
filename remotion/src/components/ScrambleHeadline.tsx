import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';

const SCRAMBLE_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

function deterministicGlyph(seed: number): string {
  const idx = Math.abs((seed * 1103515245 + 12345) >> 16) % SCRAMBLE_ALPHABET.length;
  return SCRAMBLE_ALPHABET[idx];
}

/**
 * Line-staggered typewriter headline with brief deterministic glyph scramble
 * derived from remotion_video_analysis.json (animation.text).
 * Settles completely within ~12 frames so headlines are always crisp and readable.
 */
export const ScrambleHeadline: React.FC<{
  text: string;
  fontFamily: string;
  fontSize: number;
  color: string;
  uppercase?: boolean;
  startFrameOffset?: number;
  lineHeight?: number;
  letterSpacing?: string;
  instant?: boolean;
  style?: React.CSSProperties;
}> = ({
  text,
  fontFamily,
  fontSize,
  color,
  uppercase = true,
  startFrameOffset = 0,
  lineHeight = 0.98,
  letterSpacing = '-0.015em',
  instant = false,
  style,
}) => {
  const frame = useCurrentFrame();
  const localFrame = Math.max(0, frame - startFrameOffset);
  const displaySource = uppercase ? text.toUpperCase() : text;
  const totalChars = Math.max(1, displaySource.length);

  // Fast 12-frame total reveal window so text locks cleanly and quickly
  const revealDuration = 12;
  const revealedText =
    instant || localFrame >= revealDuration
      ? displaySource
      : displaySource
          .split('')
          .map((ch, idx) => {
            if (ch === ' ' || ch === '\n' || ch === '!' || ch === '?' || ch === ',' || ch === '.') {
              return ch;
            }
            const settleAt = (idx / totalChars) * (revealDuration - 3) + 2;
            if (localFrame >= settleAt) {
              return ch;
            }
            if (localFrame >= settleAt - 3) {
              return deterministicGlyph(idx * 31 + localFrame * 17);
            }
            return '';
          })
          .join('');

  const opacity = instant
    ? 1
    : interpolate(localFrame, [0, 3], [0, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });
  const translateY = instant
    ? 0
    : interpolate(localFrame, [0, 8], [10, 0], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });

  return (
    <div
      style={{
        fontFamily,
        fontSize,
        fontWeight: 900,
        lineHeight,
        letterSpacing,
        color,
        opacity,
        transform: `translateY(${translateY}px)`,
        fontStyle: 'normal',
        ...style,
      }}
    >
      {revealedText || '\u00A0'}
    </div>
  );
};
