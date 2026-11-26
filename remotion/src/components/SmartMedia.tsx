import React from 'react';
import { Img, OffthreadVideo, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { SegmentMediaKind } from '../types';

interface SmartMediaProps {
  mediaType: SegmentMediaKind;
  mediaSrc: string;
  durationFrames: number;
  fitMode?: 'cover' | 'contain';
  kenBurnsMode?: 'zoomIn' | 'zoomOut' | 'panLeft' | 'panRight';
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

  const scale =
    kenBurnsMode === 'zoomIn'
      ? interpolate(progress, [0, 1], [1.0, 1.09])
      : kenBurnsMode === 'zoomOut'
      ? interpolate(progress, [0, 1], [1.09, 1.0])
      : 1.06;

  const translateX =
    kenBurnsMode === 'panLeft'
      ? interpolate(progress, [0, 1], [16, -16])
      : kenBurnsMode === 'panRight'
      ? interpolate(progress, [0, 1], [-16, 16])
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
        backgroundColor: '#0F172A',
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
            filter: 'blur(26px) brightness(0.45)',
            transform: 'scale(1.16)',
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
            transform: `scale(${kenBurnsMode === 'zoomOut' ? 1.02 : 1.0})`,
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
            transform: `scale(${scale}) translateX(${translateX}px)`,
            transformOrigin: 'center center',
          }}
        />
      )}
    </div>
  );
};
