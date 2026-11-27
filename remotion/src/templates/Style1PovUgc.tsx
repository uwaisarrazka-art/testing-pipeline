import React from 'react';
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { TransitionSeries, linearTiming } from '@remotion/transitions';
import { fade } from '@remotion/transitions/fade';
import { slide } from '@remotion/transitions/slide';
import { loadFont } from '@remotion/google-fonts/PlusJakartaSans';
import { Sparkles, ShoppingBag, ArrowDownLeft } from 'lucide-react';
import { VideoJobProps, VideoSegmentProp } from '../types';
import { SAFE_ZONE, SafeZoneOverlay } from '../components/SafeZone';
import { AnimatedBackdrop } from '../components/AnimatedBackdrop';
import { FramedMediaCard } from '../components/FramedMediaCard';
import { KeywordVisualCallout } from '../components/KeywordVisualCallout';
import { KaraokeCaptions } from '../components/KaraokeCaptions';
import { AudioLayer } from '../components/AudioLayer';

const { fontFamily: plusJakartaFont } = loadFont('normal', {
  weights: ['500', '600', '700', '800'],
  subsets: ['latin'],
});
const FONT_FAMILY = `${plusJakartaFont}, "Segoe UI", sans-serif`;

const TRANSITION_FRAMES = 10;

