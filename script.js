// API base — requests go through nginx reverse proxy
const API_BASE = '/api';

document.getElementById('regInput').addEventListener('keydown', e => {
  if (e.key === 'Enter') lookup();
});

async function lookup() {
  const raw = document.getElementById('regInput').value.trim().toUpperCase();
  if (!raw) return;

  hide('result');
  hide('error-box');
  show('loader');
  document.getElementById('searchBtn').disabled = true;

  try {
    const res  = await fetch(`${API_BASE}/student/${encodeURIComponent(raw)}`);
    const data = await res.json();

    if (!res.ok) {
      showError(data.error || 'Student not found.');
      return;
    }

    render(data);

  } catch {
    showError('Unable to reach the server. Ensure all Docker containers are running.');
  } finally {
    hide('loader');
    document.getElementById('searchBtn').disabled = false;
  }
}

function render(s) {
  document.getElementById('avatar').textContent    = s.first_name[0] + s.last_name[0];
  document.getElementById('full-name').textContent = `${s.first_name} ${s.last_name}`;
  document.getElementById('reg-no').textContent    = s.registration_number;
  document.getElementById('program').textContent   = `${s.program} · Semester ${s.semester}`;
  document.getElementById('cgpa').textContent      = s.cgpa.toFixed(2);
  document.getElementById('cgpa-bar').style.width  = `${(s.cgpa / 4) * 100}%`;

  // Enrollment table
  document.getElementById('enrollment-count').textContent = s.enrollments.length;
  const tbody = document.querySelector('#enrollment-table tbody');
  tbody.innerHTML = '';
  s.enrollments.forEach(e => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${e.code}</td><td>${e.name}</td><td>${e.credit_hours}</td>`;
    tbody.appendChild(tr);
  });

  // Transcript grouped by semester
  const bySemester = {};
  s.transcript.forEach(t => {
    if (!bySemester[t.semester]) bySemester[t.semester] = [];
    bySemester[t.semester].push(t);
  });

  const container = document.getElementById('transcript-container');
  container.innerHTML = '';

  if (!Object.keys(bySemester).length) {
    container.innerHTML = '<p style="color:var(--sub);font-size:14px;">No transcript records available.</p>';
    show('result');
    return;
  }

  Object.keys(bySemester)
    .sort((a, b) => a - b)
    .forEach(sem => {
      const block = document.createElement('div');
      block.className = 'sem-block';
      block.innerHTML = `<div class="sem-title">Semester ${sem}</div>`;

      bySemester[sem].forEach(t => {
        const row = document.createElement('div');
        row.className = 'transcript-row';
        row.innerHTML = `
          <span class="t-code">${t.code}</span>
          <span class="t-name">${t.name}</span>
          <span class="grade-chip grade-${t.grade[0]}">${t.grade}</span>`;
        block.appendChild(row);
      });

      container.appendChild(block);
    });

  show('result');
}

function showError(msg) {
  document.getElementById('error-msg').textContent = msg;
  show('error-box');
}

function show(id) { document.getElementById(id).classList.remove('hidden'); }
function hide(id) { document.getElementById(id).classList.add('hidden'); }
