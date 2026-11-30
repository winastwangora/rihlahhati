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

Build development menampilkan banner dan label **DRAFT**. Runtime produksi juga menyaring item yang belum approved (`js/core/content.js`).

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

Berkas konten saat ini: `modules.json`, `references.json`, `lessons/`, `rituals.json` (panduan Mode Ibadah).

Status saat ini: **semua konten berstatus draft. Belum ada telaah ahli.**
