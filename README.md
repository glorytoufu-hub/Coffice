# Coffice

Coffice adalah direktori kafe ramah Work From Cafe di Pangkalpinang. Frontend React/Vite/Tailwind dan backend REST API Express/MySQL dijalankan sebagai dua aplikasi terpisah. Peta Leaflet/OpenStreetMap dan fitur pencarian/filter publik tetap tersedia.

## Status database dan migration

Database aktif `wfc_spot` memiliki tabel awal (`cafes`, `cafe_facilities`, `categories`, `facilities`, `promotions`), tabel autentikasi/interaksi (`users`, `favorites`, `reviews`), serta tabel booking (`workspace_menus`, `workspace_bookings`, `workspace_booking_items`). Tabel `cafes` juga memiliki kolom `owner_user_id`, `workspace_hourly_rate`, dan `workspace_capacity`. `backend/database/schema.sql` adalah skema awal, bukan dump lengkap skema aktif.

Migration autentikasi dan booking tersedia di:

- `backend/database/migrations/20261208_auth_favorites_reviews.sql`
- `backend/database/migrations/20261208_workspace_bookings.sql`

Kedua migration sudah diterapkan secara manual pada database aktif. Migration booking menambahkan `cafes.workspace_hourly_rate` (tarif per orang per jam) dan `cafes.workspace_capacity` (kapasitas orang), serta tabel menu, booking, dan snapshot item pesanan. Kolom workspace nullable sehingga kafe lama tetap ada dan Owner dapat mengatur nilainya sebelum membuka booking.

Migration tidak dijalankan otomatis saat backend dimulai. Jangan mengimpor ulang migration yang sudah diterapkan. Untuk instalasi database baru, tinjau file migration, buat backup, lalu jalankan setiap migration satu kali sesuai kebutuhan skema sebelum menjalankan fitur terkait. Restart backend setelah migration agar deteksi skema yang dicache diperbarui.

Foreign key menjaga relasi transaksi: booking membatasi penghapusan kafe atau Customer yang masih memiliki booking; item booking terhapus bersama booking induknya, sedangkan referensi menu dapat menjadi `NULL` tanpa menghilangkan snapshot nama dan harga.

## Konfigurasi dan menjalankan aplikasi

Gunakan Node.js/npm Laragon (misalnya `C:\laragon\bin\nodejs\node-v22`) dan MySQL 8.4. Pastikan folder Node Laragon ada di `PATH` Windows agar perintah `node` yang dipanggil script npm ditemukan; buka terminal baru setelah mengubah PATH.

Siapkan `backend/.env` dengan menyalin `.env.example`. Atur kredensial MySQL dan isi `JWT_SECRET` menggunakan nilai acak minimal 32 karakter. Contoh membuat secret:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Jangan commit `.env` atau membagikan secret tersebut.

Terminal pertama:

```powershell
cd C:\laragon\www\Coffice\backend
npm install
npm start
```

API tersedia pada `http://localhost:3001`; status database dapat diperiksa di `http://localhost:3001/api/health`.

Terminal kedua:

```powershell
cd C:\laragon\www\Coffice\frontend
npm install
npm run dev
```

Buka `http://localhost:5173`. Jika memilih host atau port frontend lain, sesuaikan `FRONTEND_ORIGIN` di `backend/.env`. URL API frontend dapat diubah melalui `VITE_API_URL` (default `http://localhost:3001/api`).

## Membuat akun Admin pertama

Admin tidak dapat dibuat melalui registrasi publik. Setelah migration dijalankan dan backend `.env` terhubung ke database, dari terminal PowerShell pada folder `backend` jalankan:

```powershell
$secure = Read-Host "Password Admin" -AsSecureString
$env:ADMIN_INITIAL_PASSWORD = [System.Net.NetworkCredential]::new("", $secure).Password
npm run create-admin
Remove-Item Env:ADMIN_INITIAL_PASSWORD
```

Script hanya membuat username `admin` dengan role Admin dan bcrypt hash. Script menolak jika username tersebut sudah ada, dan tidak mengubah/reset akun yang sudah ada. Login sebagai `admin` melalui tombol Login.

## Role dan fitur

- **Admin:** ringkasan angka dari database; CRUD kafe, kategori, fasilitas, dan promosi; daftar akun serta aktivasi/nonaktivasi Customer dan Cafe Owner; pemantauan semua booking, status, dan nilai booking. Admin tidak dapat mengubah status akunnya sendiri maupun status booking.
- **Cafe Owner:** registrasi mandiri; satu kafe per akun; mengubah data dan fasilitas kafenya; mengelola promosi; melihat ulasan dan mengelola balasan; mengatur tarif per orang per jam dan kapasitas workspace; menambah, mengedit, serta mengaktifkan/menonaktifkan menu makanan dan minuman; menerima, menolak, dan menyelesaikan booking kafenya.
- **Customer:** registrasi mandiri; menyimpan/menghapus favorit; memberi, memperbarui, dan menghapus satu rating/ulasan per kafe; membaca ulasan dan balasan Owner; membuat booking workspace dan melihat riwayat booking miliknya.
- Pengunjung publik tetap dapat mencari kafe, memilih kategori/fasilitas, melihat detail dan promosi aktif, serta memakai marker/peta dan petunjuk arah.

