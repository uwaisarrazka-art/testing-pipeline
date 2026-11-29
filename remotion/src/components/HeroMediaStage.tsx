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

/**
 * Computes exact framed card dimensions strictly honoring the user's crop ceiling:
 * - Portrait 9:16-like media: at most 4.5% total vertical crop (~2.25% top + 2.25% bottom),
 *   hard-clamped so crop NEVER exceeds 9% (always <= 10% max rule).
 * - 3:4, 1:1, and 16:9 media: strictly 0% crop (exact natural aspect ratio).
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

  // Portrait 9:16-like media: exact height fit + <= 4.5% width expansion (never > 9% crop)
  if (natAR <= 0.64) {
    const innerH = maxInnerH;
    const exactW = innerH * natAR;
    const maxSafeW = Math.round(exactW * 1.09);
    const preferredW = Math.round(exactW * 1.045);
    const innerW = Math.min(maxInnerW, maxSafeW, Math.max(Math.round(exactW), preferredW));
    return {
      innerW,
      innerH,
      fitMode: 'cover',
    };
  }

  // 3:4, 1:1, or landscape media: strictly 0% crop! Match natural aspect ratio cleanly
  let innerW = maxInnerW;
  let innerH = Math.round(innerW / natAR);
  if (innerH > maxInnerH) {
    innerH = maxInnerH;
    innerW = Math.round(innerH * natAR);
  }
  return {
    innerW,
    innerH,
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
    const fadeIn = interpolate(frame, [0, 5], [0.88, 1], {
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
                height: 360,
                background: isStreet
                  ? 'linear-gradient(0deg, rgba(14, 14, 18, 0.56) 0%, transparent 100%)'
                  : 'linear-gradient(0deg, rgba(15, 23, 42, 0.34) 0%, transparent 100%)',
                pointerEvents: 'none',
              }}
            />
          </AbsoluteFill>
        </SliceTransitionWrapper>
      );
    }

    // Wider photo/video (3:4, 1:1, 16:9) in fullscreen mode: 0% crop rounded-rect hero
    const maxW = 1000;
    const maxH = Math.min(1220, heroHeight);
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

  // === MODE 2: FRAMED HERO CARD (<= 4.5% or 0% crop!) ===
  const enter = spring({
    frame,
    fps,
    config: { damping: 17, stiffness: 135, mass: 0.95 },
  });

  const floatY = isStreet ? 0 : Math.sin(frame * 0.065) * 3.0;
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

  const opacity = interpolate(frame, [0, 5], [0.85, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const maxInnerW = 928;
  const maxInnerH = Math.max(600, heroHeight - 16);
  const { innerW, innerH, fitMode } = computeAdaptiveFrameBox(
    slice.mediaType,
    slice.mediaWidth,
    slice.mediaHeight,
    maxInnerW,
    maxInnerH
  );

  return (
    <SliceTransitionWrapper isSubCut={isSubCut}>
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
          pointerEvents: 'none',
        }}
      >
        <div
          style={{
            position: 'relative',
            width: innerW,
            height: innerH,
            opacity,
            transform: `translate(${enterTx}px, ${enterTy + floatY}px) scale(${enterScale})`,
            transformOrigin: 'center center',
          }}
        >
          <div
            style={{
              position: 'relative',
              width: '100%',
              height: '100%',
              borderRadius: frameRadius,
              overflow: 'hidden',
              backgroundColor: activeTheme.surfaceBg,
              border: isStreet
                ? `4px solid ${activeTheme.primary}`
                : isUgc
                ? `2px solid ${activeTheme.borderColor}`
                : `2.5px solid ${activeTheme.ink}`,
              boxShadow: isStreet
                ? `10px 10px 0 ${activeTheme.secondary}`
                : `0 22px 54px ${activeTheme.shadowColor}`,
              zIndex: 10,
            }}
          >
            <SmartMedia
              mediaType={slice.mediaType}
              mediaSrc={slice.mediaSrc}
              durationFrames={slice.durationFrames}
              fitMode={fitMode}
              kenBurnsMode={slice.mediaType === 'video' ? 'none' : kenBurnsMode}
              borderRadius={frameRadius}
            />
            {renderBadge(segmentIndex % 2 === 0)}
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
  heroTop = 318,
  heroHeight = 1150,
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

