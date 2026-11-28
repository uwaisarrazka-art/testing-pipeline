import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { LayoutMode, SegmentMediaKind } from '../types';
import { BackdropPalette } from './AnimatedBackdrop';
import { SmartMedia } from './SmartMedia';

interface HeroMediaStageProps {
  layoutMode: LayoutMode;
  mediaType: SegmentMediaKind;
  mediaSrc: string;
  mediaWidth?: number;
  mediaHeight?: number;
  durationFrames: number;
  palette: BackdropPalette;
  enterDirection?: 'up' | 'left' | 'right' | 'zoom';
  kenBurnsMode?: 'zoomIn' | 'zoomOut' | 'panLeft' | 'panRight' | 'none';
  tagLabel?: string;
  heroTop?: number;
  heroHeight?: number;
}

/**
 * Computes exact framed card dimensions so:
 * - Portrait 9:16 media is LARGE (hero centerpiece) with <= 6% total vertical crop (<= 3% top/bottom)
 * - 3:4, 1:1, and 16:9 media render at 0% crop (exact natural aspect ratio)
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

  // Portrait 9:16-like media: allow at most 5.5% total top/bottom crop (2.75% each) for a fuller hero card
  if (natAR <= 0.64) {
    const innerH = maxInnerH;
    const exactW = innerH * natAR;
    const expandedW = Math.min(maxInnerW, Math.round(exactW * 1.055));
    return {
      innerW: Math.max(660, expandedW),
      innerH,
      fitMode: 'cover',
    };
  }

  // 3:4, 1:1, or landscape media: 0% crop! Match natural aspect ratio cleanly inside max bounds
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

export const HeroMediaStage: React.FC<HeroMediaStageProps> = ({
  layoutMode,
  mediaType,
  mediaSrc,
  mediaWidth,
  mediaHeight,
  durationFrames,
  palette,
  enterDirection = 'up',
  kenBurnsMode = 'zoomIn',
  tagLabel,
  heroTop = 276,
  heroHeight = 1230,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const natAR =
    mediaWidth && mediaHeight && mediaWidth > 0 && mediaHeight > 0
      ? mediaWidth / mediaHeight
      : mediaType === 'video'
      ? 9 / 16
      : 3 / 4;

  // === MODE 1: FULL SCREEN VIDEO (0% crop on 9:16, uncropped full-width hero on wider photos) ===
  if (layoutMode === 'fullscreen') {
    const isPortraitFullBleed = natAR <= 0.66;
    const fadeIn = interpolate(frame, [0, 6], [0.85, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });

    if (isPortraitFullBleed) {
      return (
        <AbsoluteFill style={{ opacity: fadeIn }}>
          <SmartMedia
            mediaType={mediaType}
            mediaSrc={mediaSrc}
            durationFrames={durationFrames}
            fitMode="cover"
            kenBurnsMode={mediaType === 'video' ? 'none' : kenBurnsMode}
            style={{ width: '100%', height: '100%' }}
          />
          {/* Subtle top & bottom readability scrims — center hero product stays 100% clear */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: 410,
              background:
                'linear-gradient(180deg, rgba(8, 10, 16, 0.72) 0%, rgba(8, 10, 16, 0.34) 55%, transparent 100%)',
              pointerEvents: 'none',
            }}
          />
          <div
            style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              height: 580,
              background:
                'linear-gradient(0deg, rgba(8, 10, 16, 0.82) 0%, rgba(8, 10, 16, 0.42) 52%, transparent 100%)',
              pointerEvents: 'none',
            }}
          />
        </AbsoluteFill>
      );
    }

    // Wider photo (3:4, 1:1, 16:9) in fullscreen mode: full-width uncropped hero over animated backdrop
    const maxW = 1044;
    const maxH = 1260;
    let w = maxW;
    let h = Math.round(w / natAR);
    if (h > maxH) {
      h = maxH;
      w = Math.round(h * natAR);
    }

    const enter = spring({
      frame,
      fps,
      config: { damping: 16, stiffness: 140 },
    });

    return (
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
              width: w,
              height: h,
              borderRadius: 24,
              overflow: 'hidden',
              boxShadow: `0 24px 64px rgba(0, 0, 0, 0.58), 0 0 0 2px ${palette.borderGlow}`,
              transform: `scale(${interpolate(enter, [0, 1], [0.94, 1])})`,
              opacity: fadeIn,
            }}
          >
            <SmartMedia
              mediaType={mediaType}
              mediaSrc={mediaSrc}
              durationFrames={durationFrames}
              fitMode="contain"
              kenBurnsMode={mediaType === 'video' ? 'none' : kenBurnsMode}
              borderRadius={24}
            />
          </div>
        </div>
      </AbsoluteFill>
    );
  }

  // === MODE 2: FRAMED HERO VIDEO (LARGE adaptive frame, <= 5.5% top/bottom crop or 0% crop!) ===
  const enter = spring({
    frame,
    fps,
    config: { damping: 16, stiffness: 145, mass: 0.9 },
  });

  const exitStart = Math.max(12, durationFrames - 8);
  const exitProgress = interpolate(frame, [exitStart, durationFrames], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const floatY = Math.sin(frame * 0.075) * 3.5;
  const enterTx =
    enterDirection === 'left'
      ? interpolate(enter, [0, 1], [-85, 0])
      : enterDirection === 'right'
      ? interpolate(enter, [0, 1], [85, 0])
      : 0;
  const enterTy = enterDirection === 'up' ? interpolate(enter, [0, 1], [70, 0]) : 0;
  const enterScale =
    enterDirection === 'zoom'
      ? interpolate(enter, [0, 1], [0.88, 1])
      : interpolate(enter, [0, 1], [0.94, 1]);

  const exitScale = interpolate(exitProgress, [0, 1], [1, 0.96]);
  const exitTy = interpolate(exitProgress, [0, 1], [0, -24]);
  const opacity =
    interpolate(frame, [0, 5], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }) * interpolate(exitProgress, [0, 1], [1, 0]);

  const glossX = interpolate(frame % 120, [0, 58, 120], [-280, 1150, 1150]);

  const framePad = 12;
  const maxInnerW = 948;
  const maxInnerH = Math.max(600, heroHeight - framePad * 2);
  const { innerW, innerH, fitMode } = computeAdaptiveFrameBox(
    mediaType,
    mediaWidth,
    mediaHeight,
    maxInnerW,
    maxInnerH
  );

  return (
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
          width: innerW + framePad * 2,
          height: innerH + framePad * 2,
          padding: framePad,
          boxSizing: 'border-box',
          borderRadius: 34,
          background: palette.frameBg,
          border: `3px solid ${palette.borderGlow}`,
          boxShadow: `0 28px 72px rgba(0, 0, 0, 0.56), 0 0 42px ${palette.accentSoft}`,
          opacity,
          transform: `translate(${enterTx}px, ${enterTy + floatY + exitTy}px) scale(${
            enterScale * exitScale
          })`,
          transformOrigin: 'center center',
        }}
      >
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: '100%',
            borderRadius: 24,
            overflow: 'hidden',
            backgroundColor: '#0B0F19',
          }}
        >
          <SmartMedia
            mediaType={mediaType}
            mediaSrc={mediaSrc}
            durationFrames={durationFrames}
            fitMode={fitMode}
            kenBurnsMode={mediaType === 'video' ? 'none' : kenBurnsMode}
            borderRadius={24}
          />

          {/* Subtle glossy sweep */}
          <div
            style={{
              position: 'absolute',
              top: -80,
              left: glossX,
              width: 150,
              height: '140%',
              transform: 'rotate(22deg)',
              background:
                'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.16) 50%, transparent 100%)',
              pointerEvents: 'none',
            }}
          />

          {/* Clean top-left media tag */}
          {tagLabel ? (
            <div
              style={{
                position: 'absolute',
                top: 18,
                left: 18,
                padding: '8px 18px',
                borderRadius: 999,
                backgroundColor: 'rgba(12, 14, 22, 0.82)',
                border: `2px solid ${palette.borderGlow}`,
                color: '#FFFFFF',
                fontSize: 22,
                fontWeight: 800,
                letterSpacing: '0.05em',
                backdropFilter: 'blur(8px)',
                boxShadow: '0 8px 20px rgba(0,0,0,0.38)',
              }}
            >
              {tagLabel}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
