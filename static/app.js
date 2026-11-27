const SESSION_KEY = "antrisehat_session_v1";

const state = {
  user: null,
  dashboard: null,
  doctors: [],
  selectedDoctorIndex: 0,
  queues: [],
};

// =========================================================
// Elemen DOM
// =========================================================
const loginView = document.getElementById("login-view");
const appView = document.getElementById("app-view");

const loginForm = document.getElementById("login-form");
const loginUsername = document.getElementById("login-username");
const loginPassword = document.getElementById("login-password");
const togglePasswordBtn = document.getElementById("toggle-password");
const loginFeedback = document.getElementById("login-feedback");
const loginSubmitBtn = document.getElementById("login-submit-btn");
const demoPasienBtn = document.getElementById("demo-pasien-btn");
const demoPetugasBtn = document.getElementById("demo-petugas-btn");

const siteHeader = document.getElementById("site-header");
const siteMenu = document.getElementById("site-menu");
const navUserName = document.getElementById("nav-user-name");
const navUserRole = document.getElementById("nav-user-role");
const logoutBtn = document.getElementById("logout-btn");

const statAppointments = document.getElementById("stat-appointments");
const statQueues = document.getElementById("stat-queues");
const statQuota = document.getElementById("stat-quota");
const healthStatusText = document.getElementById("health-status-text");

const doctorTabs = document.getElementById("doctor-tabs");
const doctorNameHeading = document.getElementById("doctor-name-heading");
const doctorDesc = document.getElementById("doctor-desc");
const doctorScheduleChip = document.getElementById("doctor-schedule-chip");
const doctorQuotaChip = document.getElementById("doctor-quota-chip");
const doctorBookBtn = document.getElementById("doctor-book-btn");
const svgPoliLabel = document.getElementById("svg-poli-label");

const bookingForm = document.getElementById("booking-form");
const bookingFeedback = document.getElementById("booking-feedback");
const bookingSubmitBtn = document.getElementById("booking-submit-btn");
const patientNameInput = document.getElementById("patient-name");
const poliSelect = document.getElementById("poli-select");
const visitDateInput = document.getElementById("visit-date");
const selectedPoliQuotaText = document.getElementById("selected-poli-quota-text");
const selectedPoliQueueText = document.getElementById("selected-poli-queue-text");
const quotaBarFill = document.getElementById("quota-bar-fill");

const poliCardsGrid = document.getElementById("poli-cards-grid");
const queueTableBody = document.getElementById("queue-table-body");
const filterPoliSelect = document.getElementById("filter-poli");
const refreshDataBtn = document.getElementById("refresh-data-btn");
const runSchedulerBtn = document.getElementById("run-scheduler-btn");
const thPetugasAksi = document.getElementById("th-petugas-aksi");

const ticketDialog = document.getElementById("ticket-dialog");
const ticketSubtitle = document.getElementById("ticket-subtitle");
const ticketNumberLabel = document.getElementById("ticket-number-label");
const ticketNumberValue = document.getElementById("ticket-number-value");
const ticketPatientName = document.getElementById("ticket-patient-name");
const ticketPoli = document.getElementById("ticket-poli");
const ticketDate = document.getElementById("ticket-date");
const ticketStatus = document.getElementById("ticket-status");

// =========================================================
// Utilitas UI & Format
// =========================================================
function formatIndonesianDateToday() {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());
}

function showFeedback(el, message, type) {
  el.textContent = message;
  el.className = `form-feedback ${type}`;
  el.hidden = false;
}

function hideFeedback(el) {
  el.hidden = true;
  el.textContent = "";
}

function setFieldInvalid(input, isInvalid) {
  if (isInvalid) {
    input.setAttribute("aria-invalid", "true");
  } else {
    input.removeAttribute("aria-invalid");
  }
}

function escapeHtml(value) {
  const div = document.createElement("div");
  div.textContent = String(value ?? "");
  return div.innerHTML;
}

