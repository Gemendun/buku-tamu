# Buku Tamu Digital Biometrik - LPMP Jawa Tengah

Sistem Buku Tamu Digital berbasis *Face Recognition* (Pengenalan Wajah) yang dikembangkan untuk BBPMP / LPMP Provinsi Jawa Tengah, Kementerian Pendidikan Dasar dan Menengah.

Aplikasi ini terdiri dari dua arsitektur utama:
1. **Frontend:** Kios Antarmuka dan Dasbor Admin (berbasis **Next.js** / React).
2. **Backend:** REST API & Logika *Face Recognition* (berbasis **FastAPI** / Python).

---

## 📦 Prosedur ZIP (Migrasi ke Laptop Lain)
**PENTING:** Jika Anda ingin memindahkan proyek ini menggunakan *flashdisk* atau mengunggahnya ke *Google Drive* dalam bentuk `.zip`, **PASTIKAN ANDA MENGHAPUS FOLDER BERIKUT** sebelum melakukan kompresi agar ukuran file tidak membengkak (mencapai Gigabyte):

1. Hapus folder `node_modules/` (Berada di dalam folder `frontend`)
2. Hapus folder `.next/` (Berada di dalam folder `frontend`)
3. Hapus folder `__pycache__/` (Jika ada di dalam folder `backend`)
4. Hapus folder `.venv/` atau `env/` (Jika Anda menggunakan virtual environment di folder `backend`)

---

## 🚀 Panduan Instalasi di Mesin Baru

Proyek ini **TIDAK MENGGUNAKAN PHP / COMPOSER / LARAVEL**. Anda hanya perlu menyiapkan Node.js dan Python.

### Prasyarat Instalasi (Wajib Ada)
1. **Node.js** (Versi 18 LTS atau terbaru) - Untuk menjalankan *Frontend*. [Download di sini](https://nodejs.org/)
2. **Python** (Versi 3.9 atau terbaru) - Untuk menjalankan *Backend*. [Download di sini](https://www.python.org/downloads/)

### Langkah 1: Menjalankan Frontend (UI Kios & Admin)
1. Ekstrak file `.zip` proyek ini di laptop baru Anda.
2. Buka Terminal / *Command Prompt* (CMD) dan masuk ke folder `frontend`.
   ```bash
   cd frontend
   ```
3. Unduh semua dependensi Next.js (hanya perlu dilakukan sekali):
   ```bash
   npm install
   ```
4. Jalankan *server* aplikasi Kios:
   ```bash
   npm run dev
   ```
5. Akses antarmuka Kios di browser: `http://localhost:3000`
6. Akses Dasbor Admin di browser: `http://localhost:3000/admin`

### Langkah 2: Menjalankan Backend (Server Kamera & Database)
1. Buka Terminal / CMD **baru** (biarkan terminal *frontend* tetap berjalan).
2. Masuk ke folder `backend`.
   ```bash
   cd backend
   ```
3. Unduh library kecerdasan buatan dan server Python:
   ```bash
   pip install fastapi uvicorn opencv-python pydantic
   ```
   *(Catatan: Jika ada file `requirements.txt`, Anda bisa langsung menjalankan `pip install -r requirements.txt`)*
4. Jalankan *server backend*:
   ```bash
   uvicorn main:app --reload
   ```
5. *Backend* akan berjalan di `http://localhost:8000` (Kios Frontend akan otomatis mendeteksinya).

---

*Dikembangkan untuk Tugas Kerja Praktek / Magang BBPMP Jawa Tengah (2026).*
