# Draf Presentasi Ke Klien (LPMP Jawa Tengah)
**Topik:** Sistem Buku Tamu Digital Terintegrasi Verifikasi Wajah (Biometrik)

## 1. Visi & Tujuan Proyek
"Selamat pagi/siang Bapak/Ibu. Tujuan dari purwarupa aplikasi ini adalah memodernisasi sistem buku tamu konvensional di LPMP menjadi sistem digital yang aman, efisien, dan valid. Kami mengusulkan inovasi penambahan fitur **Verifikasi Muka (Face Verification)** untuk memastikan bahwa data tamu yang masuk benar-benar otentik, tidak bisa diwakilkan, dan mencegah manipulasi data kehadiran."

## 2. Arsitektur Teknologi (Tech Stack)
Aplikasi ini dibangun menggunakan arsitektur perangkat lunak *Fullstack Modern* yang memisahkan lapisan tampilan (Frontend) dan pemroses data (Backend):
*   **Frontend (Antarmuka Tamu):** Dibangun menggunakan **Next.js (Framework React)** dengan bahasa pemrograman **TypeScript**. 
    *   *Nilai Jual (Selling Point):* Sangat responsif, mulus seperti aplikasi HP, dan memiliki kemampuan optimal untuk mengakses perangkat keras (seperti *Webcam*) secara langsung dari *browser* kiosk/komputer resepsionis.
*   **Backend (Pemroses Logika):** Menggunakan **FastAPI** dengan bahasa pemrograman **Python**.
    *   *Nilai Jual (Selling Point):* Python adalah bahasa standar industri militer/pemerintahan untuk Kecerdasan Buatan (AI) dan Pemrosesan Gambar (Computer Vision). Kecepatan proses FastAPI memastikan tidak ada *lag* saat tamu memindai wajah.

## 3. Teknologi Verifikasi Wajah (Face API)
Untuk mendeteksi dan memverifikasi wajah tamu, kami **TIDAK** menggunakan layanan awan pihak ketiga (seperti API Google atau AWS). 
*   **Solusi:** Karena *backend* menggunakan Python, kita akan menggunakan *Library AI On-Premise* murni (seperti **DeepFace** atau **face_recognition**). 
*   *Keuntungan Utama bagi LPMP:* **Gratis** (tidak ada biaya langganan API), dan yang paling krusial adalah **Keamanan Data (Privasi)**. Foto wajah tamu diproses 100% di dalam *server* lokal LPMP dan tidak akan pernah bocor/dikirim ke *server* luar negeri. Ini sesuai dengan standar keamanan instansi pemerintah.

## 4. Alur Kerja Sistem (System Flow)
Berikut adalah alur bagaimana sistem ini akan dipakai oleh tamu di lapangan:
1.  **Pengisian Data Dasar (Kiosk/Resepsionis):** Tamu tiba di lobi LPMP dan dihadapkan pada layar sentuh/monitor. Tamu mengetik data diri (Nama, Asal Instansi, Tujuan Kunjungan).
2.  **Pemindaian Wajah (Liveness Detection):** Sistem secara otomatis menyalakan *webcam*. Untuk memverifikasi keaslian manusia (*Anti-Spoofing/Liveness*), sistem akan meminta tamu untuk **mengedipkan mata (Blink Detection)** dengan batas waktu durasi maksimal **3 detik**.
3.  **Pemrosesan AI (Backend):** Begitu kedipan mata tervalidasi dalam durasi tersebut, sistem otomatis menjepret foto dan mengirimkannya ke *server* Python. Algoritma AI akan mengekstraksi pola matriks wajahnya tanpa risiko manipulasi foto/topeng cetak.
4.  **Verifikasi Tamu Baru & Member:** Untuk "Tamu Baru", data diri dan matriks wajah akan langsung disimpan. Namun, khusus untuk tamu **Member (Tamu Berulang)**, sistem akan melakukan *scan* pencocokan wajah ke *database* terlebih dahulu. Setelah pencocokan identitas berhasil, sistem akan menginstruksikan Member untuk **mengedipkan mata** sebagai validasi konfirmasi akhir sebelum status *check-in* disahkan.
5.  **Dashboard Pemantauan:** Pegawai keamanan atau admin LPMP memiliki layar terpisah untuk melihat daftar tamu yang masuk detik itu juga, lengkap dengan foto *real-time* mereka, memastikan tidak ada penyusup masuk.
