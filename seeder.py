from datetime import time
from database import SessionLocal, engine
import models

# Pastikan tabel sudah terbuat (migrasi)
models.Base.metadata.create_all(bind=engine)

def seed_data():
    db = SessionLocal()
    try:
        if db.query(models.Doctor).first():
            print("Data seeder sudah ada, melewati proses seeding.")
            return

        dokter_umum = models.Doctor(nama="dr. Andi Pratama", poli="Poli Umum")
        dokter_gigi = models.Doctor(nama="dr. Sinta Maharani", poli="Poli Gigi")
        db.add_all([dokter_umum, dokter_gigi])
        db.commit()
        db.refresh(dokter_umum)
        db.refresh(dokter_gigi)

        jadwal_1 = models.Schedule(
            doctor_id=dokter_umum.id,
            hari="Senin",
            jam_mulai=time(8, 0),
            jam_selesai=time(12, 0),
            kuota_maks=30
        )
        jadwal_2 = models.Schedule(
            doctor_id=dokter_gigi.id,
            hari="Senin",
            jam_mulai=time(13, 0),
            jam_selesai=time(16, 0),
            kuota_maks=30
        )
        db.add_all([jadwal_1, jadwal_2])
        db.commit()
        print("Seeder data dokter dan jadwal berhasil dijalankan.")
    finally:
        db.close()

if __name__ == "__main__":
    seed_data()