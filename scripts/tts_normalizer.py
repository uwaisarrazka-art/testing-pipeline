"""Indonesian TTS text normalizer & pronunciation guard for F5-TTS-Indo.

Converts any remaining digits, decimals, prices, units (ml, gr, %, rb),
ordinal/list markers (01, 02, 03), acronyms (BPOM, SPF, UV, DNA, PDRN, BPA),
and symbols into clean, natural spoken Indonesian words so TTS never misreads them.
"""

from __future__ import annotations

import re

_UNITS = ["", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan"]


def int_to_indonesian(n: int) -> str:
    """Convert a non-negative integer into Indonesian words."""
    if n < 0:
        return f"minus {int_to_indonesian(-n)}"
    if n == 0:
        return "nol"
    if n < 10:
        return _UNITS[n]
    if n == 10:
        return "sepuluh"
    if n == 11:
        return "sebelas"
    if n < 20:
        return f"{_UNITS[n - 10]} belas"
    if n < 100:
        tens, rem = divmod(n, 10)
        return f"{_UNITS[tens]} puluh" + (f" {_UNITS[rem]}" if rem else "")
    if n < 200:
        rem = n - 100
        return "seratus" + (f" {int_to_indonesian(rem)}" if rem else "")
    if n < 1000:
        hundreds, rem = divmod(n, 100)
        return f"{_UNITS[hundreds]} ratus" + (f" {int_to_indonesian(rem)}" if rem else "")
    if n < 2000:
        rem = n - 1000
        return "seribu" + (f" {int_to_indonesian(rem)}" if rem else "")
    if n < 1_000_000:
        thousands, rem = divmod(n, 1000)
        return f"{int_to_indonesian(thousands)} ribu" + (f" {int_to_indonesian(rem)}" if rem else "")
    if n < 1_000_000_000:
        millions, rem = divmod(n, 1_000_000)
        return f"{int_to_indonesian(millions)} juta" + (f" {int_to_indonesian(rem)}" if rem else "")
    billions, rem = divmod(n, 1_000_000_000)
    return f"{int_to_indonesian(billions)} miliar" + (f" {int_to_indonesian(rem)}" if rem else "")


def _spell_digits(digits: str) -> str:
    mapping = {
        "0": "nol", "1": "satu", "2": "dua", "3": "tiga", "4": "empat",
        "5": "lima", "6": "enam", "7": "tujuh", "8": "delapan", "9": "sembilan",
    }
    return " ".join(mapping[ch] for ch in digits if ch in mapping)


def _number_token_to_words(raw: str) -> str:
    """Convert integer, thousands-dotted (10.000), or decimal (4.9 / 2,85) to Indonesian words."""
    s = raw.strip()
    if not s:
        return ""
    # Leading zero codes like 01, 02, 03 (when not decimal 0.5)
    if re.fullmatch(r"0\d+", s):
        return _spell_digits(s)
    # Thousands with dot: e.g. 10.000 or 151.595 or 1.250.000
    if re.fullmatch(r"\d{1,3}(?:\.\d{3})+", s):
        return int_to_indonesian(int(s.replace(".", "")))
    # Decimal with dot or comma: e.g. 4.9, 2.85, 5,5
    if re.fullmatch(r"\d+[.,]\d+", s):
        whole, frac = re.split(r"[.,]", s, maxsplit=1)
        whole_w = int_to_indonesian(int(whole))
        frac_w = _spell_digits(frac)
        return f"{whole_w} koma {frac_w}"
    # Plain integer
    if re.fullmatch(r"\d+", s):
        return int_to_indonesian(int(s))
    return s


# Whitelisted uppercase acronyms that F5-TTS-Indo should pronounce phonetically via _ACRONYM_RULES
TTS_ALLOWED_ACRONYMS: set[str] = {
    "BPOM",
    "BPA",
    "SPF",
    "UV",
    "DNA",
    "PDRN",
    "PP",
    "COD",
    "DIY",
    "SNI",
    "LED",
    "USB",
    "ABS",
    "PVC",
    "POV",
    "UGC",
    "MPASI",
    "SPOK",
    "HD",
}

_STORE_SUFFIX_RE = re.compile(
    r"(?:\b[A-Za-z0-9]*(?:OFFICIALMALL|OFFICIALSTORE|OFFICIALSHOP)\b|\b(?:OFFICIAL\s+MALL|OFFICIAL\s+STORE|OFFICIAL\s+SHOP)\b)",
    re.IGNORECASE,
)

# Ordered acronym / pronunciation replacements for F5-TTS-Indo
_ACRONYM_RULES: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"\b3\s*[-]?\s*in\s*[-]?\s*1\b", re.IGNORECASE), "tiga in satu"),
    (re.compile(r"\b2\s*[-]?\s*in\s*[-]?\s*1\b", re.IGNORECASE), "dua in satu"),
    (re.compile(r"\b6\s*[-]?\s*in\s*[-]?\s*1\b", re.IGNORECASE), "enam in satu"),
    (re.compile(r"\bomega\s*3\s*[,]?\s*6\s*[,]?\s*9\b", re.IGNORECASE), "omega tiga enam sembilan"),
    (re.compile(r"\b7\s*[Dd]\b"), "tujuh hari"),
    (re.compile(r"\bvit\.?\s*c\b", re.IGNORECASE), "vitamin ce"),
    (re.compile(r"\bvitamin\s+c\b", re.IGNORECASE), "vitamin ce"),
    (re.compile(r"\bvit\.?\s*e\b", re.IGNORECASE), "vitamin e"),
    (re.compile(r"\bvit\.?\s*b(\d+)\b", re.IGNORECASE), lambda m: f"vitamin be {int_to_indonesian(int(m.group(1)))}"),
    (re.compile(r"\bBPOM\b", re.IGNORECASE), "be pom"),
    (re.compile(r"\bSPF\b", re.IGNORECASE), "es pe ef"),
    (re.compile(r"\bPDRN\b", re.IGNORECASE), "pe de er en"),
    (re.compile(r"\bDNA\b", re.IGNORECASE), "de en a"),
    (re.compile(r"\bUV\b"), "yu vi"),
    (re.compile(r"\bBPA\b", re.IGNORECASE), "be pe a"),
    (re.compile(r"\bpH\b"), "pe ha"),
    (re.compile(r"\bPOV\b"), "pe o ve"),
    (re.compile(r"\bUGC\b"), "yu ji si"),
    (re.compile(r"\bPP\b"), "pe pe"),
    (re.compile(r"\bCOD\b", re.IGNORECASE), "ce o de"),
    (re.compile(r"\bDIY\b", re.IGNORECASE), "de i ye"),
    (re.compile(r"\bSNI\b", re.IGNORECASE), "es en i"),
    (re.compile(r"\bLED\b", re.IGNORECASE), "el e de"),
    (re.compile(r"\bUSB\b", re.IGNORECASE), "yu es be"),
    (re.compile(r"\bABS\b"), "a be es"),
    (re.compile(r"\bPVC\b", re.IGNORECASE), "pe ve ce"),
    (re.compile(r"\bMPASI\b", re.IGNORECASE), "em pe asi"),
    (re.compile(r"\bSPOK\b", re.IGNORECASE), "es pe o ka"),
    (re.compile(r"\bHD\b"), "ha de"),
]


