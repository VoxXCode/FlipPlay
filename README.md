# FlipPlay - Platform Streaming Anime & Baca Manga

FlipPlay adalah aplikasi web full-stack (REST API Laravel 12 + Frontend JavaScript Murni) untuk menelusuri katalog anime dan manga, mengelola koleksi pribadi (*watchlist*), serta mengelola konten melalui **Creator Studio** dengan autentikasi JWT, otorisasi berbasis role (RBAC), dan upload cover gambar.

## Teknologi yang Digunakan

- **Backend**: PHP 8.2+, Laravel 12, MySQL, `php-open-source-saver/jwt-auth`
- **Frontend**: HTML5, Tailwind CSS v4, Vanilla JavaScript (`Fetch API` & `FormData`)
- **Pengujian**: PHPUnit & Postman Collection

## Struktur Folder

```text
FlipPlay/
├── backend/                          # Project REST API Laravel 12
│   ├── app/Http/Controllers/         # AuthController, MediaController, CollectionController, UserController
│   ├── app/Http/Middleware/          # CheckRole (RBAC)
│   ├── app/Http/Requests/            # Validasi Form Request (422)
│   ├── app/Http/Resources/           # MediaResource & UserResource
│   ├── app/Models/                   # Model Media & User (JWTSubject)
│   ├── config/cors.php               # Konfigurasi CORS
│   ├── database/migrations/          # Skema tabel users, media, media_user
│   ├── database/seeders/             # DatabaseSeeder & CreatorSeeder
│   ├── routes/api.php                # Public, Protected, dan Creator Studio routes
│   ├── .env.example                  # Template konfigurasi environment backend
│   └── FlipPlay_API.postman_collection.json
├── index.html                        # Halaman utama katalog FlipPlay
├── login.html                        # Halaman login pengguna & creator
├── register.html                     # Halaman registrasi pengguna baru
├── creator-studio.html               # Halaman CRUD & upload cover (khusus role creator)
├── api.js                            # Pembungkus terpusat apiFetch, token & session handler
├── config.js                         # Konfigurasi terpusat API_BASE_URL frontend
├── config.example.js                 # Template konfigurasi base URL frontend
├── script.js                         # Logika interaktif halaman utama
└── src/                              # Source & output Tailwind CSS
```

## Akun Demo

Database seeder sudah menyediakan dua akun siap uji (password sama: `password123`):

| Role | Email | Password | Hak Akses |
|---|---|---|---|
| **creator** | `creator@flipplay.test` | `password123` | Akses penuh katalog, koleksi, dan **Creator Studio** (Tambah/Edit/Hapus + Upload File) |
| **user** | `budi@flipplay.test` | `password123` | Melihat katalog, mengelola koleksi pribadi (menu Creator Studio disembunyikan & diblokir) |

## Cara Instalasi & Menjalankan

### 1. Backend (Laravel 12)

Pastikan service **MySQL** (XAMPP / Laragon) sudah berjalan dan database bernama `flipplay` sudah dibuat.

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
php artisan jwt:secret
php artisan migrate --seed
php artisan storage:link
php artisan serve
```

Backend API akan berjalan di `http://127.0.0.1:8000`.

### 2. Frontend (HTML + JavaScript Murni)

1. Salin `config.example.js` menjadi `config.js` (sudah tersedia) dan pastikan `API_BASE_URL` mengarah ke server backend (`http://127.0.0.1:8000/api`).
2. Jalankan folder root `FlipPlay/` menggunakan salah satu cara berikut:
   - Ekstensi **Live Server** di VS Code pada `index.html` (misal `http://127.0.0.1:5500`), atau
   - Server lokal via terminal dari folder root `FlipPlay/`:
     ```bash
     php -S 127.0.0.1:5500
     ```
3. Buka `http://127.0.0.1:5500/index.html` di browser.

## Dokumentasi Endpoint API

Base URL: `http://127.0.0.1:8000/api`

| Method | Endpoint | Auth | Role | Deskripsi |
|---|---|---|---|---|
| `POST` | `/api/auth/register` | Tidak | Public | Mendaftarkan akun baru (otomatis ber-role `user`) |
| `POST` | `/api/auth/login` | Tidak | Public | Login dan mendapatkan token JWT |
| `POST` | `/api/auth/google` | Tidak | Public | Login/register menggunakan Google ID Token dan mendapatkan JWT |
| `GET` | `/api/auth/me` | Ya (Bearer) | `user`, `creator` | Mengambil profil pengguna yang sedang login |
| `POST` | `/api/auth/logout` | Ya (Bearer) | `user`, `creator` | Menonaktifkan (*blacklist*) token JWT aktif |
| `GET` | `/api/media` | Tidak | Public | Menampilkan daftar media (mendukung `?title=...` & pagination) |
| `GET` | `/api/media/{media}` | Tidak | Public | Menampilkan detail media beserta relasi pengoleksi |
| `GET` | `/api/users/{user}/collection` | Ya (Bearer) | `user`, `creator` | Menampilkan daftar koleksi media milik pengguna |
| `POST` | `/api/users/{user}/collection` | Ya (Bearer) | `user`, `creator` | Menambahkan media ke koleksi pengguna (`409` jika duplikat) |
| `DELETE` | `/api/users/{user}/collection/{media}` | Ya (Bearer) | `user`, `creator` | Menghapus media dari koleksi pengguna |
| `GET` | `/api/creator-studio/media` | Ya (Bearer) | `creator` | Daftar media pada area Creator Studio |
| `POST` | `/api/creator-studio/media` | Ya (Bearer) | `creator` | Menambah media baru & upload cover (`multipart/form-data`) |
| `PATCH` | `/api/creator-studio/media/{media}` | Ya (Bearer) | `creator` | Memperbarui data/cover media (`_method=PATCH` untuk `form-data`) |
| `DELETE` | `/api/creator-studio/media/{media}` | Ya (Bearer) | `creator` | Menghapus media dan file cover terkait |

