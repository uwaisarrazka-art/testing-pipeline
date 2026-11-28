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
import { LayoutMode, VideoJobProps, VideoSegmentProp } from '../types';
import { AnimatedBackdrop, BackdropPalette, resolveBackdropPalette } from '../components/AnimatedBackdrop';
import { HeroMediaStage } from '../components/HeroMediaStage';
import { KeywordVisualCallout } from '../components/KeywordVisualCallout';
import { KaraokeCaptions } from '../components/KaraokeCaptions';
import { AudioLayer } from '../components/AudioLayer';

const { fontFamily: interFont } = loadFont('normal', {
  weights: ['600', '700', '800', '900'],
  subsets: ['latin'],
});
const FONT_FAMILY = `${interFont}, "Segoe UI", sans-serif`;

const TRANSITION_FRAMES = 9;

function extractStepNumber(title: string, idx: number, total: number): string {
  const match = title.match(/\b(0?[1-3])\s*\/\s*0?3\b/);
  if (match) return `${match[1].padStart(2, '0')}/03`;
  if (idx === 0) return '3 ALASAN';
  if (idx >= total - 1) return 'CHECKOUT';
  return `0${Math.min(3, idx)}/03`;
}

const EditorialSegment: React.FC<{
  seg: VideoSegmentProp;
  idx: number;
  totalSegments: number;
  layoutMode: LayoutMode;
  palette: BackdropPalette;
  hookBadge: string;
  priceLabel: string;
  socialProofLabel: string;
  ctaButtonLabel: string;
}> = ({
  seg,
  idx,
  totalSegments,
  layoutMode,
  palette,
  hookBadge,
  priceLabel,
  socialProofLabel,
  ctaButtonLabel,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cardSpring = spring({
    frame,
    fps,
    config: { damping: 16, stiffness: 155 },
  });
  const slideDown = interpolate(cardSpring, [0, 1], [-28, 0]);
  const headerOp = interpolate(frame, [0, 6], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const stepLabel = extractStepNumber(seg.onScreenTitle, idx, totalSegments);
  const activeStepIndex = Math.min(3, Math.max(1, idx));

  const mediaTag =
    seg.mediaType === 'image'
      ? 'DETAIL PRODUK'
      : seg.role === 'proof'
      ? 'ULASAN PEMBELI'
      : 'VIDEO DEMO';

  const directions = ['zoom', 'right', 'left', 'up'] as const;
  const cleanTitle = seg.role === 'hook' ? hookBadge : seg.onScreenTitle;

  return (
    <AbsoluteFill>
      {/* Hero Media Stage — LARGE portrait frame (<=5.5% crop) OR Fullscreen (0% crop) */}
      <HeroMediaStage
        layoutMode={layoutMode}
        mediaType={seg.mediaType}
        mediaSrc={seg.mediaSrc}
        mediaWidth={seg.mediaWidth}
        mediaHeight={seg.mediaHeight}
        durationFrames={seg.durationFrames}
        palette={palette}
        enterDirection={directions[idx % directions.length]}
        kenBurnsMode={idx % 2 === 0 ? 'zoomIn' : 'panLeft'}
        tagLabel={layoutMode === 'framed' ? mediaTag : undefined}
        heroTop={330}
        heroHeight={1145}
      />

      {/* Top Editorial Header: Progress Bar + BIG 46px Title + Bullets */}
      <div
        style={{
          position: 'absolute',
          top: 102,
          left: 38,
          right: 38,
          opacity: headerOp,
          transform: `translateY(${slideDown}px)`,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          zIndex: 30,
          pointerEvents: 'none',
        }}
      >
        {/* 3-Step Progress Bar */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ display: 'flex', gap: 8, flex: 1 }}>
            {[1, 2, 3].map((step) => {
              const filled = seg.role === 'cta' || (idx > 0 && step <= activeStepIndex);
              return (
                <div
                  key={step}
                  style={{
                    flex: 1,
                    height: 9,
                    borderRadius: 999,
                    backgroundColor: filled
                      ? palette.accent
                      : 'rgba(255, 255, 255, 0.28)',
                    boxShadow: filled ? `0 0 14px ${palette.accent}` : 'none',
                  }}
                />
              );
            })}
          </div>
          <div
            style={{
              backgroundColor: palette.accent,
              color: '#0B1220',
              fontFamily: FONT_FAMILY,
              fontSize: 23,
              fontWeight: 900,
              padding: '5px 14px',
              borderRadius: 10,
              letterSpacing: '0.04em',
              whiteSpace: 'nowrap',
            }}
          >
            {stepLabel}
          </div>
        </div>

        {/* High-Contrast Editorial Title Panel */}
        <div
          style={{
            background: 'linear-gradient(145deg, rgba(12, 18, 34, 0.90) 0%, rgba(8, 12, 24, 0.88) 100%)',
            backdropFilter: 'blur(12px)',
            border: `2.5px solid ${palette.borderGlow}`,
            borderRadius: 24,
            padding: '15px 24px',
            boxShadow: '0 16px 40px rgba(0, 0, 0, 0.48)',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
              marginBottom: 6,
            }}
          >
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                color: '#FACC15',
                fontFamily: FONT_FAMILY,
                fontSize: 22,
                fontWeight: 800,
              }}
            >
              <Star size={20} fill="#FACC15" color="#FACC15" />
              <span>{socialProofLabel.split('(')[0].trim()}</span>
            </div>
            <div
              style={{
                backgroundColor: palette.accent,
                color: '#0B1220',
                fontFamily: FONT_FAMILY,
                fontSize: 24,
                fontWeight: 900,
                padding: '4px 14px',
                borderRadius: 10,
                whiteSpace: 'nowrap',
              }}
            >
              {priceLabel}
            </div>
          </div>

          <div
            style={{
              fontFamily: FONT_FAMILY,
              fontSize: seg.role === 'hook' ? 46 : 42,
              fontWeight: 900,
              color: '#FFFFFF',
              lineHeight: 1.14,
            }}
          >
            {cleanTitle}
          </div>

          {seg.bulletPoints.length > 0 && seg.role !== 'hook' && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 10 }}>
              {seg.bulletPoints.slice(0, 2).map((bp, bIdx) => (
                <div
                  key={bIdx}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    backgroundColor: 'rgba(255, 255, 255, 0.11)',
                    border: `1.5px solid ${palette.borderGlow}`,
                    padding: '5px 14px',
                    borderRadius: 12,
                  }}
                >
                  <Check size={20} strokeWidth={3} color={palette.accent} />
                  <span
                    style={{
                      fontFamily: FONT_FAMILY,
                      fontSize: 23,
                      fontWeight: 700,
                      color: '#F1F5F9',
                    }}
                  >
                    {bp}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom CTA Pill on final segment */}
      {seg.role === 'cta' && (
        <div
          style={{
            position: 'absolute',
            left: 38,
            bottom: 480,
            background: `linear-gradient(135deg, ${palette.accent} 0%, #FFFFFF 170%)`,
            color: '#0B1220',
            fontFamily: FONT_FAMILY,
            fontSize: 31,
            fontWeight: 900,
            padding: '16px 26px',
            borderRadius: 22,
            border: '3px solid #FFFFFF',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 10,
            boxShadow: '0 16px 38px rgba(0, 0, 0, 0.52)',
            zIndex: 35,
          }}
        >
          <ArrowDownLeft size={28} strokeWidth={3} />
          <span>{ctaButtonLabel}</span>
        </div>
      )}
    </AbsoluteFill>
  );
};

