// ============================================
// Bilim.uz — Developer Panel Logic (Full)
// ============================================

document.addEventListener('DOMContentLoaded', () => {
  // Auth check
  if (!api.isAuthenticated()) {
    window.location.href = '/';
    return;
  }
  const user = api.getUser();
  if (!user || user.role !== 'developer') {
    api.logout();
    return;
  }

  // Update UI with user info
  document.getElementById('devUserName').textContent = user.fullName;
  document.getElementById('devUserAvatar').textContent = user.fullName.charAt(0).toUpperCase();

  // Initialize
  showDevPage('dashboard');

  // Mobile menu
  document.getElementById('menuToggle').addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('open');
    document.getElementById('sidebarOverlay').classList.toggle('active');
  });
  document.getElementById('sidebarOverlay').addEventListener('click', () => {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebarOverlay').classList.remove('active');
  });

  // Load select options
  loadSelectOptions();
});

// Helper: re-render Lucide icons after innerHTML
function refreshIcons() {
  if (window.lucide) setTimeout(() => lucide.createIcons(), 10);
}

// ─── Page Navigation ───
window.showDevPage = function(pageId) {
  document.querySelectorAll('.page-content').forEach(p => p.classList.add('hidden'));
  const page = document.getElementById(`devpage-${pageId}`);
  if (page) {
    page.classList.remove('hidden');
    page.style.animation = 'fadeIn 0.3s var(--ease-out)';
  }
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const navBtn = document.querySelector(`.nav-item[data-page="${pageId}"]`);
  if (navBtn) navBtn.classList.add('active');

  const titles = {
    'dashboard': ['Bas bet', "Sistema jag'dayı hám statistika"],
    'cameras': ['Kameralar', 'Sistemaǵa ulanǵan kameralar'],
    'storage': ['Xotira', 'Disk maydanı hám arxiv'],
    'teachers': ['Oqıtıwshılar', 'Barlıq oqıtıwshılar basqarıwı'],
    'students': ['Oqıwshılar', 'Barlıq oqıwshılar basqarıwı'],
    'curriculum': ['Sabaq rejesi', 'Jıllıq sabaq rejeleri hám jobalar'],
    'textbooks': ['Dárslikler', 'Elektron dárslikler bazası'],
    'users': ['Paydalanıwshılar', 'Admin hám Dasturshılar'],
    'lessons': ['Sabaqlar jurnalı', 'Barlıq sabaqlar tarıyxı'],
    'settings': ['Sazlawlar', 'API hám tizim sazlawları']
  };
  const [title, sub] = titles[pageId] || ['', ''];
  document.getElementById('devPageTitle').textContent = title;
  document.getElementById('devPageSubtitle').textContent = sub;

  // Close mobile sidebar
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebarOverlay').classList.remove('active');

  switch(pageId) {
    case 'dashboard': loadDevDashboard(); break;
    case 'cameras': loadCameras(); break;
    case 'storage': loadStorage(); break;
    case 'teachers': loadTeachers(); break;
    case 'students': loadDevStudents(); break;
    case 'curriculum': loadDevCurriculum(); break;
    case 'textbooks': loadTextbooks(); break;
    case 'users': loadUsers(); break;
    case 'lessons': loadDevLessons(); break;
    case 'settings': loadSettings(); break;
  }
};

// ─── Modals ───
window.showModal = function(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.add('active');
    const firstInput = modal.querySelector('input:not([type=hidden]), select, textarea');
    if (firstInput) setTimeout(() => firstInput.focus(), 100);
  }
};

window.hideModal = function(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.remove('active');
    const form = modal.querySelector('form');
    if (form) form.reset();
    const idInput = modal.querySelector('input[type="hidden"]');
    if (idInput) idInput.value = '';
  }
};

// ─── Load Select Options ───
const DEFAULT_CLASSES = [
  '7-A', '7-B', '8-A', '8-B', '9-A', '9-B', '10-A', '10-B', '11-A', '11-B'
];

