import React from 'react';
import { Img, OffthreadVideo, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { SegmentMediaKind } from '../types';

interface SmartMediaProps {
  mediaType: SegmentMediaKind;
  mediaSrc: string;
  durationFrames: number;
  fitMode?: 'cover' | 'contain';
  kenBurnsMode?: 'zoomIn' | 'zoomOut' | 'panLeft' | 'panRight' | 'none';
  borderRadius?: number;
  style?: React.CSSProperties;
}

export function resolveAssetSrc(src: string): string {
  if (!src) return '';
  if (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('data:')) {
    return src;
  }
  return staticFile(src.replace(/^\/+/, ''));
}

export const SmartMedia: React.FC<SmartMediaProps> = ({
  mediaType,
  mediaSrc,
  durationFrames,
  fitMode = 'cover',
  kenBurnsMode = 'zoomIn',
  borderRadius = 0,
  style,
}) => {
  const frame = useCurrentFrame();
  const safeDur = Math.max(15, durationFrames);
  const progress = Math.min(1, Math.max(0, frame / safeDur));

  // Keep photo Ken Burns ultra-subtle (max 3%) so product is never cropped
  const photoScale =
    kenBurnsMode === 'none'
      ? 1.0
      : kenBurnsMode === 'zoomIn'
      ? interpolate(progress, [0, 1], [1.0, 1.035])
      : kenBurnsMode === 'zoomOut'
      ? interpolate(progress, [0, 1], [1.035, 1.0])
      : 1.025;

  const photoTranslateX =
    kenBurnsMode === 'panLeft'
      ? interpolate(progress, [0, 1], [8, -8])
      : kenBurnsMode === 'panRight'
      ? interpolate(progress, [0, 1], [-8, 8])
      : 0;

  if (!mediaSrc) {
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          borderRadius,
          background: 'linear-gradient(135deg, #1E293B 0%, #0F172A 100%)',
          ...style,
        }}
      />
    );
  }

  const resolved = resolveAssetSrc(mediaSrc);

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        borderRadius,
        backgroundColor: '#0B0F19',
        ...style,
      }}
    >
      {mediaType === 'image' && fitMode === 'contain' && (
        <Img
          src={resolved}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            filter: 'blur(26px) brightness(0.42)',
            transform: 'scale(1.14)',
          }}
        />
      )}

      {mediaType === 'video' ? (
        <OffthreadVideo
          src={resolved}
          muted
          style={{
            width: '100%',
            height: '100%',
            objectFit: fitMode,
            objectPosition: 'center center',
          }}
        />
      ) : (
        <Img
          src={resolved}
          style={{
            position: 'relative',
            width: '100%',
            height: '100%',
            objectFit: fitMode,
            objectPosition: 'center center',
            transform: `scale(${photoScale}) translateX(${photoTranslateX}px)`,
            transformOrigin: 'center center',
          }}
        />
      )}
    </div>
  );
};
