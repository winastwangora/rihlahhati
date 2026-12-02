# Rihlah Hati — Umrah Spiritual Companion

PWA statis, offline-first, tanpa akun dan tanpa backend. Spesifikasi: PRD v1.0.

> **Status: P0, P1 dan P2 tersedia dalam bentuk DRAFT.** Semua konten berstatus DRAFT dan belum ditelaah ahli. Ini bukan panduan ibadah yang disahkan.

## Menjalankan

Butuh Node 22+.

```bash
npm install
npm run dev          # build development → dist/, serve di http://localhost:8080
```

Service worker butuh `localhost` atau HTTPS.

## Perintah

| Perintah | Fungsi |
|---|---|
| `npm run build` | Build development ke `dist/` (draft tampil berlabel DRAFT) |
| `npm run build:prod` | Build produksi. **Gagal** selama konten wajib belum approved |
| `npm run validate` | Validasi konten (JSON Schema + referensi silang) |
| `npm test` | Unit test (`node:test`, IndexedDB via fake-indexeddb) |
| `npm run test:e2e` | Build (dengan paket contoh) + E2E Playwright (Chromium) |
| `npm run vendor` | Salin font + buat sprite ikon dari devDependencies |
| `node scripts/gen-icons.mjs` | Render ikon PNG dari SVG |

## Arsitektur

- **Tanpa bundler.** ES Modules langsung. `scripts/build.mjs` hanya menyalin berkas, memvalidasi konten, dan menghasilkan manifest precache.
- **Router hash** (`#/belajar/m01`), berjalan di hosting statis mana pun, termasuk subdirektori (semua path relatif).
- **IndexedDB** (`js/core/db.js`): 11 object store sesuai PRD §7.4, migrasi berurutan dan atomik, `withTx()` commit/rollback multi-store.
- **Service worker** (`sw.js`):
  - Precache paket inti dari `sw-version.js`. Setiap berkas diverifikasi **sha256**. Satu berkas gagal berarti instalasi gagal, versi lama tetap aktif, cache parsial dihapus.
  - Cache-first untuk aset shell **dan navigasi**: satu versi konsisten per waktu. Versi baru masuk lewat alur update. Ini penyimpangan sadar dari "network-first navigasi" di PRD §7.3, karena aset tidak di-fingerprint.
  - Tidak meng-cache permintaan pihak ketiga atau non-GET.
  - Tidak pernah `skipWaiting` otomatis. Update hanya setelah pengguna setuju **dan** tidak ada sesi ritual `active`.
- **Keamanan:** CSP ketat via meta (tanpa inline script/style, tanpa eval). DOM dibangun dengan `h()` (`js/core/dom.js`) memakai `textContent`; `innerHTML` dilarang.
- **Preferensi:** IndexedDB sebagai sumber kebenaran. Mirror di localStorage hanya untuk diterapkan sebelum render pertama (`js/prefs-boot.js`).

## Fase 2: fitur inti ibadah

- **Counter tawaf & sa'i (FR-06)** — `js/features/counter.js` (logika murni), `ritual-model.js` (reducer), `ritual-store.js` (persistensi).
  - Angka hanya berubah lewat tombol: clamp 0..7, guard ketukan ganda 300 ms, undo, reset dengan konfirmasi.
  - Setiap perubahan = satu transaksi IndexedDB: cek `revision`, tulis sesi, tambah event log. Revisi usang → `ConflictError`, UI memuat ulang angka dari penyimpanan dan memberi tahu pengguna (tidak ada pembaruan yang hilang diam-diam).
  - BroadcastChannel menyegarkan tab lain. Gagal simpan selalu terlihat dan angka dikembalikan.
- **Mode Ibadah (FR-05)** — `#/ibadah`, `#/ibadah/sesi/:id`.
  - 5 tahap: ihram → tawaf → sa'i → tahallul → selesai. Pindah tahap hanya dengan konfirmasi; tidak ada perpindahan otomatis.
  - Status sesi active/paused/completed/archived. Kartu "Lanjutkan sesi" di Beranda. Wake Lock opsional.
  - Panduan dari `data/rituals.json` (DRAFT). Teks fikih yang belum ditelaah berupa placeholder.
