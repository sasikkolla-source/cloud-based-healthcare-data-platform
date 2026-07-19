// public/app.js
const API = '/api';
let token = localStorage.getItem('mv_token') || null;
let currentUser = JSON.parse(localStorage.getItem('mv_user') || 'null');
let selectedPatientId = null;

const $ = (sel) => document.querySelector(sel);
const authView = $('#auth-view');
const dashboardView = $('#dashboard-view');
const sessionInfo = $('#session-info');

// ---------- helpers ----------
async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${API}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function setSession(newToken, user) {
  token = newToken;
  currentUser = user;
  localStorage.setItem('mv_token', newToken);
  localStorage.setItem('mv_user', JSON.stringify(user));
  renderSession();
}

function clearSession() {
  token = null;
  currentUser = null;
  localStorage.removeItem('mv_token');
  localStorage.removeItem('mv_user');
  renderSession();
}

function renderSession() {
  if (token && currentUser) {
    authView.classList.add('hidden');
    dashboardView.classList.remove('hidden');
    sessionInfo.classList.remove('hidden');
    $('#session-user').textContent = `${currentUser.name} · ${currentUser.role}`;
    loadPatients();
  } else {
    authView.classList.remove('hidden');
    dashboardView.classList.add('hidden');
    sessionInfo.classList.add('hidden');
  }
}

// ---------- auth: tabs ----------
document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
    btn.classList.add('active');
    $(`#${btn.dataset.tab}-form`).classList.add('active');
  });
});

// ---------- auth: login ----------
$('#login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const msg = $('#login-msg');
  msg.textContent = '';
  msg.className = 'form-msg';
  try {
    const data = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: $('#login-email').value.trim(),
        password: $('#login-password').value
      })
    });
    setSession(data.token, data.user);
  } catch (err) {
    msg.textContent = err.message;
    msg.className = 'form-msg error';
  }
});

// ---------- auth: register ----------
$('#register-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const msg = $('#register-msg');
  msg.textContent = '';
  msg.className = 'form-msg';
  try {
    await api('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: $('#reg-name').value.trim(),
        email: $('#reg-email').value.trim(),
        password: $('#reg-password').value,
        role: $('#reg-role').value
      })
    });
    msg.textContent = 'Account created — you can sign in now.';
    msg.className = 'form-msg success';
    $('#register-form').reset();
  } catch (err) {
    msg.textContent = err.message;
    msg.className = 'form-msg error';
  }
});

$('#logout-btn').addEventListener('click', clearSession);

// ---------- patients: list ----------
async function loadPatients() {
  try {
    const data = await api('/patients');
    const list = $('#patient-list');
    list.innerHTML = '';

    if (data.patients.length === 0) {
      list.innerHTML = '<li class="empty-state">No patients yet.</li>';
      return;
    }

    data.patients.forEach((p) => {
      const li = document.createElement('li');
      li.className = 'patient-item' + (p.id === selectedPatientId ? ' active' : '');
      li.innerHTML = `<span class="p-name">${escapeHtml(p.full_name)}</span>
                      <span class="p-meta">DOB ${p.date_of_birth} · ${p.gender || 'n/a'}</span>`;
      li.addEventListener('click', () => selectPatient(p.id));
      list.appendChild(li);
    });
  } catch (err) {
    if (err.message.includes('token')) clearSession();
  }
}

// ---------- patients: detail ----------
async function selectPatient(id) {
  selectedPatientId = id;
  document.querySelectorAll('.patient-item').forEach((el, i) => el.classList.remove('active'));
  loadPatients(); // re-render to highlight selection

  try {
    const data = await api(`/patients/${id}`);
    renderDetail(data.patient, data.medical_records);
  } catch (err) {
    $('#detail-panel').innerHTML = `<div class="empty-state">${escapeHtml(err.message)}</div>`;
  }
}

function renderDetail(patient, records) {
  const panel = $('#detail-panel');
  panel.innerHTML = `
    <div class="detail-header">
      <div>
        <h2>${escapeHtml(patient.full_name)}</h2>
        <div class="detail-meta">Patient ID #${patient.id}</div>
      </div>
    </div>
    <div class="detail-grid">
      <div><strong>Date of birth</strong>${patient.date_of_birth}</div>
      <div><strong>Gender</strong>${patient.gender || '—'}</div>
      <div><strong>Contact</strong>${patient.contact_number || '—'}</div>
      <div><strong>Blood group</strong>${patient.blood_group || '—'}</div>
      <div style="grid-column: 1 / -1;"><strong>Address</strong>${patient.address || '—'}</div>
    </div>

    <div class="records-header">
      <h3 style="margin:0;">Medical records</h3>
      <button class="btn-primary btn-small" id="add-record-btn">+ Add visit</button>
    </div>
    <div id="records-list">
      ${records.length === 0
        ? '<div class="empty-state">No visits recorded yet.</div>'
        : records.map(renderRecordCard).join('')}
    </div>
    <div id="record-form-slot"></div>
  `;

  $('#add-record-btn').addEventListener('click', () => showRecordForm(patient.id));
}

function renderRecordCard(r) {
  return `
    <div class="record-card">
      <div class="r-date">${r.visit_date}</div>
      <p><strong>Diagnosis:</strong> ${escapeHtml(r.diagnosis || '—')}</p>
      <p><strong>Prescription:</strong> ${escapeHtml(r.prescription || '—')}</p>
      ${r.notes ? `<p><strong>Notes:</strong> ${escapeHtml(r.notes)}</p>` : ''}
    </div>
  `;
}

function showRecordForm(patientId) {
  const slot = $('#record-form-slot');
  slot.innerHTML = `
    <form class="record-form" id="new-record-form">
      <label>Diagnosis
        <input type="text" id="rec-diagnosis" />
      </label>
      <label>Prescription
        <input type="text" id="rec-prescription" />
      </label>
      <label>Notes
        <textarea id="rec-notes" rows="2"></textarea>
      </label>
      <div class="modal-actions">
        <button type="button" class="btn-ghost" id="cancel-record-btn">Cancel</button>
        <button type="submit" class="btn-primary">Save visit</button>
      </div>
    </form>
  `;

  $('#cancel-record-btn').addEventListener('click', () => (slot.innerHTML = ''));

  $('#new-record-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api(`/patients/${patientId}/records`, {
        method: 'POST',
        body: JSON.stringify({
          diagnosis: $('#rec-diagnosis').value.trim(),
          prescription: $('#rec-prescription').value.trim(),
          notes: $('#rec-notes').value.trim()
        })
      });
      selectPatient(patientId);
    } catch (err) {
      alert(err.message);
    }
  });
}

// ---------- new patient modal ----------
const modal = $('#patient-modal');
$('#new-patient-btn').addEventListener('click', () => modal.classList.remove('hidden'));
$('#cancel-modal-btn').addEventListener('click', () => modal.classList.add('hidden'));

$('#patient-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const data = await api('/patients', {
      method: 'POST',
      body: JSON.stringify({
        full_name: $('#p-name').value.trim(),
        date_of_birth: $('#p-dob').value,
        gender: $('#p-gender').value,
        contact_number: $('#p-contact').value.trim(),
        blood_group: $('#p-blood').value.trim(),
        address: $('#p-address').value.trim()
      })
    });
    modal.classList.add('hidden');
    $('#patient-form').reset();
    await loadPatients();
    selectPatient(data.patient.id);
  } catch (err) {
    alert(err.message);
  }
});

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str ?? '';
  return div.innerHTML;
}

// ---------- init ----------
renderSession();
