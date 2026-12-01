# Register lisensi aset

Setiap aset yang didistribusikan bersama aplikasi wajib tercatat di sini sebelum rilis (PRD §8, §15).

| Aset | Lokasi | Sumber | Versi | Lisensi | Catatan |
|---|---|---|---|---|---|
| Plus Jakarta Sans (400/600/700, latin) | `assets/fonts/plus-jakarta-sans-*.woff2` | @fontsource/plus-jakarta-sans | 5.x | SIL OFL 1.1 | Self-hosted |
| Noto Naskh Arabic (400/700, arabic) | `assets/fonts/noto-naskh-arabic-*.woff2` | @fontsource/noto-naskh-arabic | 5.3.0 | SIL OFL 1.1 | Self-hosted |
| Lucide icons (39 ikon) | `assets/icons/sprite.svg` | lucide-static | 1.84.0 | ISC | Dibangun oleh `npm run vendor` |
| Ikon aplikasi | `assets/icons/icon*.svg/png` | Dibuat untuk proyek ini | — | Milik proyek | PNG dibuat oleh `scripts/gen-icons.mjs` |

## Belum ada (wajib sebelum rilis publik)

- Teks Al-Qur'an dan terjemahan — edisi dan izin distribusi belum ditetapkan.
- Teks hadis dan terjemahan — edisi/penomoran belum ditetapkan.
- Audio manasik, doa, narasi — belum ada rekaman berlisensi.
- Foto lokasi, denah masjid, model 3D — belum ada.

## Dependensi pengembangan (tidak didistribusikan)

ajv (MIT), fake-indexeddb (Apache-2.0), @playwright/test (Apache-2.0), adhan (MIT; hanya rujukan uji jadwal salat). Lihat `package-lock.json`.

`tests/fixtures/package-demo/` (termasuk `demo-tone.wav`, nada sinus yang dibuat skrip) hanya untuk pengujian dan tidak pernah masuk build produksi.
