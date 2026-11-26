import React from 'react';
import { Audio, Sequence, interpolate } from 'remotion';
import { AudioProps, VideoSegmentProp } from '../types';
import { resolveAssetSrc } from './SmartMedia';

export const AudioLayer: React.FC<{
  audio: AudioProps;
  segments: VideoSegmentProp[];
  durationInFrames: number;
}> = ({ audio, segments, durationInFrames }) => {
  const baseBgmVol = Math.min(0.45, Math.max(0.05, audio.bgmVolume || 0.14));

  return (
    <>
      {audio.voSrc ? (
        <Audio src={resolveAssetSrc(audio.voSrc)} volume={1.0} />
      ) : null}

      {audio.bgmSrc ? (
        <Audio
          src={resolveAssetSrc(audio.bgmSrc)}
          loop
          volume={(frame) => {
            const fadeIn = interpolate(frame, [0, 12], [0, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            });
            const fadeOut = interpolate(
              frame,
              [Math.max(1, durationInFrames - 24), durationInFrames],
              [1, 0],
              { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
            );
            return baseBgmVol * fadeIn * fadeOut;
          }}
        />
      ) : null}

      {segments.map((seg) => {
        const sfxKey = seg.sfxName;
        if (!sfxKey || !audio.sfxMap || !audio.sfxMap[sfxKey]) return null;
        const sfxSrc = audio.sfxMap[sfxKey];
        if (!sfxSrc) return null;
        return (
          <Sequence key={`sfx-${seg.id}`} from={seg.startFrame} durationInFrames={28}>
            <Audio src={resolveAssetSrc(sfxSrc)} volume={0.26} />
          </Sequence>
        );
      })}
    </>
  );
};
