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
const FONT_FAMILY = `${archivoFont}, Impact, "Arial Black", sans-serif`;

const PROMO_GLYPHS: NeoIconName[] = [
  'bowtie',
  'asterisk',
  'hourglass',
  'sunburst',
  'flower',
];

const PromoSegment: React.FC<{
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

  const punch = spring({
    frame,
    fps,
    config: { damping: 15, stiffness: 180 },
  });
  const slideY = interpolate(punch, [0, 1], [-26, 0]);
  const ctaBounce = Math.sin(frame * 0.28) * 5;

  const directions = ['zoom', 'left', 'right', 'up'] as const;
  const glyph = PROMO_GLYPHS[(idx + palette.id) % PROMO_GLYPHS.length];
  const isHook = seg.role === 'hook';

  return (
    <AbsoluteFill>
      {/* Hero Video / Photo Stage — Strictly <= 4.5% or 0% crop, zero dual-split */}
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
        kenBurnsMode={idx % 2 === 0 ? 'zoomIn' : 'zoomOut'}
        tagLabel={
          layoutMode === 'framed'
            ? isHook
              ? 'VIRAL DEAL'
              : 'REAL REVIEW'
            : undefined
        }
        fontFamily={FONT_FAMILY}
        heroTop={318}
        heroHeight={1185}
      />

      {/* Signature Neo-Y2K Stacked Header (Black Mini Tab + Hot Magenta / Ink Block) */}
      <div
        style={{
          position: 'absolute',
          top: 92,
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
        {/* Top Row: Black Tab ("RACUN SHOPEE") + Acid-Lime Price Tag + Proof */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'stretch',
            gap: 8,
          }}
        >
          <div
            style={{
              backgroundColor: NEO_COLORS.ink,
              color: NEO_COLORS.white,
              fontFamily: FONT_FAMILY,
              fontSize: 21,
              fontWeight: 800,
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
              padding: '7px 18px',
            }}
          >
            RACUN SHOPEE
          </div>
          <div
            style={{
              backgroundColor: NEO_COLORS.lime,
              color: NEO_COLORS.ink,
              border: `2.5px solid ${NEO_COLORS.ink}`,
              fontFamily: FONT_FAMILY,
              fontSize: 22,
              fontWeight: 900,
              padding: '5px 16px',
            }}
          >
            {priceLabel}
          </div>
          <div
            style={{
              backgroundColor: NEO_COLORS.cream,
              color: NEO_COLORS.ink,
              border: `2.5px solid ${NEO_COLORS.ink}`,
              fontFamily: FONT_FAMILY,
              fontSize: 20,
              fontWeight: 800,
              padding: '5px 14px',
            }}
          >
            {socialProofLabel.split('(')[0].trim()}
          </div>
        </div>

        {/* Main Bold Graphic Headline Block (Hot Magenta #EF22C7 like 'LIKE BUTTON!') */}
        <div
          style={{
            width: '100%',
            backgroundColor: isHook ? NEO_COLORS.magenta : NEO_COLORS.ink,
            border: `3.5px solid ${NEO_COLORS.ink}`,
            padding: '15px 24px',
            boxShadow: isHook
              ? `8px 8px 0 ${NEO_COLORS.ink}`
              : `8px 8px 0 ${NEO_COLORS.magenta}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
          }}
        >
          <div style={{ flex: 1, minWidth: 0 }}>
            <ScrambleHeadline
              text={isHook ? hookBadge : seg.onScreenTitle}
              fontFamily={FONT_FAMILY}
              fontSize={isHook ? 48 : 44}
              color={NEO_COLORS.white}
              uppercase
              lineHeight={0.98}
              letterSpacing="-0.015em"
            />
            {seg.bulletPoints.length > 0 && !isHook && (
              <div style={{ marginTop: 10, display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                {seg.bulletPoints.slice(0, 2).map((bp, bIdx) => (
                  <span
                    key={bIdx}
                    style={{
                      fontFamily: FONT_FAMILY,
                      fontSize: 22,
                      fontWeight: 800,
                      backgroundColor:
                        bIdx === 0 ? NEO_COLORS.lime : NEO_COLORS.cream,
                      color: NEO_COLORS.ink,
                      padding: '4px 14px',
                      textTransform: 'uppercase',
                    }}
                  >
                    ✓ {bp}
                  </span>
                ))}
              </div>
            )}
          </div>
          <NeoIconGlyph
            name={glyph}
            size={60}
            color={isHook ? NEO_COLORS.white : NEO_COLORS.lime}
          />
        </div>
      </div>

      {/* High-impact Stacked CTA pointing to bottom-left Shopee basket */}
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
            chipBg={NEO_COLORS.lime}
            chipColor={NEO_COLORS.ink}
            tabBg={NEO_COLORS.ink}
            tabColor={NEO_COLORS.white}
            chipFontSize={34}
            tabFontSize={21}
            icon={<ArrowDownLeft size={34} strokeWidth={3} color={NEO_COLORS.ink} />}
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

  const palette = resolveBackdropPalette(backdropVariant, 'promo');

  return (
    <AbsoluteFill style={{ backgroundColor: NEO_COLORS.cream }}>
      <AnimatedBackdrop theme="promo" variant={backdropVariant} />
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
                  hookBadge={hookBadge}
                  priceLabel={priceLabel}
                  socialProofLabel={socialProofLabel}
                  ctaButtonLabel={ctaButtonLabel}
                />
              </TransitionSeries.Sequence>
              {!isLast && (
                <TransitionSeries.Transition
                  presentation={slotPushUp({ gapPct: 1.6 })}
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
        topPx={1230}
      />

      <KaraokeCaptions
        words={words}
        variant="promo"
        fontFamily={FONT_FAMILY}
        bottomPx={305}
      />
    </AbsoluteFill>
  );
};
