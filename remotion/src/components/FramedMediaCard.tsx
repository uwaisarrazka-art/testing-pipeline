import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { SegmentMediaKind } from '../types';
import { SmartMedia } from './SmartMedia';

export type FrameVariant = 'polaroid' | 'phone' | 'studio';

interface FramedMediaCardProps {
  mediaType: SegmentMediaKind;
  mediaSrc: string;
  secondaryMediaType?: SegmentMediaKind;
  secondaryMediaSrc?: string;
  durationFrames: number;
  variant: FrameVariant;
  enterDirection?: 'up' | 'left' | 'right' | 'zoom';
  kenBurnsMode?: 'zoomIn' | 'zoomOut' | 'panLeft' | 'panRight';
  tagLabel?: string;
  pipTagLabel?: string;
  showPip?: boolean;
  style?: React.CSSProperties;
}

export const FramedMediaCard: React.FC<FramedMediaCardProps> = ({
  mediaType,
  mediaSrc,
  secondaryMediaType,
  secondaryMediaSrc,
  durationFrames,
  variant,
  enterDirection = 'up',
  kenBurnsMode = 'zoomIn',
  tagLabel,
  pipTagLabel = 'DETAIL',
  showPip = false,
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Smooth spring entrance
  const enter = spring({
    frame,
    fps,
    config: { damping: 16, stiffness: 140, mass: 0.9 },
  });

  // Smooth spring exit in the last 9 frames of the segment
  const exitStart = Math.max(12, durationFrames - 9);
  const exitProgress = interpolate(frame, [exitStart, durationFrames], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Subtle continuous floating motion
  const floatY = Math.sin(frame * 0.08) * 5;
  const baseTilt = variant === 'polaroid' ? -1.1 : variant === 'phone' ? 0.8 : 0;
  const liveTilt = baseTilt + Math.sin(frame * 0.05) * 0.45;

  const enterTx =
    enterDirection === 'left'
      ? interpolate(enter, [0, 1], [-110, 0])
      : enterDirection === 'right'
      ? interpolate(enter, [0, 1], [110, 0])
      : 0;
  const enterTy =
    enterDirection === 'up' ? interpolate(enter, [0, 1], [90, 0]) : 0;
  const enterScale =
    enterDirection === 'zoom'
      ? interpolate(enter, [0, 1], [0.82, 1])
      : interpolate(enter, [0, 1], [0.92, 1]);

  const exitScale = interpolate(exitProgress, [0, 1], [1, 0.93]);
  const exitTy = interpolate(exitProgress, [0, 1], [0, -34]);
  const opacity =
    interpolate(frame, [0, 6], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }) * interpolate(exitProgress, [0, 1], [1, 0]);

  // Glossy reflection sweep across frame
  const glossX = interpolate(frame % 110, [0, 55, 110], [-260, 1100, 1100]);

  const frameStyles: Record<FrameVariant, React.CSSProperties> = {
    polaroid: {
      padding: 16,
      borderRadius: 34,
      background:
        'linear-gradient(145deg, rgba(255, 250, 245, 0.95) 0%, rgba(254, 240, 228, 0.92) 100%)',
      border: '2px solid rgba(253, 186, 116, 0.65)',
      boxShadow:
        '0 28px 70px rgba(0, 0, 0, 0.46), 0 0 0 1px rgba(255,255,255,0.45) inset',
    },
    phone: {
      padding: 12,
      borderRadius: 36,
      background:
        'linear-gradient(145deg, rgba(32, 22, 20, 0.96) 0%, rgba(17, 17, 17, 0.98) 100%)',
      border: '3px solid rgba(255, 214, 0, 0.72)',
      boxShadow:
        '0 26px 65px rgba(238, 77, 45, 0.34), 0 12px 30px rgba(0,0,0,0.6)',
    },
    studio: {
      padding: 10,
      borderRadius: 30,
      background:
        'linear-gradient(145deg, rgba(30, 41, 59, 0.90) 0%, rgba(15, 23, 42, 0.95) 100%)',
      border: '2px solid rgba(56, 189, 248, 0.55)',
      boxShadow:
        '0 28px 65px rgba(0, 0, 0, 0.55), 0 0 36px rgba(56, 189, 248, 0.18)',
    },
  };

  // Secondary PiP floating card animation (enters slightly after main card)
  const pipEnter = spring({
    frame: Math.max(0, frame - 8),
    fps,
    config: { damping: 14, stiffness: 160 },
  });
  const pipScale = interpolate(pipEnter, [0, 1], [0.65, 1]) * exitScale;
  const pipTx = interpolate(pipEnter, [0, 1], [70, 0]);
  const pipFloat = Math.cos(frame * 0.09) * 6;
  const hasSecondary = Boolean(secondaryMediaSrc);

  return (
    <div
      style={{
        position: 'relative',
        opacity,
        transform: `translate(${enterTx}px, ${enterTy + floatY + exitTy}px) scale(${
          enterScale * exitScale
        }) rotate(${liveTilt}deg)`,
        transformOrigin: 'center center',
        ...style,
      }}
    >
      {/* Main Designer Frame */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          boxSizing: 'border-box',
          ...frameStyles[variant],
        }}
      >
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: '100%',
            borderRadius: variant === 'polaroid' ? 22 : 24,
            overflow: 'hidden',
          }}
        >
          <SmartMedia
            mediaType={mediaType}
            mediaSrc={mediaSrc}
            durationFrames={durationFrames}
            fitMode="cover"
            kenBurnsMode={kenBurnsMode}
            borderRadius={variant === 'polaroid' ? 22 : 24}
          />

          {/* Subtle glossy reflection sweep */}
          <div
            style={{
              position: 'absolute',
              top: -80,
              left: glossX,
              width: 160,
              height: '140%',
              transform: 'rotate(22deg)',
              background:
                'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.22) 50%, transparent 100%)',
              pointerEvents: 'none',
            }}
          />

          {/* Top-left refined media chip */}
          {tagLabel ? (
            <div
              style={{
                position: 'absolute',
                top: 16,
                left: 16,
                padding: '7px 16px',
                borderRadius: 999,
                backgroundColor:
                  variant === 'polaroid'
                    ? 'rgba(41, 37, 36, 0.78)'
                    : variant === 'phone'
                    ? 'rgba(238, 77, 45, 0.92)'
                    : 'rgba(11, 18, 32, 0.84)',
                border:
                  variant === 'studio'
                    ? '1px solid rgba(56, 189, 248, 0.55)'
                    : '1px solid rgba(255,255,255,0.28)',
                color: '#FFFFFF',
                fontSize: 18,
                fontWeight: 800,
                letterSpacing: '0.05em',
                backdropFilter: 'blur(8px)',
                boxShadow: '0 6px 18px rgba(0,0,0,0.32)',
              }}
            >
              {tagLabel}
            </div>
          ) : null}
        </div>
      </div>

      {/* Optional Overlapping Floating PiP Card */}
      {showPip && hasSecondary && secondaryMediaSrc ? (
        <div
          style={{
            position: 'absolute',
            right: -18,
            bottom: -24,
            width: 245,
            height: 295,
            borderRadius: 24,
            padding: 8,
            background:
              variant === 'polaroid'
                ? '#FFFBF5'
                : variant === 'phone'
                ? '#FFD600'
                : 'rgba(15, 23, 42, 0.96)',
            border:
              variant === 'studio'
                ? '2px solid #38BDF8'
                : variant === 'phone'
                ? '2px solid #EE4D2D'
                : '2px solid #D97757',
            boxShadow: '0 18px 42px rgba(0,0,0,0.52)',
            transform: `translate(${pipTx}px, ${pipFloat}px) scale(${pipScale}) rotate(3.2deg)`,
            zIndex: 12,
          }}
        >
          <div
            style={{
              position: 'relative',
              width: '100%',
              height: '100%',
              borderRadius: 18,
              overflow: 'hidden',
            }}
          >
            <SmartMedia
              mediaType={secondaryMediaType || 'image'}
              mediaSrc={secondaryMediaSrc}
              durationFrames={durationFrames}
              fitMode="cover"
              kenBurnsMode="zoomOut"
              borderRadius={18}
            />
            <div
              style={{
                position: 'absolute',
                left: 10,
                bottom: 10,
                padding: '4px 10px',
                borderRadius: 8,
                backgroundColor:
                  variant === 'phone'
                    ? '#111111'
                    : variant === 'studio'
                    ? '#38BDF8'
                    : '#D97757',
                color: variant === 'studio' ? '#0B1220' : '#FFFFFF',
                fontSize: 15,
                fontWeight: 800,
                letterSpacing: '0.04em',
              }}
            >
              {pipTagLabel}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
