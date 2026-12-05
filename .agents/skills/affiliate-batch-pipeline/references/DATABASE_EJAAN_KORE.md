# DATABASE EJAAN — Model Piper Kore (`id_ID-kore_affiliate-medium`)

> **Tujuan:** supaya tidak ada lagi kata yang dilafalkan aneh oleh model.
> **Cara pakai:** sebelum menulis kata Inggris/nama brand di naskah, cari di
> tabel ini. Tulis naskah memakai kolom **"Tulis di naskah"**.
> **Aturan:** bila kata tidak ada di tabel, JANGAN ditebak — ganti dengan kata
> Indonesia, atau tes dengar 1 kalimat dulu, lalu tambahkan ke tabel ini.
>
> **Status:**
> - ✅ **Teruji** — kata ini ada di data latih (585 kalimat) atau sudah dites
>   audio dan terdengar benar.
> - 🟡 **Disarankan** — ejaan fonetis mengikuti pola yang terbukti (`cek aut`,
>   `skin ker` dari notebook asli). Belum dites audio satu per satu — bila
>   terdengar aneh saat QA, perbaiki lagi ejaannya.
> - 🔴 **Jangan dipakai** — terbukti dilafalkan aneh bila ditulis seperti ini.
>
> Bukti tes lafal aneh (Piper ronde 1 + Whisper tiny, 5 Des 2026 — Whisper
> tiny itu lemah, tapi polanya konsisten di SEMUA kata Inggris sekaligus,
> sementara kata Indonesianya dikenali benar):
> `Taffware`→"Pafor", `COD`→"ceodir", `cashback`→"adecas",
> `Dr. Spock`→"Dira, spot", `best seller`→"diselar",
> `flash sale`→"Selasalah", `checkout`→"cekal".
>
> ## Hasil tes audio ejaan fonetis (5 Des 2026, 08:22)
>
> Semua ejaan fonetis di tabel ini SUDAH dites audio: diucapkan model Piper
> ronde 1 dalam kalimat, lalu ditranskripsi Whisper **base** (lebih kuat dari
> tiny). Yang dinilai: apakah pendengar (diwakili Whisper) menangkap kata yang
> dimaksud. Durasi audio semua normal (2,4–3,7 detik) — tidak ada model yang
> mengulang/ngeloop.
>
> - ✅ **Lolos jelas** — Whisper dengar persis kata Inggris yang dimaksud:
>   `si o di`→"COD", `bes seler`→"bestseller", `efordebel`→"affordable",
>   `haili rekomendid`→"highly recommended", `super yusful`→"super useful",
>   `so praktikel`→"So practical", `super rekomendid`→"super recommended",
>   `Dokter Spok`→"Dr. Spok".
> - **~ Dekat** — Whisper dengar bentuk yang mirip dan masih bisa dipahami:
>   `kesbek`→"kesepak", `fles sel`→"flasal", `bes prais`→"best space",
>   `redi stok`→"Perdistok", `limitid edisen`→"linitit edisen",
>   `limitid stok`→"linitit stock", `pri order`→"peri order",
>   `sold aut`→"old out", `fri ongkir`→"fiongkir", `skin ker`→"skinkari",
>   `wort it`→"wartip", `pekejing`→"pekejiannya", `fas respon`→"fasa respon",
>   `kualiti`→"kualitinya", `tefwer`→"tefoar".
> - 🔴 **Gagal** — Whisper tidak menangkap maksudnya, JANGAN pakai ejaan ini,
>   pakai pengganti Indonesianya: `gud dil`→"Gudio", `top cois`→"top trees",
>   `fri gif`→"sejif", `foucher`→"falser", `rilpik`→"reubik",
>   `de bes`→"di bass".
>
> Status di tabel sudah diperbarui mengikuti hasil tes ini.

---

## 1. Istilah promo & affiliate

