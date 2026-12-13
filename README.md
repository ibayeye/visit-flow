# Visit Flow — Prototype Manajemen Kunjungan Lapangan

Prototype aplikasi web full-stack (**monorepo**) untuk membantu tim lapangan merencanakan, memfilter, dan mencatat hasil kunjungan ke berbagai entitas (`B2G` dan `B2B`), lengkap dengan pencatatan **Nama Sales** (Point +) dan autentikasi **JWT**.

---

## Struktur Proyek

```text
visit-flow/
├── backend/          # Laravel 12 REST API + JWT Auth + SQLite + PHPUnit tests
├── frontend/         # Next.js (App Router, TypeScript, Tailwind CSS)
└── README.md
```

---

## Fitur Utama

1. **Autentikasi JWT & Proteksi Endpoint**
   - Login berbasis JWT (`POST /api/auth/login`), validasi sesi (`GET /api/auth/me`), refresh (`POST /api/auth/refresh`), dan logout (`POST /api/auth/logout`).
   - Seluruh endpoint `/api/activities`, `/api/entities`, dan `/api/sales` diproteksi middleware `auth:api` (tanpa token valid mengembalikan `401 Unauthorized`).
   - **Proteksi anti-manipulasi URL (IDOR & parameter tampering):**
     - Menggunakan UUID sebagai ID aktivitas (tidak berurutan/mudah ditebak).
     - Role `sales` otomatis di-scope di sisi server ke `user_id` masing-masing: manipulasi query `?sales=...` tidak dapat menampilkan data sales lain, dan mencoba `PATCH /api/activities/{id}` milik sales lain mengembalikan `403 Forbidden`.
     - Validasi ketat terhadap seluruh query parameter (`segment`, `status`, `from`, `to`).
2. **Daftar Rencana Kunjungan & Pencarian**
   - Menampilkan nama entitas, jenis entitas, segmen (`B2G` / `B2B`), wilayah, **nama Sales** *(Point +)*, tanggal kunjungan, status (`NOT_VISITED` / `VISITED`), serta catatan.
   - Pencarian real-time (debounced) berdasarkan nama entitas, wilayah, atau nama sales langsung melalui API backend.
3. **Filter Kombinasi (Backend-Driven) & Ringkasan Konsisten**
   - Filter berdasarkan segmen (`B2G` / `B2B`), status kunjungan, nama sales (untuk Supervisor), serta rentang tanggal mulai–akhir (**inklusif**).
   - Seluruh filter dapat digabungkan sekaligus dan diterapkan pada query database di backend.
   - Ringkasan angka (`Total Rencana`, `Sudah Dikunjungi`, `Belum Dikunjungi`, `Realisasi %`) dihitung dari dataset hasil filter yang sama sehingga selalu konsisten dengan daftar.
4. **Tambah Rencana Kunjungan**
   - Form slide-over dengan validasi input di sisi klien & server (`422 Unprocessable Entity` dengan pesan error berbahasa Indonesia yang jelas).
   - Mendukung pencatatan **Nama Sales** *(Point +)* dan catatan rencana opsional.
5. **Catat Hasil Kunjungan**
   - Toggle cepat 1-klik (`Tandai Visited` / `Set Belum`) langsung di baris tabel, maupun modal detail untuk memperbarui status, nama sales (Supervisor), dan catatan hasil lapangan.
   - Perubahan langsung tersimpan ke database melalui `PATCH /api/activities/:id` dan tercermin di frontend.
6. **API Entitas: Master-First, Fallback Riwayat, Deduplikasi & Disambiguasi Tipe**
   - Mengambil entitas aktif dari master data terlebih dahulu (`meta.source = "master"`).
   - Jika master data tidak memiliki hasil yang relevan, API otomatis melakukan **fallback** ke entitas dari riwayat kunjungan (`meta.source = "history"`), misalnya saat mencari `"Cibeunying"` atau `"Sumber Makmur"`.
   - Menghindari opsi duplikat berdasarkan `(name, type, segment)` dan membedakan nama entitas yang serupa menggunakan **jenis entitas (`type`)**, contohnya `Kantor Layanan Melati (Instansi)` vs `Kantor Layanan Melati (Klinik)`.