async function loadSelectOptions() {
  try {
    const teachers = await api.get('/teachers');
    let classes = [];
    try { classes = await api.get('/students/classes'); } catch(e) {}

    // Merge default classes with DB classes (unique, sorted)
    const allClasses = [...new Set([...DEFAULT_CLASSES, ...classes])].sort();

    ['currTeacherId', 'devCurrTeacher', 'lessonTeacherId'].forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        const def = id === 'currTeacherId' || id === 'lessonTeacherId'
          ? '<option value="" disabled selected>Tanlań</option>'
          : '<option value="">Oqıtıwshı</option>';
        el.innerHTML = def + teachers.map(t => `<option value="${t.id}">${t.full_name}</option>`).join('');
      }
    });

    ['devStudentClassFilter', 'devCurrClass', 'lessonClassName'].forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        const def = id === 'lessonClassName'
          ? '<option value="" disabled selected>Klass tanlań</option>'
          : '<option value="">Barlıq klasslar</option>';
        el.innerHTML = def + allClasses.map(c => `<option value="${c}">${c}</option>`).join('');
      }
    });

    // Also populate lesson camera selector
    try {
      const cameras = await api.get('/cameras');
      const camSel = document.getElementById('lessonCameraId');
      if (camSel) {
        camSel.innerHTML = '<option value="">Kamerasız</option>' +
          cameras.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
      }
    } catch(e) {}
  } catch (error) {
    console.error('Select options error:', error);
  }
}

// ─── Dashboard ───
async function loadDevDashboard() {
  try {
    const [sysInfo, cameras, teachers, students, lessons] = await Promise.all([
      api.get('/system/info'),
      api.get('/cameras'),
      api.get('/teachers'),
      api.get('/students'),
      api.get('/lessons')
    ]);

    document.getElementById('devDashboardStats').innerHTML = `
      <div class="stat-card">
        <div class="stat-icon primary"><i data-lucide="users"></i></div>
        <div class="stat-info">
          <div class="stat-value">${teachers.length}</div>
          <div class="stat-label">Oqıtıwshılar</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon success"><i data-lucide="graduation-cap"></i></div>
        <div class="stat-info">
          <div class="stat-value">${students.length}</div>
          <div class="stat-label">Oqıwshılar</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon accent"><i data-lucide="cctv"></i></div>
        <div class="stat-info">
          <div class="stat-value">${cameras.length}</div>
          <div class="stat-label">Kameralar</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon warning"><i data-lucide="book-open"></i></div>
        <div class="stat-info">
          <div class="stat-value">${lessons.length}</div>
          <div class="stat-label">Sabaqlar</div>
        </div>
      </div>
    `;

    document.getElementById('systemInfoBody').innerHTML = `
      <div style="font-size:0.9375rem;line-height:1.8">
        <p><strong>Platforma:</strong> ${sysInfo.platform}</p>
        <p><strong>Hostname:</strong> ${sysInfo.hostname}</p>
        <p><strong>CPU:</strong> ${sysInfo.cpuCount}x ${sysInfo.cpuModel}</p>
        <p><strong>RAM:</strong> ${(sysInfo.usedMemory / 1073741824).toFixed(1)} / ${(sysInfo.totalMemory / 1073741824).toFixed(1)} GB</p>
        <p><strong>Jazıwlar:</strong> ${(sysInfo.recordingsSize / 1073741824).toFixed(2)} GB</p>
        <p><strong>Uptime:</strong> ${Math.floor(sysInfo.uptime / 3600)} soat ${Math.floor((sysInfo.uptime % 3600) / 60)} min</p>
        <p><strong>Node.js:</strong> ${sysInfo.nodeVersion}</p>
      </div>
    `;

    document.getElementById('camerasStatusBody').innerHTML = cameras.length === 0
      ? '<p style="color:var(--text-tertiary);padding:12px">Kameralar joq</p>'
      : cameras.map(c => `
        <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--border-light)">
          <div>
            <strong>${c.name}</strong>
            <div style="font-size:0.8125rem;color:var(--text-secondary)">${c.location || ''}</div>
          </div>
          <span class="badge ${c.is_active ? 'badge-success' : 'badge-danger'}">${c.is_active ? 'Aktiv' : 'Óshik'}</span>
        </div>
      `).join('');

    refreshIcons();
  } catch (error) {
    toast.error('Dashboard júklewde qátelik: ' + error.message);
  }
}

// ─── Teachers CRUD ───
window.loadTeachers = async function() {
  try {
    const data = await api.get('/teachers');
    window._cachedTeachers = data;
    document.getElementById('devTeachersBody').innerHTML = data.map((t, i) => `
      <tr>
        <td>${i+1}</td>
        <td><strong>${t.full_name}</strong></td>
        <td>${t.subject || '-'}</td>
        <td><span class="badge badge-primary">${t.qualification || 'Kiritilmegen'}</span></td>
        <td>${t.classes_taught || '-'}</td>
        <td>${t.phone || '-'}</td>
        <td>
          <button class="btn btn-ghost btn-sm" onclick="inviteTeacher(${t.id})" title="Taklif jiberiw"><i data-lucide="mail"></i></button>
          <button class="btn btn-ghost btn-sm" onclick="editTeacher(${t.id})" title="Tahrirlaw"><i data-lucide="pencil"></i></button>
          <button class="btn btn-ghost btn-sm" onclick="deleteTeacher(${t.id})" title="Óshiriw"><i data-lucide="trash-2"></i></button>
        </td>
      </tr>
    `).join('');
    refreshIcons();
  } catch (e) { toast.error(e.message); }
};

