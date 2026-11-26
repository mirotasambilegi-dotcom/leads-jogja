# Leads Yogyakarta (Google Sheets sebagai database)

File: `index.html` (halaman), `Code.gs` (Apps Script), `leads.csv` (data awal).

## Pasang
1. Buat Google Sheet baru. *File → Import → Upload* `leads.csv`, pilih *Replace spreadsheet*. Ubah nama tab menjadi `Leads`.
2. *Extensions → Apps Script*, hapus isi bawaan, tempel `Code.gs`. Ganti `KEY` dengan kata sandi acak buatan Anda. Pilih fungsi `setup`, klik *Run*, dan setujui izin.
3. *Deploy → New deployment → Web app*. Execute as: **Me**. Who has access: **Anyone**. Salin URL yang berakhiran `/exec`.
4. Di `index.html`, isi `const API="URL /exec"` dan `KEY="kunci yang sama"` (di awal `<script>`).
5. Unggah `index.html` ke GitHub (repo private disarankan) atau buka langsung di browser.

Kalau Anda mengubah `Code.gs` nanti, deploy ulang: *Deploy → Manage deployments → Edit → New version*.

## Catatan
- Yang bisa diubah dari halaman: status, telepon, Instagram, Facebook, email, dan catatan. Kolom lain hanya bisa diubah langsung di Sheet.
- Kunci tertulis di `index.html`, jadi ini pengaman ringan, bukan keamanan kuat. Jangan taruh data rahasia.
