import React from 'react';
import {
  AbsoluteFill,
  Sequence,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { loadFont } from '@remotion/google-fonts/PlusJakartaSans';
import { VideoJobProps, VideoSegmentProp } from '../types';
import { SAFE_ZONE, SafeZoneOverlay } from '../components/SafeZone';
import { SmartMedia } from '../components/SmartMedia';
import { KaraokeCaptions } from '../components/KaraokeCaptions';
import { AudioLayer } from '../components/AudioLayer';

const { fontFamily: plusJakartaFont } = loadFont('normal', {
  weights: ['500', '600', '700', '800'],
  subsets: ['latin'],
});
const FONT_FAMILY = `${plusJakartaFont}, "Segoe UI", sans-serif`;

const SegmentVisual: React.FC<{
  seg: VideoSegmentProp;
  idx: number;
  hookBadge: string;
  priceLabel: string;
  socialProofLabel: string;
  ctaButtonLabel: string;
}> = ({ seg, idx, hookBadge, priceLabel, socialProofLabel, ctaButtonLabel }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enterSpring = spring({
    frame,
    fps,
    config: { damping: 18, stiffness: 120 },
  });
  const opacity = interpolate(frame, [0, 8], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const cardTranslateY = interpolate(enterSpring, [0, 1], [22, 0]);
  const kenBurnsModes = ['zoomIn', 'panRight', 'zoomOut', 'panLeft'] as const;

  return (
    <AbsoluteFill style={{ opacity }}>
      <SmartMedia
        mediaType={seg.mediaType}
        mediaSrc={seg.mediaSrc}
        durationFrames={seg.durationFrames}
        fitMode="cover"
        kenBurnsMode={kenBurnsModes[idx % kenBurnsModes.length]}
      />

      {/* Warm aesthetic gradient overlay for clear typography */}
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(180deg, rgba(28, 25, 23, 0.52) 0%, rgba(28, 25, 23, 0.08) 38%, rgba(28, 25, 23, 0.16) 62%, rgba(28, 25, 23, 0.72) 100%)',
        }}
      />

      <SafeZoneOverlay style={{ justifyContent: 'space-between' }}>
        {/* Top Floating Diary Pill / Glass Card */}
        <div
          style={{
            transform: `translateY(${cardTranslateY}px)`,
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
            alignItems: 'flex-start',
          }}
        >
          {seg.role === 'hook' ? (
            <div
              style={{
                backgroundColor: '#FAF6F0',
                color: '#292524',
                padding: '16px 26px',
                borderRadius: 24,
                boxShadow: '0 12px 32px rgba(0, 0, 0, 0.25)',
                border: '2px solid rgba(217, 119, 87, 0.45)',
                maxWidth: 840,
              }}
            >
              <div
                style={{
                  fontFamily: FONT_FAMILY,
                  fontSize: 22,
                  fontWeight: 700,
                  color: '#D97757',
                  letterSpacing: '0.04em',
                  textTransform: 'uppercase',
                  marginBottom: 6,
                }}
              >
                Catatan Harian • Spill Jujur
              </div>
              <div
                style={{
                  fontFamily: FONT_FAMILY,
                  fontSize: 38,
                  fontWeight: 800,
                  lineHeight: 1.22,
                }}
              >
                {hookBadge}
              </div>
            </div>
          ) : (
            <div
              style={{
                backgroundColor: 'rgba(255, 251, 245, 0.9)',
                backdropFilter: 'blur(14px)',
                color: '#292524',
                padding: '18px 26px',
                borderRadius: 24,
                boxShadow: '0 14px 36px rgba(0, 0, 0, 0.22)',
                border: '1px solid rgba(255, 255, 255, 0.65)',
                maxWidth: 840,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  marginBottom: 8,
                }}
              >
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    backgroundColor: '#D97757',
                    display: 'inline-block',
                  }}
                />
                <span
                  style={{
                    fontFamily: FONT_FAMILY,
                    fontSize: 21,
                    fontWeight: 700,
                    color: '#9A3412',
                  }}
                >
                  {seg.role === 'proof' ? socialProofLabel : priceLabel}
                </span>
              </div>

              <div
                style={{
                  fontFamily: FONT_FAMILY,
                  fontSize: 34,
                  fontWeight: 800,
                  lineHeight: 1.2,
                  marginBottom: seg.bulletPoints.length ? 10 : 0,
                }}
              >
                {seg.onScreenTitle}
              </div>

              {seg.bulletPoints.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {seg.bulletPoints.slice(0, 2).map((bp, bIdx) => (
                    <div
                      key={bIdx}
                      style={{
                        fontFamily: FONT_FAMILY,
                        fontSize: 24,
                        fontWeight: 600,
                        color: '#44403C',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <span style={{ color: '#D97757', fontWeight: 800 }}>•</span>
                      <span>{bp}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Bottom-left soft CTA guide inside safe zone */}
        {seg.role === 'cta' && (
          <div
            style={{
              alignSelf: 'flex-start',
              marginBottom: 155,
              backgroundColor: 'rgba(250, 246, 240, 0.95)',
              color: '#292524',
              padding: '16px 24px',
              borderRadius: 22,
              border: '2px solid #D97757',
              boxShadow: '0 14px 32px rgba(0,0,0,0.32)',
              display: 'flex',
              alignItems: 'center',
              gap: 14,
            }}
          >
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 14,
                backgroundColor: '#D97757',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: FONT_FAMILY,
                fontSize: 26,
                fontWeight: 800,
              }}
            >
              ↙
            </div>
            <div>
              <div
                style={{
                  fontFamily: FONT_FAMILY,
                  fontSize: 27,
                  fontWeight: 800,
                  color: '#1C1917',
                }}
              >
                {ctaButtonLabel}
              </div>
              <div
                style={{
                  fontFamily: FONT_FAMILY,
                  fontSize: 22,
                  fontWeight: 700,
                  color: '#B45309',
                }}
              >
                {priceLabel}
              </div>
            </div>
          </div>
        )}
      </SafeZoneOverlay>
    </AbsoluteFill>
  );
};

export const Style1PovUgc: React.FC<VideoJobProps> = (props) => {
  const { segments, words, audio, durationInFrames, hookBadge, priceLabel, socialProofLabel, ctaButtonLabel } =
    props;

  return (
    <AbsoluteFill style={{ backgroundColor: '#1C1917' }}>
      <AudioLayer audio={audio} segments={segments} durationInFrames={durationInFrames} />

      {segments.map((seg, idx) => (
        <Sequence
          key={seg.id}
          from={seg.startFrame}
          durationInFrames={Math.max(1, seg.durationFrames)}
        >
          <SegmentVisual
            seg={seg}
            idx={idx}
            hookBadge={hookBadge}
            priceLabel={priceLabel}
            socialProofLabel={socialProofLabel}
            ctaButtonLabel={ctaButtonLabel}
          />
        </Sequence>
      ))}

      <KaraokeCaptions
        words={words}
        variant="ugc"
        fontFamily={FONT_FAMILY}
        bottomPx={SAFE_ZONE.BOTTOM + 18}
      />
    </AbsoluteFill>
  );
};
