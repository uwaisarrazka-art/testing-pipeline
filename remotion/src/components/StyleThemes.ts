export type VisualStyleId = 'ugc_warm' | 'street_promo' | 'editorial_mag';

export type LegacyThemeAlias = 'beauty' | 'promo' | 'editorial' | VisualStyleId;

export interface StyleThemePalette {
  style: VisualStyleId;
  variantId: number;
  name: string;
  canvasBg: string;
  surfaceBg: string;
  surfaceAlt: string;
  ink: string;
  inkMuted: string;
  primary: string;
  primaryText: string;
  secondary: string;
  secondaryText: string;
  borderColor: string;
  shadowColor: string;
  baseGradient: string;
  orb1: string;
  orb2: string;
  orb3: string;
  isDark: boolean;
}

export function normalizeVisualStyle(theme?: LegacyThemeAlias): VisualStyleId {
  if (theme === 'promo' || theme === 'street_promo') return 'street_promo';
  if (theme === 'editorial' || theme === 'editorial_mag') return 'editorial_mag';
  return 'ugc_warm';
}

const UGC_WARM_PALETTES: StyleThemePalette[] = [
  {
    style: 'ugc_warm',
    variantId: 0,
    name: 'Peach Cream Glow',
    canvasBg: '#FFF9F2',
    surfaceBg: '#FFFFFF',
    surfaceAlt: '#FFE8DC',
    ink: '#2A1E1B',
    inkMuted: '#6D544D',
    primary: '#FF5C77',
    primaryText: '#FFFFFF',
    secondary: '#FF8A5B',
    secondaryText: '#FFFFFF',
    borderColor: 'rgba(255, 92, 119, 0.25)',
    shadowColor: 'rgba(42, 30, 27, 0.14)',
    baseGradient:
      'linear-gradient(165deg, #FFF9F2 0%, #FFF0E6 48%, #FFE2D6 100%)',
    orb1: 'radial-gradient(circle, rgba(255, 92, 119, 0.26) 0%, rgba(255, 138, 91, 0.12) 55%, transparent 76%)',
    orb2: 'radial-gradient(circle, rgba(255, 184, 140, 0.34) 0%, rgba(255, 224, 204, 0.16) 55%, transparent 76%)',
    orb3: 'radial-gradient(circle, rgba(255, 143, 171, 0.22) 0%, transparent 72%)',
    isDark: false,
  },
  {
    style: 'ugc_warm',
    variantId: 1,
    name: 'Rose Milk Soft',
    canvasBg: '#FFF7F9',
    surfaceBg: '#FFFFFF',
    surfaceAlt: '#FFE3EC',
    ink: '#2C1B22',
    inkMuted: '#72505D',
    primary: '#E84A7F',
    primaryText: '#FFFFFF',
    secondary: '#F59E8B',
    secondaryText: '#2C1B22',
    borderColor: 'rgba(232, 74, 127, 0.24)',
    shadowColor: 'rgba(44, 27, 34, 0.14)',
    baseGradient:
      'linear-gradient(170deg, #FFF7F9 0%, #FFEBF1 52%, #FFE0EA 100%)',
    orb1: 'radial-gradient(circle, rgba(232, 74, 127, 0.25) 0%, rgba(245, 158, 139, 0.12) 55%, transparent 76%)',
    orb2: 'radial-gradient(circle, rgba(255, 182, 193, 0.36) 0%, transparent 74%)',
    orb3: 'radial-gradient(circle, rgba(251, 207, 232, 0.30) 0%, transparent 72%)',
    isDark: false,
  },
  {
    style: 'ugc_warm',
    variantId: 2,
    name: 'Apricot Sunbeam',
    canvasBg: '#FFFBF2',
    surfaceBg: '#FFFFFF',
    surfaceAlt: '#FFEAD2',
    ink: '#2B2118',
    inkMuted: '#6E5A49',
    primary: '#EE6C4D',
    primaryText: '#FFFFFF',
    secondary: '#F4A261',
    secondaryText: '#2B2118',
    borderColor: 'rgba(238, 108, 77, 0.24)',
    shadowColor: 'rgba(43, 33, 24, 0.14)',
    baseGradient:
      'linear-gradient(160deg, #FFFBF2 0%, #FFF2DC 52%, #FFE4C4 100%)',
    orb1: 'radial-gradient(circle, rgba(238, 108, 77, 0.25) 0%, rgba(244, 162, 97, 0.12) 55%, transparent 76%)',
    orb2: 'radial-gradient(circle, rgba(255, 209, 148, 0.38) 0%, transparent 74%)',
    orb3: 'radial-gradient(circle, rgba(255, 154, 139, 0.22) 0%, transparent 72%)',
    isDark: false,
  },
  {
    style: 'ugc_warm',
    variantId: 3,
    name: 'Warm Oat & Berry',
    canvasBg: '#FAF6F0',
    surfaceBg: '#FFFFFF',
    surfaceAlt: '#F3E5D8',
    ink: '#261D19',
    inkMuted: '#68554C',
    primary: '#D94E6A',
    primaryText: '#FFFFFF',
    secondary: '#E79A6B',
    secondaryText: '#261D19',
    borderColor: 'rgba(217, 78, 106, 0.24)',
    shadowColor: 'rgba(38, 29, 25, 0.14)',
    baseGradient:
      'linear-gradient(175deg, #FAF6F0 0%, #F5EBE0 55%, #EFE0D2 100%)',
    orb1: 'radial-gradient(circle, rgba(217, 78, 106, 0.24) 0%, transparent 74%)',
    orb2: 'radial-gradient(circle, rgba(231, 154, 107, 0.30) 0%, transparent 74%)',
    orb3: 'radial-gradient(circle, rgba(244, 187, 172, 0.26) 0%, transparent 72%)',
    isDark: false,
  },
  {
    style: 'ugc_warm',
    variantId: 4,
    name: 'Lavender Honey Mist',
    canvasBg: '#F9F6FF',
    surfaceBg: '#FFFFFF',
    surfaceAlt: '#EFE8FF',
    ink: '#241B35',
    inkMuted: '#63567D',
    primary: '#9D4EDD',
    primaryText: '#FFFFFF',
    secondary: '#FF758F',
    secondaryText: '#FFFFFF',
    borderColor: 'rgba(157, 78, 221, 0.28)',
    shadowColor: 'rgba(36, 27, 53, 0.16)',
    baseGradient:
      'linear-gradient(165deg, #F9F6FF 0%, #F1EAFF 52%, #FFEAF2 100%)',
    orb1: 'radial-gradient(circle, rgba(157, 78, 221, 0.24) 0%, transparent 74%)',
    orb2: 'radial-gradient(circle, rgba(255, 117, 143, 0.26) 0%, transparent 74%)',
    orb3: 'radial-gradient(circle, rgba(199, 125, 255, 0.20) 0%, transparent 72%)',
    isDark: false,
  },
  {
    style: 'ugc_warm',
    variantId: 5,
    name: 'Matcha Cream Soft',
    canvasBg: '#F6FAF5',
    surfaceBg: '#FFFFFF',
    surfaceAlt: '#E5F2E3',
    ink: '#1D2A1E',
    inkMuted: '#4F6652',
    primary: '#2D936C',
    primaryText: '#FFFFFF',
    secondary: '#E9967A',
    secondaryText: '#1D2A1E',
    borderColor: 'rgba(45, 147, 108, 0.28)',
    shadowColor: 'rgba(29, 42, 30, 0.15)',
    baseGradient:
      'linear-gradient(170deg, #F6FAF5 0%, #EAF4E8 52%, #FCEEE5 100%)',
    orb1: 'radial-gradient(circle, rgba(45, 147, 108, 0.22) 0%, transparent 74%)',
    orb2: 'radial-gradient(circle, rgba(233, 150, 122, 0.28) 0%, transparent 74%)',
    orb3: 'radial-gradient(circle, rgba(163, 217, 165, 0.26) 0%, transparent 72%)',
    isDark: false,
  },
];

