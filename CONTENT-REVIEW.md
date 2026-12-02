# Tata kelola konten (PRD §8)

## Alur status

`draft → in_review → revision → approved → published → archived`

Setiap item konten memiliki blok:

```json
"review": { "status": "draft", "reviewer": null, "reviewedAt": null }
```

Status `approved`/`published` wajib mengisi `reviewer` dan `reviewedAt` (dipaksa oleh JSON Schema).

## Gerbang build

| Perintah | Perilaku |
|---|---|
| `npm run validate` | Validasi schema dan referensi silang. Draft → peringatan. |
| `npm run validate:prod` / `npm run build:prod` | **Gagal** jika ada konten wajib (`required: true` di `data/content-manifest.json`) yang belum approved. |

Label/banner DRAFT **tidak ditampilkan** di UI (aplikasi dipakai untuk belajar pribadi); status telaah tetap dicatat di data dan gerbang `build:prod` tetap berlaku. Runtime produksi juga menyaring item yang belum approved (`js/core/content.js`).

**Teks Arab wajib berharakat lengkap** (frasa, nama lokasi, doa, bagian pelajaran). Validator menolak kata Arab tanpa harakat.

## Aturan isi

- Teks polos saja. Markup HTML atau `javascript:` ditolak validator.
- Jangan mengarang ayat, hadis, doa, nomor darurat, atau aturan perjalanan. Gunakan placeholder bertanda `[DRAFT — PLACEHOLDER]`.
- Setiap dalil merujuk `referenceIds` yang ada di `data/references.json` (edisi, nomor, lisensi, `verifiedAt`).
- Label jenis bagian pelajaran: `dalil`, `fikih`, `sejarah`, `hikmah`, `refleksi`, `praktis`, dst.
- Ikhtilaf tidak disembunyikan. Refleksi bukan fatwa.

## Penelaah yang dibutuhkan

| Bidang | Menelaah |
|---|---|
| Fikih | rukun/wajib/sunah, mazhab, kondisi khusus, pohon fikih |
| Al-Qur'an & hadis | teks, terjemahan, derajat, konteks |
| Sirah | materi sejarah dan lokasi |
| Pendidikan spiritual | hikmah dan refleksi |
| Kesehatan | materi keselamatan dan kondisi khusus |

Berkas konten saat ini (lihat `data/content-manifest.json`):

| Berkas | Isi | Penelaah |
|---|---|---|
| `modules.json`, `lessons/` | Kurikulum, pelajaran, kuis | Fikih, Qur'an/hadis, sirah, pendidikan |
| `reflections.json` | Jalur Hakikat (tema & pertanyaan dari PRD) | Pendidikan spiritual |
| `rituals.json` | Panduan Mode Ibadah | Fikih |
| `duas.json` | Katalog doa — **teks masih kosong** | Qur'an/hadis |
| `references.json` | Sumber | Semua |
| `checklist.json` | Contoh checklist (tidak wajib approved) | Kesehatan, praktis |
| `emergency.json` | Kontak darurat (nomor kosong) + tips keselamatan | Kesehatan, verifikasi kontak resmi |
| `phrases.json` | Frasa Arab (kartu bantuan, halaman frasa) | Penutur bahasa Arab kompeten |
| `transformation.json` | Program 30 hari | Pendidikan spiritual |
| `sites.json` | Sirah & lokasi (isi placeholder) | Sirah |
| `fiqh-tree.json` | Pohon fikih (semua daun = rujukan) | Fikih; setiap `answer` wajib punya `referenceIds` |
| `simulations.json` | Skenario latihan + catatan diagram | Fikih (arah), pendidikan |
| `maps.json` | Denah (belum ada) + landmark | Verifikasi sumber & lisensi denah |
| `sim3d.json` | Hotspot penjelajah 3D | Fikih (arah), sirah |

Nomor darurat hanya tampil bila `number`, `source` dan `verifiedAt` terisi (dipaksa schema dan runtime).

Status saat ini: **semua konten berstatus draft. Belum ada telaah ahli.**
