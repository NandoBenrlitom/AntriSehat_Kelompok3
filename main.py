from pathlib import Path
from typing import Optional
from datetime import date, time as dt_time

from fastapi import FastAPI, Depends, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy import Date, bindparam, text

from database import engine, Base, get_db, SessionLocal
import models

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"
STATIC_DIR.mkdir(exist_ok=True)

DEFAULT_POLIS = ["Umum", "Gigi", "Anak", "Penyakit Dalam"]
MAX_QUOTA_PER_POLI = 30


def sql_wib(statement: str, tanggal: date):
    """Gunakan parameter tanggal bertipe Date untuk PostgreSQL dan SQLite."""
    return text(statement).bindparams(
        bindparam("tanggal_wib", value=tanggal, type_=Date)
    )

# Membuat tabel secara otomatis jika belum ada (abaikan jika DB belum siap/mode testing)
try:
    models.Base.metadata.create_all(bind=engine)
    if engine.dialect.name == "postgresql":
        with engine.begin() as conn:
            conn.execute(text("ALTER TABLE queues ADD COLUMN IF NOT EXISTS nama_pasien VARCHAR(100) DEFAULT 'Pasien'"))
            conn.execute(text("ALTER TABLE queues ADD COLUMN IF NOT EXISTS schedule_id INTEGER"))
except Exception:
    pass


def seed_initial_doctors(db: Session) -> None:
    """Mengisi data awal dokter dan jadwal praktik jika tabel masih kosong."""
    count = db.query(models.Doctor).count()
    if count > 0:
        return

    sample_data = [
        {
            "nama": "dr. Andi Pratama, Sp.PD",
            "poli": "Penyakit Dalam",
            "hari": "Senin - Jumat",
            "jam_mulai": dt_time(8, 0),
            "jam_selesai": dt_time(14, 0),
        },
        {
            "nama": "drg. Sinta Maharani",
            "poli": "Gigi",
            "hari": "Senin - Sabtu",
            "jam_mulai": dt_time(9, 0),
            "jam_selesai": dt_time(15, 0),
        },
        {
            "nama": "dr. Budi Santoso",
            "poli": "Umum",
            "hari": "Setiap Hari",
            "jam_mulai": dt_time(7, 30),
            "jam_selesai": dt_time(20, 0),
        },
        {
            "nama": "dr. Nadia Putri, Sp.A",
            "poli": "Anak",
            "hari": "Selasa - Sabtu",
            "jam_mulai": dt_time(8, 30),
            "jam_selesai": dt_time(13, 30),
        },
    ]

    for item in sample_data:
        doc = models.Doctor(nama=item["nama"], poli=item["poli"])
        db.add(doc)
        db.flush()
        sched = models.Schedule(
            doctor_id=doc.id,
            hari=item["hari"],
            jam_mulai=item["jam_mulai"],
            jam_selesai=item["jam_selesai"],
            kuota_maks=MAX_QUOTA_PER_POLI,
        )
        db.add(sched)
    db.commit()


try:
    with SessionLocal() as seed_db:
        seed_initial_doctors(seed_db)
except Exception:
    pass


app = FastAPI(title="AntriSehat API K05")
app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


class LoginRequest(BaseModel):
    username: str
    password: str
    role: str = "pasien"


class QueueStatusUpdate(BaseModel):
    status: str


@app.get("/", include_in_schema=False)
def serve_webui():
    return FileResponse(str(STATIC_DIR / "index.html"))


# 1. Endpoint Wajib K05: Health Check
@app.get("/health")
def health_check():
    return {"status": "OK"}


# 2. Endpoint: Buat Janji Temu (Validasi Kuota Maksimal 30 + Terbitkan Nomor Antrean)
@app.post("/appointments")
def create_appointment(poli: str, nama_pasien: str = "Pasien", db: Session = Depends(get_db)):
    tanggal_hari_ini = models.tanggal_wib()
    clean_poli = poli.strip()
    clean_name = nama_pasien.strip() or "Pasien"
    if not clean_poli:
        raise HTTPException(status_code=400, detail="Nama poli wajib diisi.")

    query = sql_wib("SELECT COUNT(*) FROM appointments WHERE poli = :poli AND tanggal = :tanggal_wib", tanggal_hari_ini)
    result = db.execute(query, {"poli": clean_poli}).scalar() or 0

    if result >= MAX_QUOTA_PER_POLI:
        raise HTTPException(status_code=400, detail="Kuota dokter penuh (Maksimal 30 pasien/sesi).")

    db.execute(sql_wib("INSERT INTO appointments (poli, tanggal) VALUES (:poli, :tanggal_wib)", tanggal_hari_ini), {"poli": clean_poli})

    last_queue = (
        db.execute(
            sql_wib("SELECT COALESCE(MAX(nomor_urut), 0) FROM queues WHERE poli = :poli AND tanggal = :tanggal_wib", tanggal_hari_ini),
            {"poli": clean_poli},
        ).scalar()
        or 0
    )
    new_queue = last_queue + 1
    db.execute(
        sql_wib(
            "INSERT INTO queues (poli, nama_pasien, nomor_urut, tanggal, status) "
            "VALUES (:poli, :nama_pasien, :nomor_urut, :tanggal_wib, 'waiting')",
            tanggal_hari_ini,
        ),
        {"poli": clean_poli, "nama_pasien": clean_name, "nomor_urut": new_queue},
    )
    db.commit()

    return {
        "message": "Janji temu berhasil dibuat",
        "poli": clean_poli,
        "nama_pasien": clean_name,
        "urutan": result + 1,
        "nomor_antrean": new_queue,
        "sisa_kuota": MAX_QUOTA_PER_POLI - (result + 1),
    }


