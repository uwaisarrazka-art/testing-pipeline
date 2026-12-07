import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import { BookmarkCheck, Flame, Sparkles } from 'lucide-react';
import { SAFE_ZONE } from './SafeZone';
import { StyleThemePalette, VisualStyleId } from './StyleThemes';

interface CoverHookOverlayProps {
  visualStyle: VisualStyleId;
  themePalette: StyleThemePalette;
  fontFamily: string;
  eyebrow: string;
  hookBadge: string;
  coverFrames?: number;
}

/**
 * Cleanly splits optional prefixes like "POV: " or "RACUN! " from hookBadge
 * so the prefix sits in the top ribbon and the core hook headline stays bold & punchy.
 */
function parseHookBadge(raw: string): { prefixTag: string | null; mainText: string } {
  const trimmed = (raw || '').trim();
  const povMatch = trimmed.match(/^(POV)\s*[:\-!]\s*(.+)$/i);
  if (povMatch) return { prefixTag: povMatch[1].toUpperCase(), mainText: povMatch[2].trim() };
  const racunMatch = trimmed.match(/^(RACUN(?:\s+SHOPEE)?)\s*[!:\-]\s*(.+)$/i);
  if (racunMatch) return { prefixTag: racunMatch[1].toUpperCase(), mainText: racunMatch[2].trim() };
  return { prefixTag: null, mainText: trimmed };
}

function renderTwoToneText(
  text: string,
  baseColor: string,
  highlightBg: string,
  highlightColor: string,
  radius: number
) {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length <= 2) {
    return <span style={{ color: baseColor }}>{text}</span>;
  }
  const splitAt = Math.max(1, words.length - 2);
  const head = words.slice(0, splitAt).join(' ');
  const tail = words.slice(splitAt).join(' ');
  return (
    <>
      <span style={{ color: baseColor }}>{head} </span>
      <span
        style={{
          display: 'inline-block',
          backgroundColor: highlightBg,
          color: highlightColor,
          padding: '3px 16px',
          borderRadius: radius,
          marginTop: 6,
        }}
      >
        {tail}
      </span>
    </>
  );
}

/**
 * Compact (~660px wide), large-text center Cover Hook banner rendered at Frame 0
 * from `hookBadge` and held cleanly for the opening cover window without delaying VO/captions.
 */
