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
import { loadFont } from '@remotion/google-fonts/Inter';
import { Check, ArrowDownLeft, Star } from 'lucide-react';
import { VideoJobProps, VideoSegmentProp } from '../types';
import { SAFE_ZONE } from '../components/SafeZone';
import { AnimatedBackdrop } from '../components/AnimatedBackdrop';
import { FramedMediaCard } from '../components/FramedMediaCard';
import { KeywordVisualCallout } from '../components/KeywordVisualCallout';
import { KaraokeCaptions } from '../components/KaraokeCaptions';
import { AudioLayer } from '../components/AudioLayer';

const { fontFamily: interFont } = loadFont('normal', {
  weights: ['500', '600', '700', '800'],
  subsets: ['latin'],
});
const FONT_FAMILY = `${interFont}, "Segoe UI", sans-serif`;

const TRANSITION_FRAMES = 9;

function extractStepNumber(title: string, idx: number, total: number): string {
  const match = title.match(/\b(0?[1-3])\s*\/\s*0?3\b/);
  if (match) return `${match[1].padStart(2, '0')}/03`;
  if (idx === 0) return 'INTRO';
  if (idx >= total - 1) return 'CHECKOUT';
  return `0${Math.min(3, idx)}/03`;
}

const EditorialSegment: React.FC<{
  seg: VideoSegmentProp;
  idx: number;
  totalSegments: number;
  shortTitle: string;
  priceLabel: string;
  socialProofLabel: string;
  ctaButtonLabel: string;
}> = ({
  seg,
  idx,
  totalSegments,
  shortTitle,
  priceLabel,
  socialProofLabel,
  ctaButtonLabel,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cardSpring = spring({
    frame,
    fps,
    config: { damping: 16, stiffness: 150 },
  });
  const slideUp = interpolate(cardSpring, [0, 1], [34, 0]);
  const exitStart = Math.max(12, seg.durationFrames - 8);
  const exitOp = interpolate(frame, [exitStart, seg.durationFrames], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const stepLabel = extractStepNumber(seg.onScreenTitle, idx, totalSegments);
  const activeStepIndex = Math.min(3, Math.max(1, idx));
  const cleanShortDisplay = Array.from(
    new Map(
      shortTitle
        .replace(/_/g, ' ')
        .split(/\s+/)
        .filter(Boolean)
        .map((w) => [w.toLowerCase(), w])
    ).values()
  ).join(' ');

  const mediaTag =
    seg.mediaType === 'image'
      ? 'DETAIL PRODUK'
      : seg.role === 'proof'
      ? 'ULASAN PEMBELI'
      : 'VIDEO DEMO';

  const directions = ['zoom', 'right', 'left', 'up'] as const;

  return (
    <AbsoluteFill>
      {/* Top Editorial Header & Animated 3-Part Progress Bar */}
      <div
        style={{
          position: 'absolute',
          top: SAFE_ZONE.TOP,
          left: SAFE_ZONE.LEFT,
          right: SAFE_ZONE.RIGHT,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          zIndex: 20,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div
            style={{
              backgroundColor: 'rgba(56, 189, 248, 0.16)',
              border: '1.5px solid rgba(56, 189, 248, 0.5)',
              color: '#38BDF8',
              fontFamily: FONT_FAMILY,
              fontSize: 20,
              fontWeight: 700,
              padding: '6px 14px',
              borderRadius: 999,
              maxWidth: 540,
              overflow: 'hidden',
              whiteSpace: 'nowrap',
              textOverflow: 'ellipsis',
            }}
          >
            {cleanShortDisplay}
          </div>
          <div
            style={{
              color: '#F8FAFC',
              fontFamily: FONT_FAMILY,
              fontSize: 20,
              fontWeight: 800,
              letterSpacing: '0.06em',
            }}
          >
            {stepLabel}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          {[1, 2, 3].map((step) => {
            const filled = seg.role === 'cta' || step <= activeStepIndex;
            return (
              <div
                key={step}
                style={{
                  flex: 1,
                  height: 7,
                  borderRadius: 999,
                  backgroundColor: filled
                    ? '#38BDF8'
                    : 'rgba(148, 163, 184, 0.25)',
                  boxShadow: filled ? '0 0 12px rgba(56, 189, 248, 0.7)' : 'none',
                }}
              />
            );
          })}
        </div>
      </div>

      {/* Studio Framed Media Card with Full In-Out Motion & PiP */}
      <div
        style={{
          position: 'absolute',
          top: 252,
          left: SAFE_ZONE.LEFT,
          right: SAFE_ZONE.RIGHT,
          height: 740,
        }}
      >
        <FramedMediaCard
          mediaType={seg.mediaType}
          mediaSrc={seg.mediaSrc}
          secondaryMediaType={seg.secondaryMediaType}
          secondaryMediaSrc={seg.secondaryMediaSrc}
          durationFrames={seg.durationFrames}
          variant="studio"
          enterDirection={directions[idx % directions.length]}
          kenBurnsMode={idx % 2 === 0 ? 'zoomIn' : 'panLeft'}
          tagLabel={mediaTag}
          pipTagLabel="SPEK DETAIL"
          showPip={Boolean(seg.secondaryMediaSrc)}
          style={{ width: '100%', height: '100%' }}
        />

        {/* Floating Social Proof Pill bottom-left inside studio frame */}
        <div
          style={{
            position: 'absolute',
            bottom: 24,
            left: 24,
            backgroundColor: 'rgba(11, 18, 32, 0.90)',
            border: '1px solid rgba(250, 204, 21, 0.5)',
            color: '#FACC15',
            fontFamily: FONT_FAMILY,
            fontSize: 19,
            fontWeight: 700,
            padding: '6px 14px',
            borderRadius: 12,
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            zIndex: 15,
          }}
        >
          <Star size={18} fill="#FACC15" color="#FACC15" />
          <span>{socialProofLabel}</span>
        </div>
      </div>

      {/* Structured Editorial Infografis Panel with Spring Motion */}
      <div
        style={{
          position: 'absolute',
          top: 1018,
          left: SAFE_ZONE.LEFT,
          right: SAFE_ZONE.RIGHT,
          opacity: exitOp,
          transform: `translateY(${slideUp}px)`,
          background:
            'linear-gradient(145deg, rgba(19, 30, 51, 0.96) 0%, rgba(11, 18, 32, 0.94) 100%)',
          border: '1.5px solid rgba(56, 189, 248, 0.36)',
          borderRadius: 24,
          padding: '18px 24px',
          boxShadow: '0 18px 44px rgba(0, 0, 0, 0.45)',
          zIndex: 20,
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            marginBottom: 12,
          }}
        >
          <div
            style={{
              fontFamily: FONT_FAMILY,
              fontSize: 30,
              fontWeight: 800,
              color: '#F8FAFC',
              lineHeight: 1.2,
            }}
          >
            {seg.onScreenTitle}
          </div>
          <div
            style={{
              backgroundColor: '#38BDF8',
              color: '#0B1220',
              fontFamily: FONT_FAMILY,
              fontSize: 19,
              fontWeight: 800,
              padding: '6px 14px',
              borderRadius: 10,
              whiteSpace: 'nowrap',
            }}
          >
            {priceLabel}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {seg.bulletPoints.slice(0, 2).map((bp, bIdx) => {
            const itemDelay = 4 + bIdx * 6;
            const itemSpring = spring({
              frame: Math.max(0, frame - itemDelay),
              fps,
              config: { damping: 16, stiffness: 180 },
            });
            const itemX = interpolate(itemSpring, [0, 1], [-24, 0]);
            return (
              <div
                key={bIdx}
                style={{
                  opacity: itemSpring,
                  transform: `translateX(${itemX}px)`,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  backgroundColor: 'rgba(15, 23, 42, 0.78)',
                  border: '1px solid rgba(56, 189, 248, 0.16)',
                  padding: '9px 14px',
                  borderRadius: 12,
                }}
              >
                <span
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 8,
                    backgroundColor: 'rgba(56, 189, 248, 0.22)',
                    color: '#38BDF8',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Check size={18} strokeWidth={3} />
                </span>
                <span
                  style={{
                    fontFamily: FONT_FAMILY,
                    fontSize: 23,
                    fontWeight: 600,
                    color: '#E2E8F0',
                  }}
                >
                  {bp}
                </span>
              </div>
            );
          })}
        </div>

        {seg.role === 'cta' && (
          <div
            style={{
              marginTop: 12,
              background: 'linear-gradient(135deg, #38BDF8 0%, #22D3EE 100%)',
              color: '#0B1220',
              fontFamily: FONT_FAMILY,
              fontSize: 23,
              fontWeight: 800,
              padding: '10px 18px',
              borderRadius: 12,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              boxShadow: '0 8px 22px rgba(56, 189, 248, 0.42)',
            }}
          >
            <ArrowDownLeft size={22} strokeWidth={2.8} />
            <span>{ctaButtonLabel}</span>
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};

export const Style3EditorialListicle: React.FC<VideoJobProps> = (props) => {
  const {
    segments,
    words,
    audio,
    durationInFrames,
    shortTitle,
    priceLabel,
    socialProofLabel,
    ctaButtonLabel,
  } = props;

  return (
    <AbsoluteFill style={{ backgroundColor: '#0B1220' }}>
      <AnimatedBackdrop theme="editorial" />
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
                <EditorialSegment
                  seg={seg}
                  idx={idx}
                  totalSegments={segments.length}
                  shortTitle={shortTitle}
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

      <KeywordVisualCallout
        words={words}
        theme="editorial"
        fontFamily={FONT_FAMILY}
        topPx={860}
      />

      <KaraokeCaptions
        words={words}
        variant="editorial"
        fontFamily={FONT_FAMILY}
        bottomPx={SAFE_ZONE.BOTTOM + 12}
      />
    </AbsoluteFill>
  );
};
