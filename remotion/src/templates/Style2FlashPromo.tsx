import React from 'react';
import {
  AbsoluteFill,
  Sequence,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { loadFont } from '@remotion/google-fonts/Montserrat';
import { VideoJobProps, VideoSegmentProp } from '../types';
import { SAFE_ZONE, SafeZoneOverlay } from '../components/SafeZone';
import { SmartMedia } from '../components/SmartMedia';
import { KaraokeCaptions } from '../components/KaraokeCaptions';
import { AudioLayer } from '../components/AudioLayer';

const { fontFamily: montserratFont } = loadFont('normal', {
  weights: ['700', '800', '900'],
  subsets: ['latin'],
});
const FONT_FAMILY = `${montserratFont}, Impact, "Arial Black", sans-serif`;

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
    config: { damping: 14, stiffness: 210 },
  });
  const bgScale = interpolate(punch, [0, 1], [1.08, 1.0]);
  const flashOpacity = interpolate(frame, [0, 4], [0.55, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const badgeSlide = interpolate(punch, [0, 1], [-40, 0]);
  const arrowBounce = Math.sin(frame * 0.35) * 10;

  const isSplit = Boolean(seg.secondaryMediaSrc) && (seg.role === 'proof' || seg.role === 'feature');

  return (
    <AbsoluteFill style={{ backgroundColor: '#111111' }}>
      {/* Primary or Split-Screen Media */}
      {isSplit && seg.secondaryMediaSrc ? (
        <AbsoluteFill style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ position: 'relative', height: '50%', width: '100%', overflow: 'hidden' }}>
            <SmartMedia
              mediaType={seg.mediaType}
              mediaSrc={seg.mediaSrc}
              durationFrames={seg.durationFrames}
              fitMode="cover"
              kenBurnsMode="zoomIn"
            />
            <div
              style={{
                position: 'absolute',
                left: 44,
                bottom: 24,
                backgroundColor: '#EE4D2D',
                color: '#FFFFFF',
                fontFamily: FONT_FAMILY,
                fontSize: 22,
                fontWeight: 900,
                padding: '6px 16px',
                borderRadius: 8,
                boxShadow: '0 6px 16px rgba(0,0,0,0.45)',
              }}
            >
              PRODUK ASLI
            </div>
          </div>

          {/* Crisp yellow divider bar */}
          <div style={{ height: 8, width: '100%', backgroundColor: '#FFD600', zIndex: 5 }} />

          <div style={{ position: 'relative', height: '50%', width: '100%', overflow: 'hidden' }}>
            <SmartMedia
              mediaType={seg.secondaryMediaType || 'video'}
              mediaSrc={seg.secondaryMediaSrc}
              durationFrames={seg.durationFrames}
              fitMode="cover"
              kenBurnsMode="zoomOut"
            />
            <div
              style={{
                position: 'absolute',
                left: 44,
                top: 22,
                backgroundColor: '#FFD600',
                color: '#111111',
                fontFamily: FONT_FAMILY,
                fontSize: 22,
                fontWeight: 900,
                padding: '6px 16px',
                borderRadius: 8,
                boxShadow: '0 6px 16px rgba(0,0,0,0.45)',
              }}
            >
              REVIEW PEMBELI REAL ★
            </div>
          </div>
        </AbsoluteFill>
      ) : (
        <AbsoluteFill style={{ transform: `scale(${bgScale})` }}>
          <SmartMedia
            mediaType={seg.mediaType}
            mediaSrc={seg.mediaSrc}
            durationFrames={seg.durationFrames}
            fitMode="cover"
            kenBurnsMode={idx % 2 === 0 ? 'zoomIn' : 'zoomOut'}
          />
        </AbsoluteFill>
      )}

      {/* High-contrast top/bottom vignette */}
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(180deg, rgba(17,17,17,0.72) 0%, rgba(17,17,17,0.06) 35%, rgba(17,17,17,0.12) 64%, rgba(17,17,17,0.82) 100%)',
        }}
      />

      {/* Quick flash accent on cut */}
      <AbsoluteFill style={{ backgroundColor: '#FFD600', opacity: flashOpacity, pointerEvents: 'none' }} />

      <SafeZoneOverlay style={{ justifyContent: 'space-between' }}>
        {/* Top Aggressive Promo Ribbon + Headline */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            transform: `translateX(${badgeSlide}px)`,
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            <div
              style={{
                backgroundColor: '#EE4D2D',
                color: '#FFFFFF',
                fontFamily: FONT_FAMILY,
                fontSize: 23,
                fontWeight: 900,
                padding: '8px 18px',
                borderRadius: 10,
                letterSpacing: '0.03em',
                boxShadow: '0 8px 20px rgba(238, 77, 45, 0.5)',
              }}
            >
              🔥 RACUN SHOPEE
            </div>
            <div
              style={{
                backgroundColor: '#111111',
                color: '#FFD600',
                border: '2px solid #FFD600',
                fontFamily: FONT_FAMILY,
                fontSize: 21,
                fontWeight: 800,
                padding: '6px 16px',
                borderRadius: 10,
              }}
            >
              {socialProofLabel}
            </div>
          </div>

          {/* Main Hook / Feature Banner */}
          <div
            style={{
              backgroundColor: seg.role === 'hook' ? '#FFD600' : 'rgba(17, 17, 17, 0.88)',
              color: seg.role === 'hook' ? '#111111' : '#FFFFFF',
              borderLeft: '10px solid #EE4D2D',
              padding: '16px 22px',
              borderRadius: '6px 18px 18px 6px',
              boxShadow: '0 14px 32px rgba(0,0,0,0.45)',
              maxWidth: 840,
            }}
          >
            <div
              style={{
                fontFamily: FONT_FAMILY,
                fontSize: seg.role === 'hook' ? 40 : 34,
                fontWeight: 900,
                lineHeight: 1.16,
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
                      fontSize: 20,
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

          {/* Tilted Promo Price Sticker */}
          <div
            style={{
              alignSelf: 'flex-start',
              transform: 'rotate(-2.5deg)',
              backgroundColor: '#FFD600',
              color: '#111111',
              border: '3px solid #EE4D2D',
              padding: '8px 20px',
              borderRadius: 14,
              fontFamily: FONT_FAMILY,
              fontSize: 28,
              fontWeight: 900,
              boxShadow: '0 10px 24px rgba(0,0,0,0.42)',
            }}
          >
            PROMO: {priceLabel}
          </div>
        </div>

        {/* High-energy CTA Arrow + Button pointing to bottom-left Shopee basket */}
        {seg.role === 'cta' && (
          <div
            style={{
              alignSelf: 'flex-start',
              marginBottom: 175,
              transform: `translateY(${arrowBounce}px)`,
              display: 'flex',
              alignItems: 'center',
              gap: 14,
              backgroundColor: '#EE4D2D',
              color: '#FFFFFF',
              padding: '16px 26px',
              borderRadius: 20,
              border: '4px solid #FFD600',
              boxShadow: '0 16px 38px rgba(238, 77, 45, 0.55)',
            }}
          >
            <span style={{ fontSize: 38, fontWeight: 900, color: '#FFD600' }}>↙</span>
            <div>
              <div
                style={{
                  fontFamily: FONT_FAMILY,
                  fontSize: 28,
                  fontWeight: 900,
                  letterSpacing: '0.02em',
                }}
              >
                {ctaButtonLabel}
              </div>
              <div
                style={{
                  fontFamily: FONT_FAMILY,
                  fontSize: 20,
                  fontWeight: 800,
                  color: '#FFD600',
                }}
              >
                STOK TERBATAS • KLAIM VOUCHER
              </div>
            </div>
          </div>
        )}
      </SafeZoneOverlay>
    </AbsoluteFill>
  );
};

export const Style2FlashPromo: React.FC<VideoJobProps> = (props) => {
  const { segments, words, audio, durationInFrames, hookBadge, priceLabel, socialProofLabel, ctaButtonLabel } =
    props;

  return (
    <AbsoluteFill style={{ backgroundColor: '#111111' }}>
      <AudioLayer audio={audio} segments={segments} durationInFrames={durationInFrames} />

      {segments.map((seg, idx) => (
        <Sequence
          key={seg.id}
          from={seg.startFrame}
          durationInFrames={Math.max(1, seg.durationFrames)}
        >
          <PromoSegment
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
        variant="promo"
        fontFamily={FONT_FAMILY}
        bottomPx={SAFE_ZONE.BOTTOM + 14}
      />
    </AbsoluteFill>
  );
};
