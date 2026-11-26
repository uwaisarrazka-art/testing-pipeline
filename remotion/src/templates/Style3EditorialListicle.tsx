import React from 'react';
import {
  AbsoluteFill,
  Sequence,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { loadFont } from '@remotion/google-fonts/Inter';
import { VideoJobProps, VideoSegmentProp } from '../types';
import { SAFE_ZONE } from '../components/SafeZone';
import { SmartMedia } from '../components/SmartMedia';
import { KaraokeCaptions } from '../components/KaraokeCaptions';
import { AudioLayer } from '../components/AudioLayer';

const { fontFamily: interFont } = loadFont('normal', {
  weights: ['500', '600', '700', '800'],
  subsets: ['latin'],
});
const FONT_FAMILY = `${interFont}, "Segoe UI", sans-serif`;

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
}> = ({ seg, idx, totalSegments, shortTitle, priceLabel, socialProofLabel, ctaButtonLabel }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cardSpring = spring({
    frame,
    fps,
    config: { damping: 18, stiffness: 140 },
  });
  const slideUp = interpolate(cardSpring, [0, 1], [28, 0]);
  const fade = interpolate(frame, [0, 7], [0, 1], {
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

  return (
    <AbsoluteFill
      style={{
        background: 'linear-gradient(160deg, #0B1220 0%, #131F38 55%, #0F172A 100%)',
        opacity: fade,
      }}
    >
      {/* Subtle geometric editorial grid */}
      <AbsoluteFill
        style={{
          backgroundImage:
            'radial-gradient(rgba(56, 189, 248, 0.14) 1.5px, transparent 1.5px)',
          backgroundSize: '36px 36px',
          opacity: 0.45,
        }}
      />

      {/* Top Editorial Header & Step Progress Bar */}
      <div
        style={{
          position: 'absolute',
          top: SAFE_ZONE.TOP,
          left: SAFE_ZONE.LEFT,
          right: SAFE_ZONE.RIGHT,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div
            style={{
              backgroundColor: 'rgba(56, 189, 248, 0.15)',
              border: '1px solid rgba(56, 189, 248, 0.45)',
              color: '#38BDF8',
              fontFamily: FONT_FAMILY,
              fontSize: 20,
              fontWeight: 700,
              padding: '6px 14px',
              borderRadius: 999,
              maxWidth: 520,
              overflow: 'hidden',
              whiteSpace: 'nowrap',
              textOverflow: 'ellipsis',
            }}
          >
            {cleanShortDisplay}
          </div>
          <div
            style={{
              color: '#E2E8F0',
              fontFamily: FONT_FAMILY,
              fontSize: 20,
              fontWeight: 700,
            }}
          >
            {stepLabel}
          </div>
        </div>

        {/* 3-Part Progress Indicator */}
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
                  backgroundColor: filled ? '#38BDF8' : 'rgba(148, 163, 184, 0.25)',
                }}
              />
            );
          })}
        </div>
      </div>

      {/* Framed Showcase Media Card (750px tall, clean borders) */}
      <div
        style={{
          position: 'absolute',
          top: 256,
          left: SAFE_ZONE.LEFT,
          right: SAFE_ZONE.RIGHT,
          height: 750,
          borderRadius: 28,
          overflow: 'hidden',
          border: '2px solid rgba(56, 189, 248, 0.35)',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.5)',
          backgroundColor: '#0F172A',
        }}
      >
        <SmartMedia
          mediaType={seg.mediaType}
          mediaSrc={seg.mediaSrc}
          durationFrames={seg.durationFrames}
          fitMode="cover"
          kenBurnsMode={idx % 2 === 0 ? 'zoomIn' : 'panLeft'}
          borderRadius={26}
        />

        {/* Media tag chip top-left */}
        <div
          style={{
            position: 'absolute',
            top: 18,
            left: 18,
            backgroundColor: 'rgba(11, 18, 32, 0.84)',
            border: '1px solid rgba(56, 189, 248, 0.45)',
            color: '#F8FAFC',
            fontFamily: FONT_FAMILY,
            fontSize: 19,
            fontWeight: 700,
            padding: '6px 14px',
            borderRadius: 10,
            letterSpacing: '0.04em',
          }}
        >
          {mediaTag}
        </div>

        {/* Social proof pill bottom-right inside card */}
        <div
          style={{
            position: 'absolute',
            bottom: 16,
            right: 16,
            backgroundColor: 'rgba(15, 23, 42, 0.88)',
            color: '#FACC15',
            fontFamily: FONT_FAMILY,
            fontSize: 20,
            fontWeight: 700,
            padding: '6px 14px',
            borderRadius: 10,
          }}
        >
          {socialProofLabel}
        </div>
      </div>

      {/* Structured Editorial Infografis Panel */}
      <div
        style={{
          position: 'absolute',
          top: 1028,
          left: SAFE_ZONE.LEFT,
          right: SAFE_ZONE.RIGHT,
          transform: `translateY(${slideUp}px)`,
          backgroundColor: 'rgba(19, 30, 51, 0.95)',
          border: '1.5px solid rgba(56, 189, 248, 0.28)',
          borderRadius: 24,
          padding: '20px 26px',
          boxShadow: '0 16px 40px rgba(0, 0, 0, 0.38)',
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
              fontSize: 32,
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
              fontSize: 20,
              fontWeight: 800,
              padding: '6px 14px',
              borderRadius: 10,
              whiteSpace: 'nowrap',
            }}
          >
            {priceLabel}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {seg.bulletPoints.slice(0, 2).map((bp, bIdx) => {
            const itemDelay = 5 + bIdx * 7;
            const itemOp = interpolate(frame, [itemDelay, itemDelay + 7], [0, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            });
            return (
              <div
                key={bIdx}
                style={{
                  opacity: itemOp,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  backgroundColor: 'rgba(15, 23, 42, 0.72)',
                  padding: '10px 14px',
                  borderRadius: 12,
                }}
              >
                <span
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 8,
                    backgroundColor: 'rgba(56, 189, 248, 0.2)',
                    color: '#38BDF8',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: FONT_FAMILY,
                    fontSize: 18,
                    fontWeight: 800,
                    flexShrink: 0,
                  }}
                >
                  ✓
                </span>
                <span
                  style={{
                    fontFamily: FONT_FAMILY,
                    fontSize: 24,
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
              backgroundColor: '#22D3EE',
              color: '#0B1220',
              fontFamily: FONT_FAMILY,
              fontSize: 24,
              fontWeight: 800,
              padding: '10px 18px',
              borderRadius: 12,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <span>↙</span>
            <span>{ctaButtonLabel}</span>
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};

export const Style3EditorialListicle: React.FC<VideoJobProps> = (props) => {
  const { segments, words, audio, durationInFrames, shortTitle, priceLabel, socialProofLabel, ctaButtonLabel } =
    props;

  return (
    <AbsoluteFill style={{ backgroundColor: '#0B1220' }}>
      <AudioLayer audio={audio} segments={segments} durationInFrames={durationInFrames} />

      {segments.map((seg, idx) => (
        <Sequence
          key={seg.id}
          from={seg.startFrame}
          durationInFrames={Math.max(1, seg.durationFrames)}
        >
          <EditorialSegment
            seg={seg}
            idx={idx}
            totalSegments={segments.length}
            shortTitle={shortTitle}
            priceLabel={priceLabel}
            socialProofLabel={socialProofLabel}
            ctaButtonLabel={ctaButtonLabel}
          />
        </Sequence>
      ))}

      <KaraokeCaptions
        words={words}
        variant="editorial"
        fontFamily={FONT_FAMILY}
        bottomPx={SAFE_ZONE.BOTTOM + 12}
      />
    </AbsoluteFill>
  );
};