window.inviteTeacher = async function(id) {
  const t = (window._cachedTeachers || []).find(x => x.id === id);
  if (!t) return;
  
  let email = t.email;
  if (!email) {
    email = prompt(`${t.full_name} ushın email mánzildi kirgiziń:`);
    if (!email) return;
  }
  
  if (!confirm(`${t.full_name} ga (${email}) taklif xatı jiberilesiz be?`)) return;
  
  try {
    const res = await api.post(`/teachers/${id}/invite`, { email });
    if (res.inviteLink) {
      // Email ishlamadi — linkni ko'rsatamiz
      const copyLink = confirm(`${res.message}\n\nSıltemanı kóshirip alaw ushın OK basıń:\n${res.inviteLink}`);
      if (copyLink) {
        navigator.clipboard.writeText(res.inviteLink).catch(() => {});
        toast.success('Sıltema kóshirildi!');
      }
    } else {
      toast.success(res.message);
    }
  } catch (e) { toast.error(e.message); }
};

window.saveTeacher = async function(e) {
  e.preventDefault();
  const id = document.getElementById('teacherId').value;
  const data = {
    full_name: document.getElementById('teacherName').value,
    subject: document.getElementById('teacherSubject').value,
    phone: document.getElementById('teacherPhone').value,
    email: document.getElementById('teacherEmail').value,
    qualification: document.getElementById('teacherQualification').value || null,
    experience_years: parseInt(document.getElementById('teacherExperience').value) || null,
    classes_taught: document.getElementById('teacherClasses').value || null,
    birth_date: document.getElementById('teacherBirthDate').value || null,
    hire_date: document.getElementById('teacherHireDate').value || null,
    notes: document.getElementById('teacherNotes').value
  };
  try {
    if (id) await api.put(`/teachers/${id}`, data);
    else await api.post('/teachers', data);
    toast.success('Oqıtıwshı saqlandı!');
    hideModal('teacherModal');
    loadTeachers();
    loadSelectOptions();
  } catch (e) { toast.error(e.message); }
};

window.editTeacher = function(id) {
  const t = (window._cachedTeachers || []).find(x => x.id === id);
  if (!t) return;
  document.getElementById('teacherId').value = t.id;
  document.getElementById('teacherName').value = t.full_name;
  document.getElementById('teacherSubject').value = t.subject || '';
  document.getElementById('teacherPhone').value = t.phone || '';
  document.getElementById('teacherEmail').value = t.email || '';
  document.getElementById('teacherQualification').value = t.qualification || '';
  document.getElementById('teacherExperience').value = t.experience_years || '';
  document.getElementById('teacherClasses').value = t.classes_taught || '';
  document.getElementById('teacherBirthDate').value = t.birth_date || '';
  document.getElementById('teacherHireDate').value = t.hire_date || '';
  document.getElementById('teacherNotes').value = t.notes || '';
  showModal('teacherModal');
};

window.deleteTeacher = async function(id) {
  if (!confirm('Rasında da óshirmekshisiz be?')) return;
  try {
    await api.delete(`/teachers/${id}`);
    toast.success('Óshirildi');
    loadTeachers();
    loadSelectOptions();
  } catch (e) { toast.error(e.message); }
};

// ─── Students CRUD ───
window.loadDevStudents = async function(className) {
  try {
    const qClass = className || document.getElementById('devStudentClassFilter')?.value || '';
    const url = qClass ? `/students?class_name=${encodeURIComponent(qClass)}` : '/students';
    const students = await api.get(url);
    window._cachedStudents = students;
    document.getElementById('devStudentsBody').innerHTML = students.map((s, i) => `
      <tr>
        <td>${i+1}</td>
        <td><strong>${s.full_name}</strong></td>
        <td><span class="badge badge-primary">${s.class_name}</span></td>
        <td>${s.seat_number || '-'}</td>
        <td>
          <button class="btn btn-ghost btn-sm" onclick="editStudent(${s.id})"><i data-lucide="pencil"></i></button>
          <button class="btn btn-ghost btn-sm" onclick="deleteStudent(${s.id})"><i data-lucide="trash-2"></i></button>
        </td>
      </tr>
    `).join('');
    refreshIcons();
  } catch (e) { toast.error(e.message); }
};