function statusBadgeHtml(status) {
  if (status === "called") {
    return `<span class="badge badge-called">Dipanggil</span>`;
  }
  if (status === "expired") {
    return `<span class="badge badge-expired">Kedaluwarsa</span>`;
  }
  return `<span class="badge badge-wait">Menunggu</span>`;
}

// =========================================================
// Navbar Responsif (sesuai panduan navbar modern-web-guidance)
// =========================================================
function setupResponsiveNavbar() {
  if (!siteHeader || !siteMenu) return;
  const inner = siteHeader.querySelector(".header-inner");

  const measureLayout = () => {
    const wasPopoverOpen = siteMenu.matches(":popover-open");
    siteHeader.classList.add("is-measuring");
    siteHeader.classList.add("is-wide");
    siteMenu.removeAttribute("popover");

    const fits = inner.scrollWidth <= inner.clientWidth;
    if (!fits) {
      siteHeader.classList.remove("is-wide");
      siteMenu.setAttribute("popover", "auto");
      if (wasPopoverOpen && typeof siteMenu.showPopover === "function") {
        try {
          siteMenu.showPopover();
        } catch {
          // Abaikan jika elemen tersembunyi
        }
      }
    }

    requestAnimationFrame(() => {
      siteHeader.classList.remove("is-measuring");
    });
  };

  if (typeof ResizeObserver !== "undefined") {
    const observer = new ResizeObserver(measureLayout);
    observer.observe(siteHeader);
    observer.observe(siteMenu);
  } else {
    window.addEventListener("resize", measureLayout);
  }
  measureLayout();

  // Perbarui indikator aria-current saat tautan navigasi diklik
  siteMenu.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      siteMenu.querySelectorAll("a").forEach((a) => a.removeAttribute("aria-current"));
      link.setAttribute("aria-current", "page");
      if (!siteHeader.classList.contains("is-wide") && typeof siteMenu.hidePopover === "function") {
        try {
          siteMenu.hidePopover();
        } catch {
          // Abaikan
        }
      }
    });
  });
}

// =========================================================
// Dialog Fallback untuk browser tanpa closedby="any"
// =========================================================
function setupDialogLightDismiss() {
  if (!ticketDialog || "closedBy" in HTMLDialogElement.prototype) return;

  const isOutside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  let pressedOutside = false;
  ticketDialog.addEventListener("pointerdown", (e) => {
    pressedOutside = isOutside(e, ticketDialog);
  });
  ticketDialog.addEventListener("pointerup", (e) => {
    if (pressedOutside && isOutside(e, ticketDialog)) {
      ticketDialog.close();
    }
  });
}

// =========================================================
// Autentikasi & Transisi View Login <-> WebUI Utama
// =========================================================
function switchToAppView(user) {
  state.user = user;
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(user));

  loginView.hidden = true;
  appView.hidden = false;

  navUserName.textContent = user.display_name;
  navUserRole.textContent = user.role === "petugas" ? "Petugas" : "Pasien";
  patientNameInput.value = user.role === "petugas" ? "Pasien Umum" : user.display_name;
  visitDateInput.value = formatIndonesianDateToday();

  const isPetugas = user.role === "petugas";
  runSchedulerBtn.hidden = !isPetugas;
  thPetugasAksi.hidden = !isPetugas;

  loadAllAppData();
}

function switchToLoginView() {
  state.user = null;
  sessionStorage.removeItem(SESSION_KEY);
  appView.hidden = true;
  loginView.hidden = false;
  hideFeedback(loginFeedback);
  loginForm.reset();
  loginUsername.focus();
}

async function performLogin(username, password, role) {
  hideFeedback(loginFeedback);
  loginSubmitBtn.disabled = true;
  loginSubmitBtn.textContent = "Memproses...";

  try {
    const res = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password, role }),
    });
    const data = await res.json();
    if (!res.ok) {
      showFeedback(loginFeedback, data.detail || "Gagal masuk ke portal.", "error");
      return;
    }
    switchToAppView(data);
  } catch {
    showFeedback(loginFeedback, "Tidak dapat terhubung ke server AntriSehat.", "error");
  } finally {
    loginSubmitBtn.disabled = false;
    loginSubmitBtn.textContent = "Masuk ke AntriSehat";
  }
}

