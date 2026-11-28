import { WordTimingProp } from '../types';

export type CalloutCategory =
  | 'capacity'
  | 'safety'
  | 'leakproof'
  | 'strainer'
  | 'portable'
  | 'rating'
  | 'sold'
  | 'lifestyle'
  | 'aesthetic'
  | 'promo'
  | 'cart';

export type CalloutEvent = {
  id: string;
  startFrame: number;
  endFrame: number;
  category: CalloutCategory;
  headline: string;
  sublabel: string;
  fillPercent?: number;
  sfx: 'pop' | 'chime' | 'ding';
  side: 'left' | 'right';
};

function normalizeToken(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9.,]/g, '')
    .trim();
}

interface MatchResult {
  category: CalloutCategory;
  headline: string;
  sublabel: string;
  fillPercent?: number;
  sfx: 'pop' | 'chime' | 'ding';
  dedupKey: string;
}

function matchPhrase(w1: string, w2: string, w3: string): MatchResult | null {
  const pair = `${w1} ${w2}`.trim();
  const triple = `${w1} ${w2} ${w3}`.trim();

  // === BEAUTY / LIP SERUM CALLOUTS ===
  if (w1 === 'bpom' || pair === 'be pom' || w1 === 'halal') {
    return {
      category: 'safety',
      headline: w1 === 'halal' ? 'BPOM & HALAL' : 'RESMI BPOM',
      sublabel: 'AMAN DIPAKAI HARIAN',
      sfx: 'chime',
      dedupKey: 'beauty-bpom',
    };
  }
  if (w1 === 'spf' || pair === 'es pe' || w1 === 'uv' || pair === 'sinar matahari') {
    return {
      category: 'safety',
      headline: 'SPF UV FILTER',
      sublabel: 'LINDUNGI BIBIR',
      sfx: 'chime',
      dedupKey: 'beauty-spf',
    };
  }
  if (pair === 'pink alami' || pair === 'pink merona' || pair === 'berubah warna' || w1 === 'merona') {
    return {
      category: 'aesthetic',
      headline: 'PINK ALAMI',
      sublabel: 'WARNA NATURAL',
      sfx: 'chime',
      dedupKey: 'beauty-pink',
    };
  }
  if (w1 === 'plumpy' || w1 === 'glossy' || w1 === 'berkilau' || pair === 'bibir sehat') {
    return {
      category: 'aesthetic',
      headline: w1 === 'glossy' || w1 === 'berkilau' ? 'GLOSSY GLOW' : 'PLUMPY LIPS',
      sublabel: 'BIBIR LEMBAP SEHAT',
      sfx: 'pop',
      dedupKey: 'beauty-glow',
    };
  }
  if (
    w1 === 'melembapkan' ||
    w1 === 'melembabkan' ||
    w1 === 'lembap' ||
    w1 === 'lembab' ||
    w1 === 'hidrasi' ||
    w1 === 'menghidrasi'
  ) {
    return {
      category: 'leakproof',
      headline: 'EXTRA MOIST',
      sublabel: 'HIDRASI MENDALAM',
      sfx: 'pop',
      dedupKey: 'beauty-moist',
    };
  }
  if (
    pair === 'vitamin e' ||
    pair === 'vitamin c' ||
    pair === 'vitamin ce' ||
    w1 === 'kolagen' ||
    w1 === 'collagen' ||
    pair === 'salmon dna' ||
    w1 === 'pdrn'
  ) {
    const label =
      w1 === 'kolagen' || w1 === 'collagen'
        ? 'COLLAGEN'
        : w1 === 'pdrn' || pair === 'salmon dna'
        ? 'SALMON DNA'
        : pair.includes('c')
        ? 'VITAMIN C'
        : 'VITAMIN E';
    return {
      category: 'strainer',
      headline: label,
      sublabel: 'NUTRISI AKTIF',
      sfx: 'chime',
      dedupKey: `beauty-ing-${label}`,
    };
  }
  if (
    pair === 'ekstrak madu' ||
    pair === 'minyak mawar' ||
    pair === 'rose oil' ||
    pair === 'coconut oil' ||
    pair === 'minyak kelapa' ||
    pair === 'camellia oil' ||
    pair === 'minyak kamelia' ||
    pair === 'shea butter' ||
    pair === 'castor oil'
  ) {
    return {
      category: 'strainer',
      headline: 'NATURAL OIL',
      sublabel: 'RAWAT BIBIR KERING',
      sfx: 'chime',
      dedupKey: 'beauty-oil',
    };
  }
  if (pair === 'empat mililiter' || w1 === '4ml' || pair === '4 ml') {
    return {
      category: 'aesthetic',
      headline: 'NETTO 4 ML',
      sublabel: 'PRAKTIS & AWET',
      sfx: 'pop',
      dedupKey: 'size-4ml',
    };
  }
  if (triple.startsWith('dua koma delapan') || w1 === '2.85gr') {
    return {
      category: 'aesthetic',
      headline: 'NETTO 2.85 GR',
      sublabel: 'COMPACT TRAVEL',
      sfx: 'pop',
      dedupKey: 'size-285',
    };
  }
  if (triple.startsWith('lima koma lima') || w1 === '5.5gr') {
    return {
      category: 'aesthetic',
      headline: 'NETTO 5.5 GR',
      sublabel: 'ISI LEBIH BANYAK',
      sfx: 'pop',
      dedupKey: 'size-55',
    };
  }
  if (pair === 'tujuh hari' || w1 === '7d') {
    return {
      category: 'lifestyle',
      headline: '7D BRIGHT',
      sublabel: 'CERAHKAN BIBIR',
      sfx: 'chime',
      dedupKey: 'beauty-7d',
    };
  }

  // === GENERAL / BOTTLE / E-COMMERCE CALLOUTS ===
  const mlMatch =
    w1.match(/^(\d{3,4})ml$/) ||
    (w2 === 'ml' || w2 === 'mili' || w2 === 'mililiter' ? w1.match(/^(\d{3,4})$/) : null);
  if (mlMatch) {
    const val = parseInt(mlMatch[1], 10);
    if (val >= 200 && val <= 3000) {
      const fill = Math.min(94, Math.max(32, Math.round((val / 1500) * 100)));
      return {
        category: 'capacity',
        headline: `${val} ML`,
        sublabel: val >= 1000 ? 'KAPASITAS JUMBO' : 'UKURAN PAS',
        fillPercent: fill,
        sfx: 'pop',
        dedupKey: `cap-${val}`,
      };
    }
  }

  if (pair.includes('bpa free') || w1 === 'bpafree' || pair.includes('bebas bpa')) {
    return {
      category: 'safety',
      headline: 'BPA FREE',
      sublabel: '100% AMAN KESEHATAN',
      sfx: 'chime',
      dedupKey: 'safety-bpa',
    };
  }
  if (pair.includes('anti bocor') || pair.includes('anti tumpah')) {
    return {
      category: 'leakproof',
      headline: 'ANTI BOCOR',
      sublabel: 'SEGEL TUTUP RAPAT',
      sfx: 'pop',
      dedupKey: 'leakproof',
    };
  }
  if (w1 === 'ringan' || w1 === 'portable') {
    return {
      category: 'portable',
      headline: 'SUPER RINGAN',
      sublabel: 'NYAMAN DIBAWA',
      sfx: 'pop',
      dedupKey: 'portable',
    };
  }

  // Rating 4.9 / 4.8 / 4.7 (digits or spelled out)
  if (
    w1 === '4.9' ||
    w1 === '4,9' ||
    w1 === '4.8' ||
    w1 === '4,8' ||
    w1 === '4.7' ||
    w1 === '4,7' ||
    triple === 'empat koma sembilan' ||
    triple === 'empat koma tujuh' ||
    w1 === 'rating'
  ) {
    const label =
      triple === 'empat koma tujuh' || w1 === '4.7' || w1 === '4,7' ? '4.7 ★' : '4.9 ★';
    return {
      category: 'rating',
      headline: `RATING ${label}`,
      sublabel: 'ULASAN BINTANG 5',
      sfx: 'ding',
      dedupKey: 'rating',
    };
  }

  // Sold count
  if (
    w1 === 'terjual' ||
    pair === '10 ribu' ||
    pair === 'sepuluh ribu' ||
    w1 === '10rb' ||
    w1 === 'ribuan' ||
    pair === 'puluhan ribu' ||
    pair === 'ratusan ribu'
  ) {
    return {
      category: 'sold',
      headline: 'BEST SELLER',
      sublabel: 'RIBUAN TERJUAL',
      sfx: 'ding',
      dedupKey: 'sold',
    };
  }

  if (w1 === 'promo' || w1 === 'diskon' || w1 === 'murah' || w1 === 'terjangkau' || w1 === 'hemat') {
    return {
      category: 'promo',
      headline: 'HARGA HEMAT',
      sublabel: 'WORTH IT BANGET',
      sfx: 'ding',
      dedupKey: 'promo',
    };
  }

  if (w1 === 'keranjang' || w1 === 'checkout' || pair === 'check out') {
    return {
      category: 'cart',
      headline: 'KLIK KERANJANG',
      sublabel: 'CEK PROMO SEKARANG',
      sfx: 'ding',
      dedupKey: 'cart',
    };
  }

  return null;
}