window.saveStudent = async function(e) {
  e.preventDefault();
  const id = document.getElementById('studentId').value;
  const data = {
    full_name: document.getElementById('studentName').value,
    class_name: document.getElementById('studentClass').value,
    seat_number: document.getElementById('studentSeat').value || null
  };
  try {
    if (id) await api.put(`/students/${id}`, data);
    else await api.post('/students', data);
    toast.success('Oqıwshı saqlandı!');
    hideModal('studentModal');
    loadDevStudents();
    loadSelectOptions();
  } catch (e) { toast.error(e.message); }
};

window.editStudent = function(id) {
  const s = (window._cachedStudents || []).find(x => x.id === id);
  if (!s) return;
  document.getElementById('studentId').value = s.id;
  document.getElementById('studentName').value = s.full_name;
  document.getElementById('studentClass').value = s.class_name;
  document.getElementById('studentSeat').value = s.seat_number || '';
  showModal('studentModal');
};

window.deleteStudent = async function(id) {
  if (!confirm('Rasında da óshirmekshisiz be?')) return;
  try {
    await api.delete(`/students/${id}`);
    toast.success('Óshirildi');
    loadDevStudents();
  } catch (e) { toast.error(e.message); }
};

// ─── Cameras CRUD ───
window.loadCameras = async function() {
  try {
    const data = await api.get('/cameras');
    window._cachedCameras = data;
    document.getElementById('camerasTableBody').innerHTML = data.map((c, i) => `
      <tr>
        <td>${i+1}</td>
        <td><strong>${c.name}</strong></td>
        <td><code style="font-size:0.75rem;background:var(--bg-tertiary);padding:2px 6px;border-radius:4px">${c.rtsp_url}</code></td>
        <td>${c.location || '-'}</td>
        <td><span class="badge ${c.is_active ? 'badge-success' : 'badge-danger'}">${c.is_active ? 'Aktiv' : 'Óshik'}</span></td>
        <td>
          <button class="btn btn-ghost btn-sm" onclick="viewCamera(${c.id}, '${c.name}')" title="Kórinis"><i data-lucide="eye"></i></button>
          <button class="btn btn-ghost btn-sm" onclick="editCamera(${c.id})" title="Tahrirlaw"><i data-lucide="pencil"></i></button>
          <button class="btn btn-ghost btn-sm" onclick="deleteCamera(${c.id})" title="Óshiriw"><i data-lucide="trash-2"></i></button>
        </td>
      </tr>
    `).join('');
    refreshIcons();
  } catch (e) { toast.error(e.message); }
};

window.saveCamera = async function(e) {
  e.preventDefault();
  const id = document.getElementById('cameraId').value;
  const data = {
    name: document.getElementById('cameraName').value,
    rtsp_url: document.getElementById('cameraRtsp').value,
    location: document.getElementById('cameraLocation').value
  };
  try {
    if (id) await api.put(`/cameras/${id}`, data);
    else await api.post('/cameras', data);
    toast.success('Kamera saqlandı!');
    hideModal('cameraModal');
    loadCameras();
  } catch (e) { toast.error(e.message); }
};

window.editCamera = function(id) {
  const c = (window._cachedCameras || []).find(x => x.id === id);
  if (!c) return;
  document.getElementById('cameraId').value = c.id;
  document.getElementById('cameraName').value = c.name;
  document.getElementById('cameraRtsp').value = c.rtsp_url;
  document.getElementById('cameraLocation').value = c.location || '';
  showModal('cameraModal');
};

window.deleteCamera = async function(id) {
  if (!confirm('Rasında da óshirmekshisiz be?')) return;
  try {
    await api.delete(`/cameras/${id}`);
    toast.success('Óshirildi');
    loadCameras();
  } catch (e) { toast.error(e.message); }
};

let currentViewCameraId = null;

window.viewCamera = function(id, name) {
  currentViewCameraId = id;
  document.getElementById('cvTitle').innerHTML = `<i data-lucide="cctv"></i> ${name} - Kórinisi`;
  showModal('cameraViewModal');
  switchCamTab('live');
  refreshIcons();
};

window.switchCamTab = function(tab) {
  document.getElementById('camtab-live').classList.remove('active');
  document.getElementById('camtab-records').classList.remove('active');
  document.getElementById('btnCamTabLive').classList.remove('active');
  document.getElementById('btnCamTabRecords').classList.remove('active');
  
  document.getElementById(`camtab-${tab}`).classList.add('active');
  const btn = tab === 'live' ? 'btnCamTabLive' : 'btnCamTabRecords';
  document.getElementById(btn).classList.add('active');

  if (tab === 'live') {
    loadCameraLive(currentViewCameraId);
  } else {
    loadCameraRecords(currentViewCameraId);
  }
};

