# Leads Yogyakarta (Google Sheets sebagai database)

File: `index.html` (halaman), `Code.gs` (Apps Script), `leads.csv` (data awal).

## Pasang
1. Buat Google Sheet baru. *File → Import → Upload* `leads.csv`, pilih *Replace spreadsheet*. Ubah nama tab menjadi `Leads`.
2. *Extensions → Apps Script*, hapus isi bawaan, tempel `Code.gs`. Ganti `KEY` dengan kata sandi acak buatan Anda. Pilih fungsi `setup`, klik *Run*, dan setujui izin.
3. *Deploy → New deployment → Web app*. Execute as: **Me**. Who has access: **Anyone**. Salin URL yang berakhiran `/exec`.
4. Di `index.html`, isi `const API="URL /exec"` dan `KEY="kunci yang sama"` (di awal `<script>`).
5. Unggah `index.html` ke GitHub (repo private disarankan) atau buka langsung di browser.

Kalau Anda mengubah `Code.gs` nanti, deploy ulang: *Deploy → Manage deployments → Edit → New version*.

## Kolom kontak
Tiga kolom terpisah: `phone` (telepon panggilan), `wa_cs` (WhatsApp CS), dan `wa_pic` (WhatsApp PIC Penawaran). Kalau Sheet Anda dibuat dari CSV lama, tambahkan dua kolom `wa_cs` dan `wa_pic` di baris judul (urutan bebas, nama harus persis), atau impor ulang `leads.csv` yang baru.

## Kolom grup
Kolom `group` berisi nama grup atau manajemen (misalnya "Bloomery"). Lead dengan nama grup yang sama dianggap satu grup; kalau salah satunya berstatus Declined, lead lain di grup itu diberi peringatan. Tambahkan kolom `group` di baris judul Sheet (nama harus persis) atau impor ulang `leads.csv`.

## Template pesan
Template pesan (Izin, Izin 2, Pitch, dll.) bisa diedit dari halaman lewat tombol "✎ Edit template pesan". Hasil editan disimpan di tab `Templates` pada Sheet (dibuat otomatis, jangan diganti namanya). Kosongkan kolom `text` pada sebuah baris untuk kembali ke template bawaan. Perlu `Code.gs` versi terbaru (deploy versi baru).

## Status
Status baru "Not fit for now" untuk lead yang kurang sesuai saat ini. Pilihan status ada di halaman, jadi tidak ada yang perlu diubah di Sheet.

## Catatan
- Dari halaman bisa mengubah status, telepon, Instagram, Facebook, email, dan catatan, serta menambah lead lewat tombol \"＋ Lead\" (baris baru langsung masuk ke Sheet). Kolom lain hanya bisa diubah langsung di Sheet.
- Tombol \"＋ Lead\" butuh `Code.gs` versi terbaru: tempel ulang lalu deploy versi baru.
- Kunci tertulis di `index.html`, jadi ini pengaman ringan, bukan keamanan kuat. Jangan taruh data rahasia.
