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
import { LayoutMode, VideoJobProps, VideoSegmentProp } from '../types';
import { AnimatedBackdrop, BackdropPalette, resolveBackdropPalette } from '../components/AnimatedBackdrop';
import { HeroMediaStage } from '../components/HeroMediaStage';
import { KeywordVisualCallout } from '../components/KeywordVisualCallout';
import { KaraokeCaptions } from '../components/KaraokeCaptions';
import { AudioLayer } from '../components/AudioLayer';

const { fontFamily: plusJakartaFont } = loadFont('normal', {
  weights: ['600', '700', '800'],
  subsets: ['latin'],
});
const FONT_FAMILY = `${plusJakartaFont}, "Segoe UI", sans-serif`;

const TRANSITION_FRAMES = 9;

const BeautySegmentVisual: React.FC<{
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

  const headerSpring = spring({
    frame,
    fps,
    config: { damping: 16, stiffness: 150 },
  });
  const headerY = interpolate(headerSpring, [0, 1], [-30, 0]);
  const headerOp = interpolate(frame, [0, 6], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const ctaSpring = spring({
    frame: Math.max(0, frame - 5),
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
      ? 'DETAIL PRODUK'
      : 'LIVE DEMO';

  const displayTitle = seg.role === 'hook' ? hookBadge : seg.onScreenTitle;
  const subInfo = seg.role === 'proof' ? socialProofLabel : priceLabel;

  return (
    <AbsoluteFill>
      {/* Hero Video / Photo Stage (Fullscreen 0% crop OR Large Framed <=5.5% crop) */}
      <HeroMediaStage
        layoutMode={layoutMode}
        mediaType={seg.mediaType}
        mediaSrc={seg.mediaSrc}
        mediaWidth={seg.mediaWidth}
        mediaHeight={seg.mediaHeight}
        durationFrames={seg.durationFrames}
        palette={palette}
        enterDirection={directions[idx % directions.length]}
        kenBurnsMode={kenBurnsModes[idx % kenBurnsModes.length]}
        tagLabel={layoutMode === 'framed' ? mediaTag : undefined}
        heroTop={312}
        heroHeight={1165}
      />

      {/* Top Bold Readable Title Banner */}
      <div
        style={{
          position: 'absolute',
          top: 108,
          left: 40,
          right: 40,
          opacity: headerOp,
          transform: `translateY(${headerY}px)`,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          zIndex: 30,
          pointerEvents: 'none',
        }}
      >
        <div
          style={{
            width: '100%',
            background:
              layoutMode === 'fullscreen'
                ? 'linear-gradient(135deg, rgba(16, 12, 18, 0.84) 0%, rgba(28, 18, 26, 0.80) 100%)'
                : 'linear-gradient(135deg, rgba(255, 251, 248, 0.96) 0%, rgba(254, 242, 246, 0.94) 100%)',
            backdropFilter: 'blur(12px)',
            color: layoutMode === 'fullscreen' ? '#FFFFFF' : '#1C1917',
            padding: '16px 26px',
            borderRadius: 26,
            boxShadow: '0 16px 40px rgba(0, 0, 0, 0.42)',
            border: `2.5px solid ${palette.borderGlow}`,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              marginBottom: 6,
            }}
          >
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                fontFamily: FONT_FAMILY,
                fontSize: 24,
                fontWeight: 800,
                color: layoutMode === 'fullscreen' ? palette.accent : '#BE185D',
                letterSpacing: '0.04em',
                textTransform: 'uppercase',
              }}
            >
              <Sparkles size={22} color={layoutMode === 'fullscreen' ? palette.accent : '#DB2777'} />
              <span>{seg.role === 'hook' ? 'Spill Jujur Beauty' : subInfo}</span>
            </div>
            {seg.role === 'hook' && (
              <span
                style={{
                  fontFamily: FONT_FAMILY,
                  fontSize: 24,
                  fontWeight: 800,
                  color: '#FFFFFF',
                  backgroundColor: '#DB2777',
                  padding: '4px 14px',
                  borderRadius: 999,
                  whiteSpace: 'nowrap',
                }}
              >
                {priceLabel}
              </span>
            )}
          </div>

          <div
            style={{
              fontFamily: FONT_FAMILY,
              fontSize: seg.role === 'hook' ? 48 : 44,
              fontWeight: 800,
              lineHeight: 1.14,
              letterSpacing: '-0.01em',
              textShadow:
                layoutMode === 'fullscreen' ? '0 3px 12px rgba(0,0,0,0.65)' : 'none',
            }}
          >
            {displayTitle}
          </div>

          {seg.bulletPoints.length > 0 && seg.role !== 'hook' && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 10 }}>
              {seg.bulletPoints.slice(0, 2).map((bp, bIdx) => (
                <span
                  key={bIdx}
                  style={{
                    fontFamily: FONT_FAMILY,
                    fontSize: 24,
                    fontWeight: 700,
                    color: layoutMode === 'fullscreen' ? '#FFF1F2' : '#831843',
                    backgroundColor:
                      layoutMode === 'fullscreen'
                        ? 'rgba(255, 255, 255, 0.14)'
                        : 'rgba(244, 114, 182, 0.18)',
                    border: `1.5px solid ${palette.borderGlow}`,
                    padding: '5px 14px',
                    borderRadius: 999,
                  }}
                >
                  ✦ {bp}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom-left Bold CTA Card on Final Segment */}
      {seg.role === 'cta' && (
        <div
          style={{
            position: 'absolute',
            left: 40,
            bottom: 480,
            transform: `scale(${interpolate(ctaSpring, [0, 1], [0.8, 1]) * ctaPulse})`,
            background: 'linear-gradient(135deg, #FFF7FA 0%, #FFE4EE 100%)',
            color: '#1C1917',
            padding: '16px 26px',
            borderRadius: 24,
            border: `3px solid ${palette.accent}`,
            boxShadow: '0 18px 42px rgba(0,0,0,0.52)',
            display: 'flex',
            alignItems: 'center',
            gap: 16,
            zIndex: 35,
            maxWidth: 820,
          }}
        >
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 16,
              background: 'linear-gradient(135deg, #EC4899 0%, #BE185D 100%)',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <ShoppingBag size={30} />
          </div>
          <div>
            <div
              style={{
                fontFamily: FONT_FAMILY,
                fontSize: 32,
                fontWeight: 800,
                color: '#1C1917',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                lineHeight: 1.15,
              }}
            >
              <ArrowDownLeft size={26} color="#BE185D" />
              <span>{ctaButtonLabel}</span>
            </div>
            <div
              style={{
                fontFamily: FONT_FAMILY,
                fontSize: 25,
                fontWeight: 800,
                color: '#BE185D',
                marginTop: 2,
              }}
            >
              {priceLabel} • {socialProofLabel.split('•')[0].trim()}
            </div>
          </div>
        </div>
      )}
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
    layoutMode = 'fullscreen',
    backdropVariant,
  } = props;

  const palette = resolveBackdropPalette(backdropVariant, 'beauty');

  return (
    <AbsoluteFill style={{ backgroundColor: '#140910' }}>
      <AnimatedBackdrop theme="beauty" variant={backdropVariant} />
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
        theme="beauty"
        fontFamily={FONT_FAMILY}
        accentOverride={palette.accent}
        topPx={1230}
      />

      <KaraokeCaptions
        words={words}
        variant="ugc"
        fontFamily={FONT_FAMILY}
        accentColor={palette.accent}
        bottomPx={310}
      />
    </AbsoluteFill>
  );
};