async function loadCameraLive(id) {
  const container = document.getElementById('cvLive');
  container.innerHTML = '<div class="spinner"></div>';
  try {
    const res = await fetch(`/api/cameras/${id}/snapshot`, {
      headers: { 'Authorization': 'Bearer ' + localStorage.getItem('darsai-token') }
    });
    if (!res.ok) throw new Error('Kadr alıwda qátelik (yamasa RTSP qáteligi)');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    container.innerHTML = `<img src="${url}" style="width:100%;height:100%;object-fit:contain" alt="Kamera kadri">`;
  } catch (e) {
    container.innerHTML = `<div style="color:var(--danger-500);padding:24px"><i data-lucide="alert-triangle"></i> ${e.message}</div>`;
    refreshIcons();
  }
}

document.getElementById('cvRefreshBtn')?.addEventListener('click', () => {
  if (currentViewCameraId) loadCameraLive(currentViewCameraId);
});

async function loadCameraRecords(id) {
  const tbody = document.getElementById('cvRecordsBody');
  tbody.innerHTML = '<tr><td colspan="4" style="text-align:center"><div class="spinner"></div></td></tr>';
  try {
    const data = await api.get(`/cameras/${id}/recordings`);
    if (data.length === 0) {
      tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--text-tertiary)">Jazıwlar tabılmadı</td></tr>';
      return;
    }
    tbody.innerHTML = data.map(r => `
      <tr>
        <td>${r.lesson_date} <br><span class="text-xs color-secondary">${r.start_time || ''}</span></td>
        <td>${r.teacher_name || '-'}</td>
        <td><span class="badge badge-primary">${r.class_name}</span></td>
        <td>${r.topic || '-'}</td>
        <td>
          <a href="/recordings/${r.id}/video.mp4" target="_blank" class="btn btn-ghost btn-sm" title="Kórrw"><i data-lucide="play-circle"></i></a>
        </td>
      </tr>
    `).join('');
    refreshIcons();
  } catch (e) {
    tbody.innerHTML = `<tr><td colspan="4" style="color:var(--danger-500);text-align:center">${e.message}</td></tr>`;
  }
}

// ─── Storage ───
async function loadStorage() {
  try {
    const sysInfo = await api.get('/system/info');
    const totalGB = (sysInfo.totalMemory / 1073741824).toFixed(1);
    const freeGB = (sysInfo.freeMemory / 1073741824).toFixed(1);
    const recGB = (sysInfo.recordingsSize / 1073741824).toFixed(2);
    const usedPercent = Math.round(((sysInfo.totalMemory - sysInfo.freeMemory) / sysInfo.totalMemory) * 100);

    document.getElementById('storageStats').innerHTML = `
      <div class="card">
        <div class="card-header"><span class="card-title"><i data-lucide="hard-drive"></i> RAM</span></div>
        <div style="margin-bottom:8px;display:flex;justify-content:space-between;font-size:0.875rem">
          <span>Paydalanılǵan</span><span class="font-mono">${(totalGB - freeGB).toFixed(1)} / ${totalGB} GB</span>
        </div>
        <div class="progress-bar" style="height:10px">
          <div class="progress-fill ${usedPercent > 85 ? 'danger' : usedPercent > 60 ? 'warning' : 'success'}" style="width:${usedPercent}%"></div>
        </div>
        <div style="font-size:0.75rem;color:var(--text-tertiary);margin-top:6px">${usedPercent}% paydalanılmaqta</div>
      </div>
      <div class="card">
        <div class="card-header"><span class="card-title"><i data-lucide="film"></i> Jazıwlar arxivi</span></div>
        <div style="font-size:2rem;font-weight:800;font-family:var(--font-mono)">${recGB} GB</div>
        <div style="font-size:0.8125rem;color:var(--text-secondary);margin-top:4px">Video hám audio fayllar</div>
        <button class="btn btn-danger btn-sm" style="margin-top:12px" onclick="clearRecordings()">
          <i data-lucide="trash-2"></i> Arxivdi tazalaw
        </button>
      </div>
      <div class="card">
        <div class="card-header"><span class="card-title"><i data-lucide="server"></i> Server</span></div>
        <div style="font-size:0.9375rem;line-height:1.8">
          <p><strong>Platforma:</strong> ${sysInfo.platform}</p>
          <p><strong>CPU:</strong> ${sysInfo.cpuCount} yadro</p>
          <p><strong>Uptime:</strong> ${Math.floor(sysInfo.uptime / 3600)}h ${Math.floor((sysInfo.uptime % 3600) / 60)}m</p>
        </div>
      </div>
    `;
    refreshIcons();
  } catch (e) {
    toast.error('Xotira maǵlıwmatın aliwda qátelik');
  }
}