function setupLoginInteractions() {
  // Toggle tampilkan/sembunyikan kata sandi
  togglePasswordBtn.addEventListener("click", () => {
    const isHidden = loginPassword.type === "password";
    loginPassword.type = isHidden ? "text" : "password";
    togglePasswordBtn.setAttribute("aria-pressed", String(isHidden));
    togglePasswordBtn.setAttribute("aria-label", isHidden ? "Sembunyikan kata sandi" : "Tampilkan kata sandi");
  });

  // Validasi blur & clear pada input (sesuai panduan forms)
  [loginUsername, loginPassword].forEach((input) => {
    input.addEventListener("input", () => {
      setFieldInvalid(input, false);
      hideFeedback(loginFeedback);
    });
    input.addEventListener("blur", () => {
      if (input.value && !input.checkValidity()) {
        setFieldInvalid(input, true);
      }
    });
  });

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const role = loginForm.querySelector('input[name="role"]:checked')?.value || "pasien";
    const username = loginUsername.value.trim();
    const password = loginPassword.value;

    if (!username) {
      setFieldInvalid(loginUsername, true);
      showFeedback(loginFeedback, "Nama pengguna wajib diisi.", "error");
      loginUsername.focus();
      return;
    }
    if (password.length < 4) {
      setFieldInvalid(loginPassword, true);
      showFeedback(loginFeedback, "Kata sandi minimal 4 karakter.", "error");
      loginPassword.focus();
      return;
    }
    await performLogin(username, password, role);
  });

  demoPasienBtn.addEventListener("click", () => {
    document.getElementById("role-pasien").checked = true;
    loginUsername.value = "pasien";
    loginPassword.value = "sehat123";
    performLogin("pasien", "sehat123", "pasien");
  });

  demoPetugasBtn.addEventListener("click", () => {
    document.getElementById("role-petugas").checked = true;
    loginUsername.value = "admin";
    loginPassword.value = "admin123";
    performLogin("admin", "admin123", "petugas");
  });

  logoutBtn.addEventListener("click", switchToLoginView);
}

// =========================================================
// Memuat & Merender Data Backend
// =========================================================
async function loadAllAppData() {
  await Promise.all([fetchHealth(), fetchDashboard(), fetchDoctors(), fetchQueues()]);
}

async function fetchHealth() {
  try {
    const res = await fetch("/health");
    if (res.ok) {
      healthStatusText.textContent = "Server API Aktif (OK) • PostgreSQL Siap";
    }
  } catch {
    healthStatusText.textContent = "Memeriksa koneksi server...";
  }
}

async function fetchDashboard() {
  try {
    const res = await fetch("/api/dashboard");
    if (!res.ok) return;
    const data = await res.json();
    state.dashboard = data;

    statAppointments.textContent = `${data.total_janji_hari_ini}+`;
    statQueues.textContent = `${data.total_antrean_hari_ini}+`;
    statQuota.textContent = String(data.kuota_maks_per_poli);

    renderPoliCards(data.polis || []);
    updateSelectedPoliQuotaBanner();
  } catch {
    // Abaikan error sementara
  }
}

async function fetchDoctors() {
  try {
    const res = await fetch("/api/doctors");
    if (!res.ok) return;
    const data = await res.json();
    state.doctors = data.doctors || [];
    renderDoctorSpotlight();
  } catch {
    // Abaikan error sementara
  }
}

async function fetchQueues() {
  const poliFilter = filterPoliSelect.value;
  const url = poliFilter ? `/api/queues?poli=${encodeURIComponent(poliFilter)}` : "/api/queues";
  try {
    const res = await fetch(url);
    if (!res.ok) return;
    const data = await res.json();
    state.queues = data.queues || [];
    renderQueueTable();
  } catch {
    queueTableBody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--danger-600);">Gagal memuat daftar antrean.</td></tr>`;
  }
}

