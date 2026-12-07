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
import { SAFE_ZONE } from '../components/SafeZone';
import { ScrambleHeadline } from '../components/ScrambleHeadline';
import { CoverHookOverlay } from '../components/CoverHookOverlay';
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

  const punch =
    idx === 0
      ? 1
      : spring({
          frame,
          fps,
          config: { damping: 14, stiffness: 190 },
        });
  const slideY = interpolate(punch, [0, 1], [-28, 0]);
  const ctaBounce = Math.sin(frame * 0.28) * 5;

  const directions = ['zoom', 'left', 'right', 'up'] as const;
  const isHook = seg.role === 'hook';
  const coverHoldFrames =
    idx === 0
      ? Math.min(
          45,
          Math.max(
            24,
            seg.mediaTimeline && seg.mediaTimeline[0]?.mediaType === 'image'
              ? seg.mediaTimeline[0].durationFrames
              : 38
          )
        )
      : 38;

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
        heroTop={SAFE_ZONE.HERO_TOP}
        heroHeight={SAFE_ZONE.HERO_HEIGHT}
      />

      {/* Bold High-Energy Street Flash-Promo Header */}
      <div
        style={{
          position: 'absolute',
          top: SAFE_ZONE.TOP,
          left: SAFE_ZONE.LEFT,
          right: SAFE_ZONE.RIGHT,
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
            gap: 7,
            marginBottom: 4,
          }}
        >
          <div
            style={{
              backgroundColor: themePalette.secondary,
              color: themePalette.secondaryText,
              border: `3px solid ${themePalette.ink}`,
              fontFamily: FONT_FAMILY,
              fontSize: 18,
              fontWeight: 900,
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              padding: '5px 14px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Zap size={16} strokeWidth={3} />
            <span>RACUN SHOPEE</span>
          </div>
          <div
            style={{
              backgroundColor: themePalette.primary,
              color: themePalette.primaryText,
              border: `3px solid ${themePalette.ink}`,
              fontFamily: FONT_FAMILY,
              fontSize: 19,
              fontWeight: 900,
              padding: '5px 14px',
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
              fontSize: 18,
              fontWeight: 800,
              padding: '5px 12px',
            }}
          >
            {socialProofLabel.split('(')[0].trim()}
          </div>
        </div>

        {/* Brutalist Dark/Electric Headline Slab */}
        <div
          style={{
            width: '100%',
            boxSizing: 'border-box',
            backgroundColor: isHook ? themePalette.primary : themePalette.surfaceBg,
            border: `4px solid ${isHook ? themePalette.ink : themePalette.primary}`,
            borderRadius: 8,
            padding: '12px 20px',
            boxShadow: `8px 8px 0 ${themePalette.secondary}`,
          }}
        >
          <ScrambleHeadline
            text={
              isHook
                ? seg.onScreenTitle && seg.onScreenTitle.trim() !== hookBadge.trim()
                  ? seg.onScreenTitle
                  : seg.bulletPoints[0] || socialProofLabel.split('(')[0].trim()
                : seg.onScreenTitle
            }
            fontFamily={FONT_FAMILY}
            fontSize={isHook ? 40 : 38}
            color={isHook ? themePalette.primaryText : '#FFFFFF'}
            uppercase
            lineHeight={0.98}
            letterSpacing="-0.02em"
            instant={idx === 0}
          />
          {seg.bulletPoints.length > 0 && !isHook && (
            <div style={{ marginTop: 9, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {seg.bulletPoints.slice(0, 2).map((bp, bIdx) => (
                <span
                  key={bIdx}
                  style={{
                    fontFamily: FONT_FAMILY,
                    fontSize: 19,
                    fontWeight: 900,
                    backgroundColor: bIdx === 0 ? themePalette.primary : themePalette.secondary,
                    color: bIdx === 0 ? themePalette.primaryText : themePalette.secondaryText,
                    padding: '4px 12px',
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

      {/* Center Cover Hook Banner (Frame 0..~38) */}
      {idx === 0 && (
        <CoverHookOverlay
          visualStyle="street_promo"
          themePalette={themePalette}
          fontFamily={FONT_FAMILY}
          eyebrow="Best Seller • Wajib Cek"
          hookBadge={hookBadge}
          coverFrames={coverHoldFrames}
        />
      )}

      {/* High-Impact Brutalist Stacked CTA */}
      {seg.role === 'cta' && (
        <div
          style={{
            position: 'absolute',
            left: SAFE_ZONE.LEFT,
            bottom: SAFE_ZONE.CTA_BOTTOM,
            transform: `translateY(${ctaBounce}px)`,
            zIndex: 35,
            maxWidth: SAFE_ZONE.LOWER_MAX_WIDTH,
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
            chipFontSize={30}
            tabFontSize={19}
            icon={<ArrowDownLeft size={28} strokeWidth={3} color={themePalette.primaryText} />}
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
  const ctaSeg = segments.find((s) => s.role === 'cta');
  const ctaStartFrame = ctaSeg ? ctaSeg.startFrame : undefined;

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
        topPx={SAFE_ZONE.CALLOUT_TOP}
        suppressAfterFrame={ctaStartFrame}
      />

      <KaraokeCaptions
        words={words}
        variant="promo"
        fontFamily={FONT_FAMILY}
        accentColor={themePalette.primary}
        bottomPx={SAFE_ZONE.CAPTION_BOTTOM}
      />
    </AbsoluteFill>
  );
};

