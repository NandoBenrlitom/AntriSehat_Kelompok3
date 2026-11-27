import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from database import Base, get_db
from main import app

# Menggunakan SQLite in-memory agar pengujian terisolasi dan tidak bergantung pada container DB
SQLALCHEMY_DATABASE_URL = "sqlite:///:memory:"

test_engine = create_engine(
    SQLALCHEMY_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)

@pytest.fixture(autouse=True)
def setup_test_db():
    Base.metadata.create_all(bind=test_engine)
    yield
    Base.metadata.drop_all(bind=test_engine)

def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()

app.dependency_overrides[get_db] = override_get_db

client = TestClient(app)

def test_health_check():
    response = client.get("/health")
    assert response.status_code == 500  # Sengaja disalahkan untuk Skenario Gagal
    assert response.json() == {"status": "OK"}

def test_appointment_quota_limit():
    # Menembak endpoint 30 kali untuk mengisi kuota
    for _ in range(30):
        res = client.post("/appointments?poli=Gigi")
        assert res.status_code == 200

    # Request ke-31 harus ditolak (HTTP 400)
    response = client.post("/appointments?poli=Gigi")
    assert response.status_code == 400
    assert "Kuota dokter penuh" in response.json()["detail"]

def test_get_queue_number():
    res1 = client.post("/queues?poli=Umum")
    assert res1.status_code == 200
    assert res1.json()["nomor_antrean"] == 1

    res2 = client.post("/queues?poli=Umum")
    assert res2.status_code == 200
    assert res2.json()["nomor_antrean"] == 2

def test_webui_root_serves_indonesian_page():
    response = client.get("/")
    assert response.status_code == 200
    assert 'lang="id"' in response.text
    assert "AntriSehat" in response.text

def test_login_roles_and_validation():
    res_pasien = client.post(
        "/api/login",
        json={"username": "pasien", "password": "sehat123", "role": "pasien"},
    )
    assert res_pasien.status_code == 200
    assert res_pasien.json()["role"] == "pasien"

    res_petugas = client.post(
        "/api/login",
        json={"username": "admin", "password": "admin123", "role": "petugas"},
    )
    assert res_petugas.status_code == 200
    assert res_petugas.json()["role"] == "petugas"

    res_invalid = client.post(
        "/api/login",
        json={"username": "admin", "password": "salah", "role": "petugas"},
    )
    assert res_invalid.status_code == 401

def test_dashboard_doctors_and_queue_status():
    docs = client.get("/api/doctors")
    assert docs.status_code == 200
    assert len(docs.json()["doctors"]) >= 4

    q_create = client.post("/queues?poli=Anak&nama_pasien=Siti")
    assert q_create.status_code == 200
    assert q_create.json()["nama_pasien"] == "Siti"

    q_list = client.get("/api/queues?poli=Anak")
    assert q_list.status_code == 200
    items = q_list.json()["queues"]
    assert len(items) == 1
    assert items[0]["status"] == "waiting"

    q_update = client.patch(f"/api/queues/{items[0]['id']}/status", json={"status": "called"})
    assert q_update.status_code == 200
    assert q_update.json()["status"] == "called"

    dash = client.get("/api/dashboard")
    assert dash.status_code == 200
    assert dash.json()["total_antrean_hari_ini"] >= 1

def test_appointment_creates_queue_and_removes_redundancy():
    res = client.post("/appointments?poli=Anak&nama_pasien=Rina")
    assert res.status_code == 200
    payload = res.json()
    assert payload["urutan"] == 1
    assert payload["nomor_antrean"] == 1
    assert payload["nama_pasien"] == "Rina"

    queues = client.get("/api/queues?poli=Anak").json()["queues"]
    assert len(queues) == 1
    assert queues[0]["nama_pasien"] == "Rina"