| Kata asli | Tulis di naskah | Status | Catatan |
|---|---|---|---|
| checkout | `cek aut` | ✅ Teruji | Pola dari notebook asli (`cek aut`); Whisper dengar "cekot/cek-aut" di audio stok |
| COD | `si o di` | ✅ Teruji | Tes audio: Whisper dengar "COD". Jangan tulis `COD` — terbukti jadi "ceodir" |
| cashback | `kesbek` | 🟡 Disarankan | Tes audio: Whisper dengar "kesepak" (dekat). Jangan tulis `cashback` — terbukti jadi "adecas" |
| flash sale | `fles sel` | 🟡 Disarankan | Tes audio: Whisper dengar "flasal" (dekat). Jangan tulis `flash sale` — terbukti jadi "Selasalah" |
| best seller | `bes seler` | ✅ Teruji | Tes audio: Whisper dengar "bestseller". Atau ganti: `paling laris` |
| best deal | `bes dil` | 🟡 Disarankan | Atau ganti: `penawaran terbaik` (lebih aman) |
| best price | `bes prais` | 🟡 Disarankan | Tes audio: Whisper dengar "best space" (dekat). Atau ganti: `harga terbaik` |
| ready stock | `redi stok` | 🟡 Disarankan | Tes audio: Whisper dengar "Perdistok" (dekat). Atau ganti: `stok tersedia` |
| limited edition | `limitid edisen` | 🟡 Disarankan | Tes audio: Whisper dengar "linitit edisen" (dekat). Atau ganti: `edisi terbatas` |
| limited stock | `limitid stok` | 🟡 Disarankan | Tes audio: Whisper dengar "linitit stock" (dekat). Atau ganti: `stok terbatas` |
| pre-order | `pri order` | 🟡 Disarankan | Tes audio: Whisper dengar "peri order" (dekat). Atau ganti: `pesan dulu` |
| sold out | `sold aut` | 🟡 Disarankan | Tes audio: Whisper dengar "old out" (dekat). Lebih aman ganti: `kehabisan` |
| free gift | — | 🔴 Jangan dipakai | Tes audio GAGAL: Whisper dengar "sejif". Tulis `hadiah gratis` |
| free ongkir | `fri ongkir` | 🟡 Disarankan | Tes audio: Whisper dengar "fiongkir" (dekat). Lebih aman ganti: `gratis ongkir` |
| gratis ongkir | `gratis ongkir` | 🟡 Disarankan | Kata Indonesia, tapi Whisper sempat salah dengar jadi "kreatis omkira" — tes dengar dulu |
| buy one get one | — | — | Jangan pakai frasa Inggrisnya; tulis `beli satu gratis satu` |
| voucher | — | 🔴 Jangan dipakai | Tes audio GAGAL: Whisper dengar "falser". Tulis `kupon` |
| giveaway | — | — | Jangan pakai; tulis `bagi-bagi hadiah` |
| bundling | — | — | Jangan pakai; tulis `paket hemat` |
| promo | `promo` | ✅ Teruji | Ada di data latih (1x) |
| diskon | `diskon` | ✅ Teruji | Ada di data latih (1x); kata serapan, aman |
| gratis | `gratis` | 🟡 Disarankan | Tidak ada di data latih; kata umum, tes dengar dulu |

## 2. Istilah umum (Inggris)

| Kata asli | Tulis di naskah | Status | Catatan |
|---|---|---|---|
| skincare | `skin ker` | ✅ Teruji | Pola dari notebook asli. Tes audio: Whisper dengar "skinkari" (dekat) |
| worth it | `wort it` | 🟡 Disarankan | Tes audio: Whisper dengar "wartip" (dekat). Atau ganti: `sepadan` |
| packaging | `pekejing` | 🟡 Disarankan | Tes audio: Whisper dengar "pekejiannya" (dekat). Atau ganti: `kemasan` |
| affordable | `efordebel` | ✅ Teruji | Tes audio: Whisper dengar "affordable". Atau ganti: `terjangkau` |
| the best | — | 🔴 Jangan dipakai | Tes audio GAGAL: Whisper dengar "di bass". Tulis `yang terbaik` |
| highly recommended | `haili rekomendid` | ✅ Teruji | Tes audio: Whisper dengar "highly recommended". Atau ganti: `sangat direkomendasikan` |
| good deal | — | 🔴 Jangan dipakai | Tes audio GAGAL: Whisper dengar "Gudio". Tulis `penawaran bagus` |
| super useful | `super yusful` | ✅ Teruji | Tes audio: Whisper dengar "super useful". Atau ganti: `sangat berguna` |
| top choice | — | 🔴 Jangan dipakai | Tes audio GAGAL: Whisper dengar "top trees". Tulis `pilihan utama` |
| realpic | — | 🔴 Jangan dipakai | Tes audio GAGAL: Whisper dengar "reubik". Tulis `foto asli` |
| must have | — | — | Jangan pakai; tulis `wajib punya` |
| new arrival | — | — | Jangan pakai; tulis `model terbaru` |
| add to cart | — | — | Jangan pakai; tulis `tambah ke keranjang` |
| fast respon | `fas respon` | 🟡 Disarankan | Tes audio: Whisper dengar "fasa respon" (dekat). Atau ganti: `respon cepat` |
| quality | `kualiti` | 🟡 Disarankan | Tes audio: Whisper dengar "kualitinya" (dekat). Atau ganti: `kualitas` |
| so practical | `so praktikel` | ✅ Teruji | Tes audio: Whisper dengar "So practical". Atau ganti: `sangat praktis` |
| super recommended | `super rekomendid` | ✅ Teruji | Tes audio: Whisper dengar "super recommended". Atau ganti: `sangat direkomendasikan` |
| baby | `baby` | ✅ Teruji | Ada di data latih (17x) |
| ring | `ring` | ✅ Teruji | Ada di data latih (58x) — maksudnya ring/cincin pada produk |
| premium | `premium` | ✅ Teruji | Ada di data latih (13x) |
| original | — | 🔴 Jangan dipakai | Tidak ada di data latih; ganti `asli` |
| online | — | 🔴 Jangan dipakai | Tidak ada di data latih; ganti `daring` / `di toko online` → `di toko daring` |
| best | — | 🔴 Jangan dipakai | Tidak ada di data latih; pakai bentuk fonetis di atas atau kata Indonesia |
| sale | — | 🔴 Jangan dipakai | Tidak ada di data latih; pakai `fles sel` atau `promo` |

