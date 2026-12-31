# Rekod Penggunaan Peralatan PSS

Sistem web untuk merekod dan menganalisis penggunaan peralatan Pusat Sumber Sekolah, menggunakan satu halaman HTML, Google Apps Script dan Google Sheet.

- Log masuk dengan kod e-mel, mengikut peranan (admin, PPD, GPM)
- Dashboard interaktif, eksport Excel dan PDF
- Kod QR borang bagi setiap sekolah
- Pintasan ke skrin utama telefon

| Fail | Kegunaan |
|---|---|
| `Index.html` | Halaman sistem |
| `Code.gs` | Pelayan Google Apps Script |
| `manifest.json`, `buku-3d.webp`, `alat-3d.webp`, fail ikon | Paparan dan pintasan aplikasi |
| `pratonton/` | Tangkapan skrin dengan data rekaan |

Sebelum digunakan, isi ID Google Sheet dan URL Apps Script. Lihat [PANDUAN-PEMASANGAN.md](PANDUAN-PEMASANGAN.md).

Jangan simpan ID Google Sheet, data sekolah atau rekod guru dalam repositori awam ini.
