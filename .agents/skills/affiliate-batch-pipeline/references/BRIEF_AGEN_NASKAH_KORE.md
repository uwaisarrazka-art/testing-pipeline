# BRIEF — Agen Penulis Naskah VO untuk Model Piper Kore

> **Untuk:** agen lain yang menulis naskah voice-over (VO) affiliate/promo produk.
> **Model:** `id_ID-kore_affiliate-medium` (Piper TTS, Bahasa Indonesia).
> **Status model:** RONDE 1 = model produksi. Ronde 2 dihentikan (Farid menilai
> sampelnya turun jelas, 5 Des 2026). **Jangan pakai model ronde 2.**
> **File model:** `~/workspace/piper-finetune/final/id_ID-kore_affiliate-medium.onnx`
> **Alat produksi VO:** `~/workspace/piper-finetune/narasi_kore.py`
> (offline CPU, ~8–9x real-time; opsi `--timings --word-timings` untuk timestamp).
> **Database ejaan:** `DATABASE_EJAAN_KORE.md` (file pendamping — WAJIB dibaca
> sebelum menulis satu kalimat pun).

---

## 1. Apa itu model ini

Fine-tune Piper TTS `id_ID` (VITS, medium) dari checkpoint `epoch=4927`,
dilanjutkan sampai epoch 5227, dilatih pada **585 klip suara Kore, 56,71 menit**,
1 speaker, 39 produk affiliate. Suara yang dihasilkan: perempuan, intonasi
promo/affiliate yang hangat dan persuasif.

**Data latihnya seperti ini — dan naskahmu HARUS meniru bentuknya:**

| Fakta data latih (585 kalimat, dicek langsung dari `metadata.csv`) | Angka |
|---|---|
| Kata per kalimat | 10–21 kata, rata-rata 15,2 |
| Akhir kalimat | 585/585 titik (`.`) — **0 tanda `?`, 0 tanda `!`** |
| Mengandung angka (0–9) | **0** |
| Mengandung `%`, `Rp` | **0** |
| Mengandung koma di tengah kalimat | 205 kalimat (aman) |
| Mengandung singkatan bertitik (`Dr.`, `dll.`) | **0** |
| Mengandung petik/kurung/titik dua/titik koma/`...`/`—` | **0** |
| Kata Inggris yang ADA di data latih | `baby` (17x), `ring` (58x), `premium` (13x), `promo` (1x), `diskon` (1x) |

**Kesimpulan:** model ini hanya pernah belajar dari kalimat pernyataan
berbahasa Indonesia, angka dieja kata, tanpa simbol, tanpa singkatan.
Semakin jauh naskahmu dari bentuk itu, semakin besar risiko lafalnya aneh.

---

## 2. Aturan emas (jangan dilanggar)

1. **Tulis SEMUA angka sebagai kata.** `49.000` → `empat puluh sembilan ribuan`.
   `4,9` → `empat koma sembilan`. `300` → `tiga ratus`. `40%` → `empat puluh persen`.
   Tidak ada satu digit pun di naskah.
2. **Tidak ada simbol.** Dilarang: `% Rp + & / @ # * _ " " ( ) [ ] : ; — ...`
   Tanda baca yang BOLEH hanya: titik (`.`), koma (`,`), tanda tanya (`?`),
   tanda seru (`!`) — dengan batasan di §4.
3. **Tidak ada singkatan bertitik.** `Dr.` → `Dokter`. `dll.` → `dan lain-lain`.
   `No.` → `nomor`. `Jl.` → `Jalan`. Tulis kata selengkapnya.
4. **Tidak ada kata Inggris dengan ejaan asli.** SEMUA kata Inggris/brand
   WAJIB dicek di `DATABASE_EJAAN_KORE.md` dan ditulis versi fonetisnya,
   atau diganti kata Indonesia. Tidak ada pengecualian "yang ini pasti bisa".
5. **Satu kalimat = 10–21 kata, satu ide.** Kalimat lebih pendek dari 10 kata
   boleh sesekali (CTA pendek), tapi jangan lebih dari 21 kata — model mulai
   terburu-buru dan lafalnya kabur di kalimat panjang.