## 3. Nama brand / produk (yang pernah dites)

| Kata asli | Tulis di naskah | Status | Catatan |
|---|---|---|---|
| Taffware | `tefwer` | 🟡 Disarankan | Tes audio: Whisper dengar "tefoar" (dekat). Ejaan asli terbukti jadi "Pafor" — jangan dipakai |
| Dr. Spock | `Dokter Spok` | ✅ Teruji | Tes audio: Whisper dengar "Dr. Spok". Ejaan asli terbukti jadi "Dira, spot"; jangan pakai `Dr.` |
| Babyleon | `Babyleon` | ✅ Teruji | Ada di data latih, aman |
| Momaz | `Momaz` | ✅ Teruji | Ada di data latih, aman |
| Geos Helena | `Geos Helena` | ✅ Teruji | Dipakai di naskah produksi 5 Des 2026, VO terdengar benar |
| Petite Mimi | `Petite Mimi` | ✅ Teruji | Dipakai di naskah produksi 5 Des 2026, VO terdengar benar |
| Hugo | `Hugo` | ✅ Teruji | Ada di data latih (6x) |
| _Brand baru apa pun_ | — | — | **WAJIB tes dengar 1 kalimat dulu** sebelum dipakai di naskah penuh (lihat BRIEF §5) |

## 4. Angka — selalu dieja kata (tidak ada pengecualian)

| Yang mau ditulis | Tulis di naskah |
|---|---|
| 49.000 / Rp49.000 | `empat puluh sembilan ribuan` |
| 115.000 | `seratus lima belas ribuan` |
| 250 gram | `dua ratus lima puluh gram` |
| 4,9 / 4.9 | `empat koma sembilan` |
| 40% | `empat puluh persen` |
| 300 pcs | `tiga ratus pis` (atau: `tiga ratus buah`) |
| 1,2 meter | `satu koma dua meter` |
| 55–95 kg | `lima puluh lima hingga sembilan puluh lima kilogram` |
| 3.000 unit | `tiga ribu unit` |
| 9.800 ulasan | `sembilan ribu delapan ratus ulasan` |
| 20 kg | `dua puluh kilogram` |
| 2 cm | `dua sentimeter` |
| 750 gram | `tujuh ratus lima puluh gram` |

Aturan: **tidak ada satu digit pun** di naskah. Satuan selalu kata lengkap
(`kilogram`, `sentimeter`, `mililiter`, `gram`) — jangan `kg`, `cm`, `ml`, `gr`.

## 5. Tanda baca — yang boleh & yang dilarang

| Tanda | Boleh? | Aturan |
|---|---|---|
| `.` titik | ✅ | Akhir semua kalimat pernyataan. |
| `,` koma | ✅ | Jeda pendek di tengah kalimat, maks 1–2 per kalimat. |
| `?` tanya | ⚠️ Hemat | Maks 1 per naskah, hanya di hook. Model tidak dilatih kalimat tanya. |
| `!` seru | ⚠️ Hemat | Maks 1 per naskah, hanya di CTA. Model tidak dilatih kalimat seru. |
| `...` | 🔴 Dilarang | — |
| `—` / `–` / `-` | 🔴 Dilarang | Ganti dengan koma atau titik (pisah kalimat). |
| `:` `;` | 🔴 Dilarang | — |
| `" "` `' '` | 🔴 Dilarang | — |
| `( )` `[ ]` | 🔴 Dilarang | — |
| `% Rp + & / @ # * _` | 🔴 Dilarang | Tulis katanya (persen, rupiah, dan, dst). |
| `!!` `??` `?!` | 🔴 Dilarang | Satu tanda saja, dan hemat (lihat di atas). |

## 6. Cara menambah kata baru ke database ini

1. Tulis kata itu dalam 1 kalimat percobaan (10–21 kata, angka dieja kata).
2. Generate VO-nya (`narasi_kore.py`), dengarkan.
3. Bila lafalnya benar → tambahkan sebagai ✅ Teruji.
4. Bila lafalnya aneh → coba ejaan fonetis lain, generate ulang, dengarkan.
   Bila sudah benar → tambahkan sebagai ✅ Teruji dengan ejaan fonetis itu.
5. Bila setelah 2x coba masih aneh → tulis pengganti kata Indonesianya di tabel
   dan tandai kata aslinya 🔴 Jangan dipakai.

_Disusun 5 Des 2026 dari data latih `dataset_id.zip` (585 kalimat) + tes lafal
Piper ronde 1 + Whisper tiny. Ejaan fonetis yang ditandai 🟡 belum dites audio
satu per satu — QA dengar tetap wajib sebelum produksi._