7. **Manajemen Master Entitas & Tim Sales (Khusus Supervisor)**
   - Supervisor memiliki tab navigasi `Kunjungan` | `Master Entitas` | `Tim Sales`.
   - **Master Entitas:** Tambah, ubah, aktif/nonaktifkan, dan hapus entitas dengan proteksi duplikat `(name, type, segment)`. Entitas yang dinonaktifkan/dihapus namun masih memiliki riwayat kunjungan tetap aman dan dapat muncul melalui fallback riwayat.
   - **Tim Sales:** Tambah akun sales baru (langsung bisa login JWT), ubah nama/email/password (otomatis menyinkronkan `sales_name` pada kunjungan miliknya), serta **Nonaktifkan / Aktifkan** akun sales agar tidak dapat login lagi tanpa menghapus jejak riwayat kunjungannya. Daftar diurutkan dari total rencana dan realisasi terbanyak.
   - Role `sales` yang mencoba mengakses endpoint manajemen ini lewat URL langsung ditolak `403 Forbidden`.
8. **Kondisi UI Lengkap**
   - Loading skeleton, pesan error beserta tombol coba lagi, dan empty state kontekstual (lengkap dengan tombol reset filter).

---

## Petunjuk Akun Demo

Data seed fiktif menyediakan dua tipe akun agar reviewer dapat menguji baik manajemen penuh maupun proteksi akses antar-sales:

| Role | Nama | Email | Password | Hak Akses |
| :--- | :--- | :--- | :--- | :--- |
| **Supervisor** | Raka Pratama | `supervisor@visitflow.test` | `password123` | Melihat & mengelola seluruh rencana kunjungan tim, memfilter per sales, mengubah nama sales |
| **Sales** | Andi Wijaya | `andi@visitflow.test` | `password123` | Hanya dapat melihat & mengubah rencana kunjungan milik sendiri (akses ke ID milik sales lain ditolak `403`) |

> Di halaman `/login`, tersedia tombol isi cepat (*one-click autofill*) untuk kedua akun demo tersebut.

---

## Cara Menjalankan Aplikasi

### Prasyarat
- **PHP** `>= 8.2` (dengan ekstensi `pdo_sqlite`, `sqlite3`, `openssl`, `mbstring`)
- **Composer** `>= 2.x`
- **Node.js** `>= 20.x` & **npm**

### 1. Menjalankan Backend (Laravel + SQLite)

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
php artisan jwt:secret
```

Buat file database SQLite (jika belum ada), lalu jalankan migrasi dan seeder data fiktif:

```bash
# PowerShell (Windows)
New-Item -ItemType File -Path database/database.sqlite -Force

# macOS / Linux
touch database/database.sqlite

php artisan migrate:fresh --seed
php artisan serve --host=127.0.0.1 --port=8000
```

Backend API akan berjalan di `http://127.0.0.1:8000`.

### 2. Menjalankan Frontend (Next.js + TypeScript)

Buka terminal baru:

```bash
cd frontend
npm install
cp .env.local.example .env.local
npm run dev
```

Frontend akan berjalan di `http://localhost:3000` dan otomatis mengarah ke `http://127.0.0.1:8000/api` (dapat diubah melalui `NEXT_PUBLIC_API_URL` di `frontend/.env.local`).

---

## Menjalankan Pengujian Otomatis (Automated Tests)

Pengujian API & aturan bisnis menggunakan PHPUnit dengan SQLite `:memory:` sehingga berjalan cepat dan tidak mengubah data lokal:

```bash
cd backend
php artisan test
```

Cakupan pengujian di `backend/tests/Feature/VisitFlowApiTest.php`:
- Penolakan akses tanpa token JWT (`401 Unauthorized`) pada seluruh endpoint terlindungi.
- Alur login, `GET /api/auth/me`, logout, dan penolakan kredensial salah.
- Filter kombinasi (`segment`, `status`, `from`, `to`, `search`), tanggal inklusif di batas bawah/atas, serta konsistensi `summary` vs `data`.
- Validasi parameter filter tidak valid (`422`).
- Validasi pembuatan rencana kunjungan (`POST /api/activities`), validasi kesesuaian segmen entitas, penyimpanan `salesName`, serta pembaruan status (`PATCH /api/activities/:id`).
- Proteksi anti-manipulasi URL: akun `sales` tidak bisa melihat data sales lain via `?sales=` maupun mengubah aktivitas sales lain via `PATCH /api/activities/{id}` (`403 Forbidden`).
- Deduplikasi entitas, disambiguasi nama serupa dengan `type`, fallback ke riwayat kunjungan saat master kosong, dan pembuatan kunjungan menggunakan entitas hasil fallback.