6. **Satu naskah = 5 kalimat.** Struktur: hook → masalah/manfaat → manfaat/fitur
   → bukti sosial → CTA. Lihat §5.
7. **Jangan pakai model ronde 2.** File-nya ada di `round2-stage1/` — itu arsip,
   bukan untuk produksi. Model produksi HANYA `final/`.
8. **Jangan mengubah model, checkpoint, atau dataset.** Tugasmu hanya menulis
   naskah. Bila menemukan kata yang lafalnya jelek, perbaiki EJAAN di naskah,
   jangan mengusulkan latih ulang model.

---

## 3. Struktur naskah (3 gaya, masing-masing 5 kalimat)

| Gaya | Kalimat 1 | Kalimat 2 | Kalimat 3 | Kalimat 4 | Kalimat 5 |
|---|---|---|---|---|---|
| **gaya1 POV** | Hook: masalah sehari-hari (boleh `?`) | Manfaat utama produk | Ukuran/bahan/spesifikasi | Bukti: terjual + rating | CTA: pilih varian + keranjang |
| **gaya2 racun** | Masalah/risiko produk lain | Solusi: bahan/fitur produk ini | Spesifikasi teknis (bobot, ukuran) | Bukti: ulasan + rating | CTA: pilih warna + keranjang |
| **gaya3 listicle** | Kesan pertama (membuka kemasan) | Pertama, ... | Kedua, ... | Ketiga, ... | CTA: miliki + tombol keranjang |

Contoh naskah yang SUDAH TERBUKTI bagus (dipakai produksi, 5 Des 2026):

> Mau keluar rumah sebentar saja sering tertunda sepuluh menit hanya gara
> gara sibuk memasang tali gendongan? Geos Helena tinggal langsung disampirkan
> ke bahu sehingga kamu bisa menggendong rapi dalam hitungan detik. Pilihan
> ukurannya lengkap mulai lima puluh lima hingga sembilan puluh lima kilogram
> agar pas di postur tubuh. Tiga ribu unit terjual dari Depok dengan hampir
> dua ribu ulasan bintang empat koma delapan. Pilih warna dan ukuranmu mulai
> seratus lima belas ribuan lewat ikon keranjang sebelah kiri.

---

## 4. Tanda baca — aturan pakai

| Tanda | Aturan |
|---|---|
| `.` (titik) | Default. Semua kalimat pernyataan diakhiri titik. |
| `,` (koma) | Aman, dipakai untuk jeda pendek di tengah kalimat. Maksimal 1–2 koma per kalimat. |
| `?` (tanya) | **BOLEH, tapi hemat: maksimal 1 per naskah, hanya di kalimat hook.** Model tidak pernah dilatih kalimat tanya (0 di data latih) — intonasinya tidak teruji. Jangan pakai `?` di tengah naskah. |
| `!` (seru) | **BOLEH, tapi hemat: maksimal 1 per naskah, hanya di CTA.** Sama seperti `?`: 0 di data latih, tidak teruji. Jangan pakai `!` beruntun (`!!`) dan jangan di setiap kalimat. |
| Lainnya (`: ; " " ( ) ... — /`) | **DILARANG.** |

---

## 5. Kata Inggris & nama brand — aturan pakai

Aturan lengkap + tabel ada di `DATABASE_EJAAN_KORE.md`. Ringkasnya:

- **Kata Inggris yang AMAN (ada di data latih):** `baby`, `ring`, `premium`,
  `promo`, `diskon`. Boleh dipakai dengan ejaan asli.
- **Kata Inggris lain: JANGAN pakai ejaan asli.** Tulis fonetis Indonesia
  (`checkout` → `cek aut`, `cashback` → `kesbek`) atau ganti kata Indonesia
  (`best seller` → `paling laris`, `sold out` → `kehabisan`).
- **Nama brand/produk baru: WAJIB tes dengar dulu.** Sebelum menulis naskah
  penuh, buat 1 kalimat percobaan berisi nama brand itu, generate VO-nya,
  dengarkan. Bila lafalnya aneh, ubah ejaannya jadi fonetis sampai terdengar
  benar, BARU tulis naskah lengkapnya.
