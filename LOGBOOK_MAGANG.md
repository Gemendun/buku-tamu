# Logbook & Laporan Kemajuan Magang (Kerja Praktek)
**Instansi:** Lembaga Penjaminan Mutu Pendidikan (LPMP) Jawa Tengah, Kementerian Pendidikan, Semarang
**Durasi Magang:** 1 Bulan (4 Minggu)
**Proyek:** Sistem Buku Tamu LPMP

---

## Minggu 1: 20 Juli 2026 - 26 Juli 2026
**Fokus Utama:** Inisialisasi Repositori, Setup Frontend (Next.js/Tailwind), dan Backend (Python/FastAPI).
*   **Senin:** Analisis kebutuhan sistem buku tamu LPMP dan desain struktur antarmuka dasar.
*   **Selasa:** Inisialisasi *project* Next.js (TSX) dan konfigurasi *routing* halaman utama (`page.tsx`).
*   **Rabu:** Penyesuaian *styling* global CSS (`globals.css`) dan struktur kerangka UI/UX.
*   **Kamis:** Setup *environment backend* Python (`main.py`) menggunakan FastAPI untuk persiapan REST API.
*   **Jumat:** Integrasi arsitektur dasar Frontend dan Backend agar dapat berjalan mulus di mesin lokal.
**Pencapaian Mingguan:** Berhasil membangun pondasi *fullstack* (Next.js + FastAPI) dengan halaman utama aplikasi buku tamu yang siap dikembangkan fiturnya.
**Kendala/Solusi:** Menangani pemisahan arsitektur (*decoupling*) antara *frontend* dan *backend* (Persiapan konfigurasi CORS pada FastAPI).

---

## Minggu 2: 27 Juli 2026 - 2 Agustus 2026
**Fokus Utama:** Pengembangan Fitur Inti (CRUD Data Tamu) dengan Format Pickle (.pkl) dan Integrasi Penuh API ke Frontend.
*   **Senin:** Penyempurnaan *endpoints* API CRUD (Create, Read, Update, Delete) menggunakan struktur *dictionary* dan *list* (*in-memory/file-based*).
*   **Selasa:** Sinkronisasi tipe data Face Recognition dan riwayat kunjungan agar kompatibel dengan kebutuhan UI di *Frontend*.
*   **Rabu:** Pembuatan antarmuka *form* pengisian tamu dan tabel daftar kunjungan menggunakan komponen antarmuka Next.js.
*   **Kamis:** Integrasi REST API (HTTP Fetch/Axios) dari *frontend* ke *backend* beserta implementasi validasi struktur *form*.
*   **Jumat:** *Testing end-to-end* (E2E) lokal, penambahan notifikasi visual (*toast alert*), dan perbaikan detail UI.
**Pencapaian Mingguan:** Sistem inti buku tamu berhasil beroperasi secara *end-to-end* di lokal; data *input* *web* berhasil tersimpan di *file* lokal (`.pkl`).
**Kendala/Solusi:** Kegagalan sinkronisasi format *date/time* saat *post* data diselesaikan dengan serialisasi *timestamp* berbasis ISO-8601 di kedua ujung (*TSX* & Python).

---

## Minggu 3: 3 Agustus 2026 - 9 Agustus 2026
**Fokus Utama:** Migrasi Database Relasional (SQLAlchemy + SQLite/PostgreSQL).
*   **Senin:** Perancangan skema *database* relasional untuk entitas Tamu dan Kunjungan, serta instalasi PostgreSQL/SQLite.
*   **Selasa:** Pembuatan file `models.py` dan `database.py` untuk mengelola koneksi ORM.
*   **Rabu:** Refaktor *endpoints* API (dari membaca `.pkl` menjadi manipulasi ORM SQLAlchemy) untuk entitas *Guests*.
*   **Kamis:** Refaktor *endpoints* API untuk Riwayat Kunjungan dan *Logs* tanpa merusak integrasi UI.
*   **Jumat:** Pengujian lokal untuk memastikan sinkronisasi antara *database* relasional dengan matriks biometrik di `.pkl`.
**Pencapaian Mingguan:** Data tamu resmi dimigrasikan ke *database* profesional yang *scalable* dan terintegrasi mulus.
**Kendala/Solusi:** Menjaga keutuhan model biometrik wajah (*embedding*) saat memisahkan tabel rasional; diselesaikan dengan relasi ID matriks.

---

## Minggu 4: 10 Agustus 2026 - 16 Agustus 2026
**Fokus Utama:** Hosting, Migrasi ke Server Resmi LPMP, dan UAT (User Acceptance Testing).
*   **Senin:** Eksekusi *Deployment Staging* (Hosting Sementara gratis) agar aplikasi dapat diuji oleh instansi.
*   **Selasa:** Presentasi ke klien LPMP, penampungan revisi (*feedback*), dan perbaikan *bug*.
*   **Rabu:** Persiapan lingkungan server (*environment setup*) di server resmi LPMP (Migrasi final).
*   **Kamis:** Pelaksanaan UAT (User Acceptance Testing) bersama staf internal LPMP.
*   **Jumat:** Finalisasi dokumentasi proyek dan penyusunan draf Laporan Akhir Kerja Praktek.
**Pencapaian Mingguan:** Sistem di-*deploy* ke *production*, lulus uji UAT, dan siap dioperasikan oleh LPMP.
**Kendala/Solusi:** (Akan diisi berdasarkan temuan saat *deploy* di server LPMP).

---

## Catatan Khusus untuk Bahan Sidang KP
*   **Dokumentasi Visual:** Selalu simpan *screenshot* UI aplikasi atau *log error* yang krusial sebelum mengubah kode secara masif.
*   **Manajemen Versi:** Lakukan *git commit* dengan pesan yang deskriptif setiap menyelesaikan satu poin di atas agar mudah didemonstrasikan.
*   **Revisi Lapangan:** Catat instruksi atau perubahan spesifikasi yang diminta oleh supervisor/pembimbing LPMP untuk menunjukkan kemampuan adaptasi terhadap kebutuhan *client*.