window.clearRecordings = async function() {
  if (!confirm("Barlıq jazıw faylların óshiresiz be? Bu ámeldi qaytarıp bolmaydı!")) return;
  toast.warning('Jazıwlardı tazalaw hálí implementatsiya etilmegen');
};

// ─── Curriculum CRUD ───
window.loadDevCurriculum = async function() {
  try {
    const tId = document.getElementById('devCurrTeacher')?.value || '';
    const cName = document.getElementById('devCurrClass')?.value || '';
    let params = [];
    if (tId) params.push(`teacher_id=${tId}`);
    if (cName) params.push(`class_name=${cName}`);
    const url = params.length > 0 ? `/curriculum?${params.join('&')}` : '/curriculum';
    const curr = await api.get(url);
    window._cachedCurr = curr;

    document.getElementById('devCurriculumBody').innerHTML = curr.map((c, i) => `
      <tr>
        <td>${c.lesson_number}</td>
        <td>${c.planned_date || '-'}</td>
        <td>
          <strong>${c.topic}</strong>
          <br><span style="font-size:0.75rem;color:var(--text-tertiary)">${c.teacher_name || ''} — ${c.class_name}</span>
        </td>
        <td class="text-xs truncate" style="max-width:150px" title="${c.learning_objectives || ''}">${c.learning_objectives || '-'}</td>
        <td class="text-xs">${c.homework || '-'}</td>
        <td>${c.quarter || '-'}</td>
        <td>
          <button class="btn btn-ghost btn-sm" onclick="editCurriculum(${c.id})"><i data-lucide="pencil"></i></button>
          <button class="btn btn-ghost btn-sm" onclick="deleteCurriculum(${c.id})"><i data-lucide="trash-2"></i></button>
        </td>
      </tr>
    `).join('');
    refreshIcons();
  } catch (err) { toast.error(err.message); }
};

window.saveCurriculum = async function(e) {
  e.preventDefault();
  const id = document.getElementById('currId').value;
  const data = {
    teacher_id: document.getElementById('currTeacherId').value,
    class_name: document.getElementById('currClassName').value,
    academic_year: document.getElementById('currYear').value,
    lesson_number: parseInt(document.getElementById('currLessonNum').value),
    planned_date: document.getElementById('currDate').value || null,
    topic: document.getElementById('currTopic').value,
    learning_objectives: document.getElementById('currObjectives').value || null,
    homework: document.getElementById('currHomework').value || null,
    quarter: parseInt(document.getElementById('currQuarter').value) || null
  };
  try {
    if (id) await api.put(`/curriculum/${id}`, data);
    else await api.post('/curriculum', data);
    toast.success('Sabaq rejesi saqlandı!');
    hideModal('curriculumModal');
    loadDevCurriculum();
  } catch (err) { toast.error(err.message); }
};

window.editCurriculum = function(id) {
  const c = (window._cachedCurr || []).find(x => x.id === id);
  if (!c) return;
  document.getElementById('currId').value = c.id;
  document.getElementById('currTeacherId').value = c.teacher_id;
  document.getElementById('currClassName').value = c.class_name;
  document.getElementById('currYear').value = c.academic_year;
  document.getElementById('currLessonNum').value = c.lesson_number;
  document.getElementById('currDate').value = c.planned_date || '';
  document.getElementById('currTopic').value = c.topic;
  document.getElementById('currObjectives').value = c.learning_objectives || '';
  document.getElementById('currHomework').value = c.homework || '';
  document.getElementById('currQuarter').value = c.quarter || '';
  showModal('curriculumModal');
};

window.deleteCurriculum = async function(id) {
  if (!confirm('Rasında da óshirmekshisiz be?')) return;
  try {
    await api.delete(`/curriculum/${id}`);
    toast.success('Óshirildi');
    loadDevCurriculum();
  } catch (e) { toast.error(e.message); }
};