const STREET_PROMO_PALETTES: StyleThemePalette[] = [
  {
    style: 'street_promo',
    variantId: 0,
    name: 'Voltage Yellow & Red',
    canvasBg: '#0E0E12',
    surfaceBg: '#17171F',
    surfaceAlt: '#23232E',
    ink: '#0E0E12',
    inkMuted: '#B8B8C7',
    primary: '#FFE600',
    primaryText: '#0E0E12',
    secondary: '#FF3B30',
    secondaryText: '#FFFFFF',
    borderColor: '#FFE600',
    shadowColor: '#FF3B30',
    baseGradient:
      'linear-gradient(160deg, #0E0E12 0%, #171722 52%, #241016 100%)',
    orb1: 'radial-gradient(circle, rgba(255, 230, 0, 0.28) 0%, rgba(255, 59, 48, 0.12) 55%, transparent 76%)',
    orb2: 'radial-gradient(circle, rgba(255, 59, 48, 0.32) 0%, transparent 74%)',
    orb3: 'radial-gradient(circle, rgba(184, 255, 44, 0.18) 0%, transparent 72%)',
    isDark: true,
  },
  {
    style: 'street_promo',
    variantId: 1,
    name: 'Crimson Flash & Lime',
    canvasBg: '#120C10',
    surfaceBg: '#1C1319',
    surfaceAlt: '#2A1B24',
    ink: '#0E0E12',
    inkMuted: '#CBB8C3',
    primary: '#FF2E4C',
    primaryText: '#FFFFFF',
    secondary: '#B8FF2C',
    secondaryText: '#0E0E12',
    borderColor: '#B8FF2C',
    shadowColor: '#FF2E4C',
    baseGradient:
      'linear-gradient(155deg, #120C10 0%, #1F111A 55%, #161C0E 100%)',
    orb1: 'radial-gradient(circle, rgba(255, 46, 76, 0.34) 0%, transparent 74%)',
    orb2: 'radial-gradient(circle, rgba(184, 255, 44, 0.26) 0%, transparent 74%)',
    orb3: 'radial-gradient(circle, rgba(255, 230, 0, 0.18) 0%, transparent 72%)',
    isDark: true,
  },
  {
    style: 'street_promo',
    variantId: 2,
    name: 'Acid Lime Street',
    canvasBg: '#0D1110',
    surfaceBg: '#151B19',
    surfaceAlt: '#1F2825',
    ink: '#0D1110',
    inkMuted: '#B6C7C0',
    primary: '#B8FF2C',
    primaryText: '#0D1110',
    secondary: '#FFE600',
    secondaryText: '#0D1110',
    borderColor: '#B8FF2C',
    shadowColor: '#FFE600',
    baseGradient:
      'linear-gradient(165deg, #0D1110 0%, #141E1B 52%, #1E240E 100%)',
    orb1: 'radial-gradient(circle, rgba(184, 255, 44, 0.30) 0%, transparent 74%)',
    orb2: 'radial-gradient(circle, rgba(255, 230, 0, 0.26) 0%, transparent 74%)',
    orb3: 'radial-gradient(circle, rgba(255, 59, 48, 0.20) 0%, transparent 72%)',
    isDark: true,
  },
  {
    style: 'street_promo',
    variantId: 3,
    name: 'Hyper Orange Bolt',
    canvasBg: '#12100E',
    surfaceBg: '#1D1916',
    surfaceAlt: '#2B241E',
    ink: '#12100E',
    inkMuted: '#C9BEB5',
    primary: '#FF6B00',
    primaryText: '#FFFFFF',
    secondary: '#FFE600',
    secondaryText: '#12100E',
    borderColor: '#FFE600',
    shadowColor: '#FF6B00',
    baseGradient:
      'linear-gradient(160deg, #12100E 0%, #221912 52%, #29180B 100%)',
    orb1: 'radial-gradient(circle, rgba(255, 107, 0, 0.34) 0%, transparent 74%)',
    orb2: 'radial-gradient(circle, rgba(255, 230, 0, 0.26) 0%, transparent 74%)',
    orb3: 'radial-gradient(circle, rgba(255, 59, 48, 0.22) 0%, transparent 72%)',
    isDark: true,
  },
  {
    style: 'street_promo',
    variantId: 4,
    name: 'Cyber Magenta & Cyan',
    canvasBg: '#100B14',
    surfaceBg: '#1B1222',
    surfaceAlt: '#291B34',
    ink: '#0D0910',
    inkMuted: '#CABBD6',
    primary: '#FF2A9D',
    primaryText: '#FFFFFF',
    secondary: '#00F0FF',
    secondaryText: '#0D0910',
    borderColor: '#00F0FF',
    shadowColor: '#FF2A9D',
    baseGradient:
      'linear-gradient(158deg, #100B14 0%, #1C1026 52%, #0B1D26 100%)',
    orb1: 'radial-gradient(circle, rgba(255, 42, 157, 0.34) 0%, transparent 74%)',
    orb2: 'radial-gradient(circle, rgba(0, 240, 255, 0.26) 0%, transparent 74%)',
    orb3: 'radial-gradient(circle, rgba(184, 255, 44, 0.16) 0%, transparent 72%)',
    isDark: true,
  },
  {
    style: 'street_promo',
    variantId: 5,
    name: 'Electric Cobalt & Gold',
    canvasBg: '#0B0F1A',
    surfaceBg: '#131A2C',
    surfaceAlt: '#1D2742',
    ink: '#0B0F1A',
    inkMuted: '#B8C4DF',
    primary: '#FFD60A',
    primaryText: '#0B0F1A',
    secondary: '#38BDF8',
    secondaryText: '#0B0F1A',
    borderColor: '#FFD60A',
    shadowColor: '#38BDF8',
    baseGradient:
      'linear-gradient(162deg, #0B0F1A 0%, #121C36 52%, #192440 100%)',
    orb1: 'radial-gradient(circle, rgba(255, 214, 10, 0.28) 0%, transparent 74%)',
    orb2: 'radial-gradient(circle, rgba(56, 189, 248, 0.30) 0%, transparent 74%)',
    orb3: 'radial-gradient(circle, rgba(255, 59, 48, 0.18) 0%, transparent 72%)',
    isDark: true,
  },
];

