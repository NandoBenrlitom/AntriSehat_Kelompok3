# 🏥 AntriSehat — Sistem Manajemen Antrean & Janji Temu Faskes

> **Tugas Besar Komputasi Awan (Cloud Computing)** — Kelas IS-07-01 | **Kelompok 3 (K05)**

Sistem **WebUI & REST API Cloud-Native** berbahasa Indonesia untuk mengelola antrean pasien, jadwal dokter, dan reservasi janji temu di fasilitas kesehatan (klinik / puskesmas) secara tertib, otomatis, dan berurutan — dikemas penuh dalam container Docker dengan pipeline CI/CD otomatis via Jenkins dan Ngrok.

---

## 👥 Anggota Kelompok

| Nama | NIM |
| :--- | :--- |
| **Nanda Pratama Sugiarto** | 102062400019 |
| **Muhammad Haidar Mirza** | 102062400151 |
| **Veny Etika Dzakiyyah** | 102062400108 |
| **Kurnia Ragil Wulansari** | 102062400047 |

---

## 📌 Tentang Proyek

**AntriSehat** mengimplementasikan prinsip **Cloud-Native Architecture** dengan memisahkan layanan aplikasi web/API (`app`), basis data (`db`), dan pembersih antrean harian (`scheduler`) ke dalam container terisolasi yang saling berkomunikasi melalui jaringan Docker internal. Sistem ini menyediakan antarmuka **WebUI interaktif berbahasa Indonesia** (untuk pasien dan petugas klinik) sekaligus didukung pipeline CI/CD otomatis melalui **GitHub Webhook ↔ Ngrok ↔ Jenkins**.

### 🌟 Fitur Utama

| # | Fitur | Deskripsi |
| :--- | :--- | :--- |
| 1 | **WebUI Portal AntriSehat** | Antarmuka web responsif berbahasa Indonesia lengkap dengan halaman login peran **Pasien** & **Petugas Klinik** |
| 2 | **Health Check** | Endpoint `/health` sebagai liveness probe untuk monitoring container & smoke test CI/CD |
| 3 | **Janji Temu** | Registrasi janji temu dengan validasi batas kuota **30 pasien/poli/hari** |
| 4 | **Nomor Antrean & Status** | Generator nomor antrean berurutan otomatis harian serta pembaruan status (`waiting`, `called`, `expired`) |
| 5 | **Jadwal Dokter & Poli** | Data dokter & jadwal praktik (`Umum`, `Gigi`, `Anak`, `Penyakit Dalam`) tersimpan di PostgreSQL |
| 6 | **Daily Scheduler** | Background worker yang menandai antrean hari sebelumnya yang belum dipanggil menjadi `expired` |
| 7 | **CI/CD Otomatis** | Pipeline Jenkins (`Test → Build → Push → Deploy → Smoke Test`) terpicu otomatis dari `git push` |

---

## 🛠️ Tech Stack