## Pengujian

- **Postman**: Import berkas [`backend/FlipPlay_API.postman_collection.json`](backend/FlipPlay_API.postman_collection.json) ke Postman.
- **Automated Test (PHPUnit)**:
  ```bash
  cd backend
  php artisan test --filter=FlipPlayApiTest
  ```

## Panduan Deploy Production (TiDB Cloud Starter + Railway + Vercel)

Susunan layanan yang direkomendasikan (semuanya tersedia paket gratis):
- **Database (MySQL)**: **TiDB Cloud Starter**
- **Backend (Laravel 12 API)**: **Railway** (`Root Directory: /backend`)
- **Frontend (Static HTML/JS)**: **Vercel**

### 1. Buat Database di TiDB Cloud Starter
1. Daftar/login di [tidbcloud.com](https://tidbcloud.com) → **Create Cluster** → pilih **Starter (\$0/month)** dan region **AWS Singapore (`ap-southeast-1`)**.
2. Setelah aktif, buka **SQL Editor** dan jalankan: `CREATE DATABASE flipplay;`.
3. Klik **Connect** → **Generate Password**, lalu catat `HOST`, `PORT` (`4000`), `USER`, dan `PASSWORD`.

### 2. Deploy Backend Laravel ke Railway
1. Push perubahan terbaru ke GitHub (pastikan `backend/.env` tidak ikut ter-commit).
2. Di [railway.app](https://railway.app), klik **New Project → Deploy from GitHub repo** dan pilih repository FlipPlay.
3. Buka **Settings → Root Directory**, isi dengan `/backend`.
4. Di tab **Variables** (gunakan **Raw Editor**), isi environment variable production:
   ```env
   APP_NAME=FlipPlay
   APP_ENV=production
   APP_DEBUG=false
   APP_KEY=base64:ISI_DENGAN_HASIL_key_generate_show
   APP_URL=https://NAMA-BACKEND.up.railway.app

   DB_CONNECTION=mysql
   DB_HOST=ISI_DENGAN_HOST_TIDB
   DB_PORT=ISI_DENGAN_PORT_TIDB
   DB_DATABASE=ISI_DENGAN_NAMEDATABASE_TIDB
   DB_USERNAME=ISI_DENGAN_USERNAME_TIDB
   DB_PASSWORD=ISI_DENGAN_PASSWORD_TIDB
   MYSQL_ATTR_SSL_CA=/etc/ssl/certs/ca-certificates.crt

   JWT_SECRET=ISI_DENGAN_SECRET_BARU
   JWT_ALGO=HS256

   GOOGLE_CLIENT_ID=ISI_DENGAN_GOOGLE_CLIENT_ID

   FILESYSTEM_DISK=public
   LOG_CHANNEL=stderr
   LOG_STDERR_FORMATTER=\Monolog\Formatter\JsonFormatter
   CORS_ALLOWED_ORIGINS=https://NAMA-FRONTEND.vercel.app
   ```
5. Tambahkan **Volume** pada **Settings → Volumes** dengan Mount Path: `/app/storage/app/public` agar gambar upload Creator Studio tidak hilang saat redeploy.
6. Buka **Shell** container Railway lalu jalankan:
   ```bash
   php artisan migrate --force
   php artisan db:seed --force
   php artisan storage:link
   ```

### 3. Deploy Frontend ke Vercel
1. Di [`config.js`](config.js), ubah `API_BASE_URL` menjadi URL Railway Anda (`https://NAMA-BACKEND.up.railway.app/api`), lalu commit & push ke GitHub.
2. Di [vercel.com](https://vercel.com), klik **Add New → Project** → import repository FlipPlay.
3. Pada pengaturan build:
   - **Framework Preset**: `Other`
   - **Build Command**: *(kosongkan)*
   - **Output Directory**: `./`
4. Klik **Deploy** untuk mendapatkan URL `https://NAMA-FRONTEND.vercel.app`.
5. Pastikan `CORS_ALLOWED_ORIGINS` di Railway sudah persis sama dengan URL Vercel tersebut (tanpa tanda `/` di akhir).
