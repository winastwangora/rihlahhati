# Register lisensi aset

Setiap aset yang didistribusikan bersama aplikasi wajib tercatat di sini sebelum rilis (PRD §8, §15).

| Aset | Lokasi | Sumber | Versi | Lisensi | Catatan |
|---|---|---|---|---|---|
| Plus Jakarta Sans (400/600/700, latin) | `assets/fonts/plus-jakarta-sans-*.woff2` | @fontsource/plus-jakarta-sans | 5.x | SIL OFL 1.1 | Self-hosted |
| Fraunces (600/700, latin) | `assets/fonts/fraunces-*.woff2` | @fontsource/fraunces | 5.3.0 | SIL OFL 1.1 | Self-hosted, judul |
| Noto Naskh Arabic (400/700, arabic) | `assets/fonts/noto-naskh-arabic-*.woff2` | @fontsource/noto-naskh-arabic | 5.3.0 | SIL OFL 1.1 | Self-hosted |
| Lucide icons (51 ikon) | `assets/icons/sprite.svg` | lucide-static | 1.84.0 | ISC | Dibangun oleh `npm run vendor` |
| Three.js r187 (subset) | `assets/models/three-bundle.min.js` | three (npm), di-bundle esbuild | 0.187.0 | MIT | Paket opsional `model-3d` |
| Model skematis manasik | `assets/models/manasik-skema.glb` | Dibuat `scripts/vendor-three.mjs` | — | Milik proyek | Bukan representasi akurat |
| Ilustrasi SVG (hero, pola) | `assets/illustrations/` | Dibuat untuk proyek ini | — | Milik proyek | |
| Teks Al-Qur'an (Utsmani) + terjemahan Kemenag | `data/lessons/*.json` (field `arabic`, kutipan terjemahan) | Dataset `quran-json` 3.1.2 (sumber: QuranEnc / The Noble Qur'an Encyclopedia; terjemahan Kementerian Agama RI) | 3.1.2 | CC BY 4.0 (dataset) | Disalin otomatis oleh `scripts/dev/enrich-quran.mjs`, tidak diketik ulang |
| Ilustrasi pelajaran (alur umrah, denah tawaf, lintasan sa'i, peta miqat, pakaian ihram) | `assets/illustrations/lessons/` | Dibuat untuk proyek ini | — | Milik proyek | Skematis |
| Ikon aplikasi | `assets/icons/icon*.svg/png` | Dibuat untuk proyek ini | — | Milik proyek | PNG dibuat oleh `scripts/gen-icons.mjs` |

## Belum ada (wajib sebelum rilis publik)

- Teks Al-Qur'an dan terjemahan — edisi dan izin distribusi belum ditetapkan.
- Teks hadis dan terjemahan — edisi/penomoran belum ditetapkan.
- Audio manasik, doa, narasi — belum ada rekaman berlisensi.
- Foto lokasi, denah masjid, model 3D — belum ada.

## Dependensi pengembangan (tidak didistribusikan)

ajv (MIT), fake-indexeddb (Apache-2.0), @playwright/test (Apache-2.0), adhan (MIT; hanya rujukan uji jadwal salat), esbuild (MIT; hanya untuk membundel Three.js), quran-json (CC BY 4.0; sumber teks ayat saat authoring). Lihat `package-lock.json`.

`tests/fixtures/package-demo/` (termasuk `demo-tone.wav`, nada sinus yang dibuat skrip) hanya untuk pengujian dan tidak pernah masuk build produksi.