function renderDoctorSpotlight() {
  if (!state.doctors.length) return;
  if (state.selectedDoctorIndex >= state.doctors.length) {
    state.selectedDoctorIndex = 0;
  }

  doctorTabs.innerHTML = "";
  state.doctors.forEach((doc, index) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `pill-btn${index === state.selectedDoctorIndex ? " active" : ""}`;
    btn.setAttribute("aria-pressed", String(index === state.selectedDoctorIndex));
    btn.textContent = `Poli ${doc.poli}`;
    btn.addEventListener("click", () => {
      state.selectedDoctorIndex = index;
      renderDoctorSpotlight();
    });
    doctorTabs.appendChild(btn);
  });

  const activeDoc = state.doctors[state.selectedDoctorIndex];
  const sched = activeDoc.schedules?.[0];
  doctorNameHeading.innerHTML = `<span class="highlight">${escapeHtml(activeDoc.nama)}</span> — Poli ${escapeHtml(activeDoc.poli)}`;
  doctorDesc.textContent = `Jadwal pelayanan medis Poli ${activeDoc.poli} yang terintegrasi dengan validasi kuota harian otomatis pada portal AntriSehat.`;
  doctorScheduleChip.textContent = sched
    ? `Jadwal: ${sched.hari} (${sched.jam_mulai} - ${sched.jam_selesai})`
    : "Jadwal: Setiap Hari";
  doctorQuotaChip.textContent = `Kuota Maks: ${sched ? sched.kuota_maks : 30} Pasien/Sesi`;
  svgPoliLabel.textContent = `POLI ${activeDoc.poli.toUpperCase()}`;
}

function renderPoliCards(polis) {
  poliCardsGrid.innerHTML = "";
  polis.forEach((item) => {
    const isFull = item.sisa_kuota <= 0;
    const card = document.createElement("article");
    card.className = "poli-card";
    card.innerHTML = `
      <div class="poli-card-banner">
        <strong style="color:var(--teal-700);font-size:0.9rem;">Poli ${escapeHtml(item.poli)}</strong>
        <span class="badge ${isFull ? "badge-full" : "badge-ok"}">${isFull ? "Kuota Penuh" : "Tersedia"}</span>
      </div>
      <div class="poli-card-body">
        <h3>Layanan Poli ${escapeHtml(item.poli)}</h3>
        <div class="poli-stat-row">
          <span>Janji Temu Hari Ini</span>
          <strong>${item.janji_hari_ini} / 30</strong>
        </div>
        <div class="poli-stat-row">
          <span>Sisa Kuota</span>
          <strong>${item.sisa_kuota} pasien</strong>
        </div>
        <div class="poli-stat-row">
          <span>Antrean Terakhir</span>
          <strong>#${item.antrean_terakhir}</strong>
        </div>
        <div style="margin-top:auto;padding-top:0.4rem;">
          <button type="button" class="btn btn-outline btn-sm quick-poli-btn" data-poli="${escapeHtml(item.poli)}" style="width:100%;">
            Daftar Poli ${escapeHtml(item.poli)} &rarr;
          </button>
        </div>
      </div>
    `;
    poliCardsGrid.appendChild(card);
  });

  poliCardsGrid.querySelectorAll(".quick-poli-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetPoli = btn.getAttribute("data-poli");
      poliSelect.value = targetPoli;
      updateSelectedPoliQuotaBanner();
      document.getElementById("buat-janji").scrollIntoView({ behavior: "smooth" });
    });
  });
}