- **Offline Manager (FR-09)** — `js/features/packages.js`, layar `#/offline`.
  - Paket opsional = berkas di `assets/audio/`, `assets/maps/`, `assets/models/` (dibuat otomatis oleh build bila ada isinya).
  - Unduh ke cache staging → verifikasi sha256 tiap berkas → promosi ke cache aktif → hapus versi lama. Unduhan terputus bisa dilanjutkan; gagal tidak mengganggu versi aktif; error kuota punya pesan jelas.
  - Pembaruan paket ditunda selama sesi ibadah aktif. Hapus paket tidak menyentuh data pengguna.
  - Tombol "Periksa kesiapan" mendeteksi berkas yang dihapus browser.
- `BUILD_FIXTURES=1` menambah paket contoh `demo` (dari `tests/fixtures/package-demo`) khusus pengujian. Ditolak pada build produksi.

## Fase 3: modul P0 lainnya

| PRD | Layar | Catatan |
|---|---|---|
| FR-01 | `#/mulai`, `#/perjalanan` | Onboarding bisa dilewati; beberapa perjalanan; tahap bisa diubah di Beranda. Tidak meminta paspor/NIK. |
| FR-02/03 | `#/belajar/...`, `#/belajar/hakikat` | Pembaca pelajaran berlabel DALIL/FIKIH/…, kuis dengan penjelasan, tanda selesai eksplisit, resume bagian terakhir. Progres belajar milik orang (journeyId `umum`), tidak hilang saat ganti perjalanan. |
| FR-04 | `#/persiapan`, `#/agenda` | Checklist contoh per perjalanan (tambah/ubah/hapus/reset). Agenda kronologis dengan zona waktu eksplisit. Tidak ada pengingat. |
| FR-07 | `#/doa`, `#/tasbih` | Katalog doa berisi **placeholder** (tidak ada teks yang dikarang). Ukuran huruf Arab. Mini-player audio global: satu audio aktif, 0.75–1.5×, ulangi, transkrip, tanpa autoplay. |
| FR-08 | `#/jurnal` | CRUD, draf autosave (dipulihkan setelah reload), cari & saring, hapus semua dengan konfirmasi. Tidak dienkripsi — dinyatakan di UI. |
| FR-11 | `#/bantuan` | Kartu hotel & kartu minta bantuan (layar penuh, cetak), pilih data yang tampil, tombol `tel:`. Nomor darurat tidak ditampilkan sebelum ada sumber + tanggal validasi. |
| FR-20 | `#/cari`, `#/tanda`, `#/cadangan` | Pencarian lokal, daftar tanda, ekspor JSON (jurnal opt-in), impor dengan pratinjau + validasi ketat + gabung/ganti (cadangan otomatis sebelum ganti), hapus semua data. |

## Fase 4: modul P1

