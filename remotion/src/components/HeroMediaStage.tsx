import React from 'react';
import {
  AbsoluteFill,
  Sequence,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { LayoutMode, SegmentMediaKind, SegmentMediaSlice } from '../types';
import { BackdropPalette } from './AnimatedBackdrop';
import { SAFE_ZONE } from './SafeZone';
import { SmartMedia } from './SmartMedia';
import { StyleThemePalette, VisualStyleId, resolveStyleTheme } from './StyleThemes';

interface HeroMediaStageProps {
  layoutMode: LayoutMode;
  mediaType: SegmentMediaKind;
  mediaSrc: string;
  mediaWidth?: number;
  mediaHeight?: number;
  mediaTimeline?: SegmentMediaSlice[];
  durationFrames: number;
  palette: BackdropPalette;
  themePalette?: StyleThemePalette;
  visualStyle?: VisualStyleId;
  segmentIndex?: number;
  enterDirection?: 'up' | 'left' | 'right' | 'zoom';
  kenBurnsMode?: 'zoomIn' | 'zoomOut' | 'panLeft' | 'panRight' | 'none';
  tagLabel?: string;
  fontFamily?: string;
  heroTop?: number;
  heroHeight?: number;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.trim().replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    return `rgba(42, 30, 27, ${alpha})`;
  }
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Computes framed card dimensions matching the full title-bar width (`maxInnerW`)
 * while honoring the user's crop ceiling:
 * - Portrait 9:16-like media (`natAR <= 0.64`): fills `maxInnerW` (full title-bar width)
 *   and extends downward into the lower canvas/Keranjang Kuning zone with 0% crop for
 *   standard 9:16 and <= 9% vertical crop for ultra-tall clips.
 * - 3:4, 1:1, and 16:9 media: strictly 0% crop at full `maxInnerW` (exact natural aspect ratio).
 */
function computeAdaptiveFrameBox(
  mediaType: SegmentMediaKind,
  mediaWidth: number | undefined,
  mediaHeight: number | undefined,
  maxInnerW: number,
  maxInnerH: number
): { innerW: number; innerH: number; fitMode: 'cover' | 'contain' } {
  const natAR =
    mediaWidth && mediaHeight && mediaWidth > 0 && mediaHeight > 0
      ? mediaWidth / mediaHeight
      : mediaType === 'video'
      ? 9 / 16
      : 3 / 4;

  const innerW = maxInnerW;
  const exactH = Math.round(innerW / natAR);

  // Portrait 9:16-like media: full title-bar width, 0% crop for 9:16, hard-clamped <= 9% crop if ultra-tall
  if (natAR <= 0.64) {
    const innerH =
      exactH <= maxInnerH
        ? exactH
        : Math.min(exactH, Math.max(maxInnerH, Math.round(exactH * 0.91)));
    return {
      innerW,
      innerH,
      fitMode: 'cover',
    };
  }

  // 3:4, 1:1, or landscape media: strictly 0% crop! Match natural aspect ratio at full title-bar width
  let wideW = innerW;
  let wideH = exactH;
  if (wideH > maxInnerH) {
    wideH = maxInnerH;
    wideW = Math.round(wideH * natAR);
  }
  return {
    innerW: wideW,
    innerH: wideH,
    fitMode: 'contain',
  };
}

const SliceTransitionWrapper: React.FC<{
  isSubCut: boolean;
  children: React.ReactNode;
}> = ({ isSubCut, children }) => {
  const localFrame = useCurrentFrame();
  const fade = isSubCut
    ? interpolate(localFrame, [0, 5], [0.25, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      })
    : 1;
  return (
    <AbsoluteFill style={{ opacity: fade }}>{children}</AbsoluteFill>
  );
};

const SingleSliceStage: React.FC<{
  slice: SegmentMediaSlice;
  isSubCut: boolean;
  layoutMode: LayoutMode;
  visualStyle: VisualStyleId;
  activeTheme: StyleThemePalette;
  segmentIndex: number;
  enterDirection: 'up' | 'left' | 'right' | 'zoom';
  kenBurnsMode: 'zoomIn' | 'zoomOut' | 'panLeft' | 'panRight' | 'none';
  tagLabel?: string;
  fontFamily: string;
  heroTop: number;
  heroHeight: number;
}> = ({
  slice,
  isSubCut,
  layoutMode,
  visualStyle,
  activeTheme,
  segmentIndex,
  enterDirection,
  kenBurnsMode,
  tagLabel,
  fontFamily,
  heroTop,
  heroHeight,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const natAR =
    slice.mediaWidth && slice.mediaHeight && slice.mediaWidth > 0 && slice.mediaHeight > 0
      ? slice.mediaWidth / slice.mediaHeight
      : slice.mediaType === 'video'
      ? 9 / 16
      : 3 / 4;

  const isUgc = visualStyle === 'ugc_warm';
  const isStreet = visualStyle === 'street_promo';
  const frameRadius = isUgc ? 42 : isStreet ? 14 : 18;

  const renderBadge = (cornerLeft: boolean) => {
    if (!tagLabel) return null;
    if (isUgc) {
      return (
        <div
          style={{
            position: 'absolute',
            top: 22,
            left: cornerLeft ? 22 : undefined,
            right: cornerLeft ? undefined : 22,
            padding: '8px 18px',
            backgroundColor: 'rgba(255, 249, 242, 0.94)',
            color: activeTheme.ink,
            borderRadius: 999,
            border: `1.5px solid ${activeTheme.borderColor}`,
            fontFamily,
            fontSize: 19,
            fontWeight: 800,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            boxShadow: `0 6px 18px ${activeTheme.shadowColor}`,
          }}
        >
          {tagLabel}
        </div>
      );
    }
    if (isStreet) {
      return (
        <div
          style={{
            position: 'absolute',
            top: 20,
            left: cornerLeft ? 20 : undefined,
            right: cornerLeft ? undefined : 20,
            padding: '8px 18px',
            backgroundColor: activeTheme.primary,
            color: activeTheme.primaryText,
            border: `3px solid ${activeTheme.ink}`,
            borderRadius: 4,
            fontFamily,
            fontSize: 20,
            fontWeight: 900,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            transform: 'skewX(-7deg)',
            boxShadow: `5px 5px 0 ${activeTheme.secondary}`,
          }}
        >
          {tagLabel}
        </div>
      );
    }
    return (
      <div
        style={{
          position: 'absolute',
          top: 20,
          left: cornerLeft ? 20 : undefined,
          right: cornerLeft ? undefined : 20,
          padding: '7px 16px',
          backgroundColor: activeTheme.surfaceBg,
          color: activeTheme.ink,
          border: `2px solid ${activeTheme.ink}`,
          borderRadius: 8,
          fontFamily,
          fontSize: 19,
          fontWeight: 700,
          letterSpacing: '0.12em',
          textTransform: 'uppercase',
          boxShadow: `4px 4px 0 ${activeTheme.secondary}`,
        }}
      >
        FIG.0{segmentIndex + 1} • {tagLabel}
      </div>
    );
  };

  // === MODE 1: FULL SCREEN VIDEO (0% crop on 9:16, 0% crop hero on wider photos) ===
  if (layoutMode === 'fullscreen') {
    const isPortraitFullBleed = natAR <= 0.62;
    const isInstantFullscreen = segmentIndex === 0 && !isSubCut;
    const fadeIn = isInstantFullscreen
      ? 1
      : interpolate(frame, [0, 5], [0.88, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });

    if (isPortraitFullBleed) {
      return (
        <SliceTransitionWrapper isSubCut={isSubCut}>
          <AbsoluteFill style={{ opacity: fadeIn }}>
            <SmartMedia
              mediaType={slice.mediaType}
              mediaSrc={slice.mediaSrc}
              durationFrames={slice.durationFrames}
              fitMode="cover"
              kenBurnsMode={slice.mediaType === 'video' ? 'none' : kenBurnsMode}
              style={{ width: '100%', height: '100%' }}
            />
            <div
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                height: 260,
                background: isStreet
                  ? 'linear-gradient(180deg, rgba(14, 14, 18, 0.56) 0%, transparent 100%)'
                  : 'linear-gradient(180deg, rgba(15, 23, 42, 0.30) 0%, transparent 100%)',
                pointerEvents: 'none',
              }}
            />
            <div
              style={{
                position: 'absolute',
                bottom: 0,
                left: 0,
                right: 0,
                height: 520,
                background: isStreet
                  ? 'linear-gradient(0deg, rgba(14, 14, 18, 0.62) 0%, transparent 100%)'
                  : 'linear-gradient(0deg, rgba(15, 23, 42, 0.38) 0%, transparent 100%)',
                pointerEvents: 'none',
              }}
            />
          </AbsoluteFill>
        </SliceTransitionWrapper>
      );
    }

    // Wider photo/video (3:4, 1:1, 16:9) in fullscreen mode: 0% crop rounded-rect hero inside 20:9 safe zone
    const maxW: number = SAFE_ZONE.SAFE_WIDTH;
    const maxH = Math.min(1180, heroHeight);
    let w = maxW;
    let h = Math.round(w / natAR);
    if (h > maxH) {
      h = maxH;
      w = Math.round(h * natAR);
    }

    const enter = spring({
      frame,
      fps,
      config: { damping: 16, stiffness: 145 },
    });

    return (
      <SliceTransitionWrapper isSubCut={isSubCut}>
        <AbsoluteFill>
          <div
            style={{
              position: 'absolute',
              top: heroTop,
              left: 0,
              right: 0,
              height: heroHeight,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <div
              style={{
                position: 'relative',
                width: w,
                height: h,
                transform: `scale(${interpolate(enter, [0, 1], [0.94, 1])})`,
                opacity: fadeIn,
              }}
            >
              <div
                style={{
                  width: '100%',
                  height: '100%',
                  borderRadius: frameRadius,
                  overflow: 'hidden',
                  border: isStreet
                    ? `4px solid ${activeTheme.primary}`
                    : isUgc
                    ? `2px solid ${activeTheme.borderColor}`
                    : `2.5px solid ${activeTheme.primary}`,
                  boxShadow: isStreet
                    ? `10px 10px 0 ${activeTheme.secondary}`
                    : `0 22px 54px ${activeTheme.shadowColor}`,
                }}
              >
                <SmartMedia
                  mediaType={slice.mediaType}
                  mediaSrc={slice.mediaSrc}
                  durationFrames={slice.durationFrames}
                  fitMode="contain"
                  kenBurnsMode={slice.mediaType === 'video' ? 'none' : kenBurnsMode}
                  borderRadius={frameRadius}
                />
              </div>
            </div>
          </div>
        </AbsoluteFill>
      </SliceTransitionWrapper>
    );
  }

  // === MODE 2: FRAMED HERO CARD (<= 4.5% or 0% crop, rich theme-matched frame & drop shadow!) ===
  const isInstantCover = segmentIndex === 0 && !isSubCut;
  const enter = isInstantCover
    ? 1
    : spring({
        frame,
        fps,
        config: { damping: 17, stiffness: 135, mass: 0.95 },
      });

  const floatY = isStreet || isInstantCover ? 0 : Math.sin(frame * 0.065) * 3.0;
  const enterTx =
    enterDirection === 'left'
      ? interpolate(enter, [0, 1], [-45, 0])
      : enterDirection === 'right'
      ? interpolate(enter, [0, 1], [45, 0])
      : 0;
  const enterTy = enterDirection === 'up' ? interpolate(enter, [0, 1], [45, 0]) : 0;
  const enterScale =
    enterDirection === 'zoom'
      ? interpolate(enter, [0, 1], [0.92, 1])
      : interpolate(enter, [0, 1], [0.96, 1]);

  const opacity = isInstantCover
    ? 1
    : interpolate(frame, [0, 5], [0.85, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });

  const bezelPad = isStreet ? 9 : 10;
  const borderW = isStreet ? 4 : 2.5;
  const frameOverhead = (bezelPad + borderW) * 2;
  const tallFrameTop = heroTop + 8;
  const maxInnerW = SAFE_ZONE.SAFE_WIDTH - frameOverhead;
  const maxInnerH = Math.max(580, SAFE_ZONE.HEIGHT - tallFrameTop - 18 - frameOverhead);
  const { innerW, innerH, fitMode } = computeAdaptiveFrameBox(
    slice.mediaType,
    slice.mediaWidth,
    slice.mediaHeight,
    maxInnerW,
    maxInnerH
  );

  const outerW = innerW + frameOverhead;
  const outerH = innerH + frameOverhead;
  const isTallFrame = outerH > heroHeight;
  const innerRadius = Math.max(10, frameRadius - bezelPad);
  const frameMode = (activeTheme.variantId + segmentIndex) % 3;
  const glossX = interpolate(frame % 120, [0, 56, 120], [-220, outerW + 220, outerW + 220]);

  const ugcFrameBg =
    frameMode === 1
      ? `linear-gradient(145deg, #FFFFFF 0%, ${activeTheme.surfaceAlt} 100%)`
      : frameMode === 2
      ? `linear-gradient(155deg, #FFFDF9 0%, ${hexToRgba(activeTheme.secondary, 0.22)} 100%)`
      : `linear-gradient(145deg, #FFFFFF 0%, ${hexToRgba(activeTheme.primary, 0.14)} 100%)`;

  const themedBoxShadow = isStreet
    ? `${frameMode === 1 ? '-10px 10px' : '10px 10px'} 0 ${activeTheme.secondary}, 0 22px 52px ${hexToRgba(activeTheme.primary, 0.44)}, 0 0 26px ${hexToRgba(activeTheme.secondary, 0.30)}`
    : isUgc
    ? `0 24px 54px -10px ${hexToRgba(activeTheme.primary, 0.36)}, 0 14px 28px -8px ${hexToRgba(activeTheme.secondary, 0.28)}, 0 8px 20px ${activeTheme.shadowColor}`
    : `${frameMode === 2 ? '-8px 8px' : '8px 8px'} 0 ${activeTheme.secondary}, 0 22px 48px ${hexToRgba(activeTheme.primary, 0.22)}`;

  const showSoftBackdropPlate = isUgc && frameMode !== 0;

  return (
    <SliceTransitionWrapper isSubCut={isSubCut}>
      <div
        style={{
          position: 'absolute',
          top: isTallFrame ? tallFrameTop : heroTop,
          left: 0,
          right: 0,
          height: isTallFrame ? outerH : heroHeight,
          display: 'flex',
          alignItems: isTallFrame ? 'flex-start' : 'center',
          justifyContent: 'center',
          pointerEvents: 'none',
        }}
      >
        <div
          style={{
            position: 'relative',
            width: outerW,
            height: outerH,
            opacity,
            transform: `translate(${enterTx}px, ${enterTy + floatY}px) scale(${enterScale})`,
            transformOrigin: isTallFrame ? 'center top' : 'center center',
          }}
        >
          {/* Optional layered backing card for UGC depth variation */}
          {showSoftBackdropPlate && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                borderRadius: frameRadius + 2,
                backgroundColor:
                  frameMode === 1
                    ? hexToRgba(activeTheme.primary, 0.16)
                    : hexToRgba(activeTheme.secondary, 0.24),
                border: `2px solid ${hexToRgba(activeTheme.primary, 0.28)}`,
                transform:
                  frameMode === 1
                    ? 'translate(10px, 10px) rotate(1.1deg)'
                    : 'translate(-10px, 10px) rotate(-1.0deg)',
                zIndex: 5,
              }}
            />
          )}

          {/* Outer Styled Frame Bezel + Themed Drop Shadow */}
          <div
            style={{
              position: 'relative',
              width: '100%',
              height: '100%',
              boxSizing: 'border-box',
              padding: bezelPad,
              borderRadius: frameRadius,
              background: isStreet
                ? activeTheme.surfaceBg
                : isUgc
                ? ugcFrameBg
                : '#FFFFFF',
              border: isStreet
                ? `${borderW}px solid ${activeTheme.primary}`
                : isUgc
                ? `${borderW}px solid ${hexToRgba(activeTheme.primary, 0.42)}`
                : `${borderW}px solid ${activeTheme.ink}`,
              boxShadow: themedBoxShadow,
              zIndex: 10,
            }}
          >
            {/* Inner Media Viewport (strictly 0% extra crop!) */}
            <div
              style={{
                position: 'relative',
                width: '100%',
                height: '100%',
                borderRadius: innerRadius,
                overflow: 'hidden',
                border: isUgc
                  ? '1.5px solid rgba(255,255,255,0.85)'
                  : isStreet
                  ? `1.5px solid ${hexToRgba(activeTheme.secondary, 0.55)}`
                  : `1.5px solid ${hexToRgba(activeTheme.secondary, 0.55)}`,
              }}
            >
              <SmartMedia
                mediaType={slice.mediaType}
                mediaSrc={slice.mediaSrc}
                durationFrames={slice.durationFrames}
                fitMode={fitMode}
                kenBurnsMode={slice.mediaType === 'video' ? 'none' : kenBurnsMode}
                borderRadius={innerRadius}
              />

              {/* Subtle glossy sweep across media card */}
              <div
                style={{
                  position: 'absolute',
                  top: -80,
                  left: glossX,
                  width: 120,
                  height: '140%',
                  transform: 'rotate(22deg)',
                  background:
                    'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.14) 50%, transparent 100%)',
                  pointerEvents: 'none',
                }}
              />

              {renderBadge(segmentIndex % 2 === 0)}
            </div>

            {/* Theme-specific corner framing accents on outer bezel */}
            {isStreet && (
              <>
                <div
                  style={{
                    position: 'absolute',
                    top: -4,
                    right: -4,
                    width: 24,
                    height: 24,
                    borderTop: `5px solid ${activeTheme.secondary}`,
                    borderRight: `5px solid ${activeTheme.secondary}`,
                    borderTopRightRadius: frameRadius,
                  }}
                />
                <div
                  style={{
                    position: 'absolute',
                    bottom: -4,
                    left: -4,
                    width: 24,
                    height: 24,
                    borderBottom: `5px solid ${activeTheme.secondary}`,
                    borderLeft: `5px solid ${activeTheme.secondary}`,
                    borderBottomLeftRadius: frameRadius,
                  }}
                />
              </>
            )}

            {!isStreet && !isUgc && (
              <>
                <div
                  style={{
                    position: 'absolute',
                    top: 6,
                    right: 6,
                    width: 14,
                    height: 14,
                    borderTop: `2.5px solid ${activeTheme.secondary}`,
                    borderRight: `2.5px solid ${activeTheme.secondary}`,
                  }}
                />
                <div
                  style={{
                    position: 'absolute',
                    bottom: 6,
                    left: 6,
                    width: 14,
                    height: 14,
                    borderBottom: `2.5px solid ${activeTheme.secondary}`,
                    borderLeft: `2.5px solid ${activeTheme.secondary}`,
                  }}
                />
              </>
            )}
          </div>
        </div>
      </div>
    </SliceTransitionWrapper>
  );
};