- **Kata yang TERBUKTI jelek bila ditulis asli** (tes Piper + Whisper, 5 Des 2026):
  `Taffware`, `COD`, `cashback`, `Dr. Spock`, `best seller`, `flash sale`,
  `checkout`, `gratis ongkir` (diucapkan kabur). Jangan pernah menulis kata-kata
  ini dengan ejaan asli di naskah.

---

## 6. Kesalahan yang paling sering dibuat (hindari!)

1. **Menulis angka dengan digit** (`Rp49.000`, `4.9`, `50%`) — model tidak pernah
   melihat digit saat latih; hasilnya tidak bisa diprediksi.
2. **Menulis kata Inggris apa adanya** (`checkout sekarang!`) — ini penyebab
   lafal aneh nomor satu. Selalu cek database ejaan.
3. **Kalimat terlalu panjang** (>21 kata) — lafal kabur di ujung kalimat.
4. **Terlalu banyak `?` dan `!`** — model tidak dilatih untuk itu; satu naskah
   maksimal 1 `?` (hook) + 1 `!` (CTA).
5. **Singkatan** (`Dr.`, `dll.`, `dsb.`) — titik di tengah kalimat dibaca aneh.
6. **Simbol promo** (`%`, `Rp`, `+`, `&`) — hapus, ganti kata.
7. **Nama brand langsung dipakai tanpa tes** — selalu tes 1 kalimat dulu.
8. **Menyebut angka penjualan/rating yang tidak ada sumbernya** — angka di
   naskah harus dari data produk yang sebenarnya (Sheet/tracker), bukan karangan.
   Bila tidak ada datanya, tulis manfaatnya saja tanpa angka.
9. **Mengubah model/dataset untuk "memperbaiki" lafal** — bukan tugasmu.
   Perbaiki ejaan di naskah.
10. **Memakai model ronde 2** — sudah diputuskan Farid: ronde 1 yang dipakai.

---

## 7. Alur kerja & QA (wajib)

1. Terima data produk (nama, harga, terjual, rating, fitur) — dari Farid/Sheet.
2. Tulis naskah 5 kalimat mengikuti §2–§5, cek tiap kata Inggris ke database.
3. Serahkan naskah `.txt` (1 file per gaya, nama ` <id_produk>__gaya<N>_<nama>.txt`).
4. Amang generate VO dengan `narasi_kore.py --timings --word-timings`.
5. **Dengarkan VO-nya.** Bila ada kata yang lafalnya aneh: catat kata + detiknya,
   perbaiki ejaannya di naskah (fonetis), generate ulang. Ulangi sampai bersih.
6. Naskah final = naskah yang VO-nya sudah didengar dan dinyatakan bagus.

**Definisi selesai:** 3 file `.txt` (gaya1/2/3), masing-masing 5 kalimat,
semua angka dieja kata, semua kata Inggris sudah fonetis/Indonesia,
tanda baca sesuai §4, VO-nya sudah didengar dan bersih dari lafal aneh.

---

## 8. File & referensi

- Model produksi: `~/workspace/piper-finetune/final/id_ID-kore_affiliate-medium.onnx`
- Skrip VO: `~/workspace/piper-finetune/narasi_kore.py`
- Database ejaan: `~/workspace/piper-finetune/DATABASE_EJAAN_KORE.md`
- Contoh naskah produksi: `~/workspace/user/files/36584075__gaya1_pov.txt`,
  `~/workspace/user/files/848012433__gaya2_racun.txt`,
  `~/workspace/user/files/2764049612__gaya3_listicle.txt`
- Laporan fine-tune: `~/workspace/piper-finetune/final/LAPORAN_FINETUNE.md`
- Dataset latih (jangan diubah): `~/workspace/piper-finetune/dataset_id.zip`

_Disusun 5 Des 2026. Bila ada kata baru yang belum ada di database, tambahkan
ke `DATABASE_EJAAN_KORE.md` setelah tes dengar — jangan ditebak._