// ─── Textbooks ───
async function loadTextbooks() {
  try {
    const data = await api.get('/textbooks');
    const tbWrap = document.getElementById('textbooksTableWrap');
    const tbEmpty = document.getElementById('textbooksEmpty');
    const tbody = document.getElementById('textbooksBody');
    
    if (data.length === 0) {
      tbWrap.style.display = 'none';
      tbEmpty.style.display = 'block';
    } else {
      tbEmpty.style.display = 'none';
      tbWrap.style.display = 'block';
      tbody.innerHTML = data.map((t, i) => `
        <tr>
          <td>${i+1}</td>
          <td><strong>${t.title}</strong><br><span style="font-size:0.75rem;color:var(--text-tertiary)">${t.file_name}</span></td>
          <td>${t.subject || '-'}</td>
          <td><span class="badge badge-primary">${t.class_name || '-'}</span></td>
          <td>${(t.file_size / 1024 / 1024).toFixed(2)} MB</td>
          <td>${new Date(t.created_at).toLocaleDateString()}</td>
          <td>
            <a href="${t.file_path}" target="_blank" class="btn btn-ghost btn-sm"><i data-lucide="download"></i></a>
            <button class="btn btn-ghost btn-sm" onclick="deleteTextbook(${t.id})"><i data-lucide="trash-2"></i></button>
          </td>
        </tr>
      `).join('');
      refreshIcons();
    }
  } catch (error) { toast.error(error.message); }
}

