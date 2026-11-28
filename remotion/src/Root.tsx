import React from 'react';
import { Composition, CalculateMetadataFunction } from 'remotion';
import { Style1PovUgc } from './templates/Style1PovUgc';
import { Style2FlashPromo } from './templates/Style2FlashPromo';
import { Style3EditorialListicle } from './templates/Style3EditorialListicle';
import { VideoJobProps } from './types';

const DEFAULT_AUDIO = {
  voSrc: '',
  bgmSrc: '',
  bgmVolume: 0.14,
  sfxMap: {
    whoosh: '',
    pop: '',
    chime: '',
    ding: '',
  },
};

const BASE_DEFAULT_PROPS: VideoJobProps = {
  itemId: 'sample',
  styleId: 'gaya1_pov',
  layoutMode: 'fullscreen',
  backdropVariant: 0,
  productTitle: 'Sample Product Title',
  shortTitle: 'Sample_Product',
  priceLabel: 'Rp12.349 - Rp23.999',
  socialProofLabel: '10.000+ Terjual • ★ 4.9',
  hookBadge: 'POV: Nemu produk paling kepake!',
  ctaButtonLabel: 'Cek Keranjang Kiri Bawah',
  fps: 30,
  durationInFrames: 750,
  audio: DEFAULT_AUDIO,
  segments: [
    {
      id: 'seg1',
      role: 'hook',
      startFrame: 0,
      durationFrames: 180,
      onScreenTitle: 'Produk Praktis Harian',
      bulletPoints: ['Food Grade & BPA Free', 'Ukuran Lengkap'],
      mediaType: 'image',
      mediaSrc: '',
    },
  ],
  words: [],
};

const calcMeta: CalculateMetadataFunction<VideoJobProps> = ({ props }) => {
  const fps = props.fps || 30;
  const durationInFrames = Math.max(90, Math.round(props.durationInFrames || 750));
  return {
    fps,
    durationInFrames,
    width: 1080,
    height: 1920,
  };
};

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="Style1PovUgc"
        component={Style1PovUgc}
        durationInFrames={750}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{ ...BASE_DEFAULT_PROPS, styleId: 'gaya1_pov' }}
        calculateMetadata={calcMeta}
      />
      <Composition
        id="Style2FlashPromo"
        component={Style2FlashPromo}
        durationInFrames={750}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{ ...BASE_DEFAULT_PROPS, styleId: 'gaya2_racun' }}
        calculateMetadata={calcMeta}
      />
      <Composition
        id="Style3EditorialListicle"
        component={Style3EditorialListicle}
        durationInFrames={750}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{ ...BASE_DEFAULT_PROPS, styleId: 'gaya3_listicle' }}
        calculateMetadata={calcMeta}
      />
    </>
  );
};
