# Laporan Hasil Tes — Rihlah Hati

| Atribut | Nilai |
|---|---|
| Tanggal | 1 Desember 2026 |
| Commit diuji | `00fa6a8` (main, setelah merge PR #1) + perbaikan kontras di cabang `docs-rilis` |
| Build | development, `BUILD_FIXTURES=1` (paket contoh hanya untuk tes) |
| Lingkungan | Linux container, Node 22.23.5, Playwright 1.63.0, Chromium 158.0.8127.36 headless (WebGL via SwiftShader) |
| CI | GitHub Actions `CI` — lulus di `main` (run 46554043899) |
| Status konten | **Semua konten DRAFT.** 59 item wajib belum ditelaah ahli; build produksi sengaja diblokir |

> Laporan ini hanya memuat tes yang benar-benar dijalankan. Uji perangkat fisik (Android/iOS), screen reader asli, dan uji pengguna **belum dilakukan**. Telaah konten oleh ahli adalah gerbang rilis terpisah dan belum dimulai.

## 1. Ringkasan

| Jenis | Jumlah | Lulus | Gagal | Perintah |
|---|---|---|---|---|
| Unit + integrasi IndexedDB (`node:test`, `fake-indexeddb`) | 99 | 99 | 0 | `npm test` |
| E2E browser (Playwright, Chromium) | 110 | 110 | 0 | `npm run test:e2e` |
| Validasi konten (JSON Schema + aturan silang) | 15 berkas | 0 error | — | `npm run validate` |
| Gerbang produksi (T15) | — | memblokir sesuai desain | — | `npm run build:prod` → exit 1, 59 item belum approved |
| Audit aksesibilitas otomatis (axe-core, WCAG 2.0/2.1/2.2 A–AA) | 37 layar × tema terang & gelap | 0 pelanggaran | — | `tests/e2e/a11y.spec.mjs` (bagian dari E2E/CI), lihat §4 |

Suite E2E dijalankan berulang selama pengembangan (minimal 2× berturut-turut setelah setiap fase) tanpa kegagalan acak setelah perbaikan race di tes.

## 2. Skenario PRD §11

Status: **Lulus** = tes otomatis lulus. **Sebagian** = sebagian diotomasi, sisanya perlu perangkat fisik/manual. **Belum** = tidak diuji.

| ID | Skenario | Status | Bukti | Belum dicakup |
|---|---|---|---|---|
| T01 | Instalasi Android dan iOS | **Belum** | Manifest, ikon 192/512/maskable, apple-touch-icon tersedia | Instalasi nyata, mode standalone, Add to Home Screen iOS |
| T02 | Cold start mode pesawat | **Lulus** | `shell.spec` T02; juga offline di `ritual`, `journal`, `safety`, `phrases`, `prayer`, `maps`, `sim3d` | Perangkat fisik |
| T03 | Unduhan terputus | **Lulus** | `packages.spec` T03 (partial → retry → ready); `packages.test` (resume, checksum, tidak false-ready); `shell.spec` checksum shell gagal → tidak "Siap" | — |
| T04 | Tawaf +1 tujuh kali, klik tambahan | **Lulus** | `counter.test`, `ritual.test` (input ke-8 tidak menulis), `ritual.spec` | — |
| T05 | Sa'i 7 perjalanan | **Lulus** | `counter.test` (arah semua nilai), `ritual.spec` T05 | — |
| T06 | Koreksi/reset batal | **Lulus** | `ritual.spec` T04/T06 (undo 7→6, reset batal mempertahankan data, fokus kembali) | — |
| T07 | Force close setelah commit | **Sebagian** | `ritual.test` T07 (tutup–buka DB), `ritual.spec` T07 (reload) | Force close aplikasi nyata di Android/iOS |
| T08 | Dua tab mengubah counter | **Lulus** | `ritual.test` T08 (revisi usang ditolak), `ritual.spec` T08 (jumlah tersimpan = jumlah +1 yang diterima) | — |
| T09 | Update saat sesi ritual aktif | **Lulus** | `shell.spec` T09 (ditunda), tes pasangan: update diterapkan bila tidak ada sesi aktif | — |
| T10 | Jurnal offline CRUD | **Lulus** | `journal.spec` T10 (tanpa request keluar/non-GET), offline, draf pulih setelah reload | — |
| T11 | Backup dan restore | **Lulus** | `backup.test` T11 (round-trip, gabung/ganti), `tools.spec` (berkas rusak ditolak, cadangan otomatis sebelum ganti), `vault.test` (cadangan terenkripsi) | — |
| T12 | Quota/storage error | **Sebagian** | `packages.test` T12 (kuota disimulasikan: pesan jelas, data lama utuh), `db.test` (pemetaan QuotaExceededError) | Kuota penuh nyata di browser/perangkat |
| T13 | Audio offline | **Sebagian** | `dua.spec` T13 (play/jeda, kecepatan, ulangi, transkrip, satu audio aktif, bertahan antar-halaman), pesan audio belum tersedia offline | Belum ada paket audio nyata; pemutaran offline dari paket audio, background playback, perangkat fisik |
| T14 | Zoom 200%, 320 px, screen reader | **Sebagian** | `shell.spec`: 41 layar di lebar 320 px tanpa scroll horizontal dan tanpa nilai nyasar; teks Arab `lang=ar dir=rtl` dan muat di 320 px (`safety.spec`); keyboard; axe 0 pelanggaran | Zoom 200% browser nyata (diwakili lebar 320 px CSS); VoiceOver/TalkBack manual |
| T15 | Konten draft | **Lulus** | `content-checks.test` + `build:prod` exit 1; runtime produksi menyaring konten non-approved | — |
| T16 | Decision tree | **Lulus** | `fiqh.test` (tanpa yatim/siklus, semua jalur berakhir di jawaban), `explore.spec` (kembali menjaga pilihan, tidak disimpan) | Isi jawaban belum ditelaah (semua masih rujukan pembimbing) |
| T17 | Izin lokasi/sensor ditolak | **Lulus** (emulasi) | `prayer.spec` T17 (fallback angka derajat), lokasi dipakai sekali dan tidak disimpan | Sensor kompas nyata, iOS `requestPermission` |
| T18 | Peta/3D tidak didukung | **Lulus** | `maps.spec` T18 (daftar landmark tanpa paket, denah offline setelah unduh), `sim3d.spec` (tanpa WebGL → 2D, tanpa paket → pesan, tidak dimuat saat startup) | GPU/performa perangkat kelas menengah |
| T19 | Input berbahaya/import HTML | **Lulus** | `backup.test` (href `javascript:`, store tak dikenal, nilai di luar batas ditolak), `tools.spec` T19 (markup diimpor tetap teks, tidak dieksekusi), `dom.js` menolak `innerHTML` | — |
| T20 | Uji pengguna | **Belum** | — | Pilot jemaah pemula dan lansia |

## 3. Kebutuhan non-fungsional (PRD §9)

Angka berikut **indikatif**: diukur di Chromium headless di container (bukan perangkat kelas menengah). Target PRD harus diukur ulang di perangkat fisik.

| Aspek | Target PRD | Hasil | Catatan |
|---|---|---|---|
| Startup app shell offline | ≤ 2 detik | median **130 ms** (7 kali, 122–141 ms) | Cold start dari cache SW, mode pesawat |
| Respons counter | feedback visual ≤ 100 ms | median **3,9 ms**, maks 5 ms (7 kali) | Klik → angka berubah (sebelum IndexedDB commit); gagal simpan selalu tampil |
| Ukuran inti | ≤ 20 MB (inti + Academy) | **533 KB** (96 berkas precache) | Konten masih placeholder; ukuran akan naik setelah materi nyata |
| Paket opsional | audio terpisah, total ±220 MB (estimasi) | 3D **716 KB**; audio/peta belum ada | |
| Offline | P0 lulus mode pesawat | Lulus (T02) | |
| Aksesibilitas | WCAG 2.2 AA | axe: **0 pelanggaran** setelah perbaikan | Uji manual belum |
| Privasi | tanpa telemetry/transmisi jurnal | Tidak ada request pihak ketiga; jurnal tanpa request keluar (T10); CSP `default-src 'self'` | Hosting tetap bisa mencatat log akses |
| Keamanan | CSP ketat, no eval, sanitasi | CSP meta tanpa `unsafe-inline`/`unsafe-eval`; DOM via `textContent`; impor divalidasi ketat | Brankas: parameter kripto belum ditelaah |
| Kompatibilitas | Android Chrome, iOS Safari | Hanya Chromium desktop (headless) | Perlu matriks perangkat |

## 4. Audit aksesibilitas otomatis

- Alat: `@axe-core/playwright`, tag `wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa`, viewport 375 px.
- Cakupan: 37 layar (termasuk Mode Ibadah aktif, editor jurnal, brankas, kartu bantuan, peta, simulasi) × tema terang dan gelap.
- Temuan: **1 pelanggaran serius** — kontras tombol "Hapus semua data" (`.btn--danger`) di tema gelap (teks putih di atas `#FF8A8A`).
  - Perbaikan: token `--on-danger` (putih di tema terang, `#2A0606` di tema gelap) untuk `.btn--danger` dan status gagal simpan.
  - Audit ulang: **0 pelanggaran**. Audit kini berjalan otomatis di setiap E2E/CI.
- Tidak dicakup: mode kontras tinggi + Mode Lansia secara kombinasi, dialog terbuka, uji screen reader nyata.

## 5. Cacat yang ditemukan dan diperbaiki selama pengujian

| Fase | Cacat | Ditemukan oleh |
|---|---|---|
| 1 | Skip link `#main` dibaca router sebagai halaman "tidak ditemukan" | E2E keyboard |
| 2 | Teks `null` tercetak di Mode Ibadah dan kartu kesiapan | Tangkapan layar |
| 2 | Halaman Kesiapan offline membeku (fungsi memanggil dirinya sendiri) | Smoke test |
| 3 | Teks `null` di kartu hotel saat data perjalanan sebagian | Tangkapan layar → tes nilai nyasar di semua layar |
| 3 | Status "Tersimpan" tidak tampil setelah simpan jurnal / ganti tahap | E2E (race) |
| 4 | Klik "Langkah" cepat di simulasi tawaf menghilangkan langkah | E2E |
| Rilis | Kontras tombol bahaya di tema gelap | axe |

## 6. Penyimpangan sadar dari PRD

| PRD | Implementasi | Alasan |
|---|---|---|
| §7.3 navigasi network-first | Cache-first untuk navigasi | Satu versi konsisten (aset tidak di-fingerprint); versi baru via alur update |
| §7.4 `learningProgress` per journey | `journeyId` tetap `umum` | Progres tidak hilang saat membuat/berganti perjalanan |
| FR-17 jadwal diuji terhadap rujukan independen | Dibandingkan dengan pustaka `adhan` (±2 menit) | Belum dibandingkan dengan jadwal resmi Umm al-Qura/Kemenag |
| FR-08 vault | Kategori & tanggal tidak dienkripsi | Agar daftar/filter tetap berfungsi; dinyatakan di UI |
| FR-19 aset glTF | Model `.glb` dibuat skrip | Tidak ada aset berlisensi; model skematis |

## 7. Yang memerlukan perangkat fisik atau orang

1. Instalasi PWA dan mode standalone di Android Chrome dan iOS Safari (T01).
2. Force close, low-memory, kuota penuh nyata (T07, T12).
3. Audio: paket audio nyata, background playback, layar terkunci (T13).
4. Screen reader VoiceOver/TalkBack, zoom 200% browser (T14).
5. Kompas, izin lokasi iOS, Wake Lock, getar, tombol `tel:` (T17, FR-05, FR-11).
6. Performa 3D dan startup di perangkat kelas menengah (NFR).
7. Uji pengguna jemaah pemula dan lansia (T20).
8. Telaah ahli seluruh konten (gerbang rilis terpisah).

## 8. Cara mengulang

```bash
npm ci
npm test
npm run test:e2e
npm run validate
npm run build:prod   # diharapkan gagal sampai konten approved
```