---

## Kontrak API

Seluruh endpoint selain `/api/auth/login` wajib menyertakan header `Authorization: Bearer <token>`.

- `POST /api/auth/login` — Login email & password, mengembalikan JWT `accessToken` dan profil `user`.
- `GET /api/auth/me` — Mengembalikan profil pengguna terautentikasi.
- `POST /api/auth/refresh` — Memperbarui token JWT.
- `POST /api/auth/logout` — Mencabut (invalidate) token JWT aktif.
- `GET /api/activities?segment=B2G&status=VISITED&from=2026-03-01&to=2026-03-31&search=melati&sales=Andi` — Mengambil daftar aktivitas terfilter beserta `summary` yang konsisten.
- `POST /api/activities` — Membuat rencana kunjungan baru (`entityId`, `segment`, `visitDate`, `salesName`, `notes?`).
- `PATCH /api/activities/:id` — Memperbarui status (`VISITED` / `NOT_VISITED`), `salesName?`, dan `notes?`.
- `GET /api/entities?segment=B2G&search=melati` — Mengambil opsi entitas dari master data dengan fallback riwayat, deduplikasi, dan `displayLabel` terdisambiguasi.
- `GET /api/sales` — Mengambil daftar nama sales unik untuk filter dan autocomplete.
- **Khusus Supervisor (`auth:api` + `supervisor`):**
  - `GET /api/entities/manage`, `POST /api/entities`, `PATCH /api/entities/:id`, `DELETE /api/entities/:id` — CRUD master entitas.
  - `GET /api/sales/manage`, `POST /api/sales`, `PATCH /api/sales/:id`, `PATCH /api/sales/:id/status` — manajemen & aktivasi/nonaktivasi akun tim sales.

---

## Alasan Pemilihan Tech Stack & Library

1. **Frontend — Next.js (App Router) + TypeScript + Tailwind CSS + `lucide-react`**
   - **Next.js + TypeScript:** Memberikan struktur routing yang rapi (`/login`, `/`), type-safety penuh dari kontrak API hingga komponen UI, serta build pipeline yang cepat.
   - **Tailwind CSS:** Memungkinkan penyusunan UI operasional yang presisi, konsisten, dan ringan tanpa overhead library komponen yang berat.
   - **`lucide-react`:** Ikon vektor minimalis dengan stroke seragam yang ringan (tree-shakeable).
2. **Backend — Laravel 12 + `php-open-source-saver/jwt-auth`**
   - **Laravel 12:** Ekosistem matang untuk membangun REST API yang terstruktur dengan Eloquent ORM, FormRequest validation, Migration/Seeder, dan fitur HTTP Testing bawaan.
   - **`php-open-source-saver/jwt-auth`:** Paket JWT standar dan terawat untuk Laravel (fork aktif `tymon/jwt-auth`) yang mendukung guard `auth:api`, custom claims (`role`, `name`), refresh token, serta blacklist/invalidate saat logout.
3. **Database — SQLite**
   - **Zero-setup untuk reviewer:** Reviewer dapat langsung menjalankan `php artisan migrate:fresh --seed` tanpa perlu memasang atau menyalakan service PostgreSQL/MySQL terlebih dahulu.
   - **Testing terisolasi:** Pengujian PHPUnit otomatis berjalan di SQLite `:memory:`.
   - **Mudah dimigrasi:** Karena seluruh skema dan query menggunakan Laravel Migration & Eloquent standar, migrasi ke PostgreSQL di production cukup mengganti konfigurasi `.env`.

---

## Keputusan Teknis & Batasan yang Diketahui

1. **SQLite sebagai Database Lokal:**
   - Sangat ideal untuk prototype dan evaluasi lokal, namun berbasis single-file sehingga tidak direkomendasikan untuk *high-concurrency writes* atau *multi-instance horizontal scaling* di production (di production disarankan PostgreSQL).
