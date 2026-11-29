export type StyleId = 'gaya1_pov' | 'gaya2_racun' | 'gaya3_listicle';

export type LayoutMode = 'fullscreen' | 'framed';

export type SegmentRole = 'hook' | 'problem' | 'feature' | 'proof' | 'cta';

export type SegmentMediaKind = 'video' | 'image';

export type SegmentMediaSlice = {
  mediaType: SegmentMediaKind;
  mediaSrc: string;
  mediaWidth?: number;
  mediaHeight?: number;
  durationFrames: number;
};

export type VideoSegmentProp = {
  id: string;
  role: SegmentRole;
  startFrame: number;
  durationFrames: number;
  onScreenTitle: string;
  bulletPoints: string[];
  mediaType: SegmentMediaKind;
  mediaSrc: string;
  mediaWidth?: number;
  mediaHeight?: number;
  mediaTimeline?: SegmentMediaSlice[];
  secondaryMediaType?: SegmentMediaKind;
  secondaryMediaSrc?: string;
  secondaryMediaWidth?: number;
  secondaryMediaHeight?: number;
  sfxName?: 'whoosh' | 'pop' | 'chime' | 'ding' | '';
};

export type WordTimingProp = {
  text: string;
  startFrame: number;
  endFrame: number;
};

export type AudioProps = {
  voSrc: string;
  bgmSrc: string;
  bgmVolume: number;
  sfxMap: {
    whoosh: string;
    pop: string;
    chime: string;
    ding: string;
  };
};

export type VideoJobProps = {
  itemId: string;
  styleId: StyleId;
  layoutMode?: LayoutMode;
  backdropVariant?: number;
  productTitle: string;
  shortTitle: string;
  priceLabel: string;
  socialProofLabel: string;
  hookBadge: string;
  ctaButtonLabel: string;
  fps: number;
  durationInFrames: number;
  audio: AudioProps;
  segments: VideoSegmentProp[];
  words: WordTimingProp[];
};
