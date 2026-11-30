# Rihlah Hati — Umrah Spiritual Companion

PWA statis, offline-first, tanpa akun dan tanpa backend. Spesifikasi: PRD v1.0.

> **Status: Fase 1 (Foundation).** Semua konten berstatus DRAFT dan belum ditelaah ahli. Ini bukan panduan ibadah yang disahkan.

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
| `npm run test:e2e` | Build + E2E Playwright (Chromium) |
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

Unggah isi `dist/` ke hosting statis HTTPS (Cloudflare Pages, GitHub Pages, Vercel). Tidak perlu rewrite. Saat ini hanya build development yang bisa dibuat, karena konten belum approved.

## Dokumen lain

- `CONTENT-REVIEW.md`: alur telaah dan gerbang build
- `LICENSES.md`: register lisensi aset