export const Style3EditorialListicle: React.FC<VideoJobProps> = (props) => {
  const {
    segments,
    words,
    audio,
    durationInFrames,
    hookBadge,
    priceLabel,
    socialProofLabel,
    ctaButtonLabel,
    layoutMode = 'framed',
    backdropVariant,
  } = props;

  const palette = resolveBackdropPalette(backdropVariant, 'editorial');

  return (
    <AbsoluteFill style={{ backgroundColor: '#070D19' }}>
      <AnimatedBackdrop theme="editorial" variant={backdropVariant} />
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
                  layoutMode={layoutMode}
                  palette={palette}
                  hookBadge={hookBadge}
                  priceLabel={priceLabel}
                  socialProofLabel={socialProofLabel}
                  ctaButtonLabel={ctaButtonLabel}
                />
              </TransitionSeries.Sequence>
              {!isLast && (
                <TransitionSeries.Transition
                  presentation={
                    idx % 2 === 0 ? slide({ direction: 'from-right' }) : fade()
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
        accentOverride={palette.accent}
        topPx={1230}
      />

      <KaraokeCaptions
        words={words}
        variant="editorial"
        fontFamily={FONT_FAMILY}
        accentColor={palette.accent}
        bottomPx={310}
      />
    </AbsoluteFill>
  );
};
