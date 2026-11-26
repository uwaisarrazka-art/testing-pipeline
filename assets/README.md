# Audio & Voice Assets (`assets/`)

Folder ini menyimpan musik latar (BGM), efek suara (SFX), dan opsional voice reference untuk F5-TTS voice cloning.

## 1. BGM (`assets/bgm/`)
Pipeline secara otomatis memakai 3 file BGM berikut (kamu bebas menimpanya dengan file `.mp3` bebas royalti pilihanmu menggunakan nama file yang sama):
- `bgm_gaya1_lofi.mp3` — untuk **Gaya 1: POV Problem-Solution (UGC Aesthetic)**
- `bgm_gaya2_energetic.mp3` — untuk **Gaya 2: Hard-Sell Racun Shopee (Flash Promo)**
- `bgm_gaya3_editorial.mp3` — untuk **Gaya 3: Listicle 3 Alasan (Editorial)**

## 2. SFX (`assets/sfx/`)
- `whoosh.wav` — transisi slide/split-screen cepat
- `pop.wav` — munculnya hook pill / badge
- `chime.wav` — checklist poin listicle
- `ding.wav` — penekanan harga / CTA

## 3. Voice Reference Opsional untuk F5-TTS-Indo (`assets/voices/`)
Secara default, Kaggle pipeline memakai **Piper VITS Indonesian (`id_ID-news_tts-medium`)** yang langsung berjalan *zero-config* tanpa file sampel.
Jika kamu ingin **zero-shot voice cloning** memakai `F5-TTS-INDO-FINETUNE-V2`, taruh dua file berikut di `assets/voices/`:
- `ref.wav` — rekaman suara jernih Bahasa Indonesia berdurasi 5–10 detik (mono/stereo WAV)
- `ref.txt` — transkrip teks persis dari isi rekaman `ref.wav`
