# Checklist Rilis — Rihlah Hati

Status per 1 Desember 2026. Gunakan sebelum setiap rilis publik. Hanya centang butir yang **sudah diverifikasi**, bukan yang diasumsikan.

Legenda pemilik: **Dev** = pengembang, **Ahli** = penelaah konten (fikih, Qur'an/hadis, sirah, pendidikan spiritual, kesehatan), **Sek** = reviewer keamanan, **PM** = pengelola produk, **QA** = penguji perangkat.

**Kesimpulan saat ini: BELUM SIAP RILIS PUBLIK.** Kode P0–P2 dan tes otomatis siap. Pemblokir utama ada di bagian A (konten), D (keamanan), E (perangkat fisik) dan G (pilot).

## A. Konten dan tata kelola (PRD §8) — pemblokir

| # | Butir | Pemilik | Status |
|---|---|---|---|
| A1 | Daftar penelaah per bidang ditetapkan | PM | [ ] |
| A2 | Edisi sumber Al-Qur'an, hadis dan tuntunan manasik ditetapkan | PM + Ahli | [ ] |
| A3 | Kurikulum 16 modul dan pelajaran ditulis dari sumber sah | Ahli | [ ] — baru 1 pelajaran fixture |
| A4 | Teks doa (Arab, transliterasi, terjemahan, status) dimuat dari sumber sah | Ahli | [ ] — semua kosong |
| A5 | Panduan Mode Ibadah (`rituals.json`) ditelaah, placeholder diganti | Ahli fikih | [ ] |
| A6 | Pohon fikih: jawaban terkurasi + rujukan + konteks mazhab | Ahli fikih | [ ] — semua daun masih rujukan pembimbing |
| A7 | Sirah 9 lokasi: sejarah, periode, label riwayat yang diperselisihkan | Ahli sirah | [ ] |
| A8 | Jalur Hakikat dan program 30 hari ditelaah | Ahli pendidikan spiritual | [ ] |
| A9 | Materi keselamatan & kondisi khusus ditelaah | Tenaga kesehatan | [ ] |
| A10 | 11 frasa Arab diperiksa penutur kompeten | Ahli bahasa | [ ] |
| A11 | Kontak darurat: nomor + sumber + tanggal validasi | PM | [ ] — tidak ada nomor ditampilkan |
| A12 | Setiap item `review.status = approved` dengan `reviewer` dan `reviewedAt` | Ahli | [ ] — 59 item wajib belum |
| A13 | `npm run build:prod` lulus | Dev | [ ] — saat ini sengaja gagal |
| A14 | Mekanisme pelaporan kesalahan konten (kontak resmi) tersedia | PM | [ ] |

## B. Aset dan lisensi

| # | Butir | Pemilik | Status |
|---|---|---|---|
| B1 | Font, ikon, Three.js tercatat di `LICENSES.md` | Dev | [x] |
| B2 | Audio manasik dan doa berlisensi (paket `audio-inti`) | PM | [ ] |
| B3 | Denah Masjidil Haram / Masjid Nabawi berlisensi + tanggal versi | PM | [ ] |
| B4 | Foto lokasi berlisensi (opsional) | PM | [ ] |
| B5 | Tidak ada aset tanpa lisensi di `dist/` | Dev | [x] untuk aset saat ini |
| B6 | Paket fixture (`BUILD_FIXTURES`) tidak ada di build produksi | Dev | [x] — build produksi menolak flag ini |

## C. Fungsi dan tes otomatis (PRD §15)

| # | Butir | Pemilik | Status |
|---|---|---|---|
| C1 | Semua fungsi P0 tersedia | Dev | [x] |
| C2 | P1 dan P2 tersedia | Dev | [x] |
| C3 | Unit + integrasi lulus (99) | Dev | [x] |
| C4 | E2E lulus (110, termasuk audit axe) | Dev | [x] |
| C5 | CI hijau di `main` | Dev | [x] |
| C6 | Counter, jurnal, backup, migrasi, pembaruan lulus tes | Dev | [x] |
| C7 | Tidak ada panggilan backend/CDN untuk fitur inti | Dev | [x] — CSP `default-src 'self'`, tes jurnal tanpa request keluar |
| C8 | Audit axe tanpa pelanggaran | Dev | [x] (37 layar × terang/gelap) |
| C9 | Tes ulang setelah konten nyata dimuat (ukuran, pencarian, 320 px, teks Arab panjang) | Dev | [ ] |

## D. Keamanan dan privasi (PRD §10)

| # | Butir | Pemilik | Status |
|---|---|---|---|
| D1 | CSP ketat tanpa `unsafe-inline`/`unsafe-eval` | Dev | [x] |
| D2 | Render via `textContent`, tidak ada `innerHTML` | Dev | [x] |
| D3 | Impor cadangan divalidasi ketat, batas ukuran | Dev | [x] |
| D4 | Telaah parameter brankas jurnal (PBKDF2-SHA256 600k, AES-GCM-256, IV acak) | Sek | [ ] |
| D5 | `npm audit` tanpa kerentanan kritis | Dev | [x] — 0 kerentanan per 1 Des 2026 |
| D6 | Header keamanan di hosting (CSP sebagai header, `frame-ancestors`, HSTS, `nosniff`) | Dev | [ ] — tergantung hosting |
| D7 | Teks privasi sesuai implementasi (tanpa akun, lokal, enkripsi hanya jurnal bila brankas aktif, log hosting) | PM | [x] — perlu dicek ulang bila hosting berubah |
| D8 | Kebijakan privasi tertulis untuk publik | PM | [ ] |

## E. Perangkat fisik dan aksesibilitas manual

| # | Butir | Pemilik | Status |
|---|---|---|---|
| E1 | Instalasi PWA Android Chrome (versi dicatat) | QA | [ ] |
| E2 | Instalasi iOS Safari / Add to Home Screen (versi dicatat) | QA | [ ] |
| E3 | Mode pesawat cold start di kedua platform | QA | [ ] |
| E4 | Force close saat sesi ibadah; counter pulih | QA | [ ] |
| E5 | Audio: offline, background, layar terkunci | QA | [ ] |
| E6 | VoiceOver dan TalkBack: navigasi, counter, dialog | QA | [ ] |
| E7 | Zoom 200% dan ukuran teks sistem | QA | [ ] |
| E8 | Kompas, izin lokasi, Wake Lock, getar, `tel:` | QA | [ ] |
| E9 | Performa startup ≤ 2 dtk dan 3D di perangkat kelas menengah | QA | [ ] |
| E10 | Low-memory / kuota penuh nyata | QA | [ ] |
| E11 | Senior Mode dan kontras tinggi diuji manual | QA | [ ] |

## F. Deploy

| # | Butir | Pemilik | Status |
|---|---|---|---|
| F1 | Hosting statis HTTPS dipilih (Cloudflare Pages / GitHub Pages / Vercel) | PM | [ ] |
| F2 | Deploy isi `dist/` dari `npm run build:prod` (bukan build development) | Dev | [ ] |
| F3 | Uji subdirektori/base path di hosting terpilih | Dev | [ ] |
| F4 | Uji alur update: versi baru tidak mengganggu sesi ibadah aktif (di hosting nyata) | QA | [ ] |
| F5 | Domain dan merek diperiksa (PRD §17) | PM | [ ] |
| F6 | Nusuk/Kemenag/situs resmi: URL dan tanggal verifikasi diisi di `references.json` | PM | [ ] |
| F7 | Rencana rollback: simpan `dist/` versi sebelumnya | Dev | [ ] |

## G. Pilot dan dokumentasi

| # | Butir | Pemilik | Status |
|---|---|---|---|
| G1 | Pilot pengguna (jemaah pemula dan lansia) selesai, masalah penghambat diperbaiki (T20) | PM | [ ] |
| G2 | Target pilot PRD §12 diukur di luar aplikasi (survei sukarela) | PM | [ ] |
| G3 | README, instalasi, hosting, versi konten, panduan editorial (`CONTENT-REVIEW.md`) | Dev | [x] — perlu bagian pemulihan data untuk pengguna |
| G4 | Laporan tes diperbarui untuk build rilis (`docs/TEST-REPORT.md`) | Dev | [ ] — saat ini untuk build development |
| G5 | Catatan rilis dan versi konten (`contentVersion`) dinaikkan | Dev | [ ] |

## Urutan kerja yang disarankan

1. A1–A2 (penelaah & edisi sumber) → A3–A12 paralel per bidang.
2. B2–B3 (audio & denah) sambil menunggu telaah.
3. D4 telaah keamanan brankas; D6 sesuai hosting.
4. Setelah A13 lulus: C9, lalu E1–E11 di perangkat fisik.
5. F1–F7 ke lingkungan staging → G1 pilot → rilis.