# 3. Endpoint: Ambil Nomor Antrean Berurutan
@app.post("/queues")
def get_queue_number(poli: str, nama_pasien: str = "Pasien", db: Session = Depends(get_db)):
    tanggal_hari_ini = models.tanggal_wib()
    clean_poli = poli.strip()
    clean_name = nama_pasien.strip() or "Pasien"
    if not clean_poli:
        raise HTTPException(status_code=400, detail="Nama poli wajib diisi.")

    query = sql_wib("SELECT COALESCE(MAX(nomor_urut), 0) FROM queues WHERE poli = :poli AND tanggal = :tanggal_wib", tanggal_hari_ini)
    last_queue = db.execute(query, {"poli": clean_poli}).scalar() or 0

    new_queue = last_queue + 1
    insert_query = sql_wib(
        "INSERT INTO queues (poli, nama_pasien, nomor_urut, tanggal, status) "
        "VALUES (:poli, :nama_pasien, :nomor_urut, :tanggal_wib, 'waiting')",
        tanggal_hari_ini,
    )
    db.execute(insert_query, {"poli": clean_poli, "nama_pasien": clean_name, "nomor_urut": new_queue})
    db.commit()

    return {
        "poli": clean_poli,
        "nama_pasien": clean_name,
        "nomor_antrean": new_queue,
        "status": "waiting",
    }


# 4. Endpoint WebUI: Autentikasi Masuk Portal AntriSehat
@app.post("/api/login")
def login_webui(payload: LoginRequest):
    username = payload.username.strip()
    password = payload.password.strip()
    role = payload.role.strip().lower()

    if not username or not password:
        raise HTTPException(status_code=400, detail="Nama pengguna dan kata sandi wajib diisi.")

    if role == "petugas":
        if username.lower() == "admin" and password == "admin123":
            return {
                "authenticated": True,
                "username": "admin",
                "display_name": "Petugas Klinik",
                "role": "petugas",
                "message": "Berhasil masuk sebagai Petugas Klinik.",
            }
        raise HTTPException(status_code=401, detail="Kredensial petugas tidak valid (gunakan admin / admin123).")

    if username.lower() == "admin":
        raise HTTPException(status_code=401, detail="Akun admin hanya dapat masuk melalui peran Petugas.")

    if len(password) < 4:
        raise HTTPException(status_code=400, detail="Kata sandi minimal 4 karakter.")

    # Demo akun pasien atau masuk cepat pasien dengan nama sendiri
    if username.lower() == "pasien" and password != "sehat123":
        raise HTTPException(status_code=401, detail="Kata sandi akun demo pasien salah (gunakan sehat123).")

    display_name = "Budi Santoso" if username.lower() == "pasien" else username
    return {
        "authenticated": True,
        "username": username,
        "display_name": display_name,
        "role": "pasien",
        "message": f"Selamat datang, {display_name}!",
    }


