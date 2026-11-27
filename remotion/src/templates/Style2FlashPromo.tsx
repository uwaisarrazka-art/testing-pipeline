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
import { VideoJobProps, VideoSegmentProp } from '../types';
import { SAFE_ZONE, SafeZoneOverlay } from '../components/SafeZone';
import { AnimatedBackdrop } from '../components/AnimatedBackdrop';
import { FramedMediaCard } from '../components/FramedMediaCard';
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
  hookBadge: string;
  priceLabel: string;
  socialProofLabel: string;
  ctaButtonLabel: string;
}> = ({ seg, idx, hookBadge, priceLabel, socialProofLabel, ctaButtonLabel }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const punch = spring({
    frame,
    fps,
    config: { damping: 13, stiffness: 220 },
  });
  const flashOpacity = interpolate(frame, [0, 5], [0.35, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const badgeSlide = interpolate(punch, [0, 1], [-55, 0]);
  const priceTilt = -2.5 + Math.sin(frame * 0.25) * 1.2;
  const arrowBounce = Math.sin(frame * 0.35) * 8;

  const isDualSplit =
    Boolean(seg.secondaryMediaSrc) && (seg.role === 'proof' || seg.role === 'feature');

  const directions = ['zoom', 'left', 'right', 'up'] as const;

  return (
    <AbsoluteFill>
      {/* Quick energy flash accent on cut */}
      <AbsoluteFill
        style={{
          backgroundColor: '#FFD600',
          opacity: flashOpacity,
          pointerEvents: 'none',
          zIndex: 50,
        }}
      />

      <SafeZoneOverlay style={{ justifyContent: 'space-between' }}>
        {/* Top High-Energy Promo Header */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            transform: `translateX(${badgeSlide}px)`,
            zIndex: 20,
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            <div
              style={{
                background: 'linear-gradient(135deg, #EE4D2D 0%, #FF6B35 100%)',
                color: '#FFFFFF',
                fontFamily: FONT_FAMILY,
                fontSize: 22,
                fontWeight: 900,
                padding: '7px 16px',
                borderRadius: 12,
                letterSpacing: '0.04em',
                boxShadow: '0 8px 22px rgba(238, 77, 45, 0.55)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
              }}
            >
              <Flame size={22} fill="#FFD600" color="#FFD600" />
              <span>RACUN SHOPEE</span>
            </div>
            <div
              style={{
                backgroundColor: 'rgba(17, 17, 17, 0.92)',
                color: '#FFD600',
                border: '2px solid #FFD600',
                fontFamily: FONT_FAMILY,
                fontSize: 20,
                fontWeight: 800,
                padding: '6px 15px',
                borderRadius: 12,
              }}
            >
              {socialProofLabel}
            </div>
            <div
              style={{
                transform: `rotate(${priceTilt}deg)`,
                backgroundColor: '#FFD600',
                color: '#111111',
                border: '2.5px solid #EE4D2D',
                padding: '5px 16px',
                borderRadius: 12,
                fontFamily: FONT_FAMILY,
                fontSize: 22,
                fontWeight: 900,
                boxShadow: '0 8px 18px rgba(0,0,0,0.42)',
              }}
            >
              {priceLabel}
            </div>
          </div>

          {/* Main Hook / Feature Banner */}
          <div
            style={{
              backgroundColor:
                seg.role === 'hook' ? '#FFD600' : 'rgba(17, 17, 17, 0.92)',
              color: seg.role === 'hook' ? '#111111' : '#FFFFFF',
              borderLeft: '10px solid #EE4D2D',
              padding: '14px 20px',
              borderRadius: '6px 18px 18px 6px',
              boxShadow: '0 14px 32px rgba(0,0,0,0.48)',
              maxWidth: 850,
            }}
          >
            <div
              style={{
                fontFamily: FONT_FAMILY,
                fontSize: seg.role === 'hook' ? 37 : 31,
                fontWeight: 900,
                lineHeight: 1.15,
                textTransform: 'uppercase',
              }}
            >
              {seg.role === 'hook' ? hookBadge : seg.onScreenTitle}
            </div>
            {seg.bulletPoints.length > 0 && (
              <div style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {seg.bulletPoints.slice(0, 2).map((bp, bIdx) => (
                  <span
                    key={bIdx}
                    style={{
                      fontFamily: FONT_FAMILY,
                      fontSize: 19,
                      fontWeight: 800,
                      backgroundColor: seg.role === 'hook' ? '#111111' : '#EE4D2D',
                      color: seg.role === 'hook' ? '#FFD600' : '#FFFFFF',
                      padding: '4px 12px',
                      borderRadius: 8,
                    }}
                  >
                    ✓ {bp}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Framed Dynamic Media Showcase (Dual Stacked Framed Cards OR Hero Phone Frame + PiP) */}
        {isDualSplit && seg.secondaryMediaSrc ? (
          <div
            style={{
              position: 'absolute',
              top: 265,
              left: 8,
              right: 8,
              height: 815,
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
            }}
          >
            <FramedMediaCard
              mediaType={seg.mediaType}
              mediaSrc={seg.mediaSrc}
              durationFrames={seg.durationFrames}
              variant="phone"
              enterDirection="left"
              kenBurnsMode="zoomIn"
              tagLabel="PRODUK ASLI"
              style={{ width: '100%', height: '49%' }}
            />
            <FramedMediaCard
              mediaType={seg.secondaryMediaType || 'video'}
              mediaSrc={seg.secondaryMediaSrc}
              durationFrames={seg.durationFrames}
              variant="phone"
              enterDirection="right"
              kenBurnsMode="zoomOut"
              tagLabel="REVIEW REAL ★"
              style={{ width: '100%', height: '49%' }}
            />
          </div>
        ) : (
          <div
            style={{
              position: 'absolute',
              top: 265,
              left: 8,
              right: 8,
              height: 815,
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
              variant="phone"
              enterDirection={directions[idx % directions.length]}
              kenBurnsMode={idx % 2 === 0 ? 'zoomIn' : 'zoomOut'}
              tagLabel={seg.role === 'hook' ? 'VIRAL DEAL' : 'REAL CLIP'}
              pipTagLabel="PROOF ★"
              showPip={Boolean(seg.secondaryMediaSrc)}
              style={{ width: '95%', height: '94%' }}
            />
          </div>
        )}

        {/* High-energy CTA Arrow + Button pointing to bottom-left Shopee basket */}
        {seg.role === 'cta' ? (
          <div
            style={{
              alignSelf: 'flex-start',
              marginBottom: 170,
              transform: `translateY(${arrowBounce}px)`,
              display: 'flex',
              alignItems: 'center',
              gap: 14,
              background: 'linear-gradient(135deg, #EE4D2D 0%, #D9381E 100%)',
              color: '#FFFFFF',
              padding: '15px 24px',
              borderRadius: 22,
              border: '3.5px solid #FFD600',
              boxShadow: '0 16px 38px rgba(238, 77, 45, 0.58)',
              zIndex: 25,
            }}
          >
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 14,
                backgroundColor: '#FFD600',
                color: '#111111',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ShoppingCart size={28} strokeWidth={2.8} />
            </div>
            <div>
              <div
                style={{
                  fontFamily: FONT_FAMILY,
                  fontSize: 27,
                  fontWeight: 900,
                  letterSpacing: '0.02em',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <ArrowDownLeft size={24} color="#FFD600" />
                <span>{ctaButtonLabel}</span>
              </div>
              <div
                style={{
                  fontFamily: FONT_FAMILY,
                  fontSize: 19,
                  fontWeight: 800,
                  color: '#FFD600',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                <Zap size={18} fill="#FFD600" />
                <span>STOK TERBATAS • KLAIM VOUCHER</span>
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
  } = props;

  return (
    <AbsoluteFill style={{ backgroundColor: '#111111' }}>
      <AnimatedBackdrop theme="promo" />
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
        topPx={1150}
      />

      <KaraokeCaptions
        words={words}
        variant="promo"
        fontFamily={FONT_FAMILY}
        bottomPx={SAFE_ZONE.BOTTOM + 14}
      />
    </AbsoluteFill>
  );
};