const EDITORIAL_MAG_PALETTES: StyleThemePalette[] = [
  {
    style: 'editorial_mag',
    variantId: 0,
    name: 'Nordic Navy & Emerald',
    canvasBg: '#F7F8FA',
    surfaceBg: '#FFFFFF',
    surfaceAlt: '#E9EEF5',
    ink: '#0F1D3A',
    inkMuted: '#4A5B7C',
    primary: '#0F1D3A',
    primaryText: '#FFFFFF',
    secondary: '#00A878',
    secondaryText: '#FFFFFF',
    borderColor: '#0F1D3A',
    shadowColor: 'rgba(15, 29, 58, 0.14)',
    baseGradient:
      'linear-gradient(180deg, #F7F8FA 0%, #EEF2F7 55%, #E4F2EE 100%)',
    orb1: 'radial-gradient(circle, rgba(0, 168, 120, 0.16) 0%, transparent 72%)',
    orb2: 'radial-gradient(circle, rgba(15, 29, 58, 0.12) 0%, transparent 74%)',
    orb3: 'radial-gradient(circle, rgba(14, 165, 164, 0.14) 0%, transparent 72%)',
    isDark: false,
  },
  {
    style: 'editorial_mag',
    variantId: 1,
    name: 'Emerald Press',
    canvasBg: '#F5FAF7',
    surfaceBg: '#FFFFFF',
    surfaceAlt: '#E2F3EB',
    ink: '#102A2E',
    inkMuted: '#45686C',
    primary: '#102A2E',
    primaryText: '#FFFFFF',
    secondary: '#00A878',
    secondaryText: '#FFFFFF',
    borderColor: '#102A2E',
    shadowColor: 'rgba(16, 42, 46, 0.14)',
    baseGradient:
      'linear-gradient(180deg, #F5FAF7 0%, #EAF5EF 56%, #DCEEE6 100%)',
    orb1: 'radial-gradient(circle, rgba(0, 168, 120, 0.20) 0%, transparent 72%)',
    orb2: 'radial-gradient(circle, rgba(16, 42, 46, 0.12) 0%, transparent 74%)',
    orb3: 'radial-gradient(circle, rgba(14, 165, 164, 0.15) 0%, transparent 72%)',
    isDark: false,
  },
  {
    style: 'editorial_mag',
    variantId: 2,
    name: 'Teal Monograph',
    canvasBg: '#F5F9FB',
    surfaceBg: '#FFFFFF',
    surfaceAlt: '#E2F1F5',
    ink: '#0D2238',
    inkMuted: '#4A657D',
    primary: '#0D2238',
    primaryText: '#FFFFFF',
    secondary: '#0EA5A4',
    secondaryText: '#FFFFFF',
    borderColor: '#0D2238',
    shadowColor: 'rgba(13, 34, 56, 0.14)',
    baseGradient:
      'linear-gradient(180deg, #F5F9FB 0%, #E9F3F7 56%, #DFF0F3 100%)',
    orb1: 'radial-gradient(circle, rgba(14, 165, 164, 0.18) 0%, transparent 72%)',
    orb2: 'radial-gradient(circle, rgba(13, 34, 56, 0.12) 0%, transparent 74%)',
    orb3: 'radial-gradient(circle, rgba(0, 168, 120, 0.14) 0%, transparent 72%)',
    isDark: false,
  },
  {
    style: 'editorial_mag',
    variantId: 3,
    name: 'Cobalt Issue',
    canvasBg: '#F6F7FB',
    surfaceBg: '#FFFFFF',
    surfaceAlt: '#E6EAF6',
    ink: '#131B36',
    inkMuted: '#4D597D',
    primary: '#131B36',
    primaryText: '#FFFFFF',
    secondary: '#2563EB',
    secondaryText: '#FFFFFF',
    borderColor: '#131B36',
    shadowColor: 'rgba(19, 27, 54, 0.14)',
    baseGradient:
      'linear-gradient(180deg, #F6F7FB 0%, #ECEFF8 56%, #E2E9F7 100%)',
    orb1: 'radial-gradient(circle, rgba(37, 99, 235, 0.17) 0%, transparent 72%)',
    orb2: 'radial-gradient(circle, rgba(19, 27, 54, 0.12) 0%, transparent 74%)',
    orb3: 'radial-gradient(circle, rgba(14, 165, 164, 0.14) 0%, transparent 72%)',
    isDark: false,
  },
  {
    style: 'editorial_mag',
    variantId: 4,
    name: 'Terracotta & Charcoal',
    canvasBg: '#FAF7F5',
    surfaceBg: '#FFFFFF',
    surfaceAlt: '#F3EAE4',
    ink: '#1F1B1A',
    inkMuted: '#6A5B56',
    primary: '#1F1B1A',
    primaryText: '#FFFFFF',
    secondary: '#C85A32',
    secondaryText: '#FFFFFF',
    borderColor: '#1F1B1A',
    shadowColor: 'rgba(31, 27, 26, 0.15)',
    baseGradient:
      'linear-gradient(180deg, #FAF7F5 0%, #F4ECE6 56%, #ECDFD5 100%)',
    orb1: 'radial-gradient(circle, rgba(200, 90, 50, 0.18) 0%, transparent 72%)',
    orb2: 'radial-gradient(circle, rgba(31, 27, 26, 0.11) 0%, transparent 74%)',
    orb3: 'radial-gradient(circle, rgba(224, 122, 95, 0.16) 0%, transparent 72%)',
    isDark: false,
  },
  {
    style: 'editorial_mag',
    variantId: 5,
    name: 'Plum & Slate Folio',
    canvasBg: '#F8F6FA',
    surfaceBg: '#FFFFFF',
    surfaceAlt: '#ECE7F3',
    ink: '#221833',
    inkMuted: '#5B4D73',
    primary: '#221833',
    primaryText: '#FFFFFF',
    secondary: '#7C3AED',
    secondaryText: '#FFFFFF',
    borderColor: '#221833',
    shadowColor: 'rgba(34, 24, 51, 0.15)',
    baseGradient:
      'linear-gradient(180deg, #F8F6FA 0%, #EFEAF6 56%, #E5DDF2 100%)',
    orb1: 'radial-gradient(circle, rgba(124, 58, 237, 0.18) 0%, transparent 72%)',
    orb2: 'radial-gradient(circle, rgba(34, 24, 51, 0.12) 0%, transparent 74%)',
    orb3: 'radial-gradient(circle, rgba(168, 85, 247, 0.14) 0%, transparent 72%)',
    isDark: false,
  },
];

export function resolveStyleTheme(
  styleOrAlias?: LegacyThemeAlias,
  variant?: number
): StyleThemePalette {
  const style = normalizeVisualStyle(styleOrAlias);
  const pool =
    style === 'street_promo'
      ? STREET_PROMO_PALETTES
      : style === 'editorial_mag'
      ? EDITORIAL_MAG_PALETTES
      : UGC_WARM_PALETTES;
  const raw = typeof variant === 'number' && Number.isFinite(variant) ? Math.floor(variant) : 0;
  const idx = ((raw % pool.length) + pool.length) % pool.length;
  return pool[idx];
}
