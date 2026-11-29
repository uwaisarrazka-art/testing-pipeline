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
import { ArrowDownLeft, Zap } from 'lucide-react';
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
import { StackedLabelChip } from '../components/NeoY2kAccents';
import { ScrambleHeadline } from '../components/ScrambleHeadline';
import { SLOT_PUSH_FRAMES, slotPushUp } from '../components/SlotPushTransition';
import { StyleThemePalette, resolveStyleTheme } from '../components/StyleThemes';

const { fontFamily: archivoFont } = loadFont('normal', {
  weights: ['700', '800', '900'],
  subsets: ['latin'],
});
const FONT_FAMILY = `${archivoFont}, Impact, "Arial Black", sans-serif`;

const PromoSegment: React.FC<{
  seg: VideoSegmentProp;
  idx: number;
  layoutMode: LayoutMode;
  palette: BackdropPalette;
  themePalette: StyleThemePalette;
  hookBadge: string;
  priceLabel: string;
  socialProofLabel: string;
  ctaButtonLabel: string;
}> = ({
  seg,
  idx,
  layoutMode,
  palette,
  themePalette,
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
    config: { damping: 14, stiffness: 190 },
  });
  const slideY = interpolate(punch, [0, 1], [-28, 0]);
  const ctaBounce = Math.sin(frame * 0.28) * 5;

  const directions = ['zoom', 'left', 'right', 'up'] as const;
  const isHook = seg.role === 'hook';

  return (
    <AbsoluteFill>
      <HeroMediaStage
        layoutMode={layoutMode}
        mediaType={seg.mediaType}
        mediaSrc={seg.mediaSrc}
        mediaWidth={seg.mediaWidth}
        mediaHeight={seg.mediaHeight}
        mediaTimeline={seg.mediaTimeline}
        durationFrames={seg.durationFrames}
        palette={palette}
        themePalette={themePalette}
        visualStyle="street_promo"
        segmentIndex={idx}
        enterDirection={directions[idx % directions.length]}
        kenBurnsMode={idx % 2 === 0 ? 'zoomIn' : 'zoomOut'}
        tagLabel={
          layoutMode === 'framed'
            ? isHook
              ? 'VIRAL DEAL'
              : 'REAL REVIEW'
            : undefined
        }
        fontFamily={FONT_FAMILY}
        heroTop={320}
        heroHeight={1180}
      />

      {/* Bold High-Energy Street Flash-Promo Header */}
      <div
        style={{
          position: 'absolute',
          top: 90,
          left: 42,
          right: 42,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          transform: `translateY(${slideY}px)`,
          zIndex: 30,
          pointerEvents: 'none',
        }}
      >
        {/* Top Row: Skewed RACUN SHOPEE Tab + High-Contrast Price + Proof */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'stretch',
            gap: 8,
            marginBottom: 4,
          }}
        >
          <div
            style={{
              backgroundColor: themePalette.secondary,
              color: themePalette.secondaryText,
              border: `3px solid ${themePalette.ink}`,
              fontFamily: FONT_FAMILY,
              fontSize: 21,
              fontWeight: 900,
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
              padding: '6px 18px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Zap size={18} strokeWidth={3} />
            <span>RACUN SHOPEE</span>
          </div>
          <div
            style={{
              backgroundColor: themePalette.primary,
              color: themePalette.primaryText,
              border: `3px solid ${themePalette.ink}`,
              fontFamily: FONT_FAMILY,
              fontSize: 22,
              fontWeight: 900,
              padding: '6px 16px',
            }}
          >
            {priceLabel}
          </div>
          <div
            style={{
              backgroundColor: themePalette.surfaceBg,
              color: '#FFFFFF',
              border: `3px solid ${themePalette.borderColor}`,
              fontFamily: FONT_FAMILY,
              fontSize: 20,
              fontWeight: 800,
              padding: '6px 14px',
            }}
          >
            {socialProofLabel.split('(')[0].trim()}
          </div>
        </div>

        {/* Brutalist Dark/Electric Headline Slab */}
        <div
          style={{
            width: '100%',
            backgroundColor: isHook ? themePalette.primary : themePalette.surfaceBg,
            border: `4px solid ${isHook ? themePalette.ink : themePalette.primary}`,
            borderRadius: 8,
            padding: '15px 24px',
            boxShadow: `9px 9px 0 ${themePalette.secondary}`,
          }}
        >
          <ScrambleHeadline
            text={isHook ? hookBadge : seg.onScreenTitle}
            fontFamily={FONT_FAMILY}
            fontSize={isHook ? 48 : 44}
            color={isHook ? themePalette.primaryText : '#FFFFFF'}
            uppercase
            lineHeight={0.96}
            letterSpacing="-0.02em"
          />
          {seg.bulletPoints.length > 0 && !isHook && (
            <div style={{ marginTop: 10, display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              {seg.bulletPoints.slice(0, 2).map((bp, bIdx) => (
                <span
                  key={bIdx}
                  style={{
                    fontFamily: FONT_FAMILY,
                    fontSize: 22,
                    fontWeight: 900,
                    backgroundColor: bIdx === 0 ? themePalette.primary : themePalette.secondary,
                    color: bIdx === 0 ? themePalette.primaryText : themePalette.secondaryText,
                    padding: '4px 14px',
                    textTransform: 'uppercase',
                    borderRadius: 4,
                  }}
                >
                  ⚡ {bp}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* High-Impact Brutalist Stacked CTA */}
      {seg.role === 'cta' && (
        <div
          style={{
            position: 'absolute',
            left: 42,
            bottom: 458,
            transform: `translateY(${ctaBounce}px)`,
            zIndex: 35,
            maxWidth: 840,
          }}
        >
          <StackedLabelChip
            tabText={`STOK TERBATAS • ${priceLabel}`}
            chipText={ctaButtonLabel}
            fontFamily={FONT_FAMILY}
            chipBg={themePalette.primary}
            chipColor={themePalette.primaryText}
            tabBg={themePalette.secondary}
            tabColor={themePalette.secondaryText}
            chipFontSize={34}
            tabFontSize={21}
            icon={<ArrowDownLeft size={34} strokeWidth={3} color={themePalette.primaryText} />}
          />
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

  const themePalette = resolveStyleTheme('street_promo', backdropVariant);
  const palette = resolveBackdropPalette(backdropVariant, 'street_promo');

  return (
    <AbsoluteFill style={{ backgroundColor: themePalette.canvasBg }}>
      <AnimatedBackdrop theme="street_promo" variant={backdropVariant} />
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
                <PromoSegment
                  seg={seg}
                  idx={idx}
                  layoutMode={layoutMode}
                  palette={palette}
                  themePalette={themePalette}
                  hookBadge={hookBadge}
                  priceLabel={priceLabel}
                  socialProofLabel={socialProofLabel}
                  ctaButtonLabel={ctaButtonLabel}
                />
              </TransitionSeries.Sequence>
              {!isLast && (
                <TransitionSeries.Transition
                  presentation={slotPushUp({
                    gapPct: 1.8,
                    backgroundColor: themePalette.canvasBg,
                  })}
                  timing={linearTiming({ durationInFrames: SLOT_PUSH_FRAMES })}
                />
              )}
            </React.Fragment>
          );
        })}
      </TransitionSeries>

      <KeywordVisualCallout
        words={words}
        theme="promo"
        fontFamily={FONT_FAMILY}
        accentOverride={themePalette.primary}
        topPx={1165}
      />

      <KaraokeCaptions
        words={words}
        variant="promo"
        fontFamily={FONT_FAMILY}
        accentColor={themePalette.primary}
        bottomPx={305}
      />
    </AbsoluteFill>
  );
};