const BeautySegmentVisual: React.FC<{
  seg: VideoSegmentProp;
  idx: number;
  hookBadge: string;
  priceLabel: string;
  socialProofLabel: string;
  ctaButtonLabel: string;
}> = ({ seg, idx, hookBadge, priceLabel, socialProofLabel, ctaButtonLabel }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const headerSpring = spring({
    frame,
    fps,
    config: { damping: 16, stiffness: 145 },
  });
  const headerY = interpolate(headerSpring, [0, 1], [-36, 0]);
  const headerOp = interpolate(frame, [0, 7], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const ctaSpring = spring({
    frame: Math.max(0, frame - 6),
    fps,
    config: { damping: 13, stiffness: 170 },
  });
  const ctaPulse = 1 + Math.sin(frame * 0.22) * 0.03;

  const directions = ['up', 'right', 'zoom', 'left'] as const;
  const kenBurnsModes = ['zoomIn', 'panRight', 'zoomOut', 'panLeft'] as const;
  const mediaTag =
    seg.role === 'hook'
      ? 'BEAUTY PICK'
      : seg.role === 'proof'
      ? 'REAL REVIEW'
      : seg.mediaType === 'image'
      ? 'DETAIL ESTETIK'
      : 'LIVE DEMO';

  return (
    <AbsoluteFill>
      {/* Top Floating Beauty Diary Card inside Safe Zone */}
      <SafeZoneOverlay style={{ justifyContent: 'space-between' }}>
        <div
          style={{
            opacity: headerOp,
            transform: `translateY(${headerY}px)`,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            alignItems: 'flex-start',
            zIndex: 20,
          }}
        >
          {seg.role === 'hook' ? (
            <div
              style={{
                background:
                  'linear-gradient(135deg, rgba(255, 250, 245, 0.96) 0%, rgba(254, 242, 232, 0.94) 100%)',
                color: '#292524',
                padding: '16px 26px',
                borderRadius: 26,
                boxShadow: '0 16px 38px rgba(0, 0, 0, 0.34)',
                border: '2px solid rgba(224, 122, 95, 0.55)',
                maxWidth: 850,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  fontFamily: FONT_FAMILY,
                  fontSize: 20,
                  fontWeight: 800,
                  color: '#C2410C',
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  marginBottom: 6,
                }}
              >
                <Sparkles size={20} color="#E07A5F" />
                <span>Spill Jujur • Beauty Daily</span>
              </div>
              <div
                style={{
                  fontFamily: FONT_FAMILY,
                  fontSize: 36,
                  fontWeight: 800,
                  lineHeight: 1.2,
                }}
              >
                {hookBadge}
              </div>
            </div>
          ) : (
            <div
              style={{
                background:
                  'linear-gradient(135deg, rgba(255, 251, 245, 0.93) 0%, rgba(255, 244, 234, 0.89) 100%)',
                backdropFilter: 'blur(14px)',
                color: '#292524',
                padding: '16px 24px',
                borderRadius: 24,
                boxShadow: '0 16px 36px rgba(0, 0, 0, 0.28)',
                border: '1.5px solid rgba(253, 186, 116, 0.6)',
                maxWidth: 850,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  marginBottom: 6,
                }}
              >
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    backgroundColor: '#E07A5F',
                    display: 'inline-block',
                  }}
                />
                <span
                  style={{
                    fontFamily: FONT_FAMILY,
                    fontSize: 20,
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
                  fontSize: 32,
                  fontWeight: 800,
                  lineHeight: 1.18,
                  marginBottom: seg.bulletPoints.length ? 8 : 0,
                }}
              >
                {seg.onScreenTitle}
              </div>

              {seg.bulletPoints.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {seg.bulletPoints.slice(0, 2).map((bp, bIdx) => {
                    const pillOp = interpolate(frame, [4 + bIdx * 6, 10 + bIdx * 6], [0, 1], {
                      extrapolateLeft: 'clamp',
                      extrapolateRight: 'clamp',
                    });
                    return (
                      <span
                        key={bIdx}
                        style={{
                          opacity: pillOp,
                          fontFamily: FONT_FAMILY,
                          fontSize: 20,
                          fontWeight: 700,
                          color: '#7C2D12',
                          backgroundColor: 'rgba(253, 186, 116, 0.28)',
                          border: '1px solid rgba(224, 122, 95, 0.45)',
                          padding: '4px 12px',
                          borderRadius: 999,
                        }}
                      >
                        ✦ {bp}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Center-Focused Framed Media Card (not flat full-screen!) */}
        <div
          style={{
            position: 'absolute',
            top: 235,
            left: 10,
            right: 10,
            height: 830,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <FramedMediaCard
            mediaType={seg.mediaType}
            mediaSrc={seg.mediaSrc}
            secondaryMediaType={seg.secondaryMediaType}
            secondaryMediaSrc={seg.secondaryMediaSrc}
            durationFrames={seg.durationFrames}
            variant="polaroid"
            enterDirection={directions[idx % directions.length]}
            kenBurnsMode={kenBurnsModes[idx % kenBurnsModes.length]}
            tagLabel={mediaTag}
            pipTagLabel={seg.role === 'proof' ? 'REAL BUYER' : 'CLOSE-UP'}
            showPip={Boolean(seg.secondaryMediaSrc)}
            style={{ width: '94%', height: '94%' }}
          />
        </div>

        {/* Bottom-left soft luxury CTA pill inside safe zone */}
        {seg.role === 'cta' ? (
          <div
            style={{
              alignSelf: 'flex-start',
              marginBottom: 155,
              transform: `scale(${interpolate(ctaSpring, [0, 1], [0.78, 1]) * ctaPulse})`,
              background:
                'linear-gradient(135deg, rgba(255, 250, 245, 0.97) 0%, rgba(254, 236, 220, 0.95) 100%)',
              color: '#292524',
              padding: '15px 24px',
              borderRadius: 24,
              border: '2.5px solid #E07A5F',
              boxShadow: '0 16px 36px rgba(0,0,0,0.42)',
              display: 'flex',
              alignItems: 'center',
              gap: 14,
              zIndex: 25,
            }}
          >
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 16,
                background: 'linear-gradient(135deg, #E07A5F 0%, #C2410C 100%)',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ShoppingBag size={26} />
            </div>
            <div>
              <div
                style={{
                  fontFamily: FONT_FAMILY,
                  fontSize: 26,
                  fontWeight: 800,
                  color: '#1C1917',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <ArrowDownLeft size={22} color="#E07A5F" />
                <span>{ctaButtonLabel}</span>
              </div>
              <div
                style={{
                  fontFamily: FONT_FAMILY,
                  fontSize: 21,
                  fontWeight: 700,
                  color: '#B45309',
                }}
              >
                {priceLabel}
              </div>
            </div>
          </div>
        ) : (
          <div />
        )}
      </SafeZoneOverlay>
    </AbsoluteFill>
  );
};

export const Style1PovUgc: React.FC<VideoJobProps> = (props) => {
  const {
    segments,
    words,
    audio,
    durationInFrames,
    hookBadge,
    priceLabel,
    socialProofLabel,
    ctaButtonLabel,
  } = props;

  return (
    <AbsoluteFill style={{ backgroundColor: '#1C1917' }}>
      <AnimatedBackdrop theme="beauty" />
      <AudioLayer
        audio={audio}
        segments={segments}
        words={words}
        durationInFrames={durationInFrames}
      />

      <TransitionSeries>
        {segments.map((seg, idx) => {
          const isLast = idx === segments.length - 1;
          const seqDur = Math.max(
            TRANSITION_FRAMES + 2,
            seg.durationFrames + (isLast ? 0 : TRANSITION_FRAMES)
          );
          return (
            <React.Fragment key={seg.id}>
              <TransitionSeries.Sequence durationInFrames={seqDur}>
                <BeautySegmentVisual
                  seg={seg}
                  idx={idx}
                  hookBadge={hookBadge}
                  priceLabel={priceLabel}
                  socialProofLabel={socialProofLabel}
                  ctaButtonLabel={ctaButtonLabel}
                />
              </TransitionSeries.Sequence>
              {!isLast && (
                <TransitionSeries.Transition
                  presentation={
                    idx % 2 === 0
                      ? slide({ direction: 'from-right' })
                      : fade()
                  }
                  timing={linearTiming({ durationInFrames: TRANSITION_FRAMES })}
                />
              )}
            </React.Fragment>
          );
        })}
      </TransitionSeries>

      {/* Word-triggered animated visual callouts (400ml, BPA Free, Anti Bocor, etc.) */}
      <KeywordVisualCallout
        words={words}
        theme="beauty"
        fontFamily={FONT_FAMILY}
        topPx={1160}
      />

      <KaraokeCaptions
        words={words}
        variant="ugc"
        fontFamily={FONT_FAMILY}
        bottomPx={SAFE_ZONE.BOTTOM + 16}
      />
    </AbsoluteFill>
  );
};
