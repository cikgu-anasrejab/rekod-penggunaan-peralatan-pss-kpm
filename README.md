# Rekod Penggunaan Peralatan PSS

Sistem web untuk merekod dan menganalisis penggunaan peralatan Pusat Sumber Sekolah, menggunakan satu halaman HTML, Google Apps Script dan Google Sheet.

- Log masuk dengan kod e-mel, mengikut peranan (admin, PPD, GPM)
- Dashboard interaktif, eksport Excel dan PDF
- Kod QR borang bagi setiap sekolah
- Pintasan ke skrin utama telefon

| Fail | Kegunaan |
|---|---|
| `index.html` | Halaman sistem (diterbitkan melalui GitHub Pages) |
| `Code.gs` | Pelayan Google Apps Script |
| `manifest.json`, `buku-3d.webp`, `alat-3d.webp`, fail ikon | Paparan dan pintasan aplikasi |
| `pratonton/` | Tangkapan skrin dengan data rekaan |

Sebelum memasang pelayan, isi ID Google Sheet dalam `Code.gs`. URL Apps Script dalam `index.html` memang awam; rekod dilindungi oleh log masuk di pelayan. Lihat [PANDUAN-PEMASANGAN.md](PANDUAN-PEMASANGAN.md).

Jangan simpan ID Google Sheet, data sekolah atau rekod guru dalam repositori awam ini.