def sanitize_all_caps_for_tts(text: str) -> str:
    """Lowercase non-acronym ALL-CAPS tokens (>= 3 letters) and strip glued store suffixes."""
    s = _STORE_SUFFIX_RE.sub("", str(text or ""))

    def _repl_caps(m: re.Match[str]) -> str:
        tok = m.group(0)
        if tok in TTS_ALLOWED_ACRONYMS:
            return tok
        return tok.lower()

    s = re.sub(r"\b[A-Z]{3,}\b", _repl_caps, s)
    return re.sub(r"\s+", " ", s).strip()


def find_repeated_ngrams(text: str, n: int = 5) -> list[str]:
    """Return any n-word phrase that repeats within the same text segment."""
    words = re.findall(r"[a-z0-9]+", str(text or "").lower())
    if len(words) < n * 2:
        return []
    seen: set[str] = set()
    dups: list[str] = []
    for idx in range(len(words) - n + 1):
        gram = " ".join(words[idx : idx + n])
        if gram in seen and gram not in dups:
            dups.append(gram)
        seen.add(gram)
    return dups

_UNIT_MAP = {
    "ml": "mililiter",
    "mili": "mililiter",
    "gr": "gram",
    "g": "gram",
    "gram": "gram",
    "mg": "miligram",
    "kg": "kilogram",
    "l": "liter",
    "cm": "sentimeter",
    "mm": "milimeter",
    "rb": "ribu",
    "k": "ribu",
    "jt": "juta",
    "%": "persen",
}


