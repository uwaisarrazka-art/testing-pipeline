import React from 'react';
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { TransitionSeries, linearTiming } from '@remotion/transitions';
import { slide } from '@remotion/transitions/slide';
import { wipe } from '@remotion/transitions/wipe';
import { loadFont } from '@remotion/google-fonts/Montserrat';
import { Flame, ShoppingCart, ArrowDownLeft, Zap } from 'lucide-react';
import { LayoutMode, VideoJobProps, VideoSegmentProp } from '../types';
import { AnimatedBackdrop, BackdropPalette, resolveBackdropPalette } from '../components/AnimatedBackdrop';
import { HeroMediaStage } from '../components/HeroMediaStage';
import { KeywordVisualCallout } from '../components/KeywordVisualCallout';
import { KaraokeCaptions } from '../components/KaraokeCaptions';
import { AudioLayer } from '../components/AudioLayer';

const { fontFamily: montserratFont } = loadFont('normal', {
  weights: ['700', '800', '900'],
  subsets: ['latin'],
});
const FONT_FAMILY = `${montserratFont}, Impact, "Arial Black", sans-serif`;

const TRANSITION_FRAMES = 8;

const PromoSegment: React.FC<{
  seg: VideoSegmentProp;
  idx: number;
  layoutMode: LayoutMode;
  palette: BackdropPalette;
  hookBadge: string;
  priceLabel: string;
  socialProofLabel: string;
  ctaButtonLabel: string;
}> = ({
  seg,
  idx,
  layoutMode,
  palette,
  hookBadge,
  priceLabel,
  socialProofLabel,
  ctaButtonLabel,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const punch = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 210 },
  });
  const flashOpacity = interpolate(frame, [0, 5], [0.28, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const badgeSlide = interpolate(punch, [0, 1], [-45, 0]);
  const priceTilt = -2 + Math.sin(frame * 0.25) * 1.0;
  const arrowBounce = Math.sin(frame * 0.35) * 7;

  const directions = ['zoom', 'left', 'right', 'up'] as const;

  return (
    <AbsoluteFill>
      {/* Hero Video / Photo Stage — NO destructive dual-split crop! Always full hero */}
      <HeroMediaStage
        layoutMode={layoutMode}
        mediaType={seg.mediaType}
        mediaSrc={seg.mediaSrc}
        mediaWidth={seg.mediaWidth}
        mediaHeight={seg.mediaHeight}
        durationFrames={seg.durationFrames}
        palette={palette}
        enterDirection={directions[idx % directions.length]}
        kenBurnsMode={idx % 2 === 0 ? 'zoomIn' : 'zoomOut'}
        tagLabel={layoutMode === 'framed' ? (seg.role === 'hook' ? 'VIRAL DEAL' : 'REAL REVIEW') : undefined}
        heroTop={322}
        heroHeight={1155}
      />

      {/* Quick energy flash accent on cut */}
      <AbsoluteFill
        style={{
          backgroundColor: '#FFD600',
          opacity: flashOpacity,
          pointerEvents: 'none',
          zIndex: 50,
        }}
      />

      {/* Top High-Impact Readable Promo Header */}
      <div
        style={{
          position: 'absolute',
          top: 102,
          left: 38,
          right: 38,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          transform: `translateX(${badgeSlide}px)`,
          zIndex: 30,
          pointerEvents: 'none',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          <div
            style={{
              background: 'linear-gradient(135deg, #EE4D2D 0%, #FF6B35 100%)',
              color: '#FFFFFF',
              fontFamily: FONT_FAMILY,
              fontSize: 25,
              fontWeight: 900,
              padding: '7px 16px',
              borderRadius: 12,
              letterSpacing: '0.03em',
              boxShadow: '0 8px 22px rgba(238, 77, 45, 0.55)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
            }}
          >
            <Flame size={24} fill="#FFD600" color="#FFD600" />
            <span>RACUN SHOPEE</span>
          </div>
          <div
            style={{
              transform: `rotate(${priceTilt}deg)`,
              backgroundColor: '#FFD600',
              color: '#111111',
              border: '3px solid #EE4D2D',
              padding: '5px 16px',
              borderRadius: 12,
              fontFamily: FONT_FAMILY,
              fontSize: 26,
              fontWeight: 900,
              boxShadow: '0 8px 20px rgba(0,0,0,0.45)',
            }}
          >
            {priceLabel}
          </div>
          <div
            style={{
              backgroundColor: 'rgba(14, 14, 18, 0.90)',
              color: '#FFD600',
              border: '2px solid rgba(255, 214, 0, 0.7)',
              fontFamily: FONT_FAMILY,
              fontSize: 22,
              fontWeight: 800,
              padding: '6px 14px',
              borderRadius: 12,
            }}
          >
            {socialProofLabel.split('(')[0].trim()}
          </div>
        </div>

        {/* Main Hook / Feature Banner — BIG 46-52px text */}
        <div
          style={{
            backgroundColor:
              seg.role === 'hook' ? '#FFD600' : 'rgba(14, 14, 18, 0.92)',
            color: seg.role === 'hook' ? '#111111' : '#FFFFFF',
            borderLeft: '11px solid #EE4D2D',
            padding: '14px 22px',
            borderRadius: '8px 20px 20px 8px',
            boxShadow: '0 16px 36px rgba(0,0,0,0.52)',
          }}
        >
          <div
            style={{
              fontFamily: FONT_FAMILY,
              fontSize: seg.role === 'hook' ? 48 : 44,
              fontWeight: 900,
              lineHeight: 1.12,
              textTransform: 'uppercase',
            }}
          >
            {seg.role === 'hook' ? hookBadge : seg.onScreenTitle}
          </div>
          {seg.bulletPoints.length > 0 && seg.role !== 'hook' && (
            <div style={{ marginTop: 9, display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              {seg.bulletPoints.slice(0, 2).map((bp, bIdx) => (
                <span
                  key={bIdx}
                  style={{
                    fontFamily: FONT_FAMILY,
                    fontSize: 23,
                    fontWeight: 800,
                    backgroundColor: '#EE4D2D',
                    color: '#FFFFFF',
                    padding: '5px 14px',
                    borderRadius: 10,
                  }}
                >
                  ✓ {bp}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* High-energy CTA Button pointing to bottom-left Shopee basket */}
      {seg.role === 'cta' && (
        <div
          style={{
            position: 'absolute',
            left: 38,
            bottom: 482,
            transform: `translateY(${arrowBounce}px)`,
            display: 'flex',
            alignItems: 'center',
            gap: 16,
            background: 'linear-gradient(135deg, #EE4D2D 0%, #D9381E 100%)',
            color: '#FFFFFF',
            padding: '16px 26px',
            borderRadius: 24,
            border: '4px solid #FFD600',
            boxShadow: '0 18px 42px rgba(238, 77, 45, 0.62)',
            zIndex: 35,
            maxWidth: 830,
          }}
        >
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 16,
              backgroundColor: '#FFD600',
              color: '#111111',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <ShoppingCart size={32} strokeWidth={2.8} />
          </div>
          <div>
            <div
              style={{
                fontFamily: FONT_FAMILY,
                fontSize: 32,
                fontWeight: 900,
                letterSpacing: '0.02em',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                lineHeight: 1.15,
              }}
            >
              <ArrowDownLeft size={28} color="#FFD600" />
              <span>{ctaButtonLabel}</span>
            </div>
            <div
              style={{
                fontFamily: FONT_FAMILY,
                fontSize: 23,
                fontWeight: 800,
                color: '#FFD600',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                marginTop: 2,
              }}
            >
              <Zap size={20} fill="#FFD600" />
              <span>STOK TERBATAS • {priceLabel}</span>
            </div>
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};

export const Style2FlashPromo: React.FC<VideoJobProps> = (props) => {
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

  const palette = resolveBackdropPalette(backdropVariant, 'promo');

  return (
    <AbsoluteFill style={{ backgroundColor: '#11090B' }}>
      <AnimatedBackdrop theme="promo" variant={backdropVariant} />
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
                <PromoSegment
                  seg={seg}
                  idx={idx}
                  layoutMode={layoutMode}
                  palette={palette}
                  hookBadge={hookBadge}
                  priceLabel={priceLabel}
                  socialProofLabel={socialProofLabel}
                  ctaButtonLabel={ctaButtonLabel}
                />
              </TransitionSeries.Sequence>
              {!isLast &&
                (idx % 2 === 0 ? (
                  <TransitionSeries.Transition
                    presentation={wipe({ direction: 'from-left' })}
                    timing={linearTiming({ durationInFrames: TRANSITION_FRAMES })}
                  />
                ) : (
                  <TransitionSeries.Transition
                    presentation={slide({ direction: 'from-bottom' })}
                    timing={linearTiming({ durationInFrames: TRANSITION_FRAMES })}
                  />
                ))}
            </React.Fragment>
          );
        })}
      </TransitionSeries>

      <KeywordVisualCallout
        words={words}
        theme="promo"
        fontFamily={FONT_FAMILY}
        topPx={1225}
      />

      <KaraokeCaptions
        words={words}
        variant="promo"
        fontFamily={FONT_FAMILY}
        bottomPx={310}
      />
    </AbsoluteFill>
  );
};
