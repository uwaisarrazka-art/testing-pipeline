import React from 'react';
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { TransitionSeries, linearTiming } from '@remotion/transitions';
import { loadFont } from '@remotion/google-fonts/PlusJakartaSans';
import { ArrowDownLeft, Sparkles } from 'lucide-react';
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
import { SAFE_ZONE } from '../components/SafeZone';
import { ScrambleHeadline } from '../components/ScrambleHeadline';
import { CoverHookOverlay } from '../components/CoverHookOverlay';
import { SLOT_PUSH_FRAMES, slotPushUp } from '../components/SlotPushTransition';
import { StyleThemePalette, resolveStyleTheme } from '../components/StyleThemes';

const { fontFamily: jakartaFont } = loadFont('normal', {
  weights: ['700', '800'],
  subsets: ['latin'],
});
const FONT_FAMILY = `${jakartaFont}, "Segoe UI", sans-serif`;

const BeautySegmentVisual: React.FC<{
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

  const headerSpring =
    idx === 0
      ? 1
      : spring({
          frame,
          fps,
          config: { damping: 18, stiffness: 130 },
        });
  const headerY = interpolate(headerSpring, [0, 1], [-18, 0]);
  const headerOp =
    idx === 0
      ? 1
      : interpolate(frame, [0, 6], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });

  const ctaPulse = 1 + Math.sin(frame * 0.16) * 0.022;
  const directions = ['up', 'right', 'zoom', 'left'] as const;
  const kenBurnsModes = ['zoomIn', 'panRight', 'zoomOut', 'panLeft'] as const;
  const mediaTag =
    seg.role === 'hook'
      ? 'Spill Jujur'
      : seg.role === 'proof'
      ? 'Real Review'
      : seg.mediaType === 'image'
      ? 'Detail Produk'
      : 'Live Demo';

  const displayTitle =
    seg.role === 'hook'
      ? seg.onScreenTitle && seg.onScreenTitle.trim() !== hookBadge.trim()
        ? seg.onScreenTitle
        : seg.bulletPoints[0] || socialProofLabel.split('(')[0].trim()
      : seg.onScreenTitle;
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
  const subInfo =
    seg.role === 'hook'
      ? 'POV • Spill Jujur'
      : seg.role === 'cta'
      ? 'Promo Hari Ini'
      : socialProofLabel.split('(')[0].trim();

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
        visualStyle="ugc_warm"
        segmentIndex={idx}
        enterDirection={directions[idx % directions.length]}
        kenBurnsMode={kenBurnsModes[idx % kenBurnsModes.length]}
        tagLabel={layoutMode === 'framed' ? mediaTag : undefined}
        fontFamily={FONT_FAMILY}
        heroTop={SAFE_ZONE.HERO_TOP}
        heroHeight={SAFE_ZONE.HERO_HEIGHT}
      />

      {/* Top Warm Aesthetic Soft-UGC Pill Header */}
      <div
        style={{
          position: 'absolute',
          top: SAFE_ZONE.TOP,
          left: SAFE_ZONE.LEFT,
          right: SAFE_ZONE.RIGHT,
          opacity: headerOp,
          transform: `translateY(${headerY}px)`,
          zIndex: 30,
          pointerEvents: 'none',
        }}
      >
        <div
          style={{
            width: '100%',
            boxSizing: 'border-box',
            backgroundColor: 'rgba(255, 249, 242, 0.95)',
            border: `2px solid ${themePalette.borderColor}`,
            borderRadius: 26,
            padding: '14px 22px',
            boxShadow: `0 16px 38px ${themePalette.shadowColor}`,
          }}
        >
          {/* Soft eyebrow pill + warm coral price pill */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              marginBottom: 8,
            }}
          >
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                fontFamily: FONT_FAMILY,
                fontSize: 18,
                fontWeight: 700,
                color: themePalette.inkMuted,
                backgroundColor: themePalette.surfaceAlt,
                padding: '4px 12px',
                borderRadius: 999,
                letterSpacing: '0.03em',
              }}
            >
              <Sparkles size={16} color={themePalette.primary} strokeWidth={2.5} />
              <span>{subInfo}</span>
            </div>
            <div
              style={{
                fontFamily: FONT_FAMILY,
                fontSize: 20,
                fontWeight: 800,
                color: themePalette.primaryText,
                backgroundColor: themePalette.primary,
                padding: '5px 15px',
                borderRadius: 999,
                whiteSpace: 'nowrap',
                boxShadow: `0 6px 16px ${themePalette.borderColor}`,
              }}
            >
              {priceLabel}
            </div>
          </div>

          <ScrambleHeadline
            text={displayTitle}
            fontFamily={FONT_FAMILY}
            fontSize={seg.role === 'hook' ? 40 : 37}
            color={themePalette.ink}
            uppercase={false}
            lineHeight={1.08}
            letterSpacing="-0.02em"
            instant={idx === 0}
          />

          {/* Soft Rounded Bullet Pills */}
          {seg.bulletPoints.length > 0 && seg.role !== 'hook' && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
              {seg.bulletPoints.slice(0, 2).map((bp, bIdx) => (
                <span
                  key={bIdx}
                  style={{
                    fontFamily: FONT_FAMILY,
                    fontSize: 19,
                    fontWeight: 700,
                    color: themePalette.ink,
                    backgroundColor: bIdx === 0 ? themePalette.surfaceAlt : themePalette.surfaceBg,
                    border: `1.5px solid ${themePalette.borderColor}`,
                    borderRadius: 999,
                    padding: '4px 14px',
                  }}
                >
                  • {bp}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Center Cover Hook Banner (Frame 0..~38) */}
      {idx === 0 && (
        <CoverHookOverlay
          visualStyle="ugc_warm"
          themePalette={themePalette}
          fontFamily={FONT_FAMILY}
          eyebrow="Wajib Tahu Bunda"
          hookBadge={hookBadge}
          coverFrames={coverHoldFrames}
        />
      )}

      {/* Warm Soft-Rounded Floating Pill CTA */}
      {seg.role === 'cta' && (
        <div
          style={{
            position: 'absolute',
            left: SAFE_ZONE.LEFT,
            bottom: SAFE_ZONE.CTA_BOTTOM,
            transform: `scale(${ctaPulse})`,
            transformOrigin: 'left bottom',
            zIndex: 35,
            maxWidth: SAFE_ZONE.LOWER_MAX_WIDTH,
          }}
        >
          <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-start', gap: 7 }}>
            <div
              style={{
                backgroundColor: themePalette.ink,
                color: '#FFF9F2',
                fontFamily: FONT_FAMILY,
                fontSize: 18,
                fontWeight: 700,
                padding: '4px 14px',
                borderRadius: 999,
                letterSpacing: '0.03em',
              }}
            >
              Cek Sekarang • {priceLabel}
            </div>
            <div
              style={{
                backgroundColor: themePalette.primary,
                color: themePalette.primaryText,
                fontFamily: FONT_FAMILY,
                fontSize: 30,
                fontWeight: 800,
                padding: '12px 24px',
                borderRadius: 999,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 10,
                boxShadow: `0 14px 30px ${themePalette.shadowColor}`,
              }}
            >
              <ArrowDownLeft size={28} strokeWidth={2.8} color={themePalette.primaryText} />
              <span>{ctaButtonLabel}</span>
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
    layoutMode = 'framed',
    backdropVariant,
  } = props;

  const themePalette = resolveStyleTheme('ugc_warm', backdropVariant);
  const palette = resolveBackdropPalette(backdropVariant, 'ugc_warm');
  const ctaSeg = segments.find((s) => s.role === 'cta');
  const ctaStartFrame = ctaSeg ? ctaSeg.startFrame : undefined;

  return (
    <AbsoluteFill style={{ backgroundColor: themePalette.canvasBg }}>
      <AnimatedBackdrop theme="ugc_warm" variant={backdropVariant} />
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
                    gapPct: 1.4,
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
        theme="beauty"
        fontFamily={FONT_FAMILY}
        accentOverride={themePalette.primary}
        topPx={SAFE_ZONE.CALLOUT_TOP}
        suppressAfterFrame={ctaStartFrame}
      />

      <KaraokeCaptions
        words={words}
        variant="ugc"
        fontFamily={FONT_FAMILY}
        accentColor={themePalette.primary}
        bottomPx={SAFE_ZONE.CAPTION_BOTTOM}
      />
    </AbsoluteFill>
  );
};