def normalize_indonesian_tts_text(text: str) -> str:
    """Normalize Indonesian text so F5-TTS-Indo / Piper pronounces every token cleanly."""
    s = str(text or "").strip()
    if not s:
        return ""

    # 1. Remove stray decorative symbols/emojis that confuse TTS
    s = re.sub(r"[★☆✦✓✔🔥✨👉💥⭐•·]", " ", s)

    # 2. Acronym & compound skincare/commerce rules first (so "3-in-1" at start isn't mistaken for list item "3-")
    for pat, repl in _ACRONYM_RULES:
        s = pat.sub(repl, s)

    # 2b. Naturalize remaining non-acronym ALL-CAPS tokens & strip glued store-name junk
    s = sanitize_all_caps_for_tts(s)

    # 3. Leading listicle numbering at sentence start: "01. ..." / "02) ..." / "03 - ..." -> "Pertama, ..."
    s = re.sub(r"^\s*0?1(?:\s*[.):]\s*|\s+-\s+)", "Pertama, ", s)
    s = re.sub(r"^\s*0?2(?:\s*[.):]\s*|\s+-\s+)", "Kedua, ", s)
    s = re.sub(r"^\s*0?3(?:\s*[.):]\s*|\s+-\s+)", "Ketiga, ", s)
    s = re.sub(r"^\s*0?4(?:\s*[.):]\s*|\s+-\s+)", "Keempat, ", s)
    s = re.sub(r"^\s*0?5(?:\s*[.):]\s*|\s+-\s+)", "Kelima, ", s)

    # 4. Price ranges: "Rp53.000 - Rp110.000" -> "lima puluh tiga ribu sampai seratus sepuluh ribu rupiah"
    def _repl_price_range(m: re.Match[str]) -> str:
        a = _number_token_to_words(m.group(1))
        b = _number_token_to_words(m.group(2))
        return f"{a} sampai {b} rupiah"

    s = re.sub(
        r"Rp\.?\s*(\d+(?:[.,]\d+)*)\s*[-–—]\s*Rp\.?\s*(\d+(?:[.,]\d+)*)",
        _repl_price_range,
        s,
        flags=re.IGNORECASE,
    )

    # Single prices: "Rp23.399" -> "dua puluh tiga ribu tiga ratus sembilan puluh sembilan rupiah"
    s = re.sub(
        r"Rp\.?\s*(\d+(?:[.,]\d+)*)",
        lambda m: f"{_number_token_to_words(m.group(1))} rupiah",
        s,
        flags=re.IGNORECASE,
    )

    # 5. Numbers with '+' suffix: "10.000+" -> "sepuluh ribu lebih"
    s = re.sub(
        r"\b(\d+(?:[.,]\d+)*)\+",
        lambda m: f"{_number_token_to_words(m.group(1))} lebih",
        s,
    )

    # 6. Numbers followed by units (attached or space-separated): "4ml", "2.85gr", "500 ML", "100%"
    def _repl_num_unit(m: re.Match[str]) -> str:
        num_w = _number_token_to_words(m.group(1))
        unit_raw = m.group(2).lower()
        unit_w = _UNIT_MAP.get(unit_raw, unit_raw)
        return f"{num_w} {unit_w}"

    s = re.sub(
        r"\b(\d+(?:[.,]\d+)?)\s*(ml|mili|gr|gram|mg|kg|cm|mm|rb|jt|%)\b",
        _repl_num_unit,
        s,
        flags=re.IGNORECASE,
    )
    # Tightly attached single-letter units like "500g", "2L", "10k"
    s = re.sub(
        r"\b(\d+(?:[.,]\d+)?)(g|l|k)\b",
        _repl_num_unit,
        s,
        flags=re.IGNORECASE,
    )
    # Percentage sign (not word-bounded after %)
    s = re.sub(
        r"\b(\d+(?:[.,]\d+)?)\s*%",
        lambda m: f"{_number_token_to_words(m.group(1))} persen",
        s,
    )

    # 7. Standalone units that might remain after spelled-out numbers (e.g. "empat ml", "dua gr")
    s = re.sub(r"\bml\b", "mililiter", s, flags=re.IGNORECASE)
    s = re.sub(r"\bgr\b", "gram", s, flags=re.IGNORECASE)

    # 8. Symbols
    s = re.sub(r"\s*&\s*", " dan ", s)
    s = re.sub(r"\s*\+\s*", " plus ", s)
    s = re.sub(r"\s*/\s*", " ", s)
    # Hyphenated compound words (e.g. "se-estetik", "pecah-pecah") -> keep natural speech pause-free
    s = re.sub(r"(?<=[A-Za-z])-(?=[A-Za-z])", " ", s)

    # 9. Any remaining standalone numeric tokens (decimals, thousands, leading-zero, plain ints)
    s = re.sub(
        r"\b(\d+(?:[.,]\d+)*)\b",
        lambda m: _number_token_to_words(m.group(1)),
        s,
    )

    # 10. Clean whitespace and punctuation spacing
    s = re.sub(r"\s+([,.;!?])", r"\1", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s


def audit_spoken_text(text: str, *, strict_v4: bool = False) -> list[str]:
    """Return a list of TTS pronunciation hazards found in a spokenText string."""
    issues: list[str] = []
    s = str(text or "")
    if re.search(r"\d", s):
        nums = re.findall(r"\d[\d.,a-zA-Z%+-]*", s)
        issues.append(f"Contains raw digits: {nums}")
    if re.search(r"(?:\d|\b)(ml|gr|rb|jt|kg|cm|mm)\b", s, flags=re.IGNORECASE):
        units = re.findall(r"(?:\d|\b)(ml|gr|rb|jt|kg|cm|mm)\b", s, flags=re.IGNORECASE)
        issues.append(f"Contains abbreviated units: {units}")
    if re.search(r"Rp\.?\s|\bRp\b|[%&/+★]", s):
        issues.append("Contains unspelled symbol (Rp, %, &, /, +, or ★)")

    if strict_v4:
        bad_caps = [tok for tok in re.findall(r"\b[A-Z]{3,}\b", s) if tok not in TTS_ALLOWED_ACRONYMS]
        if bad_caps:
            issues.append(f"Contains non-acronym ALL-CAPS tokens: {bad_caps}")
        glued = [tok for tok in re.findall(r"\b[A-Za-z]{17,}\b", s)]
        if glued:
            issues.append(f"Contains suspicious glued token (>16 chars): {glued}")
        rep_grams = find_repeated_ngrams(s, n=5)
        if rep_grams:
            issues.append(f"Contains self-repeated clause(s): {rep_grams}")
    return issues
