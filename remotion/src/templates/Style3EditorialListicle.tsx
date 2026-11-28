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

const EDITORIAL_GLYPHS: NeoIconName[] = [
  'doubleChevron',
  'arrow',
  'infinity',
  'hourglass',
  'flower',
];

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
  const slideDown = interpolate(cardSpring, [0, 1], [-22, 0]);
  const headerOp = interpolate(frame, [0, 5], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const stepLabel = extractStepNumber(seg.onScreenTitle, idx, totalSegments);
  const activeStepIndex = Math.min(3, Math.max(1, idx));

  const mediaTag =
    seg.mediaType === 'image'
      ? 'DETAIL PRODUK'
      : seg.role === 'proof'
      ? 'ULASAN ASLI'
      : 'VIDEO DEMO';

  const directions = ['zoom', 'right', 'left', 'up'] as const;
  const cleanTitle = seg.role === 'hook' ? hookBadge : seg.onScreenTitle;
  const glyph = EDITORIAL_GLYPHS[(idx + palette.id) % EDITORIAL_GLYPHS.length];
  const isFullscreen = layoutMode === 'fullscreen';

  return (
    <AbsoluteFill>
      {/* Hero Media Stage — LARGE portrait frame (<=4.5% crop) OR Fullscreen (0% crop) */}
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
        kenBurnsMode={idx % 2 === 0 ? 'zoomIn' : 'panLeft'}
        tagLabel={layoutMode === 'framed' ? mediaTag : undefined}
        fontFamily={FONT_FAMILY}
        heroTop={322}
        heroHeight={1180}
      />

      {/* Top Neo-Y2K Magazine Listicle Header */}
      <div
        style={{
          position: 'absolute',
          top: 90,
          left: 42,
          right: 42,
          opacity: headerOp,
          transform: `translateY(${slideDown}px)`,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          zIndex: 30,
          pointerEvents: 'none',
        }}
      >
        {/* 3-Step High-Contrast Editorial Progress Bar */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ display: 'flex', gap: 8, flex: 1 }}>
            {[1, 2, 3].map((step) => {
              const filled =
                seg.role === 'cta' || (idx > 0 && step <= activeStepIndex);
              return (
                <div
                  key={step}
                  style={{
                    flex: 1,
                    height: 12,
                    border: `2.5px solid ${NEO_COLORS.ink}`,
                    backgroundColor: filled
                      ? NEO_COLORS.magenta
                      : NEO_COLORS.cream,
                  }}
                />
              );
            })}
          </div>
          <div
            style={{
              backgroundColor: NEO_COLORS.ink,
              color: NEO_COLORS.lime,
              fontFamily: FONT_FAMILY,
              fontSize: 22,
              fontWeight: 900,
              padding: '5px 16px',
              letterSpacing: '0.1em',
              whiteSpace: 'nowrap',
            }}
          >
            {stepLabel}
          </div>
        </div>

        {/* Crisp Cream Editorial Title Strip (like 'MAGIC --- LET'S MAKE ->') */}
        <div
          style={{
            backgroundColor: isFullscreen ? NEO_COLORS.cream : 'rgba(246, 243, 217, 0.72)',
            border: isFullscreen
              ? `3.5px solid ${NEO_COLORS.ink}`
              : `2.5px solid ${NEO_COLORS.ink}`,
            borderRadius: 16,
            padding: '14px 22px',
            boxShadow: isFullscreen
              ? `7px 7px 0 ${NEO_COLORS.cyan}`
              : `5px 5px 0 rgba(14, 9, 7, 0.22)`,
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
                fontFamily: FONT_FAMILY,
                fontSize: 20,
                fontWeight: 800,
                color: NEO_COLORS.ink,
                letterSpacing: '0.16em',
                textTransform: 'uppercase',
              }}
            >
              {socialProofLabel.split('(')[0].trim()}
            </div>
            <div
              style={{
                backgroundColor: NEO_COLORS.limeLight,
                color: NEO_COLORS.ink,
                border: `2px solid ${NEO_COLORS.ink}`,
                fontFamily: FONT_FAMILY,
                fontSize: 22,
                fontWeight: 900,
                padding: '3px 14px',
                whiteSpace: 'nowrap',
              }}
            >
              {priceLabel}
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 14,
            }}
          >
            <div style={{ flex: 1, minWidth: 0 }}>
              <ScrambleHeadline
                text={cleanTitle}
                fontFamily={FONT_FAMILY}
                fontSize={seg.role === 'hook' ? 46 : 42}
                color={NEO_COLORS.ink}
                uppercase
                lineHeight={0.98}
                letterSpacing="-0.015em"
              />
            </div>
            <NeoIconGlyph name={glyph} size={58} color={NEO_COLORS.ink} />
          </div>

          {seg.bulletPoints.length > 0 && seg.role !== 'hook' && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 10 }}>
              {seg.bulletPoints.slice(0, 2).map((bp, bIdx) => (
                <div
                  key={bIdx}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    backgroundColor:
                      bIdx === 0 ? NEO_COLORS.cream : NEO_COLORS.limeLight,
                    border: `2px solid ${NEO_COLORS.ink}`,
                    padding: '4px 12px',
                  }}
                >
                  <span
                    style={{
                      fontFamily: FONT_FAMILY,
                      fontSize: 21,
                      fontWeight: 800,
                      color: NEO_COLORS.ink,
                      textTransform: 'uppercase',
                    }}
                  >
                    → {bp}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Stacked Editorial CTA on Final Segment */}
      {seg.role === 'cta' && (
        <div
          style={{
            position: 'absolute',
            left: 42,
            bottom: 458,
            zIndex: 35,
            maxWidth: 840,
          }}
        >
          <StackedLabelChip
            tabText={`PILIHAN TERBAIK • ${priceLabel}`}
            chipText={ctaButtonLabel}
            fontFamily={FONT_FAMILY}
            chipBg={NEO_COLORS.cyan}
            chipColor={NEO_COLORS.ink}
            tabBg={NEO_COLORS.ink}
            tabColor={NEO_COLORS.white}
            chipFontSize={33}
            tabFontSize={21}
            icon={<ArrowDownLeft size={32} strokeWidth={3} color={NEO_COLORS.ink} />}
          />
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
    <AbsoluteFill style={{ backgroundColor: NEO_COLORS.cream }}>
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
            SLOT_PUSH_FRAMES + 2,
            seg.durationFrames + (isLast ? 0 : SLOT_PUSH_FRAMES)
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
        theme="editorial"
        fontFamily={FONT_FAMILY}
        accentOverride={palette.accent}
        topPx={1235}
      />

      <KaraokeCaptions
        words={words}
        variant="editorial"
        fontFamily={FONT_FAMILY}
        accentColor={palette.accent}
        bottomPx={305}
      />
    </AbsoluteFill>
  );
};