# 5. Endpoint WebUI: Ringkasan Dashboard & Kuota Per Poli
@app.get("/api/dashboard")
def get_dashboard(db: Session = Depends(get_db)):
    tanggal_hari_ini = models.tanggal_wib()
    seed_initial_doctors(db)

    appt_rows = db.execute(
        sql_wib("SELECT poli, COUNT(*) AS cnt FROM appointments WHERE tanggal = :tanggal_wib GROUP BY poli", tanggal_hari_ini)
    ).fetchall()
    appt_map = {row[0]: int(row[1]) for row in appt_rows if row[0]}

    queue_rows = db.execute(
        sql_wib(
            "SELECT poli, COALESCE(MAX(nomor_urut), 0) AS max_no, "
            "SUM(CASE WHEN status = 'waiting' THEN 1 ELSE 0 END) AS waiting_cnt "
            "FROM queues WHERE tanggal = :tanggal_wib GROUP BY poli",
            tanggal_hari_ini,
        )
    ).fetchall()
    queue_map = {row[0]: {"max_no": int(row[1] or 0), "waiting": int(row[2] or 0)} for row in queue_rows if row[0]}

    all_polis = list(dict.fromkeys(DEFAULT_POLIS + list(appt_map.keys()) + list(queue_map.keys())))
    polis_summary = []
    total_janji = 0
    total_antrean = 0
    total_menunggu = 0

    for p in all_polis:
        janji_cnt = appt_map.get(p, 0)
        q_info = queue_map.get(p, {"max_no": 0, "waiting": 0})
        total_janji += janji_cnt
        total_antrean += q_info["max_no"]
        total_menunggu += q_info["waiting"]
        polis_summary.append(
            {
                "poli": p,
                "janji_hari_ini": janji_cnt,
                "sisa_kuota": max(0, MAX_QUOTA_PER_POLI - janji_cnt),
                "antrean_terakhir": q_info["max_no"],
                "antrean_menunggu": q_info["waiting"],
            }
        )

    doctor_count = db.query(models.Doctor).count()
    return {
        "total_janji_hari_ini": total_janji,
        "total_antrean_hari_ini": total_antrean,
        "antrean_menunggu": total_menunggu,
        "total_dokter": doctor_count,
        "kuota_maks_per_poli": MAX_QUOTA_PER_POLI,
        "polis": polis_summary,
    }


# 6. Endpoint WebUI: Daftar Dokter & Jadwal Praktik
@app.get("/api/doctors")
def list_doctors(db: Session = Depends(get_db)):
    seed_initial_doctors(db)
    doctors = db.query(models.Doctor).all()
    result = []
    for doc in doctors:
        schedules_data = [
            {
                "id": s.id,
                "hari": s.hari,
                "jam_mulai": s.jam_mulai.strftime("%H:%M") if s.jam_mulai else "-",
                "jam_selesai": s.jam_selesai.strftime("%H:%M") if s.jam_selesai else "-",
                "kuota_maks": s.kuota_maks,
            }
            for s in doc.schedules
        ]
        result.append(
            {
                "id": doc.id,
                "nama": doc.nama,
                "poli": doc.poli,
                "schedules": schedules_data,
            }
        )
    return {"doctors": result}


# 7. Endpoint WebUI: Daftar Antrean Hari Ini
@app.get("/api/queues")
def list_queues(poli: Optional[str] = None, db: Session = Depends(get_db)):
    tanggal_hari_ini = models.tanggal_wib()
    if poli and poli.strip():
        rows = db.execute(
            sql_wib(
                "SELECT id, COALESCE(nama_pasien, 'Pasien'), poli, nomor_urut, tanggal, status "
                "FROM queues WHERE tanggal = :tanggal_wib AND poli = :poli "
                "ORDER BY id DESC LIMIT 50",
                tanggal_hari_ini,
            ),
            {"poli": poli.strip()},
        ).fetchall()
    else:
        rows = db.execute(
            sql_wib(
                "SELECT id, COALESCE(nama_pasien, 'Pasien'), poli, nomor_urut, tanggal, status "
                "FROM queues WHERE tanggal = :tanggal_wib "
                "ORDER BY id DESC LIMIT 50",
                tanggal_hari_ini,
            )
        ).fetchall()

    items = [
        {
            "id": r[0],
            "nama_pasien": r[1],
            "poli": r[2] or "Umum",
            "nomor_urut": r[3],
            "tanggal": str(r[4]),
            "status": r[5] or "waiting",
        }
        for r in rows
    ]
    return {"queues": items}


# 8. Endpoint WebUI: Perbarui Status Antrean (waiting / called / expired)
@app.patch("/api/queues/{queue_id}/status")
def update_queue_status(queue_id: int, payload: QueueStatusUpdate, db: Session = Depends(get_db)):
    allowed = {"waiting", "called", "expired"}
    new_status = payload.status.strip().lower()
    if new_status not in allowed:
        raise HTTPException(status_code=400, detail="Status tidak valid. Pilih waiting, called, atau expired.")

    res = db.execute(
        text("UPDATE queues SET status = :status WHERE id = :id"),
        {"status": new_status, "id": queue_id},
    )
    db.commit()
    if res.rowcount == 0:
        raise HTTPException(status_code=404, detail="Data antrean tidak ditemukan.")
    return {"id": queue_id, "status": new_status, "message": "Status antrean diperbarui."}


# 9. Endpoint WebUI: Jalankan Reset Antrean Kadaluwarsa (Timezone WIB)
@app.post("/api/scheduler/run")
def trigger_scheduler_cleanup(db: Session = Depends(get_db)):
    tanggal_hari_ini = models.tanggal_wib()
    res = db.execute(
        sql_wib("""
            UPDATE queues
            SET status = 'expired'
            WHERE tanggal < :tanggal_wib
            AND status = 'waiting'
        """, tanggal_hari_ini)
    )
    db.commit()

    return {
        "message": "Pembersihan antrean kadaluwarsa selesai dijalankan.",
        "updated_rows": res.rowcount,
    }