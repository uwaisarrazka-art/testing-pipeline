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

  // Capacity patterns: 350ml, 400ml, 500ml, 550ml, 600ml, 800ml, 1000ml, 1500ml, 2000ml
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

  // Spoken Indonesian capacities: "empat ratus", "lima ratus", "satu liter", "dua liter"
  if (triple.includes('dua in satu') || pair === '2in1' || triple === '2 in 1') {
    return {
      category: 'capacity',
      headline: 'SET 2 IN 1',
      sublabel: '2 LITER + 1 LITER',
      fillPercent: 92,
      sfx: 'chime',
      dedupKey: 'cap-2in1',
    };
  }
  if (pair === '2 liter' || pair === 'dua liter' || w1 === '2l') {
    return {
      category: 'capacity',
      headline: '2 LITER',
      sublabel: 'HIDRASI SEHARIAN',
      fillPercent: 95,
      sfx: 'pop',
      dedupKey: 'cap-2l',
    };
  }
  if (pair === '1 liter' || pair === 'satu liter' || w1 === '1l') {
    return {
      category: 'capacity',
      headline: '1 LITER',
      sublabel: 'KAPASITAS BESAR',
      fillPercent: 78,
      sfx: 'pop',
      dedupKey: 'cap-1l',
    };
  }
  if (pair === 'empat ratus' || pair === '400 mili') {
    return {
      category: 'capacity',
      headline: '400 ML',
      sublabel: 'RINGKAS & PRAKTIS',
      fillPercent: 48,
      sfx: 'pop',
      dedupKey: 'cap-400',
    };
  }
  if (pair === 'lima ratus' || pair === '500 mili') {
    return {
      category: 'capacity',
      headline: '500 ML',
      sublabel: 'PAS BUAT HARIAN',
      fillPercent: 58,
      sfx: 'pop',
      dedupKey: 'cap-500',
    };
  }

  // Safety: BPA Free, Food Grade
  if (pair.includes('bpa free') || w1 === 'bpafree' || pair.includes('bebas bpa')) {
    return {
      category: 'safety',
      headline: 'BPA FREE',
      sublabel: '100% AMAN KESEHATAN',
      sfx: 'chime',
      dedupKey: 'safety-bpa',
    };
  }
  if (pair.includes('food grade') || w1 === 'foodgrade') {
    return {
      category: 'safety',
      headline: 'FOOD GRADE',
      sublabel: 'AMAN DIPAKAI ULANG',
      sfx: 'chime',
      dedupKey: 'safety-fg',
    };
  }

  // Anti-leak / Anti-tumpah
  if (pair.includes('anti bocor') || pair.includes('anti tumpah') || w1 === 'bocor' || w1 === 'tumpah') {
    return {
      category: 'leakproof',
      headline: 'ANTI BOCOR',
      sublabel: 'SEGEL TUTUP RAPAT',
      sfx: 'pop',
      dedupKey: 'leakproof',
    };
  }

  // Tea Strainer
  if (pair.includes('saringan teh') || w1 === 'saringan' || w1 === 'infuser') {
    return {
      category: 'strainer',
      headline: 'SARINGAN TEH',
      sublabel: 'PRAKTIS & ESTETIK',
      sfx: 'chime',
      dedupKey: 'strainer',
    };
  }

  // Strap / Portable / Lightweight
  if (pair.includes('tali gantung') || w1 === 'tali' || w1 === 'portable' || w1 === 'ringan') {
    return {
      category: 'portable',
      headline: w1 === 'ringan' ? 'SUPER RINGAN' : 'PORTABLE STRAP',
      sublabel: 'NYAMAN DIBAWA',
      sfx: 'pop',
      dedupKey: 'portable',
    };
  }

  // Rating 4.9 / 4.8
  if (w1 === '4.9' || w1 === '4,9' || w1 === '4.8' || w1 === '4,8' || w1 === 'rating') {
    return {
      category: 'rating',
      headline: w1.startsWith('4') ? `${w1.replace(',', '.')} ★` : 'RATING 4.9 ★',
      sublabel: 'ULASAN BINTANG 5',
      sfx: 'ding',
      dedupKey: 'rating',
    };
  }

  // Sold count
  if (w1 === 'terjual' || pair === '10 ribu' || pair === 'sepuluh ribu' || w1 === '10rb' || w1 === 'ribuan') {
    return {
      category: 'sold',
      headline: 'BEST SELLER',
      sublabel: 'RIBUAN TERJUAL',
      sfx: 'ding',
      dedupKey: 'sold',
    };
  }

  // Lifestyle
  if (w1 === 'olahraga' || w1 === 'gym' || w1 === 'sport') {
    return {
      category: 'lifestyle',
      headline: 'SPORT READY',
      sublabel: 'TEMAN OLAHRAGA',
      sfx: 'pop',
      dedupKey: 'life-sport',
    };
  }
  if (w1 === 'sekolah' || w1 === 'kampus' || w1 === 'kantor') {
    return {
      category: 'lifestyle',
      headline: w1.toUpperCase(),
      sublabel: 'COCOK HARIAN',
      sfx: 'pop',
      dedupKey: 'life-daily',
    };
  }

  // Aesthetic / Transparent / Motivation
  if (w1 === 'estetik' || w1 === 'aesthetic' || w1 === 'transparan' || w1 === 'bening' || w1 === 'motivasi') {
    const labelMap: Record<string, string> = {
      estetik: 'ESTETIK',
      aesthetic: 'AESTHETIC',
      transparan: 'BENING CLEAR',
      bening: 'BENING CLEAR',
      motivasi: 'TIME MARKER',
    };
    return {
      category: 'aesthetic',
      headline: labelMap[w1] || 'ESTETIK',
      sublabel: w1 === 'motivasi' ? 'PENGINGAT MINUM' : 'DESAIN PREMIUM',
      sfx: 'chime',
      dedupKey: 'aesthetic',
    };
  }

  // Promo / Price
  if (w1 === 'promo' || w1 === 'diskon' || w1 === 'murah' || w1 === 'terjangkau') {
    return {
      category: 'promo',
      headline: 'HARGA HEMAT',
      sublabel: 'WORTH IT BANGET',
      sfx: 'ding',
      dedupKey: 'promo',
    };
  }

  // Cart / Checkout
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
  const COOLDOWN_FRAMES = 44; // ~1.45s minimum spacing so screen stays clean
  const DURATION_FRAMES = 50; // ~1.65s lifespan with crisp in-out motion
  let lastTriggerFrame = -999;

  for (let i = 0; i < words.length; i++) {
    const w1 = normalizeToken(words[i]?.text || '');
    if (!w1) continue;
    const w2 = normalizeToken(words[i + 1]?.text || '');
    const w3 = normalizeToken(words[i + 2]?.text || '');

    const startFrame = Math.max(8, words[i].startFrame);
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
      side: events.length % 2 === 0 ? 'right' : 'left',
    });

    if (events.length >= 7) break; // keep high impact, never spammy
  }

  return events;
}