2. **Penyimpanan JWT di `localStorage`:**
   - Untuk kesederhanaan komunikasi cross-origin antara Next.js (`:3000`) dan Laravel (`:8000`) pada prototype lokal, token JWT disimpan di `localStorage` dan dikirim melalui header `Authorization: Bearer`.
   - Untuk deployment production dengan tingkat keamanan lebih tinggi terhadap XSS, token disarankan dipindahkan ke cookie `HttpOnly; Secure; SameSite=Lax` melalui Next.js BFF Route Handlers.
3. **Snapshot Metadata Entitas pada Tabel `activities`:**
   - Selain menyimpan `entity_id`, tabel `activities` menyimpan snapshot `entity_name`, `entity_type`, dan `region`. Keputusan ini memungkinkan fitur **fallback entitas dari riwayat kunjungan** bekerja secara autentik bahkan ketika entitas sudah tidak ada di master data `entities`.
4. **Pagination:**
   - Daftar aktivitas saat ini mengembalikan seluruh hasil filter dalam satu respons agar kalkulasi ringkasan dan eksplorasi data seed langsung terlihat utuh. Untuk volume data ribuan baris di production, perlu ditambahkan cursor/page-based pagination di `GET /api/activities`.

---

## Transparansi Penggunaan AI

Sesuai ketentuan tes, berikut rincian penggunaan bantuan AI dalam pengerjaan prototype ini secara transparan:

- **Estimasi porsi bantuan AI:** **~85%** dari penulisan kode dan dokumentasi.
- **Peran kandidat (~15%):**
  - Menentukan arsitektur monorepo dan pemilihan tech stack (**Next.js TypeScript + Laravel + SQLite + JWT**) agar *zero-setup* bagi reviewer.
  - Mengarahkan standar desain UI operasional (bersih, fungsional, menghindari *AI slop*).
  - Melakukan pengujian manual (*QA*), review alur bisnis, dan mengarahkan iterasi perbaikan nyata: penambahan CRUD **Master Entitas** & **Tim Sales** untuk Supervisor, pelacakan & perbaikan bug banner error `AbortError`, pengurutan daftar Tim Sales berdasarkan total rencana & realisasi terbanyak, keputusan bisnis mengganti *hard delete* akun sales menjadi **Aktif/Nonaktif** demi integritas riwayat kunjungan, serta penyeragaman format ID entitas (`ent-001`..`ent-011`).
- **Fungsi / bagian yang ditulis dengan bantuan AI:**
  - **Backend (`backend/`):**
    - `app/Services/EntityDirectoryService.php` (`search`, `resolveById`, `deduplicateAndFormat`) — logika master-first lookup, fallback riwayat, deduplikasi, dan disambiguasi tipe entitas.
    - `app/Http/Middleware/EnsureSupervisor.php` — proteksi RBAC khusus Supervisor (`403 Forbidden` untuk role `sales`).
    - `app/Http/Controllers/Api/AuthController.php`, `ActivityController.php`, `EntityController.php`, `SalesController.php` — seluruh endpoint REST API, filter kombinasi, generator ID entitas berurutan, dan aktivasi/nonaktivasi akun sales.
    - `app/Http/Requests/StoreActivityRequest.php` & `UpdateActivityRequest.php` — aturan validasi & pesan kesalahan.
    - `database/migrations/*` & `database/seeders/DatabaseSeeder.php` — definisi skema SQLite dan penyusunan data seed fiktif.
    - `tests/Feature/VisitFlowApiTest.php` — penulisan skenario feature tests PHPUnit.
  - **Frontend (`frontend/`):**
    - `src/lib/api.ts`, `src/lib/format.ts`, `src/types/visit.ts` — typed API client (termasuk penanganan `AbortError`) dan helper format tanggal.
    - `src/app/login/page.tsx`, `src/components/VisitWorkspace.tsx`, `src/components/AddVisitDrawer.tsx`, `src/components/RecordVisitModal.tsx`, `src/components/EntitiesManager.tsx`, `src/components/SalesManager.tsx` — penyusunan tampilan & interaksi UI.
  - **Dokumentasi:** Penyusunan `README.md`.
