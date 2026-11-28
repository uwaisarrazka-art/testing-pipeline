import React from 'react';
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { LayoutMode, SegmentMediaKind } from '../types';
import { BackdropPalette } from './AnimatedBackdrop';
import {
  HolographicBlob,
  NEO_COLORS,
  RainbowCornerRibbon,
  RibbonCorner,
} from './NeoY2kAccents';
import { SmartMedia } from './SmartMedia';

interface HeroMediaStageProps {
  layoutMode: LayoutMode;
  mediaType: SegmentMediaKind;
  mediaSrc: string;
  mediaWidth?: number;
  mediaHeight?: number;
  durationFrames: number;
  palette: BackdropPalette;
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

const CORNER_PAIRS: [RibbonCorner, RibbonCorner][] = [
  ['topRight', 'bottomLeft'],
  ['topLeft', 'bottomRight'],
  ['topRight', 'bottomRight'],
  ['topLeft', 'bottomLeft'],
];

export const HeroMediaStage: React.FC<HeroMediaStageProps> = ({
  layoutMode,
  mediaType,
  mediaSrc,
  mediaWidth,
  mediaHeight,
  durationFrames,
  palette,
  segmentIndex = 0,
  enterDirection = 'up',
  kenBurnsMode = 'zoomIn',
  tagLabel,
  fontFamily = '"Archivo", "Arial Black", "Segoe UI", sans-serif',
  heroTop = 318,
  heroHeight = 1150,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const natAR =
    mediaWidth && mediaHeight && mediaWidth > 0 && mediaHeight > 0
      ? mediaWidth / mediaHeight
      : mediaType === 'video'
      ? 9 / 16
      : 3 / 4;

  const [cornerA, cornerB] = CORNER_PAIRS[(segmentIndex + palette.id) % CORNER_PAIRS.length];
  const blobVariant =
    (segmentIndex + palette.id) % 3 === 0
      ? 'rainbow'
      : (segmentIndex + palette.id) % 3 === 1
      ? 'limeCyan'
      : 'pinkPurple';

  // === MODE 1: FULL SCREEN VIDEO (0% crop on 9:16, 0% crop hero on wider photos) ===
  if (layoutMode === 'fullscreen') {
    const isPortraitFullBleed = natAR <= 0.62;
    const fadeIn = interpolate(frame, [0, 5], [0.88, 1], {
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
          {/* Light editorial edge framing — playful Neo-Y2K ribbons tucked at far corners */}
          <RainbowCornerRibbon
            corner={cornerA}
            uid={`fs-${palette.id}-${segmentIndex}`}
            scale={0.78}
            opacity={0.86}
          />
          <RainbowCornerRibbon
            corner={cornerB}
            uid={`fs2-${palette.id}-${segmentIndex}`}
            scale={0.74}
            opacity={0.84}
          />
          {/* Subtle top/bottom soft edge tint only for safe UI readability */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: 260,
              background:
                'linear-gradient(180deg, rgba(14, 9, 7, 0.32) 0%, transparent 100%)',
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
              background:
                'linear-gradient(0deg, rgba(14, 9, 7, 0.36) 0%, transparent 100%)',
              pointerEvents: 'none',
            }}
          />
        </AbsoluteFill>
      );
    }

    // Wider photo/video (3:4, 1:1, 16:9) in fullscreen mode: 0% crop rounded-rect hero over bright cream+neon backdrop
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
                borderRadius: 46,
                overflow: 'hidden',
                boxShadow: '0 22px 54px rgba(14, 9, 7, 0.18)',
              }}
            >
              <SmartMedia
                mediaType={mediaType}
                mediaSrc={mediaSrc}
                durationFrames={durationFrames}
                fitMode="contain"
                kenBurnsMode={mediaType === 'video' ? 'none' : kenBurnsMode}
                borderRadius={46}
              />
            </div>
            <RainbowCornerRibbon
              corner={cornerA}
              uid={`fsw-${palette.id}-${segmentIndex}`}
              scale={0.8}
            />
            <HolographicBlob
              position={cornerB}
              variant={blobVariant}
              size={220}
              opacity={0.9}
            />
          </div>
        </div>
      </AbsoluteFill>
    );
  }

  // === MODE 2: NEO-Y2K FRAMED HERO CARD (Borderless rounded-rect window, <= 4.5% or 0% crop!) ===
  const enter = spring({
    frame,
    fps,
    config: { damping: 17, stiffness: 135, mass: 0.95 },
  });

  // Gentle micro-float hold matching remotion_video_analysis.json
  const floatY = Math.sin(frame * 0.065) * 3.5;
  const enterTx =
    enterDirection === 'left'
      ? interpolate(enter, [0, 1], [-55, 0])
      : enterDirection === 'right'
      ? interpolate(enter, [0, 1], [55, 0])
      : 0;
  const enterTy = enterDirection === 'up' ? interpolate(enter, [0, 1], [55, 0]) : 0;
  const enterScale =
    enterDirection === 'zoom'
      ? interpolate(enter, [0, 1], [0.91, 1])
      : interpolate(enter, [0, 1], [0.96, 1]);

  const opacity = interpolate(frame, [0, 5], [0.85, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const maxInnerW = 928;
  const maxInnerH = Math.max(600, heroHeight - 16);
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
          width: innerW,
          height: innerH,
          opacity,
          transform: `translate(${enterTx}px, ${enterTy + floatY}px) scale(${enterScale})`,
          transformOrigin: 'center center',
        }}
      >
        {/* Clean borderless rounded-rectangle media window (z=4 in cardLayerStack) */}
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: '100%',
            borderRadius: 48,
            overflow: 'hidden',
            backgroundColor: NEO_COLORS.cream,
            boxShadow: '0 22px 54px rgba(14, 9, 7, 0.18)',
            zIndex: 10,
          }}
        >
          <SmartMedia
            mediaType={mediaType}
            mediaSrc={mediaSrc}
            durationFrames={durationFrames}
            fitMode={fitMode}
            kenBurnsMode={mediaType === 'video' ? 'none' : kenBurnsMode}
            borderRadius={48}
          />

          {/* Minimal neo-editorial media tag — auto-flips away from corner ribbon */}
          {tagLabel ? (
            <div
              style={{
                position: 'absolute',
                top: 22,
                left: cornerA === 'topLeft' ? undefined : 22,
                right: cornerA === 'topLeft' ? 22 : undefined,
                padding: '8px 18px',
                backgroundColor: NEO_COLORS.ink,
                color: NEO_COLORS.white,
                fontFamily,
                fontSize: 20,
                fontWeight: 800,
                letterSpacing: '0.12em',
                textTransform: 'uppercase',
                boxShadow: '4px 4px 0 rgba(239, 34, 199, 0.85)',
              }}
            >
              {tagLabel}
            </div>
          ) : null}
        </div>

        {/* Playful corner-hugging holographic blob & rainbow brush-stroke ribbon */}
        <RainbowCornerRibbon
          corner={cornerA}
          uid={`fr-${palette.id}-${segmentIndex}`}
          scale={0.82}
        />
        <HolographicBlob
          position={cornerB}
          variant={blobVariant}
          size={215}
          opacity={0.92}
        />
      </div>
    </div>
  );
};