| PRD | Layar | Catatan |
|---|---|---|
| FR-12 | `#/simulasi` | Diagram SVG skematis tawaf (berlawanan jarum jam, Ka'bah di kiri) dan sa'i (7 perjalanan, akhir di Marwah), urutan manasik, latihan skenario tanpa skor. Alternatif teks, keyboard, reduced motion. |
| FR-13 | `#/fikih` | Pohon keputusan lokal dari `data/fiqh-tree.json`. Tanpa input bebas. Saat ini semua daun = rujukan ke pembimbing (DRAFT). Pilihan tidak disimpan. Validator menolak node yatim/siklus. |
| FR-14 | `#/sirah` | 9 lokasi, label "bagian manasik / anjuran / ziarah opsional", peringatan pendakian. Isi sejarah masih placeholder. |
| FR-15 | `#/frasa` | Frasa Arab per kategori, pencarian, tampilan besar. **Frasa ditulis tim, wajib dicek penutur Arab.** |
| FR-16 | `#/program` | Program sukarela 30 hari (4 minggu), selesai/lewati/sesuaikan, jeda/hentikan, kartu pengingat di Beranda. Tanpa runtunan/skor. |
| FR-17 | `#/salat`, `#/kiblat` | Kalkulasi lokal (Umm al-Qura + aturan Ramadan, Kemenag 20°/18°, MWL), zona tetap, Asar standar/Hanafi. Diuji ±2 menit terhadap pustaka `adhan` (devDependency). Kiblat: rumus great-circle, lokasi opsional tidak disimpan, kompas opsional dengan fallback. |
| FR-18 | `#/peta` | Penampil denah SVG (zoom/pan/keyboard, penanda, sumber & versi) dari paket opsional `peta`. Denah nyata belum ada — tampil daftar landmark. Diuji dengan denah contoh fixture. |

## P2

| PRD | Layar | Catatan |
|---|---|---|
| FR-08 (P2) | `#/jurnal/brankas` | Brankas jurnal opsional. Judul + isi catatan dan draf dienkripsi AES-GCM 256; kunci dari kata sandi via PBKDF2-SHA256 600.000 iterasi, salt acak 16 byte, IV acak per enkripsi; kunci hanya di memori, terkunci otomatis 10 menit / saat aplikasi dibuka ulang. Kategori & tanggal tidak dienkripsi. Aktifkan/ganti/nonaktifkan = tulis ulang atomik. Cadangan membawa ciphertext; gabung hanya antar-brankas yang sama. **Parameter perlu ditelaah reviewer keamanan.** |
| FR-19 | `#/simulasi/3d` | Three.js r187 (subset, di-bundle esbuild, MIT) + model `.glb` skematis yang dibuat skrip — keduanya di paket opsional `model-3d`, dimuat malas, tidak pernah saat startup. Orbit kamera, hotspot dengan daftar alternatif teks, walkthrough (tawaf berlawanan jarum jam lalu sa'i), reduced motion, fallback 2D tanpa WebGL. Bangun ulang: `npm run vendor:3d`. |

## Materi Academy

16 pelajaran lengkap (± 12.900 kata, 46 soal kuis, 116 sumber) dengan ayat berharakat (teks Utsmani + terjemahan Kemenag dari dataset `quran-json`) dan ilustrasi SVG skematis (alur umrah, peta miqat, pakaian ihram, denah tawaf, lintasan sa'i). Lihat `CONTENT-REVIEW.md` untuk metode dan batasannya.

## Desain visual

- Palet cerah: teal-emerald, saffron, langit, mawar, ungu (`css/tokens.css`). Warna jenuh untuk isian/ikon/ilustrasi; pasangan warna teks dijaga ≥ 4.5:1 dan diaudit axe di setiap E2E.
- Tipografi: Fraunces (judul), Plus Jakarta Sans (teks), Noto Naskh Arabic (teks Arab, line-height lega untuk harakat). Semua lokal.
- Ikon Lucide dalam chip berwarna; ilustrasi SVG vektor di `assets/illustrations/` (hero, pola bintang delapan).
- Interaksi: transisi masuk halaman, efek tekan/hover, cincin progres SVG (penghitung 7 segmen, progres modul). Semua menghormati *reduced motion*.

## Struktur

```
index.html  manifest.webmanifest  sw.js
css/        tokens, base, components, senior, ritual
js/         app.js, router.js, prefs-boot.js
  core/     db, storage, validation, offline, content, dom, a11y
  views/    layar per route
  features/ (Fase 2+)
data/       modules.json, references.json, lessons/, schemas/, content-manifest.json
assets/     fonts/, icons/ (+ audio, maps, models nanti)
scripts/    build, validate-content, serve, vendor-assets, gen-icons
tests/      unit/, e2e/
```

## Deploy

**Pratinjau (GitHub Pages):** workflow `.github/workflows/pages.yml` membangun build *development* (berlabel DRAFT, `noindex`) dan menerbitkannya ke https://winastwangora.github.io/rihlahhati/ setiap push ke `main` (atau manual lewat *Run workflow*). Syarat satu kali: Settings → Pages → Source: **GitHub Actions**.


Unggah isi `dist/` ke hosting statis HTTPS (Cloudflare Pages, GitHub Pages, Vercel). Tidak perlu rewrite. Saat ini hanya build development yang bisa dibuat, karena konten belum approved.

## Dokumen lain

- `CONTENT-REVIEW.md`: alur telaah dan gerbang build
- `LICENSES.md`: register lisensi aset
- `docs/TEST-REPORT.md`: laporan hasil tes
- `docs/RELEASE-CHECKLIST.md`: checklist rilis
