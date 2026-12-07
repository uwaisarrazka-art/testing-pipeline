import React from 'react';
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { TransitionSeries, linearTiming } from '@remotion/transitions';
import { loadFont } from '@remotion/google-fonts/SpaceGrotesk';
import { ArrowDownLeft, CheckCircle2 } from 'lucide-react';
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

const { fontFamily: spaceFont } = loadFont('normal', {
  weights: ['500', '700'],
  subsets: ['latin'],
});
const FONT_FAMILY = `${spaceFont}, "Segoe UI", sans-serif`;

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
  themePalette: StyleThemePalette;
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
  themePalette,
  hookBadge,
  priceLabel,
  socialProofLabel,
  ctaButtonLabel,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cardSpring =
    idx === 0
      ? 1
      : spring({
          frame,
          fps,
          config: { damping: 17, stiffness: 150 },
        });
  const slideDown = interpolate(cardSpring, [0, 1], [-20, 0]);
  const headerOp =
    idx === 0
      ? 1
      : interpolate(frame, [0, 5], [0, 1], {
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
  const cleanTitle =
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
        visualStyle="editorial_mag"
        segmentIndex={idx}
        enterDirection={directions[idx % directions.length]}
        kenBurnsMode={idx % 2 === 0 ? 'zoomIn' : 'panLeft'}
        tagLabel={layoutMode === 'framed' ? mediaTag : undefined}
        fontFamily={FONT_FAMILY}
        heroTop={SAFE_ZONE.HERO_TOP}
        heroHeight={SAFE_ZONE.HERO_HEIGHT}
      />

      {/* Modern Editorial Magazine Masthead Header */}
      <div
        style={{
          position: 'absolute',
          top: SAFE_ZONE.TOP,
          left: SAFE_ZONE.LEFT,
          right: SAFE_ZONE.RIGHT,
          opacity: headerOp,
          transform: `translateY(${slideDown}px)`,
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          zIndex: 30,
          pointerEvents: 'none',
        }}
      >
        {/* Architectural 3-Step Emerald/Navy Progress Rail */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ display: 'flex', gap: 8, flex: 1 }}>
            {[1, 2, 3].map((step) => {
              const filled =
                seg.role === 'cta' || (idx > 0 && step <= activeStepIndex);
              return (
                <div
                  key={step}
                  style={{
                    flex: 1,
                    height: 9,
                    borderRadius: 4,
                    border: `2px solid ${themePalette.ink}`,
                    backgroundColor: filled
                      ? themePalette.secondary
                      : themePalette.surfaceBg,
                  }}
                />
              );
            })}
          </div>
          <div
            style={{
              backgroundColor: themePalette.ink,
              color: themePalette.primaryText,
              fontFamily: FONT_FAMILY,
              fontSize: 18,
              fontWeight: 700,
              padding: '4px 13px',
              borderRadius: 6,
              letterSpacing: '0.1em',
              whiteSpace: 'nowrap',
            }}
          >
            {stepLabel}
          </div>
        </div>

        {/* Crisp Architectural White Magazine Card */}
        <div
          style={{
            width: '100%',
            boxSizing: 'border-box',
            backgroundColor: themePalette.surfaceBg,
            border: `2.5px solid ${themePalette.ink}`,
            borderRadius: 14,
            padding: '12px 20px',
            boxShadow: `7px 7px 0 ${themePalette.secondary}`,
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 10,
              paddingBottom: 7,
              marginBottom: 7,
              borderBottom: `1.5px solid ${themePalette.surfaceAlt}`,
            }}
          >
            <div
              style={{
                fontFamily: FONT_FAMILY,
                fontSize: 17,
                fontWeight: 700,
                color: themePalette.inkMuted,
                letterSpacing: '0.11em',
                textTransform: 'uppercase',
              }}
            >
              {socialProofLabel.split('(')[0].trim()}
            </div>
            <div
              style={{
                backgroundColor: themePalette.secondary,
                color: themePalette.secondaryText,
                fontFamily: FONT_FAMILY,
                fontSize: 19,
                fontWeight: 700,
                padding: '4px 12px',
                borderRadius: 6,
                whiteSpace: 'nowrap',
              }}
            >
              {priceLabel}
            </div>
          </div>

          <ScrambleHeadline
            text={cleanTitle}
            fontFamily={FONT_FAMILY}
            fontSize={seg.role === 'hook' ? 39 : 36}
            color={themePalette.ink}
            uppercase={false}
            lineHeight={1.06}
            letterSpacing="-0.025em"
            instant={idx === 0}
          />

          {seg.bulletPoints.length > 0 && seg.role !== 'hook' && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 9 }}>
              {seg.bulletPoints.slice(0, 2).map((bp, bIdx) => (
                <div
                  key={bIdx}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    backgroundColor: themePalette.surfaceAlt,
                    border: `1.5px solid ${themePalette.ink}`,
                    borderRadius: 8,
                    padding: '3px 11px',
                  }}
                >
                  <CheckCircle2 size={16} color={themePalette.secondary} strokeWidth={2.5} />
                  <span
                    style={{
                      fontFamily: FONT_FAMILY,
                      fontSize: 18,
                      fontWeight: 700,
                      color: themePalette.ink,
                    }}
                  >
                    {bp}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Center Cover Hook Banner (Frame 0..~38) */}
      {idx === 0 && (
        <CoverHookOverlay
          visualStyle="editorial_mag"
          themePalette={themePalette}
          fontFamily={FONT_FAMILY}
          eyebrow="Rekomendasi Pilihan"
          hookBadge={hookBadge}
          coverFrames={coverHoldFrames}
        />
      )}

      {/* Bottom Navy + Emerald Editorial CTA */}
      {seg.role === 'cta' && (
        <div
          style={{
            position: 'absolute',
            left: SAFE_ZONE.LEFT,
            bottom: SAFE_ZONE.CTA_BOTTOM,
            zIndex: 35,
            maxWidth: SAFE_ZONE.LOWER_MAX_WIDTH,
          }}
        >
          <StackedLabelChip
            tabText={`PILIHAN TERBAIK • ${priceLabel}`}
            chipText={ctaButtonLabel}
            fontFamily={FONT_FAMILY}
            chipBg={themePalette.secondary}
            chipColor={themePalette.secondaryText}
            tabBg={themePalette.ink}
            tabColor={themePalette.primaryText}
            chipFontSize={29}
            tabFontSize={19}
            icon={<ArrowDownLeft size={28} strokeWidth={2.8} color={themePalette.secondaryText} />}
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

  const themePalette = resolveStyleTheme('editorial_mag', backdropVariant);
  const palette = resolveBackdropPalette(backdropVariant, 'editorial_mag');
  const ctaSeg = segments.find((s) => s.role === 'cta');
  const ctaStartFrame = ctaSeg ? ctaSeg.startFrame : undefined;

  return (
    <AbsoluteFill style={{ backgroundColor: themePalette.canvasBg }}>
      <AnimatedBackdrop theme="editorial_mag" variant={backdropVariant} />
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
                    gapPct: 1.5,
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
        theme="editorial"
        fontFamily={FONT_FAMILY}
        accentOverride={themePalette.secondary}
        topPx={SAFE_ZONE.CALLOUT_TOP}
        suppressAfterFrame={ctaStartFrame}
      />

      <KaraokeCaptions
        words={words}
        variant="editorial"
        fontFamily={FONT_FAMILY}
        accentColor={themePalette.secondary}
        bottomPx={SAFE_ZONE.CAPTION_BOTTOM}
      />
    </AbsoluteFill>
  );
};

