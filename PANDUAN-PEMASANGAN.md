# Panduan Pemasangan: Rekod Penggunaan Peralatan PSS

Pasang `Code.gs` dan `index.html` pada masa yang sama. Fail baharu tidak serasi dengan fail lama.
Laksanakan semasa sistem kurang digunakan.

## Tetapan sebelum memasang
ID Google Sheet sengaja dikosongkan dalam repositori awam. Isi dalam Apps Script sahaja:
- `Code.gs`: gantikan `ISI_ID_GOOGLE_SHEET` dengan ID Google Sheet.
- `index.html`: kemas kini `SCRIPT_URL` hanya jika URL `/exec` Apps Script berubah.

## 1. Sandaran
1. Buka Google Sheet > File > Make a copy.
2. Simpan salinan `Code.gs` dan halaman HTML yang lama.

## 2. Pasang pelayan
1. Buka projek Apps Script sedia ada menggunakan akaun yang menerapkan sistem.
2. Gantikan keseluruhan kandungan `Code.gs`, kemudian simpan.
3. Pilih fungsi `sediakanSistem` > Run > benarkan akses. Kebenaran menghantar e-mel hanya digunakan jika `GUNA_KOD_EMEL = true`.
4. Semak Google Sheet:
   - tab `AksesSistem` wujud dan e-mel anda disenaraikan sebagai `admin`;
   - lajur `ID Rekod` wujud di hujung tab `RekodPenggunaan`.

## 3. Tetapkan capaian
Isi tab `AksesSistem`:

| E-mel | Peranan | Daerah |
|---|---|---|
| (e-mel admin) | admin | |
| (e-mel pegawai PPD) | ppd | JASIN |

GPM tidak perlu ditambah. Mereka log masuk dengan e-mel dalam lajur `E-MEL DELIMA GPM`
atau `ID DELIMA SEKOLAH` pada tab `SenaraiSekolah`. Pastikan lajur ini lengkap dan betul.

## 4. Terapkan
1. Deploy > Manage deployments > Edit > Version: New version > Deploy.
   URL `/exec` kekal sama. Execute as: Me. Who has access: Anyone.
2. Dalam Manage deployments, arkibkan (Archive) semua penerapan lama yang lain.
   Penerapan lama yang masih aktif tetap mendedahkan rekod.
3. Kemas kini `index.html` di `main`. GitHub Pages menerbitkannya secara automatik.
4. Muat naik `manifest.json`, `buku-3d.webp`, `alat-3d.webp` dan lima fail ikon PNG ke folder yang sama dengan halaman HTML.
   Jangan tukar nama fail ini. Halaman mesti dibuka melalui https://.

## 5. Uji
1. Buka URL `/exec` dalam tetingkap Incognito. Hanya nama sekolah patut kelihatan, tanpa nama guru.
2. Log masuk sebagai admin dan sebagai seorang GPM.
3. Hantar satu rekod ujian, kemas kini, kemudian padam. Semak tab tersembunyi `LogAudit`.
4. Imbas satu kod QR dengan telefon.

5. Tekan "Tambah ke Skrin Utama" di bahagian bawah halaman dan pastikan ikon buku muncul pada telefon.
   Jika dibuat dari halaman kod QR, pintasan membuka terus borang sekolah itu.

## Penyelesaian masalah

| Masalah | Tindakan |
|---|---|
| "E-mel ini tidak berdaftar" | Tambah e-mel dalam `AksesSistem`, atau pastikan sekolah GPM ada dalam `SenaraiSekolah`. |
| Mahu log masuk yang lebih selamat | Tetapkan `GUNA_KOD_EMEL = true` dalam `Code.gs`, kemudian terapkan versi baharu. |
| Kod log masuk tidak diterima | Semak folder spam dan pastikan e-mel tepat dalam Sheet. |
| "Terlalu banyak permintaan kod" | Had ialah 5 kod sejam bagi setiap e-mel. Tunggu dan cuba lagi. |
| "Ralat pelayan" | Apps Script > Executions untuk melihat punca. Jalankan `sediakanSistem` semula. |
| Perubahan tidak berkesan | Terapkan semula dengan New version. |
| Ikon tidak muncul pada pintasan | Pastikan `manifest.json`, `buku-3d.webp`, `alat-3d.webp` dan fail PNG berada dalam folder yang sama, kemudian padam pintasan dan tambah semula. |
| Rekod tersalah padam | Data asal ada dalam tab tersembunyi `LogAudit`. |