function renderQueueTable() {
  const isPetugas = state.user?.role === "petugas";
  if (!state.queues.length) {
    queueTableBody.innerHTML = `
      <tr>
        <td colspan="${isPetugas ? 6 : 5}" style="text-align:center;color:var(--ink-500);padding:1.5rem;">
          Belum ada nomor antrean tercatat untuk hari ini.
        </td>
      </tr>
    `;
    return;
  }

  queueTableBody.innerHTML = "";
  state.queues.forEach((q) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong style="color:var(--teal-600);">#${String(q.nomor_urut).padStart(2, "0")}</strong></td>
      <td>${escapeHtml(q.nama_pasien)}</td>
      <td>Poli ${escapeHtml(q.poli)}</td>
      <td>${escapeHtml(q.tanggal)}</td>
      <td>${statusBadgeHtml(q.status)}</td>
      ${
        isPetugas
          ? `<td>
              <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
                <button type="button" class="btn btn-outline btn-sm action-status-btn" data-id="${q.id}" data-status="called">Panggil</button>
                <button type="button" class="btn btn-ghost btn-sm action-status-btn" data-id="${q.id}" data-status="expired">Kadaluwarsa</button>
              </div>
            </td>`
          : ""
      }
    `;
    queueTableBody.appendChild(tr);
  });

  if (isPetugas) {
    queueTableBody.querySelectorAll(".action-status-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-id");
        const status = btn.getAttribute("data-status");
        await updateQueueStatus(id, status);
      });
    });
  }
}

function updateSelectedPoliQuotaBanner() {
  if (!state.dashboard || !state.dashboard.polis) return;
  const chosenPoli = poliSelect.value;
  const match = state.dashboard.polis.find((p) => p.poli === chosenPoli);
  if (!match) return;

  const usedPercent = Math.min(100, Math.round((match.janji_hari_ini / 30) * 100));
  selectedPoliQuotaText.textContent = `Poli ${chosenPoli} — Sisa Kuota Hari Ini: ${match.sisa_kuota} / 30 pasien`;
  selectedPoliQueueText.textContent = `Nomor antrean terakhir hari ini: #${match.antrean_terakhir} (${match.antrean_menunggu} menunggu)`;
  quotaBarFill.style.width = `${usedPercent}%`;
  quotaBarFill.style.background = match.sisa_kuota <= 0 ? "var(--danger-600)" : "var(--teal-500)";
}

// =========================================================
// Aksi Booking (Janji Temu / Ambil Antrean) & Petugas
// =========================================================
function openTicketModal({ subtitle, label, number, patient, poli, statusText }) {
  ticketSubtitle.textContent = subtitle;
  ticketNumberLabel.textContent = label;
  ticketNumberValue.textContent = `#${String(number).padStart(2, "0")}`;
  ticketPatientName.textContent = patient;
  ticketPoli.textContent = `Poli ${poli}`;
  ticketDate.textContent = formatIndonesianDateToday();
  ticketStatus.textContent = statusText;
  ticketDialog.showModal();
}

async function updateQueueStatus(queueId, newStatus) {
  try {
    const res = await fetch(`/api/queues/${queueId}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: newStatus }),
    });
    if (res.ok) {
      await loadAllAppData();
    }
  } catch {
    // Abaikan error sementara
  }
}

function setupAppInteractions() {
  doctorBookBtn.addEventListener("click", () => {
    const activeDoc = state.doctors[state.selectedDoctorIndex];
    if (activeDoc) {
      poliSelect.value = activeDoc.poli;
      updateSelectedPoliQuotaBanner();
    }
    document.getElementById("buat-janji").scrollIntoView({ behavior: "smooth" });
  });

  bookingForm.querySelectorAll('input[name="booking_mode"]').forEach((radio) => {
    radio.addEventListener("change", () => {
      const mode = radio.value;
      bookingSubmitBtn.textContent =
        mode === "appointment" ? "Buat Janji Temu Sekarang" : "Ambil Nomor Antrean Sekarang";
      hideFeedback(bookingFeedback);
    });
  });

  poliSelect.addEventListener("change", updateSelectedPoliQuotaBanner);
  filterPoliSelect.addEventListener("change", fetchQueues);
  refreshDataBtn.addEventListener("click", loadAllAppData);

  patientNameInput.addEventListener("input", () => {
    setFieldInvalid(patientNameInput, false);
    hideFeedback(bookingFeedback);
  });

  bookingForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    hideFeedback(bookingFeedback);

    const namaPasien = patientNameInput.value.trim();
    const poli = poliSelect.value;
    const mode = bookingForm.querySelector('input[name="booking_mode"]:checked')?.value || "appointment";

    if (!namaPasien) {
      setFieldInvalid(patientNameInput, true);
      showFeedback(bookingFeedback, "Nama lengkap pasien wajib diisi.", "error");
      patientNameInput.focus();
      return;
    }

    bookingSubmitBtn.disabled = true;
    const originalLabel = bookingSubmitBtn.textContent;
    bookingSubmitBtn.textContent = "Menyimpan...";

    try {
      if (mode === "appointment") {
        const res = await fetch(`/appointments?poli=${encodeURIComponent(poli)}`, { method: "POST" });
        const data = await res.json();
        if (!res.ok) {
          showFeedback(bookingFeedback, data.detail || "Gagal membuat janji temu.", "error");
          return;
        }
        showFeedback(
          bookingFeedback,
          `Berhasil! Janji temu Poli ${poli} tercatat pada urutan ke-${data.urutan}.`,
          "success"
        );
        openTicketModal({
          subtitle: "Janji temu Anda telah tervalidasi dan tercatat pada kuota hari ini.",
          label: "Urutan Janji Temu",
          number: data.urutan,
          patient: namaPasien,
          poli,
          statusText: "Terjadwal (Kuota Terkonfirmasi)",
        });
      } else {
        const res = await fetch(
          `/queues?poli=${encodeURIComponent(poli)}&nama_pasien=${encodeURIComponent(namaPasien)}`,
          { method: "POST" }
        );
        const data = await res.json();
        if (!res.ok) {
          showFeedback(bookingFeedback, data.detail || "Gagal mengambil nomor antrean.", "error");
          return;
        }
        showFeedback(
          bookingFeedback,
          `Nomor antrean #${data.nomor_antrean} untuk Poli ${poli} berhasil diterbitkan.`,
          "success"
        );
        openTicketModal({
          subtitle: "Nomor antrean Anda aktif untuk pemeriksaan hari ini.",
          label: "Nomor Antrean Anda",
          number: data.nomor_antrean,
          patient: data.nama_pasien,
          poli: data.poli,
          statusText: "Menunggu Panggilan",
        });
      }
      await loadAllAppData();
    } catch {
      showFeedback(bookingFeedback, "Terjadi kesalahan jaringan saat menghubungi server.", "error");
    } finally {
      bookingSubmitBtn.disabled = false;
      bookingSubmitBtn.textContent = originalLabel;
    }
  });

  runSchedulerBtn.addEventListener("click", async () => {
    runSchedulerBtn.disabled = true;
    runSchedulerBtn.textContent = "Memproses...";
    try {
      const res = await fetch("/api/scheduler/run", { method: "POST" });
      const data = await res.json();
      if (res.ok) {
        showFeedback(
          bookingFeedback,
          `${data.message} (${data.updated_rows} antrean lampau ditandai kedaluwarsa).`,
          "success"
        );
        await loadAllAppData();
      }
    } finally {
      runSchedulerBtn.disabled = false;
      runSchedulerBtn.textContent = "Jalankan Scheduler Reset";
    }
  });
}

// =========================================================
// Inisialisasi Awal
// =========================================================
function init() {
  setupResponsiveNavbar();
  setupDialogLightDismiss();
  setupLoginInteractions();
  setupAppInteractions();

  try {
    const saved = sessionStorage.getItem(SESSION_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && parsed.authenticated) {
        switchToAppView(parsed);
        return;
      }
    }
  } catch {
    sessionStorage.removeItem(SESSION_KEY);
  }
}

init();

