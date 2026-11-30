# Coffice

Coffice adalah direktori pencarian kafe ramah Work From Cafe di Pangkalpinang. Aplikasi memakai React, Vite, Tailwind CSS, Express REST API, dan MySQL. Frontend dan backend berjalan sebagai dua aplikasi terpisah.

## Menjalankan aplikasi

Persyaratan: Node.js/npm dan MySQL 8.4 (misalnya melalui Laragon).

1. Buat database dari SQL yang disertakan:

   ```sh
   mysql -u root -p < backend/database/schema.sql
   ```

   Alternatifnya, impor dump `wfc_spot (1).sql` yang diberikan melalui phpMyAdmin. Jangan menjalankan kedua opsi pada database yang sudah berisi tabel/data.

2. Jalankan backend di terminal pertama:

   ```sh
   cd backend
   npm install
   ```

   Salin `.env.example` sebagai `.env`, lalu sesuaikan kredensial MySQL. Setelah itu:

   ```sh
   npm run dev
   ```

   API tersedia di `http://localhost:3001`; pemeriksaan koneksi database ada di `http://localhost:3001/api/health`.

3. Jalankan frontend di terminal kedua:

   ```sh
   cd frontend
   npm install
   ```

   Opsional, salin `.env.example` menjadi `.env` untuk mengubah URL API. Kemudian:

   ```sh
   npm run dev
   ```

   Buka alamat Vite yang ditampilkan, biasanya `http://localhost:5173`.

## Fitur prototipe

- Peta interaktif dengan pin koordinat kafe, pemilihan kafe dari peta atau kartu, dan tautan petunjuk arah Google Maps.
- Pencarian berdasarkan nama, alamat, dan deskripsi; filter kategori dan fasilitas.
- Kartu informasi lokasi, kategori, kisaran harga, jam operasional, fasilitas, deskripsi, promosi aktif, dan featured listing.
- REST API baca untuk daftar/detail kafe, kategori, fasilitas, promosi, serta health check.

Peta menggunakan tile OpenStreetMap yang memerlukan koneksi internet. Untuk informasi harga dan jam yang kosong, aplikasi menampilkan keterangan bahwa data belum tersedia, bukan mengarang nilai.

## Tinjauan struktur database dan pengembangan fitur

Skema yang diberikan sudah menjadi fondasi relasional yang baik: `categories` ke `cafes` adalah one-to-many; `cafes` dan `facilities` terhubung many-to-many melalui `cafe_facilities`; `cafes` ke `promotions` adalah one-to-many. Primary key, foreign key, indeks relasi, pencegahan duplikasi pasangan kafe-fasilitas, serta aturan cascade/restrict telah tersedia. Koordinat latitude/longitude memungkinkan penempatan kafe di peta.

Skema saat ini mendukung direktori, pencarian teks, kategori, filter fasilitas, kisaran harga sebagai teks, dan promosi/featured listing dengan rentang tanggal. Namun ada beberapa batasan yang perlu diketahui:

- Data contoh berisi lima kafe dan semuanya berkategori Coffee Shop; `opening_hours` masih `NULL` untuk seluruh kafe.
- Wi-Fi dan Stopkontak tersedia di tabel referensi fasilitas, tetapi belum terhubung ke kafe mana pun pada data contoh. Fasilitas kosong tidak dapat dijadikan bukti bahwa kafe tidak memilikinya.
- `price_range` dan `opening_hours` berupa teks bebas, sehingga filter harga numerik dan jadwal per hari belum dapat diandalkan. Tambahkan nilai minimum/maksimum dan tabel jam operasional per hari untuk pencarian yang lebih akurat.
- Koordinat disimpan sebagai angka desimal; cukup untuk marker, tetapi belum ada tipe spasial, indeks geospasial, ataupun kueri radius/jarak terdekat.
- Belum ada foto, kontak, URL media sosial, status verifikasi, ulasan, akun pemilik, pembayaran, atau pencatatan paket promosi. Jadi fitur-fitur tersebut memerlukan kolom/tabel tambahan dan tidak tersedia dari dump saat ini.
- Validasi `latitude`/`longitude`, keunikan nama kategori/fasilitas, serta aturan `end_date >= start_date` belum dibatasi oleh constraint. Tambahkan constraint/validasi aplikasi untuk menjaga mutu data.

Pengembangan berikutnya yang selaras dengan proposal: panel admin/pemilik untuk mengelola kafe dan fasilitas; jam buka terstruktur; pencarian radius dan jarak dari lokasi pengguna; foto dan detail kontak; penawaran dengan isi/diskon yang jelas; serta akun pemilik dan tabel transaksi langganan untuk promosi berbayar. Ulasan dan rating juga dapat ditambahkan, tetapi memerlukan moderasi dan tabel tersendiri.