export const CoverHookOverlay: React.FC<CoverHookOverlayProps> = ({
  visualStyle,
  themePalette,
  fontFamily,
  eyebrow,
  hookBadge,
  coverFrames = 38,
}) => {
  const frame = useCurrentFrame();
  if (!hookBadge || frame > coverFrames + 6) return null;

  const exitOpacity =
    frame <= coverFrames
      ? 1
      : interpolate(frame, [coverFrames, coverFrames + 6], [1, 0], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });

  const exitScale =
    frame <= coverFrames
      ? 1
      : interpolate(frame, [coverFrames, coverFrames + 6], [1, 0.96], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });

  const { prefixTag, mainText } = parseHookBadge(hookBadge);
  const ribbonText = prefixTag ? `${prefixTag} • ${eyebrow}` : eyebrow;
  const isLong = mainText.length > 34;

  const wrapperStyle: React.CSSProperties = {
    position: 'absolute',
    top: 660,
    height: 640,
    left: SAFE_ZONE.LEFT + 100,
    right: SAFE_ZONE.RIGHT + 100,
    zIndex: 42,
    opacity: exitOpacity,
    pointerEvents: 'none',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
  };

  if (visualStyle === 'ugc_warm') {
    return (
      <div style={{ ...wrapperStyle, transform: `scale(${exitScale})` }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            backgroundColor: themePalette.primary,
            color: themePalette.primaryText,
            border: `2.5px solid ${themePalette.ink}`,
            borderBottom: 'none',
            borderRadius: '18px 18px 0 0',
            padding: '7px 22px',
            fontFamily,
            fontSize: 21,
            fontWeight: 800,
            letterSpacing: '0.07em',
            textTransform: 'uppercase',
            boxShadow: '0 6px 18px rgba(42, 30, 27, 0.22)',
          }}
        >
          <Sparkles size={19} strokeWidth={2.6} />
          <span>{ribbonText}</span>
        </div>

        <div
          style={{
            width: '100%',
            boxSizing: 'border-box',
            backgroundColor: themePalette.ink,
            border: `3.5px solid ${themePalette.primary}`,
            borderRadius: 24,
            padding: '22px 24px',
            boxShadow:
              '0 18px 40px rgba(42, 30, 27, 0.44), 0 0 0 4px rgba(255, 249, 242, 0.88)',
            textAlign: 'center',
          }}
        >
          <div
            style={{
              fontFamily,
              fontSize: isLong ? 56 : 64,
              fontWeight: 800,
              lineHeight: 1.08,
              letterSpacing: '-0.02em',
            }}
          >
            {renderTwoToneText(
              mainText,
              '#FFF9F2',
              themePalette.primary,
              themePalette.primaryText,
              14
            )}
          </div>
        </div>
      </div>
    );
  }

  if (visualStyle === 'street_promo') {
    return (
      <div style={{ ...wrapperStyle, transform: `rotate(-1.2deg) scale(${exitScale})` }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            backgroundColor: themePalette.secondary,
            color: themePalette.secondaryText,
            border: `3.5px solid ${themePalette.ink}`,
            borderBottom: 'none',
            borderRadius: '10px 10px 0 0',
            padding: '7px 22px',
            fontFamily,
            fontSize: 22,
            fontWeight: 900,
            letterSpacing: '0.09em',
            textTransform: 'uppercase',
            boxShadow: `6px 0 0 ${themePalette.ink}`,
          }}
        >
          <Flame size={21} strokeWidth={2.8} />
          <span>{ribbonText}</span>
        </div>

        <div
          style={{
            width: '100%',
            boxSizing: 'border-box',
            backgroundColor: '#0E0E12',
            border: `4px solid ${themePalette.primary}`,
            borderRadius: 14,
            padding: '22px 22px',
            boxShadow: `10px 10px 0 ${themePalette.secondary}, 0 22px 44px rgba(0,0,0,0.48)`,
            textAlign: 'center',
          }}
        >
          <div
            style={{
              fontFamily,
              fontSize: isLong ? 58 : 68,
              fontWeight: 900,
              lineHeight: 1.02,
              letterSpacing: '-0.02em',
              textTransform: 'uppercase',
            }}
          >
            {renderTwoToneText(
              mainText,
              '#FFFFFF',
              themePalette.primary,
              themePalette.primaryText,
              6
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ ...wrapperStyle, transform: `scale(${exitScale})` }}>
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 8,
          backgroundColor: themePalette.secondary,
          color: themePalette.secondaryText,
          border: `2.5px solid ${themePalette.ink}`,
          borderBottom: 'none',
          borderRadius: '10px 10px 0 0',
          padding: '7px 22px',
          fontFamily,
          fontSize: 21,
          fontWeight: 700,
          letterSpacing: '0.1em',
          textTransform: 'uppercase',
        }}
      >
        <BookmarkCheck size={20} strokeWidth={2.5} />
        <span>{ribbonText}</span>
      </div>

      <div
        style={{
          width: '100%',
          boxSizing: 'border-box',
          backgroundColor: themePalette.ink,
          border: `3.5px solid ${themePalette.surfaceBg}`,
          borderRadius: 14,
          padding: '22px 24px',
          boxShadow: `9px 9px 0 ${themePalette.secondary}, 0 20px 42px rgba(15, 29, 58, 0.42)`,
          textAlign: 'center',
        }}
      >
        <div
          style={{
            fontFamily,
            fontSize: isLong ? 55 : 63,
            fontWeight: 700,
            lineHeight: 1.06,
            letterSpacing: '-0.02em',
          }}
        >
          {renderTwoToneText(
            mainText,
            '#FFFFFF',
            themePalette.secondary,
            themePalette.secondaryText,
            8
          )}
        </div>
      </div>
    </div>
  );
};