window.saveTextbook = async function(e) {
  e.preventDefault();
  const fileInput = document.getElementById('textbookFile');
  if (!fileInput.files.length) return toast.error('Fayl tanlań');
  
  const formData = new FormData();
  formData.append('file', fileInput.files[0]);
  formData.append('title', document.getElementById('textbookTitle').value);
  const subj = document.getElementById('textbookSubject').value;
  if(subj) formData.append('subject', subj);
  const cName = document.getElementById('textbookClass').value;
  if(cName) formData.append('class_name', cName);

  const btn = document.getElementById('btnSaveTextbook');
  const ogText = btn.innerHTML;
  btn.innerHTML = '<i data-lucide="loader" class="spin"></i> Júklenbekte...';
  btn.disabled = true;

  try {
    const token = localStorage.getItem('darsai-token');
    const res = await fetch('/api/textbooks', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${token}` },
      body: formData
    });
    const d = await res.json();
    if(!res.ok) throw new Error(d.error || 'Qátelik');
    
    toast.success('Dárslik júklendi!');
    hideModal('textbookModal');
    loadTextbooks();
  } catch (error) {
    toast.error(error.message);
  } finally {
    btn.innerHTML = ogText;
    btn.disabled = false;
    refreshIcons();
  }
};

window.deleteTextbook = async function(id) {
  if (!confirm('Rasında da óshirmekshisiz be?')) return;
  try {
    await api.delete(`/textbooks/${id}`);
    toast.success('Óshirildi');
    loadTextbooks();
  } catch (e) { toast.error(e.message); }
};

// ─── Users CRUD ───
window.loadUsers = async function() {
  try {
    const data = await api.get('/users');
    document.getElementById('devUsersBody').innerHTML = data.map((u, i) => `
      <tr>
        <td>${i+1}</td>
        <td><strong>${u.username}</strong></td>
        <td>${u.full_name}</td>
        <td><span class="badge ${u.role === 'developer' ? 'badge-primary' : 'badge-warning'}">${u.role === 'developer' ? 'Dasturshı' : 'Admin'}</span></td>
        <td>
          <button class="btn btn-ghost btn-sm" onclick="deleteUser(${u.id})"><i data-lucide="trash-2"></i></button>
        </td>
      </tr>
    `).join('');
    refreshIcons();
  } catch (e) { toast.error(e.message); }
};

window.saveUser = async function(e) {
  e.preventDefault();
  const data = {
    username: document.getElementById('newUserLogin').value,
    password: document.getElementById('newUserPassword').value,
    full_name: document.getElementById('newUserName').value,
    role: document.getElementById('newUserRole').value
  };
  try {
    await api.post('/users', data);
    toast.success('Paydalanıwshı qosıldı!');
    hideModal('userModal');
    loadUsers();
  } catch (e) { toast.error(e.message); }
};

window.deleteUser = async function(id) {
  if (!confirm('Rasında da óshirmekshisiz be?')) return;
  try {
    await api.delete(`/users/${id}`);
    toast.success('Óshirildi');
    loadUsers();
  } catch (e) { toast.error(e.message); }
};

// ─── Lessons CRUD ───
window.loadDevLessons = async function() {
  try {
    const lessons = await api.get('/lessons');
    document.getElementById('devLessonsBody').innerHTML = lessons.length === 0
      ? '<tr><td colspan="8" style="text-align:center;padding:24px;color:var(--text-tertiary)">Sabaqlar joq</td></tr>'
      : lessons.map(l => `
      <tr>
        <td>${l.id}</td>
        <td>${l.lesson_date}<br><span class="text-xs" style="color:var(--text-secondary)">${l.start_time || ''} - ${l.end_time || '?'}</span></td>
        <td>${l.teacher_name || '-'}</td>
        <td><span class="badge badge-primary">${l.class_name}</span></td>
        <td><strong>${l.topic || l.planned_topic || '-'}</strong></td>
        <td><span class="badge ${l.status === 'analyzed' ? 'badge-success' : l.status === 'recording' ? 'badge-danger' : 'badge-warning'}">${
          l.status === 'analyzed' ? 'Tahlil qılınǵan' : l.status === 'recording' ? 'Jazılmaqta' : l.status === 'processing' ? 'Islenbekte' : 'Qátelik'
        }</span></td>
        <td class="font-mono">${l.overall_teacher_score || '-'}</td>
        <td>
          ${l.status === 'recording' ? `<button class="btn btn-danger btn-sm" onclick="stopLesson(${l.id})"><i data-lucide="square"></i> Stop</button>` : ''}
          ${l.status === 'analyzed' ? `<button class="btn btn-ghost btn-sm" onclick="window.location.href='/admin.html'"><i data-lucide="eye"></i></button>` : ''}
          <button class="btn btn-ghost btn-sm" onclick="deleteLesson(${l.id})"><i data-lucide="trash-2"></i></button>
        </td>
      </tr>
    `).join('');
    refreshIcons();
  } catch (e) { toast.error(e.message); }
};

window.saveLesson = async function(e) {
  e.preventDefault();
  const data = {
    teacher_id: document.getElementById('lessonTeacherId').value,
    class_name: document.getElementById('lessonClassName').value,
    topic: document.getElementById('lessonTopic').value,
    lesson_date: document.getElementById('lessonDate').value,
    start_time: document.getElementById('lessonStartTime').value,
    camera_id: document.getElementById('lessonCameraId').value || null
  };
  try {
    await api.post('/lessons', data);
    toast.success('Sabaq baslandı!');
    hideModal('lessonModal');
    loadDevLessons();
  } catch (e) { toast.error(e.message); }
};

window.stopLesson = async function(id) {
  if (!confirm('Bul sabaqtı juwmaqlap, AI tahliline jiberesiz be?')) return;
  try {
    const res = await api.post(`/lessons/${id}/stop`);
    toast.success(res.message || 'Sabaq toqtatıldı, AI tahlil baslanbaqta...');
    loadDevLessons();
  } catch (e) { toast.error(e.message); }
};

window.deleteLesson = async function(id) {
  if (!confirm('Bul sabaqtı hám onıń tahlillerin tolıq óshiresiz be?')) return;
  try {
    await api.delete(`/lessons/${id}`);
    toast.success('Sabaq óshirildi');
    loadDevLessons();
  } catch (e) { toast.error(e.message); }
};

// ─── Settings ───
async function loadSettings() {
  try {
    const data = await api.get('/settings');
    const ids = {
      'school_name': 'settSchoolName',
      'school_address': 'settSchoolAddress',
      'ai_model': 'settAiModel',
      'ai_language': 'settAiLanguage',
      'record_quality': 'settRecordQuality',
      'snapshot_interval': 'settSnapshotInterval',
      'telegram_bot_token': 'settTelegramToken',
      'telegram_channel_id': 'settTelegramChannelId',
      'gemini_api_key': 'settGeminiKey',
      'openai_api_key': 'settOpenaiKey'
    };
    for (const [key, id] of Object.entries(ids)) {
      if (document.getElementById(id) && data[key] !== undefined) {
        document.getElementById(id).value = data[key];
      }
    }
  } catch (e) { toast.error(e.message); }
}

window.saveSettings = async function() {
  const data = {
    school_name: document.getElementById('settSchoolName').value,
    school_address: document.getElementById('settSchoolAddress').value,
    ai_model: document.getElementById('settAiModel').value,
    ai_language: document.getElementById('settAiLanguage').value,
    record_quality: document.getElementById('settRecordQuality').value,
    snapshot_interval: document.getElementById('settSnapshotInterval').value,
    telegram_bot_token: document.getElementById('settTelegramToken').value,
    telegram_channel_id: document.getElementById('settTelegramChannelId').value,
    gemini_api_key: document.getElementById('settGeminiKey').value,
    openai_api_key: document.getElementById('settOpenaiKey').value
  };

  try {
    await api.put('/settings', data);
    toast.success('Sazlawlar saqlandı!');
  } catch (e) { toast.error(e.message); }
};