export const HeroMediaStage: React.FC<HeroMediaStageProps> = ({
  layoutMode,
  mediaType,
  mediaSrc,
  mediaWidth,
  mediaHeight,
  mediaTimeline,
  durationFrames,
  palette,
  themePalette,
  visualStyle = 'ugc_warm',
  segmentIndex = 0,
  enterDirection = 'up',
  kenBurnsMode = 'zoomIn',
  tagLabel,
  fontFamily = '"Plus Jakarta Sans", "Archivo", sans-serif',
  heroTop = SAFE_ZONE.HERO_TOP,
  heroHeight = SAFE_ZONE.HERO_HEIGHT,
}) => {
  const activeTheme = themePalette || resolveStyleTheme(visualStyle, palette?.id ?? 0);

  const slices: SegmentMediaSlice[] =
    mediaTimeline && mediaTimeline.length > 0
      ? mediaTimeline
      : [
          {
            mediaType,
            mediaSrc,
            mediaWidth,
            mediaHeight,
            durationFrames: Math.max(1, durationFrames),
          },
        ];

  let cursor = 0;
  return (
    <AbsoluteFill>
      {slices.map((slice, sIdx) => {
        const fromFrame = cursor;
        const sliceDur = Math.max(1, slice.durationFrames);
        cursor += sliceDur;
        return (
          <Sequence
            key={`${segmentIndex}-${sIdx}-${slice.mediaSrc}`}
            from={fromFrame}
            durationInFrames={sliceDur}
            layout="none"
          >
            <SingleSliceStage
              slice={slice}
              isSubCut={sIdx > 0}
              layoutMode={layoutMode}
              visualStyle={visualStyle}
              activeTheme={activeTheme}
              segmentIndex={segmentIndex}
              enterDirection={enterDirection}
              kenBurnsMode={kenBurnsMode}
              tagLabel={tagLabel}
              fontFamily={fontFamily}
              heroTop={heroTop}
              heroHeight={heroHeight}
            />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};

