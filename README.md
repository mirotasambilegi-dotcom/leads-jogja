# Lead di Jogja by Panji

Aplikasi manajemen *lead* (prospek penjualan) berbasis web yang ringan, cepat, dan terhubung langsung dengan Google Sheets sebagai *database*. 

## ✨ Fitur Utama
- **Pencarian Otomatis (OSM)**: Cari bisnis (kafe, resto, hotel, dll) secara otomatis berdasarkan wilayah di Jogja menggunakan OpenStreetMap (gratis, tanpa API key).
- **Batas Auto-Import 50/hari**: Membatasi impor otomatis maksimal 50 lead per hari agar data tidak membanjiri *database* (tambah manual tidak dibatasi).
- **Template per-Kartu**: Ganti jenis pesan (Izin, Pitch, Keberatan Harga, dll) langsung dari *dropdown* kecil di masing-masing kartu, tanpa mengganggu kartu lainnya.
- **Desain Status Warna**: Setiap status (Contacted, Partner, Declined, dll) memiliki warna kartu yang berbeda agar mudah dipindai secara visual.
- **Menu Pengaturan**: Atur nama pengirim, tema (terang/gelap), kuota harian, dan edit template pesan dari satu tempat (ikon ⚙).
- **Animasi Splash Screen**: Logo beranimasi saat pertama kali dimuat, memberi kesan profesional.
- **Auto-Hide Bar**: Bar navigasi atas akan bersembunyi saat di-*scroll* ke bawah untuk memaksimalkan ruang baca.

---

## 🛠️ Persiapan Database & Apps Script
*Catatan: Jika Anda sudah memiliki Google Sheet dan Apps Script dari versi sebelumnya, Anda bisa melewati langkah ini.*

1. Buat Google Sheet baru. *File → Import → Upload* file `leads.csv` (jika ada), pilih *Replace spreadsheet*. Ubah nama tab menjadi `Leads`.
2. Buka *Extensions → Apps Script*, hapus isi bawaan, dan tempel kode `Code.gs`.
3. Ganti `KEY` dengan kata sandi acak buatan Anda. Pilih fungsi `setup`, klik *Run*, dan setujui izin.
4. *Deploy → New deployment → Web app*. 
   - Execute as: **Me**
   - Who has access: **Anyone**
5. Salin URL yang berakhiran `/exec`.

---

## 🚀 Cara Pasang Halaman Web (HTML)
1. Buka file `index.html` di text editor.
2. Cari bagian berikut di awal `<script>`:
   ```javascript
   const API="URL_WEB_APP_ANDA_DISINI",KEY="KUNCI_ANDA_DISINI";
