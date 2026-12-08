# Coffice

Coffice adalah direktori kafe ramah Work From Cafe di Pangkalpinang. Frontend React/Vite/Tailwind dan backend REST API Express/MySQL dijalankan sebagai dua aplikasi terpisah. Peta Leaflet/OpenStreetMap dan fitur pencarian/filter publik tetap tersedia.

## Status database dan migration

Audit pada database `wfc_spot` menemukan lima tabel lama: `cafes`, `cafe_facilities`, `categories`, `facilities`, dan `promotions`. Database tersebut belum memiliki akun, kepemilikan kafe, favorit, atau ulasan. Tidak ada perubahan langsung yang dilakukan pada database.

Migration additive untuk autentikasi dan interaksi tersedia di:

`backend/database/migrations/20261208_auth_favorites_reviews.sql`

Sebelum mengaktifkan fitur role:

1. Buat cadangan database `wfc_spot`.
2. Tinjau migration SQL.
3. Di phpMyAdmin, pilih database `wfc_spot`, lalu impor file migration di atas **satu kali**.
4. Migration menambahkan `users`, kolom nullable `cafes.owner_user_id`, `favorites`, dan `reviews`. Data/tabel lama tidak dihapus atau diperbarui; kafe lama tetap tampil dan kepemilikannya dibiarkan kosong sampai Admin mengaitkannya.
5. Setelah import, restart backend agar mendeteksi tabel ulasan yang baru.

Jangan mengimpor ulang file migration yang sama. Migration tidak dijalankan otomatis oleh startup backend.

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

- **Admin:** ringkasan angka dari database; CRUD kafe, kategori, fasilitas, dan promosi; daftar akun serta aktivasi/nonaktivasi Customer dan Cafe Owner. Admin tidak dapat mengubah status akunnya sendiri.
- **Cafe Owner:** registrasi mandiri; satu kafe per akun; mengubah data dan fasilitas kafenya; mengelola promosi; melihat ulasan dan mengelola balasan. Kafe yang disimpan langsung tampil publik. Admin dapat mengaitkan kafe lama kepada Owner.
- **Customer:** registrasi mandiri; menyimpan/menghapus favorit; memberi, memperbarui, dan menghapus satu rating/ulasan per kafe; membaca ulasan dan balasan Owner.
- Pengunjung publik tetap dapat mencari kafe, memilih kategori/fasilitas, melihat detail dan promosi aktif, serta memakai marker/peta dan petunjuk arah.

Autentikasi memakai bcrypt dan JWT dalam cookie `HttpOnly`, `SameSite=Lax` dengan masa aktif delapan jam. Role selalu ditentukan dari database. Set `JWT_SECRET` sebelum menjalankan API; tanpa konfigurasi tersebut route akun menolak permintaan.

## Endpoint utama

- Publik: `GET /api/cafes`, `GET /api/cafes/:id`, `GET /api/cafes/:id/reviews`, `GET /api/categories`, `GET /api/facilities`, `GET /api/promotions`.
- Akun: `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout`.
- Admin: `/api/admin/summary`, `/cafes`, `/users`, `/categories`, `/facilities`, `/promotions` (CRUD sesuai resource; status akun melalui `PATCH /users/:id/status`).
- Cafe Owner: `/api/owner/dashboard`, `/cafe`, `/promotions`, `/reviews`, serta `PUT/DELETE /reviews/:id/reply`.
- Customer: `/api/customer/favorites`, `/reviews`, `/review/:cafeId`; menambah/menghapus favorit melalui `/favorites/:cafeId` dan membuat/mengubah/menghapus ulasan melalui `/reviews/:cafeId`.

Semua endpoint manajemen dan interaksi memeriksa autentikasi/role serta kepemilikan data di backend. Fitur akun membutuhkan migration yang disetujui dan dijalankan secara manual.

## Batasan skema/data yang masih berlaku

- Database awal memiliki lima kafe contoh, semuanya kategori Coffee Shop; jam operasional semua masih kosong.
- Fasilitas Wi-Fi dan Stopkontak ada di tabel referensi, tetapi belum memiliki relasi pada data contoh.
- `price_range` dan `opening_hours` masih teks bebas. Foto, kontak, penyimpanan unggahan, dan jam buka terstruktur belum didukung skema.
- Koordinat decimal dipakai untuk marker Leaflet, bukan pencarian radius berindeks geospasial.
- Data contoh promosi memiliki periode tanggal yang telah lewat; endpoint promosi publik hanya menampilkan promosi aktif.

## Pemeriksaan terakhir

- Struktur database aktif dan foreign key lama telah diperiksa langsung tanpa mengubahnya.
- Dependency backend/frontend terpasang dan syntax check backend berhasil.
- `npm run build` frontend berhasil.
- API publik diuji terhadap MySQL aktif: health check, kategori, fasilitas, dan daftar kafe berhasil; lima kafe tetap muncul.
- Migration belum dijalankan, sehingga registrasi, login, dashboard, favorit, ulasan, dan balasan belum dapat diuji end-to-end. Setelah migration disetujui dan dijalankan, buat Admin pertama, restart backend, lalu uji masing-masing role.