| Lapisan | Teknologi | Peran |
| :--- | :--- | :--- |
| **Frontend WebUI** | HTML5, CSS3, Vanilla JavaScript | Antarmuka portal pasien & petugas (disajikan oleh FastAPI di `/` dan `/static`) |
| **Backend API** | [FastAPI](https://fastapi.tiangolo.com/) + [Uvicorn](https://www.uvicorn.org/) | Framework REST API asinkron, server ASGI, & penyaji file statis WebUI |
| **Database** | [PostgreSQL 15 Alpine](https://www.postgresql.org/) | Penyimpanan data relasional persisten (`doctors`, `schedules`, `queues`, `appointments`) |
| **ORM / Driver** | [SQLAlchemy](https://www.sqlalchemy.org/) + `psycopg2-binary` | Object Relational Mapping & driver PostgreSQL |
| **Testing** | [Pytest](https://docs.pytest.org/) + [HTTPX](https://www.python-httpx.org/) | Unit & integration test terisolasi dengan SQLite in-memory |
| **Container** | [Docker](https://www.docker.com/) (multi-stage build) | Packaging `base` → `deps` → `test` → `production` |
| **Orkestrasi** | [Docker Compose](https://docs.docker.com/compose/) | Manajemen service `app`, `scheduler`, `db`, `jenkins` |
| **CI/CD** | [Jenkins](https://www.jenkins.io/) LTS (port 8080) | Pipeline otomatis via Declarative Jenkinsfile |
| **Tunnel** | [Ngrok](https://ngrok.com/) (port 8080) | Meneruskan Webhook GitHub ke Jenkins lokal |
| **Konfigurasi** | `python-dotenv` + `.env` | Manajemen variabel lingkungan |

---

## 📂 Struktur File & Direktori

```text
AntriSehat_Kelompok3/
│
├── 📁 static/               # Aset Frontend WebUI AntriSehat (Bahasa Indonesia)
│   ├── 📄 index.html        # Halaman Login & Portal Utama WebUI (semantik & aksesibel)
│   ├── 📄 styles.css        # Desain antarmuka klinik modern (tema teal/mint responsif)
│   └── 📄 app.js            # Logika login, fetch dashboard/dokter/antrean, & tiket modal
│
├── 📄 main.py               # Entrypoint FastAPI: WebUI server, REST API, & seeding dokter
├── 📄 database.py           # Koneksi PostgreSQL, engine SQLAlchemy, & session get_db()
├── 📄 models.py             # Deklarasi model ORM: Doctor, Schedule, Queue, Appointment
├── 📄 scheduler.py          # Background worker: reset status antrean kedaluwarsa harian
├── 📄 test_main.py          # Automated testing (6 skenario pytest + SQLite in-memory)
│
├── 🐳 Dockerfile            # Multi-stage build: base → deps → test → production
├── 🐳 compose.yaml          # Orkestrasi Docker: app, scheduler, db, jenkins (profile ci)
├── 📄 Jenkinsfile           # Declarative CI/CD Pipeline: Test→Build→Push→Deploy→SmokeTest
│
├── 📄 requirements.txt      # Daftar dependensi Python
├── 📄 .env                  # Konfigurasi lingkungan aktif (TIDAK di-commit ke Git)
├── 📄 .env.example          # Template variabel lingkungan untuk referensi
├── 📄 .gitignore            # Pola file yang dikecualikan dari Git
├── 📄 .gitattributes        # Konfigurasi EOL & atribut Git
│
├── 📄 start_ci_tunnel.sh    # Skrip otomatis (Linux): jalankan Jenkins + tunnel Ngrok :8080
├── 📄 ngrok.exe             # Executable Ngrok (Windows)
└── 📄 README.md             # Dokumentasi proyek ini
```

### 🔍 Penjelasan Komponen Utama

**`main.py`** — Menyajikan WebUI (`GET /` dan `/static`) sekaligus menyediakan REST API:
- `GET  /health` — Liveness probe, mengembalikan `{"status": "OK"}`.
- `POST /appointments?poli=<nama>` — Buat janji temu; menolak (HTTP 400) bila kuota hari ini ≥ 30.
- `POST /queues?poli=<nama>&nama_pasien=<nama>` — Ambil nomor antrean berurutan harian.
- `POST /api/login`, `GET /api/dashboard`, `GET /api/doctors`, `GET /api/queues`, `PATCH /api/queues/{id}/status`, `POST /api/scheduler/run` — Endpoint pendukung interaksi WebUI.

**`static/`** — Antarmuka WebUI satu halaman (SPA) tanpa dependensi frontend eksternal:
- Gerbang masuk (*Login*) dengan pemilihan peran **Pasien** atau **Petugas Klinik**.
- Portal utama setelah login yang menampilkan statistik harian, sorotan jadwal dokter, form pendaftaran janji temu/antrean, tabel monitor antrean real-time, panel aksi petugas, FAQ interaktif, dan modal tiket bukti pendaftaran.

**`models.py`** — Skema database dengan empat tabel:
- `doctors` — Data dokter per poli.
- `schedules` — Jadwal praktik dokter & kuota maksimal (`kuota_maks = 30`).
- `queues` — Nomor antrean harian per poli (status: `waiting` / `called` / `expired`).
- `appointments` — Rekaman janji temu per poli per hari.

**`scheduler.py`** — Standalone worker yang menandai antrean dari hari sebelumnya yang masih berstatus `'waiting'` menjadi `'expired'` dengan mekanisme retry otomatis (10x, interval 3 detik).

**`compose.yaml`** — Mendefinisikan empat service:
- `app` — FastAPI server + WebUI di port `8000`, terhubung ke jaringan `frontend` dan `backend`.
- `scheduler` — Worker `python scheduler.py`, hanya di jaringan `backend`.
- `db` — PostgreSQL 15 dengan volume persisten `pg_data` dan healthcheck `pg_isready`.
- `jenkins` _(profile `ci`)_ — Jenkins LTS di port `8080` untuk CI/CD lokal.

---

## ⚙️ Bagaimana Proyek Ini Bekerja

Bagian ini menjelaskan alur kerja sistem **AntriSehat** mulai dari inisialisasi container, interaksi pengguna di WebUI, logika backend & database, hingga otomasi CI/CD.

### 1. Arsitektur Jaringan Container

```
  ┌──────────────────────────────────────────────────────────────────┐
  │                 Jaringan 'frontend' (publik)                     │
  │                                                                  │
  │   PORT 8000 ◄──┐    PORT 8080 ◄──┐                              │
  │                │                 │                              │
  │  ┌─────────────┴───┐  ┌──────────┴─────────┐                   │
  │  │  Container: app │  │ Container: jenkins  │  (profile: ci)    │
  │  │  FastAPI + WebUI│  │  Jenkins LTS        │                   │
  │  └────────┬────────┘  └────────────────────┘                   │
  └───────────┼──────────────────────────────────────────────────────┘
              │
  ┌───────────┼──────────────────────────────────────────────────────┐
  │           │       Jaringan 'backend' (internal)                  │
  │           │                                                      │
  │  ┌────────▼────────┐    ┌──────────────────────────────────┐    │
  │  │  Container: db  │    │   Container: scheduler           │    │
  │  │  PostgreSQL 15  │◄───│   python scheduler.py            │    │
  │  │  Volume: pg_data│    │   (reset antrean harian)         │    │
  │  └─────────────────┘    └──────────────────────────────────┘    │
  └──────────────────────────────────────────────────────────────────┘
```

### 2. Tahap Startup & Inisialisasi Data

1. Saat `docker compose up -d` dijalankan, service **`db` (PostgreSQL 15)** menyala lebih dahulu dan diperiksa kesehatannya menggunakan `pg_isready`.
2. Setelah `db` berstatus `healthy`, service **`app`** dan **`scheduler`** otomatis dijalankan.
3. Ketika **`app`** memuat `main.py`:
   - `models.Base.metadata.create_all(bind=engine)` otomatis membuat tabel `doctors`, `schedules`, `queues`, dan `appointments` jika belum ada (dibungkus `try...except` agar aman saat mode pengujian tanpa PostgreSQL).
   - Fungsi `seed_initial_doctors()` mengisi 4 data awal dokter beserta jadwal praktiknya (`Poli Umum`, `Poli Gigi`, `Poli Anak`, `Poli Penyakit Dalam`) jika tabel `doctors` masih kosong.
4. Di saat yang sama, **`scheduler`** menjalankan `reset_daily_queues()` dengan *retry loop* hingga 10 kali untuk memastikan tabel sudah tersedia, lalu mengeksekusi query pembaruan status antrean hari sebelumnya (`tanggal < CURRENT_DATE AND status = 'waiting'`) menjadi `'expired'`.

### 3. Alur Pengguna di WebUI (Login → Layanan → Monitor)

```
Pengguna buka http://localhost:8000
       │
       ▼
[Gerbang Masuk (Login)] ──► Pilih peran: Pasien atau Petugas Klinik
       │                     POST /api/login (validasi kredensial)
       │                     Simpan sesi di sessionStorage
       ▼
[Portal WebUI AntriSehat]
       │
       ├──► Muat data paralel:
       │      GET /health         (status kesehatan server)
       │      GET /api/dashboard  (ringkasan kuota & antrean per poli)
       │      GET /api/doctors    (daftar dokter & jadwal praktik)
       │      GET /api/queues     (daftar antrean aktif hari ini)
       │
       ├──► Buat Janji Temu (Terpadu)
       │      POST /appointments?poli=X&nama_pasien=Y
       │      ├── SELECT COUNT(*) FROM appointments WHERE poli=X AND tanggal=CURRENT_DATE
       │      ├── Jika jumlah >= 30 → Tolak dengan HTTP 400 ("Kuota dokter penuh")
       │      └── Jika < 30 → INSERT appointments + INSERT queues (nomor_urut = last + 1, status='waiting')
       │                    → Tampilkan modal Tiket Nomor Antrean & Janji Temu
       │
       └──► Mode Petugas Klinik (khusus akun admin)
              ├── PATCH /api/queues/{id}/status  (ubah status ke 'called' / 'expired')
              └── POST  /api/scheduler/run       (jalankan pembersihan antrean lampau)
```

### 4. Alur Pembaruan Data Real-Time & Reset Harian

- **Pembatasan Kuota Harian (`30 pasien/poli/hari`)**: Setiap janji temu dihitung berdasarkan filter `poli` dan `tanggal = CURRENT_DATE`. Begitu tanggal berganti, hitungan otomatis kembali ke `0` untuk hari baru tanpa menghapus riwayat lama.
- **Penomoran Antrean Berurutan**: Setiap permintaan ke `POST /queues` selalu mengambil nilai maksimum `nomor_urut` pada hari berjalan per poli dan menambahkannya `1`, sehingga setiap poli memiliki urutan nomor antrean masing-masing mulai dari `#01`.
- **Pembersihan Antrean Kedaluwarsa**: Container `scheduler` (atau tombol *Jalankan Scheduler Reset* di WebUI petugas) mengubah status antrean lampau yang tertinggal pada status `'waiting'` menjadi `'expired'`.

### 5. Alur Otomasi CI/CD (GitHub → Ngrok → Jenkins → Deploy)

1. Developer melakukan `git push` ke repository GitHub.
2. GitHub mengirim HTTP POST Webhook ke URL publik **Ngrok** yang diteruskan ke **Jenkins** di port `8080` (`/github-webhook/`).
3. Jenkins mengeksekusi tahapan pada `Jenkinsfile`:
   - **Checkout**: Mengambil kode terbaru dari repository.
   - **Test**: Merakit stage `test` di `Dockerfile` dan menjalankan `pytest -v` (menggunakan SQLite in-memory). Jika ada test gagal, pipeline berhenti (*fail-fast*).
   - **Build Image**: Membangun Docker image target `production` dengan tag nomor build dan `latest`.
   - **Push Image**: Login dan mengunggah image ke Docker Hub.
   - **Deploy**: Menyalin file `.env` dari Jenkins Credentials, melakukan `docker compose pull app scheduler`, lalu `docker compose up -d`.
   - **Smoke Test**: Menunggu 15 detik dan memeriksa `http://localhost:8000/health` untuk memastikan aplikasi siap melayani request.

---

## 🚀 Panduan Instalasi & Menjalankan Aplikasi

### ✅ Prasyarat

Pastikan software berikut sudah terpasang di sistem Anda:

| Software | Versi Minimum | Cek Versi |
| :--- | :--- | :--- |
| [Docker](https://docs.docker.com/get-docker/) | 24.x | `docker --version` |
| [Docker Compose](https://docs.docker.com/compose/install/) | v2.x | `docker compose version` |
| [Git](https://git-scm.com/) | — | `git --version` |
| Python 3.11+ *(opsional, untuk dev lokal)* | 3.11 | `python --version` |

---

### 🐳 Metode 1: Docker Compose dari Image Docker Hub *(Produksi — Direkomendasikan)*

Metode ini menarik image yang sudah dibangun dari Docker Hub — **tidak memerlukan proses build lokal**.

#### Langkah-langkah:

**1. Clone repository dan masuk ke direktori proyek:**
```bash
git clone https://github.com/NandoBenrlitom/AntriSehat_Kelompok3.git
cd AntriSehat_Kelompok3
```

**2. Buat file `.env` dari template:**
```bash
cp .env.example .env
```

**3. Isi variabel di `.env`:**
```env
# Konfigurasi Database PostgreSQL
DB_HOST=db
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=ganti_dengan_password_aman
DB_NAME=antrisehat_db

# Username Docker Hub pemilik image
DOCKERHUB_USER=haidarmirza
```

> [!IMPORTANT]
> `DB_HOST=db` harus tetap `db` agar container `app` dapat menjangkau container database melalui jaringan Docker internal.

**4. Jalankan semua service:**
```bash
docker compose up -d
```

**5. Periksa status container:**
```bash
docker compose ps
```

Output yang diharapkan:
```
NAME                   STATUS          PORTS
antrisehat-app         Up (running)    0.0.0.0:8000->8000/tcp
antrisehat-db          Up (healthy)    5432/tcp
antrisehat-scheduler   Exited (0)      —
```

> [!NOTE]
> `antrisehat-scheduler` berstatus `Exited (0)` adalah **normal** — container ini menjalankan satu pekerjaan (reset antrean) lalu berhenti dengan sukses.

**6. Verifikasi aplikasi berjalan & buka WebUI:**
```bash
curl http://localhost:8000/health
# Output: {"status":"OK"}
```

- **Portal WebUI AntriSehat**: **[http://localhost:8000](http://localhost:8000)**
- **Dokumentasi Swagger API**: **[http://localhost:8000/docs](http://localhost:8000/docs)**

---

### 🔨 Metode 2: Build Lokal dari Source Code *(Development)*

Metode ini membangun image Docker langsung dari source code di direktori lokal — cocok saat Anda mengubah kode atau tampilan WebUI.

**1. Clone & masuk ke direktori:**
```bash
git clone https://github.com/NandoBenrlitom/AntriSehat_Kelompok3.git
cd AntriSehat_Kelompok3
```

**2. Siapkan file `.env`:**
```bash
cp .env.example .env
# Pastikan DOCKERHUB_USER diisi (misal: haidarmirza) dan kredensial DB terisi
```

**3. Build image lokal sesuai tag di `compose.yaml` dan jalankan:**
```bash
docker build -t haidarmirza/antrisehat:latest .
docker compose up -d
```

> [!NOTE]
> Karena `compose.yaml` menggunakan `image: ${DOCKERHUB_USER}/antrisehat:latest`, membangun image dengan tag yang sama memastikan perubahan kode lokal langsung aktif saat `docker compose up -d`.

---

### 🐍 Metode 3: Development Lokal Tanpa Docker *(Tanpa Container)*

Gunakan metode ini untuk pengembangan cepat tanpa menjalankan container. Membutuhkan **PostgreSQL lokal** yang sudah berjalan (atau gunakan testing SQLite untuk uji API).

**1. Clone & masuk ke direktori:**
```bash
git clone https://github.com/NandoBenrlitom/AntriSehat_Kelompok3.git
cd AntriSehat_Kelompok3
```

**2. Buat dan aktifkan virtual environment:**
```bash
# Linux / macOS (bash/zsh)
python -m venv venv
source venv/bin/activate

# Linux / macOS (fish shell)
source venv/bin/activate.fish

# Windows (Command Prompt / PowerShell)
python -m venv venv
venv\Scripts\activate
```

**3. Install dependensi:**
```bash
pip install -r requirements.txt
```

**4. Siapkan `.env` dengan konfigurasi database lokal:**
```env
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=password_lokal_anda
DB_NAME=antrisehat_db
DOCKERHUB_USER=haidarmirza
```

**5. Buat database PostgreSQL lokal (jika belum ada):**
```bash
psql -U postgres -c "CREATE DATABASE antrisehat_db;"
```

**6. Jalankan aplikasi:**
```bash
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

**7. (Opsional) Jalankan scheduler secara manual:**
```bash
python scheduler.py
```

---

## 🖥️ Cara Menggunakan WebUI AntriSehat

1. Buka browser dan kunjungi **[http://localhost:8000](http://localhost:8000)**.
2. Pada halaman **Masuk ke Portal**, pilih peran dan masuk menggunakan akun demo atau klik tombol **Akses Cepat Akun Demo**:

   | Peran | Username | Kata Sandi | Hak Akses di WebUI |
   | :--- | :--- | :--- | :--- |
   | **Pasien** | `pasien` *(atau nama bebas)* | `sehat123` *(min. 4 karakter)* | Lihat jadwal dokter, cek kuota poli, buat janji temu, ambil nomor antrean & tiket |
   | **Petugas Klinik** | `admin` | `admin123` | Semua fitur pasien + tombol **Panggil** / **Kadaluwarsa** antrean & **Jalankan Scheduler Reset** |

3. Setelah masuk, Anda dapat:
   - Memilih poli pada bagian **Sorotan Dokter & Jadwal Praktik** lalu klik **Buat Janji dengan Poli Ini**.
   - Mengisi form **Buat Janji Temu & Ambil Antrean** untuk mendapatkan nomor urutan atau nomor antrean harian dalam bentuk **Tiket Layanan** modal.
   - Memantau sisa kuota per poli (`X / 30`) dan tabel antrean hari ini pada bagian **Status Poli & Antrean Hari Ini**.

---

## 🔄 Menghentikan & Membersihkan Container

```bash
# Hentikan semua container (data tetap tersimpan)
docker compose down

# Hentikan dan hapus semua data volume (reset total)
docker compose down -v
```

---

## 🧪 Menjalankan Pengujian (Automated Testing)

Pengujian menggunakan **SQLite in-memory** sehingga **tidak memerlukan database PostgreSQL aktif**.

### Pengujian di lingkungan lokal:
```bash
# Pastikan venv aktif (atau gunakan ./venv/bin/pytest -v)
pytest -v
```

### Pengujian di dalam container Docker (identik dengan pipeline Jenkins):
```bash
# Build target 'test' dari Dockerfile
docker build --target test -t antrisehat:test .

# Jalankan pengujian dalam container
docker run --rm antrisehat:test
```

Output yang diharapkan:
```
test_main.py::test_health_check                        PASSED  [ 16%]
test_main.py::test_appointment_quota_limit             PASSED  [ 33%]
test_main.py::test_get_queue_number                    PASSED  [ 50%]
test_main.py::test_webui_root_serves_indonesian_page   PASSED  [ 66%]
test_main.py::test_login_roles_and_validation          PASSED  [ 83%]
test_main.py::test_dashboard_doctors_and_queue_status  PASSED  [100%]

========================= 6 passed in X.XXs =========================
```

---

## 📡 Referensi Endpoint API

| Method | Endpoint | Parameter / Body | Deskripsi |
| :---: | :--- | :--- | :--- |
| `GET` | `/` | — | Menyajikan halaman WebUI AntriSehat (`static/index.html`) |
| `GET` | `/health` | — | Health check liveness probe (`{"status": "OK"}`) |
| `POST` | `/appointments` | Query: `poli` *(string)*, `nama_pasien` *(opsional)* | Buat janji temu (maks 30/poli/hari) & terbitkan nomor antrean |
| `POST` | `/queues` | Query: `poli` *(string)*, `nama_pasien` *(opsional)* | Ambil nomor antrean berurutan harian |
| `POST` | `/api/login` | JSON: `{username, password, role}` | Autentikasi WebUI peran `pasien` atau `petugas` |
| `GET` | `/api/dashboard` | — | Ringkasan total janji temu, antrean, & sisa kuota per poli |
| `GET` | `/api/doctors` | — | Daftar dokter dan jadwal praktiknya |
| `GET` | `/api/queues` | Query: `poli` *(opsional)* | Daftar antrean hari ini (`CURRENT_DATE`) |
| `PATCH` | `/api/queues/{queue_id}/status` | JSON: `{status}` | Ubah status antrean (`waiting`, `called`, `expired`) |
| `POST` | `/api/scheduler/run` | — | Jalankan pembersihan antrean lampau (`expired`) |

### Contoh Request & Response (`curl`)

**Health Check:**
```bash
curl http://localhost:8000/health
# → {"status":"OK"}
```

**Buat Janji Temu (berhasil):**
```bash
curl -X POST "http://localhost:8000/appointments?poli=Gigi"
# → {"message":"Janji temu berhasil dibuat","poli":"Gigi","urutan":1,"sisa_kuota":29}
```

**Buat Janji Temu (kuota penuh):**
```bash
# Setelah 30 request untuk poli yang sama:
curl -X POST "http://localhost:8000/appointments?poli=Gigi"
# → 400 {"detail":"Kuota dokter penuh (Maksimal 30 pasien/sesi)."}
```

**Ambil Nomor Antrean:**
```bash
curl -X POST "http://localhost:8000/queues?poli=Umum&nama_pasien=Budi"
# → {"poli":"Umum","nama_pasien":"Budi","nomor_antrean":1,"status":"waiting"}
```

---

## 🔄 Integrasi CI/CD (Jenkins + Ngrok)

### Alur Pipeline Otomatis

```
[ git push ke GitHub ]
         │
         ▼
[ GitHub Webhook ──► Ngrok Tunnel :8080 ──► Jenkins :8080 ]
         │
         ▼
   Stage: Checkout
         │  checkout scm (clone source code terbaru)
         ▼
   Stage: Test
         │  docker build --target test → pytest -v
         │  ✗ GAGAL → pipeline berhenti (fail-fast)
         ▼
   Stage: Build Image
         │  docker build -t haidarmirza/antrisehat:$BUILD_NUMBER
         ▼
   Stage: Push Image
         │  docker login → push ke Docker Hub
         ▼
   Stage: Deploy
         │  copy .env → docker compose pull app scheduler → docker compose up -d
         ▼
   Stage: Smoke Test
         │  tunggu 15 detik → cek http://localhost:8000/health → HTTP 200?
         ▼
   [SUCCESS] Pipeline selesai!
```

### Langkah Setup Jenkins + Ngrok

#### Prasyarat CI/CD:
- Container `jenkins-docker` sudah ada (image `jenkins/jenkins:lts`).
- Volume Docker `jenkins_home` sudah ada: `docker volume create jenkins_home`.
- Ngrok sudah terkonfigurasi dengan authtoken: `ngrok config add-authtoken <TOKEN>`.

#### 1. Jalankan Jenkins di Port 8080

```bash
# Linux — jalankan otomatis dengan skrip bawaan:
./start_ci_tunnel.sh

# ATAU jalankan manual step-by-step:
docker start jenkins-docker          # nyalakan container Jenkins
docker compose --profile ci up -d    # atau via Docker Compose (profile ci)
```

Verifikasi Jenkins aktif: **[http://localhost:8080](http://localhost:8080)**

#### 2. Buka Tunnel Ngrok ke Port 8080

```bash
# Linux / macOS
ngrok http 8080

# Windows (menggunakan ngrok.exe di repo)
.\ngrok.exe http 8080
```

Salin **Forwarding URL** HTTPS yang muncul, contoh:
```
Forwarding   https://abcd1234.ngrok-free.app → http://localhost:8080
```

#### 3. Daftarkan Webhook di GitHub

1. Buka repository GitHub → **Settings** → **Webhooks** → **Add webhook**
2. Isi form:
   - **Payload URL**: `https://abcd1234.ngrok-free.app/github-webhook/`
   - **Content type**: `application/json`
   - **Which events**: `Just the push event`
3. Klik **Add webhook** ✅

Sekarang setiap `git push` akan memicu build pipeline Jenkins secara otomatis!

#### 4. Konfigurasi Credentials di Jenkins

Masuk ke Jenkins → **Manage Jenkins** → **Credentials**, tambahkan:

| ID | Tipe | Isi |
| :--- | :--- | :--- |
| `dockerhub-credentials` | Username & Password | Akun Docker Hub |
| `antrisehat-env` | Secret File | File `.env` untuk deployment |

---

## 🗄️ Skema Database

```
doctors
├── id          INTEGER PK
├── nama        VARCHAR(100)
└── poli        VARCHAR(50)
         │
         │ One-to-Many
         ▼
schedules
├── id          INTEGER PK
├── doctor_id   INTEGER FK → doctors.id
├── hari        VARCHAR(20)   -- 'Senin - Jumat', dst.
├── jam_mulai   TIME
├── jam_selesai TIME
└── kuota_maks  INTEGER       -- default: 30
         │
         │ One-to-Many
         ▼
queues
├── id          INTEGER PK
├── poli        VARCHAR(50)
├── schedule_id INTEGER FK → schedules.id (nullable)
├── nama_pasien VARCHAR(100)
├── nomor_urut  INTEGER
├── tanggal     DATE          -- default: CURRENT_DATE
└── status      VARCHAR(20)   -- 'waiting' | 'called' | 'expired'

appointments
├── id          INTEGER PK
├── poli        VARCHAR(50)
└── tanggal     DATE          -- default: CURRENT_DATE
```

---

## ❓ Pemecahan Masalah (Troubleshooting)

### Container `app` langsung berhenti (`Exited (1)`)

Periksa log untuk detail error:
```bash
docker compose logs app
```

Penyebab umum:
- **Database belum siap**: Tunggu hingga `antrisehat-db` berstatus `healthy`.
- **Konfigurasi `.env` salah**: Pastikan `DB_HOST=db` dan password sesuai.
- **Image belum ada**: Pastikan `DOCKERHUB_USER` di `.env` sudah benar, atau jalankan `docker build -t haidarmirza/antrisehat:latest .` terlebih dahulu.

### Port 8000 sudah dipakai proses lain

```bash
# Cek proses yang menggunakan port 8000
ss -tulpn | grep 8000

# Hentikan proses tersebut atau ganti port di compose.yaml:
# ports:
#   - "8001:8000"   ← host port diubah ke 8001
```

### Port 8080 (Jenkins) sudah dipakai

```bash
ss -tulpn | grep 8080
# Jika ada proses lain, hentikan atau ganti port Jenkins di compose.yaml
```

### Database tidak bisa diakses

```bash
# Cek log database
docker compose logs db

# Coba koneksi manual ke database
docker exec -it antrisehat-db psql -U postgres -d antrisehat_db -c "\dt"
```

---

---

---

## ☁️ Tugas Besar 2 — Infrastruktur Azure (K05)

Dokumentasi persiapan langganan, pembagian peran, dan kesiapan infrastruktur Microsoft Azure untuk **Tugas Besar 2 Komputasi Awan** (Kelas IS-07-01 — Kelompok 3 / K05).

### 📋 Pembagian Peran & Tanggung Jawab

| Nama | NIM | Peran | Lingkup Utama |
| :--- | :--- | :--- | :--- |
| **Veny Etika Dzakiyyah** | `102062400108` | **Cloud Lead** | Langganan *Azure for Students*, Resource Group, IAM, Budget Alert, & dokumentasi kesiapan |
| **Nanda Pratama Sugiarto** | `102062400019` | **PaaS Engineer** | App Service Plan F1, Web App, GitHub Actions, PostgreSQL Flexible Server B1ms, migrasi & seeder |
| **Muhammad Haidar Mirza** | `102062400151` | **IaaS Engineer** | VM Ubuntu, SSH, NSG, & deployment Docker Compose dari Docker Hub |
| **Kurnia Ragil Wulansari** | `102062400047` | **Challenge & Tech Writer** | Tantangan Azure, perbandingan IaaS vs PaaS, estimasi biaya, diagram arsitektur, & laporan PDF |

### ✅ Status Kesiapan Azure

* **Langganan:** *Azure for Students* — pemilik **Veny Etika Dzakiyyah** (`102062400108`), sisa kredit **`$79`**, aktif **`289 hari`** hingga **`21/09/2027`**
* **Resource Group:** `rg-k05-antrisehat` di region **`Indonesia Central`** dengan tag `kelompok=K05` dan `matakuliah=komputasi-awan`
* **Akses Tim (IAM):** Nanda, Haidar, dan Wulan di-*assign* sebagai **`Contributor`** (diaktifkan lewat **PIM** saat mulai mengerjakan)
* **Budget Alert:** `budget-k05-antrisehat` sebesar **`$10/bulan`** (*Monthly*, *Actual* alert di **`50%`** dan **`90%`**)
* **Rencana VM (IaaS):** `Standard_B1s` / `Standard_B2ats_v2` (Ubuntu)