### Workspace Booking

Customer memilih tanggal, jam mulai (WIB), durasi 1–12 jam, jumlah orang, serta menu pada halaman detail kafe. Waktu mulai harus berada di masa depan dan jumlah orang tidak boleh melebihi kapasitas. Sebelum checkout ditampilkan ringkasan biaya:

- Workspace: tarif per orang per jam × jumlah orang × durasi.
- Menu: harga setiap item × jumlah item.

Checkout wajib memuat minimal satu makanan dan satu minuman. Metode pembayaran yang tersedia hanya **Bayar di Tempat**; booking baru berstatus `Pending`. Backend menghitung ulang total, memeriksa kapasitas terhadap booking `Pending` dan `Confirmed` yang waktunya bertumpang-tindih, serta menyimpan snapshot tarif dan nama/harga menu agar perubahan harga berikutnya tidak mengubah transaksi lama.

Status booking hanya `Pending`, `Confirmed`, `Rejected`, dan `Completed`. Owner dapat menerima atau menolak booking `Pending`, lalu menandai booking `Confirmed` sebagai `Completed`. Customer hanya melihat booking miliknya; Owner hanya melihat dan mengelola booking kafenya sendiri. Admin dapat memantau semua booking dan ringkasan transaksi, tetapi tidak mengubah status booking. Nilai ringkasan Admin tidak menghitung booking berstatus `Rejected`.

Autentikasi memakai bcrypt dan JWT dalam cookie `HttpOnly`, `SameSite=Lax` dengan masa aktif delapan jam. Role selalu ditentukan dari database. Set `JWT_SECRET` sebelum menjalankan API; tanpa konfigurasi tersebut route akun menolak permintaan.

## Endpoint utama

- Publik: `GET /api/cafes`, `GET /api/cafes/:id`, `GET /api/cafes/:id/reviews`, `GET /api/cafes/:id/menus`, `GET /api/categories`, `GET /api/facilities`, `GET /api/promotions`.
- Akun: `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout`.
- Admin: `/api/admin/summary`, `/cafes`, `/users`, `/categories`, `/facilities`, `/promotions` (CRUD sesuai resource; status akun melalui `PATCH /api/admin/users/:id/status`); pemantauan melalui `GET /api/admin/bookings` dan `GET /api/admin/bookings/summary`.
- Cafe Owner: `/api/owner/dashboard`, `/cafe`, `/promotions`, `/reviews`, dan `/reviews/:id/reply`; pengaturan workspace melalui `GET/PUT /api/owner/workspace-settings`; menu melalui `GET/POST /api/owner/menus` dan `PUT/DELETE /api/owner/menus/:id`; booking melalui `GET /api/owner/bookings` dan `PATCH /api/owner/bookings/:id/status`.
- Customer: `/api/customer/favorites`, `/reviews`, `/review/:cafeId`, dan `/bookings`; membuat booking melalui `POST /api/customer/bookings`, melihat riwayat/detail melalui `GET /api/customer/bookings` dan `GET /api/customer/bookings/:id`.

Semua endpoint manajemen dan interaksi memeriksa autentikasi/role serta kepemilikan data di backend. Pada instalasi baru, jalankan migration yang sesuai sebelum memakai fitur autentikasi atau booking.

## Batasan skema/data yang masih berlaku

- Database awal memiliki lima kafe contoh, semuanya kategori Coffee Shop; jam operasional semua masih kosong.
- Fasilitas Wi-Fi dan Stopkontak ada di tabel referensi, tetapi belum memiliki relasi pada data contoh.
- `price_range` dan `opening_hours` masih teks bebas. Foto, kontak, penyimpanan unggahan, dan jam buka terstruktur belum didukung skema.
- Koordinat decimal dipakai untuk marker Leaflet, bukan pencarian radius berindeks geospasial.
- Data contoh promosi memiliki periode tanggal yang telah lewat; endpoint promosi publik hanya menampilkan promosi aktif.

## Pemeriksaan terakhir

- Database aktif `wfc_spot` telah diverifikasi memiliki kolom workspace, tiga tabel booking, dan foreign key terkait.
- Automated tests backend: `node --test backend/test/bookingRules.test.js` (**6 tes lulus**).
- Production build frontend: `npm run build` (**berhasil**).
