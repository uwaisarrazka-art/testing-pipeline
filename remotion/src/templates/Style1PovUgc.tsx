import React from 'react';
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { TransitionSeries, linearTiming } from '@remotion/transitions';
import { loadFont } from '@remotion/google-fonts/Archivo';
import { ArrowDownLeft } from 'lucide-react';
import { LayoutMode, VideoJobProps, VideoSegmentProp } from '../types';
import {
  AnimatedBackdrop,
  BackdropPalette,
  resolveBackdropPalette,
} from '../components/AnimatedBackdrop';
import { HeroMediaStage } from '../components/HeroMediaStage';
import { KeywordVisualCallout } from '../components/KeywordVisualCallout';
import { KaraokeCaptions } from '../components/KaraokeCaptions';
import { AudioLayer } from '../components/AudioLayer';
import {
  NEO_COLORS,
  NeoIconGlyph,
  NeoIconName,
  StackedLabelChip,
} from '../components/NeoY2kAccents';
import { ScrambleHeadline } from '../components/ScrambleHeadline';
import { SLOT_PUSH_FRAMES, slotPushUp } from '../components/SlotPushTransition';

const { fontFamily: archivoFont } = loadFont('normal', {
  weights: ['700', '800', '900'],
  subsets: ['latin'],
});
const FONT_FAMILY = `${archivoFont}, "Arial Black", "Segoe UI", sans-serif`;