export function extractKeywordCallouts(words: WordTimingProp[]): CalloutEvent[] {
  if (!words || words.length === 0) return [];

  const events: CalloutEvent[] = [];
  const usedKeys = new Set<string>();
  const COOLDOWN_FRAMES = 54; // ~1.8s spacing so hero product stays clean
  const DURATION_FRAMES = 46; // ~1.5s lifespan
  let lastTriggerFrame = -999;

  for (let i = 0; i < words.length; i++) {
    const w1 = normalizeToken(words[i]?.text || '');
    if (!w1) continue;
    const w2 = normalizeToken(words[i + 1]?.text || '');
    const w3 = normalizeToken(words[i + 2]?.text || '');

    const startFrame = Math.max(12, words[i].startFrame);
    if (startFrame - lastTriggerFrame < COOLDOWN_FRAMES) continue;

    const hit = matchPhrase(w1, w2, w3);
    if (!hit) continue;
    if (usedKeys.has(hit.dedupKey)) continue;

    usedKeys.add(hit.dedupKey);
    lastTriggerFrame = startFrame;

    events.push({
      id: `callout-${events.length}-${hit.dedupKey}`,
      startFrame,
      endFrame: startFrame + DURATION_FRAMES,
      category: hit.category,
      headline: hit.headline,
      sublabel: hit.sublabel,
      fillPercent: hit.fillPercent,
      sfx: hit.sfx,
      // Always anchor left so it NEVER collides with Shopee/TikTok right-side UI icons
      side: 'left',
    });

    if (events.length >= 6) break;
  }

  return events;
}
