import subprocess
import datetime
import locale

# Konfigurasi tanggal mulai magang
START_DATE = datetime.datetime(2026, 7, 20)

def main():
    try:
        # Coba set locale ke Indonesia untuk nama hari jika tersedia (opsional)
        try: locale.setlocale(locale.LC_TIME, 'id_ID.UTF-8')
        except: pass

        result = subprocess.run(
            ['git', 'log', '--pretty=format:%H|%cI|%s'], 
            capture_output=True, text=True, check=True
        )
        commits = result.stdout.strip().split('\n')
    except subprocess.CalledProcessError:
        print("[ERROR] Gagal mengeksekusi Git. Pastikan repositori sudah diinisialisasi (git init) dan minimal ada 1 commit.")
        return
    except FileNotFoundError:
        print("[ERROR] Git tidak ditemukan di sistem Anda.")
        return

    weeks = {1: [], 2: [], 3: [], 4: []}
    
    for commit in commits:
        if not commit or '|' not in commit: continue
        parts = commit.split('|', 2)
        if len(parts) < 3: continue
        _, date_str, msg = parts
        
        # Parsing tanggal ISO 8601 ke objek datetime murni
        c_date = datetime.datetime.fromisoformat(date_str).replace(tzinfo=None)
        
        # Hitung minggu berjalan (berdasarkan selisih hari dari Start Date)
        delta_days = (c_date - START_DATE).days
        week_num = (delta_days // 7) + 1
        
        # Filter hanya untuk durasi 4 minggu
        if 1 <= week_num <= 4:
            day_name = c_date.strftime('%A')
            date_fmt = c_date.strftime('%d/%m')
            weeks[week_num].append(f"*   **{day_name} ({date_fmt})**: {msg}")

    print("="*50)
    print(" REKAP OTOMATIS LOGBOOK MAGANG DARI GIT COMMIT")
    print("="*50)
    
    for w in range(1, 5):
        print(f"\n## Draft Laporan Minggu {w}")
        if weeks[w]:
            # Print secara kronologis (dari commit terlama ke terbaru dalam minggu tersebut)
            for msg in reversed(weeks[w]):
                print(msg)
        else:
            print("*   Belum ada aktivitas (commit) tercatat di minggu ini.")
            
    print("\n[INFO] Salin output di atas untuk mengisi hari-hari di LOGBOOK_MAGANG.md")

if __name__ == "__main__":
    main()