const GLYPH_ROTATION: NeoIconName[] = [
  'sunburst',
  'flower',
  'hourglass',
  'asterisk',
  'bowtie',
];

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
  const headerY = interpolate(headerSpring, [0, 1], [-22, 0]);
  const headerOp = interpolate(frame, [0, 5], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const ctaPulse = 1 + Math.sin(frame * 0.2) * 0.025;
  const directions = ['up', 'right', 'zoom', 'left'] as const;
  const kenBurnsModes = ['zoomIn', 'panRight', 'zoomOut', 'panLeft'] as const;
  const mediaTag =
    seg.role === 'hook'
      ? 'SPILL JUJUR'
      : seg.role === 'proof'
      ? 'REAL REVIEW'
      : seg.mediaType === 'image'
      ? 'DETAIL PRODUK'
      : 'LIVE DEMO';

  const displayTitle = seg.role === 'hook' ? hookBadge : seg.onScreenTitle;
  const subInfo =
    seg.role === 'hook'
      ? 'POV • SPILL JUJUR'
      : seg.role === 'cta'
      ? 'PROMO HARI INI'
      : socialProofLabel.split('(')[0].trim();
  const glyph = GLYPH_ROTATION[(idx + palette.id) % GLYPH_ROTATION.length];
  const isFullscreen = layoutMode === 'fullscreen';

  return (
    <AbsoluteFill>
      {/* Hero Video / Photo Stage (Fullscreen 0% crop OR Framed <= 4.5% / 0% crop) */}
      <HeroMediaStage
        layoutMode={layoutMode}
        mediaType={seg.mediaType}
        mediaSrc={seg.mediaSrc}
        mediaWidth={seg.mediaWidth}
        mediaHeight={seg.mediaHeight}
        durationFrames={seg.durationFrames}
        palette={palette}
        segmentIndex={idx}
        enterDirection={directions[idx % directions.length]}
        kenBurnsMode={kenBurnsModes[idx % kenBurnsModes.length]}
        tagLabel={layoutMode === 'framed' ? mediaTag : undefined}
        fontFamily={FONT_FAMILY}
        heroTop={310}
        heroHeight={1195}
      />

      {/* Top Neo-Y2K Editorial Header */}
      <div
        style={{
          position: 'absolute',
          top: 94,
          left: 42,
          right: 42,
          opacity: headerOp,
          transform: `translateY(${headerY}px)`,
          zIndex: 30,
          pointerEvents: 'none',
        }}
      >
        <div
          style={{
            width: '100%',
            backgroundColor: isFullscreen ? NEO_COLORS.cream : 'transparent',
            border: isFullscreen ? `3.5px solid ${NEO_COLORS.ink}` : 'none',
            borderBottom: isFullscreen
              ? `3.5px solid ${NEO_COLORS.ink}`
              : `2.5px dashed rgba(14, 9, 7, 0.45)`,
            borderRadius: isFullscreen ? 22 : 0,
            padding: isFullscreen ? '16px 24px' : '4px 4px 14px 4px',
            boxShadow: isFullscreen ? `7px 7px 0 ${NEO_COLORS.ink}` : 'none',
          }}
        >
          {/* Wide-tracked small eyebrow + crisp price tag */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              marginBottom: 8,
            }}
          >
            <div
              style={{
                fontFamily: FONT_FAMILY,
                fontSize: 21,
                fontWeight: 800,
                color: NEO_COLORS.ink,
                letterSpacing: '0.24em',
                textTransform: 'uppercase',
              }}
            >
              {subInfo}
            </div>
            <div
              style={{
                fontFamily: FONT_FAMILY,
                fontSize: 22,
                fontWeight: 900,
                color: NEO_COLORS.white,
                backgroundColor: NEO_COLORS.magenta,
                padding: '5px 16px',
                letterSpacing: '0.02em',
                whiteSpace: 'nowrap',
                boxShadow: `4px 4px 0 ${NEO_COLORS.ink}`,
              }}
            >
              {priceLabel}
            </div>
          </div>

          {/* Heavy Archivo Black Scramble Headline + Vector Glyph */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 16,
            }}
          >
            <div style={{ flex: 1, minWidth: 0 }}>
              <ScrambleHeadline
                text={displayTitle}
                fontFamily={FONT_FAMILY}
                fontSize={seg.role === 'hook' ? 48 : 44}
                color={NEO_COLORS.ink}
                uppercase
                lineHeight={0.98}
                letterSpacing="-0.02em"
              />
            </div>
            <NeoIconGlyph name={glyph} size={62} color={NEO_COLORS.ink} />
          </div>

          {/* Compact Neo-Y2K Bullet Chips */}
          {seg.bulletPoints.length > 0 && seg.role !== 'hook' && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 10 }}>
              {seg.bulletPoints.slice(0, 2).map((bp, bIdx) => (
                <span
                  key={bIdx}
                  style={{
                    fontFamily: FONT_FAMILY,
                    fontSize: 22,
                    fontWeight: 800,
                    color: NEO_COLORS.ink,
                    backgroundColor:
                      bIdx === 0 ? NEO_COLORS.limeLight : NEO_COLORS.cream,
                    border: `2.5px solid ${NEO_COLORS.ink}`,
                    padding: '4px 14px',
                    textTransform: 'uppercase',
                    letterSpacing: '0.02em',
                  }}
                >
                  ✦ {bp}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom-left Iconic Black-Tab + Hot-Magenta CTA Chip on Final Segment */}
      {seg.role === 'cta' && (
        <div
          style={{
            position: 'absolute',
            left: 42,
            bottom: 458,
            transform: `scale(${ctaPulse})`,
            transformOrigin: 'left bottom',
            zIndex: 35,
            maxWidth: 840,
          }}
        >
          <StackedLabelChip
            tabText={`CEK SEKARANG • ${priceLabel}`}
            chipText={ctaButtonLabel}
            fontFamily={FONT_FAMILY}
            chipBg={NEO_COLORS.magenta}
            chipColor={NEO_COLORS.white}
            tabBg={NEO_COLORS.ink}
            tabColor={NEO_COLORS.lime}
            chipFontSize={34}
            tabFontSize={21}
            icon={<ArrowDownLeft size={34} strokeWidth={3} color={NEO_COLORS.white} />}
          />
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
    <AbsoluteFill style={{ backgroundColor: NEO_COLORS.cream }}>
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
            SLOT_PUSH_FRAMES + 2,
            seg.durationFrames + (isLast ? 0 : SLOT_PUSH_FRAMES)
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
                  presentation={slotPushUp({ gapPct: 1.5 })}
                  timing={linearTiming({ durationInFrames: SLOT_PUSH_FRAMES })}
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
        topPx={1235}
      />

      <KaraokeCaptions
        words={words}
        variant="ugc"
        fontFamily={FONT_FAMILY}
        accentColor={NEO_COLORS.magenta}
        bottomPx={305}
      />
    </AbsoluteFill>
  );
};
