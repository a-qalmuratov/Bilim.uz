// ============================================
// Bilim.uz — Teacher Panel Logic
// ============================================

document.addEventListener('DOMContentLoaded', () => {
  if (!api.isAuthenticated()) {
    window.location.href = '/';
    return;
  }
  const user = api.getUser();
  if (!user || user.role !== 'teacher') {
    api.logout();
    return;
  }

  document.getElementById('tUserName').textContent = user.fullName;
  document.getElementById('tUserAvatar').textContent = user.fullName.charAt(0).toUpperCase();

  showTeacherPage('dashboard');

  // Mobile menu
  document.getElementById('menuToggle').addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('open');
    document.getElementById('sidebarOverlay').classList.toggle('active');
  });
  document.getElementById('sidebarOverlay').addEventListener('click', () => {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebarOverlay').classList.remove('active');
  });
});

function refreshIcons() {
  if (window.lucide) setTimeout(() => lucide.createIcons(), 10);
}

// ─── Navigation ───
window.showTeacherPage = function(pageId) {
  document.querySelectorAll('.page-content').forEach(p => p.classList.add('hidden'));
  const page = document.getElementById(`tpage-${pageId}`);
  if (page) {
    page.classList.remove('hidden');
    page.style.animation = 'fadeIn 0.3s var(--ease-out)';
  }
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const navBtn = document.querySelector(`.nav-item[data-page="${pageId}"]`);
  if (navBtn) navBtn.classList.add('active');

  const titles = {
    'dashboard': ['Bas bet', 'Shaxsiy statistika hám maǵlıwmatlar'],
    'scores': ['Bahalarım', 'AI tahlili boyınsha barlıq bahalar'],
    'schedule': ['Sabaq jadvalı', 'Jıllıq sabaq rejesi boyınsha jadval'],
    'history': ['Sabaq tarıyxı', "Ótken sabaqlar hám AI tahlilleri"],
    'recommendations': ['AI usınısları', 'Sabaq sıpatın arttırıw boyınsha usınıslar'],
    'textbooks': ['Dársliklerim', 'Mektep dársliklerı hám oqıw materialları'],
    'plans': ['Dárs rejem', 'Jıllıq yamasa oylıq dárs rejesi'],
    'profile': ['Profilim', 'Shaxsiy maǵlıwmatlar']
  };
  const [title, sub] = titles[pageId] || ['', ''];
  document.getElementById('tPageTitle').textContent = title;
  document.getElementById('tPageSubtitle').textContent = sub;

  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebarOverlay').classList.remove('active');

  switch(pageId) {
    case 'dashboard': loadTeacherDashboard(); break;
    case 'scores': loadScores(); break;
    case 'schedule': loadSchedule(); break;
    case 'history': loadHistory(); break;
    case 'recommendations': loadRecommendations(); break;
    case 'textbooks': loadTeacherTextbooks(); break;
    case 'plans': loadPlans(); break;
    case 'profile': loadProfile(); break;
  }
};

// ─── Helper: Score Badge ───
function scoreBadge(score) {
  if (!score && score !== 0) return '<span class="badge">—</span>';
  let cls = 'badge-danger';
  if (score >= 85) cls = 'badge-success';
  else if (score >= 70) cls = 'badge-primary';
  else if (score >= 50) cls = 'badge-warning';
  return `<span class="badge ${cls}" style="font-size:1rem;padding:6px 14px;font-weight:800">${score}</span>`;
}

// ─── Dashboard ───
async function loadTeacherDashboard() {
  try {
    const stats = await api.get('/teacher/stats');

    document.getElementById('tDashStats').innerHTML = `
      <div class="stat-card">
        <div class="stat-icon primary" style="font-size:2rem">${scoreBadge(stats.avgScore)}</div>
        <div class="stat-info">
          <div class="stat-value">${stats.avgScore || '—'}</div>
          <div class="stat-label">Ortasha ball</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon success"><i data-lucide="book-open"></i></div>
        <div class="stat-info">
          <div class="stat-value">${stats.totalLessons}</div>
          <div class="stat-label">Jámí sabaqlar</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon accent"><i data-lucide="trophy"></i></div>
        <div class="stat-info">
          <div class="stat-value">${stats.bestLesson ? stats.bestLesson.overall_teacher_score : '—'}</div>
          <div class="stat-label">Eń joqarı ball</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon warning"><i data-lucide="alert-triangle"></i></div>
        <div class="stat-info">
          <div class="stat-value">${stats.worstLesson ? stats.worstLesson.overall_teacher_score : '—'}</div>
          <div class="stat-label">Eń tómen ball</div>
        </div>
      </div>
    `;

    // Score chart (simple bar chart with CSS)
    const chart = document.getElementById('tScoreChart');
    if (stats.scoreTrend && stats.scoreTrend.length > 0) {
      const maxScore = 100;
      chart.innerHTML = `
        <div style="display:flex;align-items:flex-end;gap:4px;height:180px;width:100%;padding:0 8px">
          ${stats.scoreTrend.map(s => {
            const h = Math.max(4, (s.overall_teacher_score / maxScore) * 160);
            const color = s.overall_teacher_score >= 85 ? 'var(--success-500)' : s.overall_teacher_score >= 70 ? 'var(--primary-500)' : s.overall_teacher_score >= 50 ? 'var(--warning-500)' : 'var(--danger-500)';
            return `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;min-width:0">
              <span style="font-size:0.625rem;color:var(--text-tertiary)">${s.overall_teacher_score}</span>
              <div style="width:100%;max-width:32px;height:${h}px;background:${color};border-radius:6px 6px 2px 2px;transition:height 0.5s;min-height:4px" title="${s.lesson_date} — ${s.class_name}: ${s.overall_teacher_score}"></div>
            </div>`;
          }).join('')}
        </div>
      `;
    } else {
      chart.innerHTML = '<div style="color:var(--text-tertiary);text-align:center;padding:32px">Hálí bahalar joq</div>';
    }

    // Recent lessons
    const recents = document.getElementById('tRecentLessons');
    if (stats.recentLessons && stats.recentLessons.length > 0) {
      recents.innerHTML = stats.recentLessons.map(l => `
        <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 0;border-bottom:1px solid var(--border-light)">
          <div>
            <strong>${l.topic || 'Temasız'}</strong>
            <div style="font-size:0.75rem;color:var(--text-tertiary)">${l.lesson_date} — <span class="badge badge-primary">${l.class_name}</span></div>
          </div>
          ${scoreBadge(l.overall_teacher_score)}
        </div>
      `).join('');
    } else {
      recents.innerHTML = '<div style="color:var(--text-tertiary);text-align:center;padding:24px">Hálí sabaqlar joq</div>';
    }

    refreshIcons();
  } catch (e) { toast.error(e.message); }
}

// ─── Scores ───
async function loadScores() {
  try {
    const lessons = await api.get('/teacher/lessons');
    const tbody = document.getElementById('tScoresBody');
    if (lessons.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--text-tertiary);padding:32px">Hálí bahalar joq</td></tr>';
      return;
    }
    tbody.innerHTML = lessons.map(l => `
      <tr>
        <td>${l.lesson_date}</td>
        <td><span class="badge badge-primary">${l.class_name}</span></td>
        <td><strong>${l.topic || l.planned_topic || '—'}</strong></td>
        <td>${scoreBadge(l.overall_teacher_score)}</td>
        <td><span class="badge ${l.status === 'analyzed' ? 'badge-success' : l.status === 'recording' ? 'badge-danger' : 'badge-warning'}">${
          l.status === 'analyzed' ? 'Tahlillengen' : l.status === 'recording' ? 'Jazılmaqta' : 'Islenbekte'
        }</span></td>
      </tr>
    `).join('');
    refreshIcons();
  } catch (e) { toast.error(e.message); }
}

// ─── Schedule ───
async function loadSchedule() {
  try {
    const schedule = await api.get('/teacher/schedule');
    const tbody = document.getElementById('tScheduleBody');
    if (schedule.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--text-tertiary);padding:32px">Sabaq rejesi hálí qosılmaǵan</td></tr>';
      return;
    }
    tbody.innerHTML = schedule.map(s => `
      <tr>
        <td>${s.lesson_number}</td>
        <td>${s.planned_date || '—'}</td>
        <td><span class="badge badge-primary">${s.class_name}</span></td>
        <td><strong>${s.topic}</strong></td>
        <td>${s.quarter || '—'}-shorak</td>
      </tr>
    `).join('');
  } catch (e) { toast.error(e.message); }
}

// ─── History ───
async function loadHistory() {
  try {
    const lessons = await api.get('/teacher/lessons');
    const container = document.getElementById('tHistoryList');
    if (lessons.length === 0) {
      container.innerHTML = '<div class="empty-state"><div class="empty-state-icon"><i data-lucide="history"></i></div><div class="empty-state-title">Hálí sabaqlar joq</div></div>';
      refreshIcons();
      return;
    }
    container.innerHTML = lessons.map(l => `
      <div class="card" style="margin-bottom:var(--space-md)">
        <div class="card-header" style="display:flex;justify-content:space-between;align-items:center">
          <span class="card-title">${l.topic || 'Temasız sabaq'}</span>
          ${scoreBadge(l.overall_teacher_score)}
        </div>
        <div style="padding:var(--space-md) var(--space-lg)">
          <div style="display:flex;gap:var(--space-lg);flex-wrap:wrap;margin-bottom:12px;font-size:0.875rem">
            <span><i data-lucide="calendar" style="width:14px;height:14px;display:inline"></i> ${l.lesson_date}</span>
            <span><span class="badge badge-primary">${l.class_name}</span></span>
            <span class="badge ${l.status === 'analyzed' ? 'badge-success' : 'badge-warning'}">${l.status === 'analyzed' ? 'Tahlillengen' : l.status}</span>
          </div>
          ${l.teacher_analysis_text ? `<div style="background:var(--bg-tertiary);border-left:3px solid var(--primary-500);padding:12px 16px;border-radius:var(--radius-md);font-size:0.875rem;color:var(--text-secondary);line-height:1.7">${l.teacher_analysis_text}</div>` : ''}
          ${l.overall_teacher_score ? `
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px;margin-top:12px">
              ${[
                ['Tayarlıq', l.teacher_preparation_score],
                ['Tema qamtıw', l.topic_coverage_score],
                ['Metodika', l.teaching_methodology_score],
                ['Oqıwshı qızıǵıwı', l.student_engagement_score],
                ['Kommunikatsiya', l.communication_score],
                ['Waqıt basqarıw', l.time_management_score]
              ].map(([name, val]) => val ? `<div style="background:var(--bg-tertiary);padding:8px 12px;border-radius:var(--radius-md);text-align:center"><div style="font-weight:800;font-size:1.125rem;color:${val >= 80 ? 'var(--success-500)' : val >= 60 ? 'var(--primary-500)' : 'var(--warning-500)'}">${val}</div><div style="font-size:0.6875rem;color:var(--text-tertiary)">${name}</div></div>` : '').filter(Boolean).join('')}
            </div>
          ` : ''}
        </div>
      </div>
    `).join('');
    refreshIcons();
  } catch (e) { toast.error(e.message); }
}

// ─── Recommendations ───
async function loadRecommendations() {
  try {
    const recs = await api.get('/teacher/recommendations');
    const container = document.getElementById('tRecsList');
    if (recs.length === 0) {
      container.innerHTML = '<div class="empty-state"><div class="empty-state-icon"><i data-lucide="lightbulb"></i></div><div class="empty-state-title">Hálí usınıslar joq</div><div class="empty-state-desc">AI sabaqlarıńızdı tahlillegennен keyin usınıslar payda boladı</div></div>';
      refreshIcons();
      return;
    }
    container.innerHTML = recs.map(r => `
      <div class="card" style="margin-bottom:var(--space-md);border-left:4px solid var(--accent-500)">
        <div style="padding:var(--space-lg)">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
            <div>
              <strong>${r.topic || 'Sabaq'}</strong>
              <span style="margin-left:8px;font-size:0.75rem;color:var(--text-tertiary)">${r.lesson_date} — ${r.class_name}</span>
            </div>
            ${scoreBadge(r.overall_teacher_score)}
          </div>
          <div style="background:var(--bg-tertiary);padding:16px;border-radius:var(--radius-md);font-size:0.9rem;line-height:1.8;color:var(--text-secondary)">
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;color:var(--accent-500);font-weight:700;font-size:0.8125rem">
              <i data-lucide="lightbulb" style="width:16px;height:16px"></i> AI usınısları
            </div>
            ${r.recommendations || 'Usınıslar joq'}
          </div>
        </div>
      </div>
    `).join('');
    refreshIcons();
  } catch (e) { toast.error(e.message); }
}

// ─── Profile ───
async function loadProfile() {
  try {
    const profile = await api.get('/teacher/profile');
    document.getElementById('tProfileBody').innerHTML = `
      <div style="padding:var(--space-lg)">
        <div style="text-align:center;margin-bottom:24px">
          <div style="width:80px;height:80px;border-radius:50%;background:var(--gradient-primary);display:flex;align-items:center;justify-content:center;color:white;font-size:2rem;font-weight:800;margin:0 auto 12px">${profile.full_name.charAt(0)}</div>
          <h2 style="font-size:1.25rem;font-weight:700">${profile.full_name}</h2>
          <p style="color:var(--text-secondary)">${profile.subject || ''}</p>
          <div style="margin-top:12px;padding:8px 16px;background:rgba(99,102,241,0.1);border-radius:var(--radius-md);font-size:0.75rem;color:var(--primary-400);display:inline-flex;align-items:center;gap:6px">
            <i data-lucide="lock" style="width:12px;height:12px"></i>
            Maǵlıwmatlar royxattan ótiwde kiritilgen — ózgertiw múmkin emes
          </div>
        </div>
        <div style="display:grid;gap:12px">
          ${[
            ['<i data-lucide="award"></i>', 'Malakası', profile.qualification || 'Kiritilmegen'],
            ['<i data-lucide="clock"></i>', 'Tajriyba', profile.experience_years ? `${profile.experience_years} jıl` : 'Kiritilmegen'],
            ['<i data-lucide="users"></i>', 'Sinflar', profile.classes_taught || 'Kiritilmegen'],
            ['<i data-lucide="phone"></i>', 'Telefon', profile.phone || 'Kiritilmegen'],
            ['<i data-lucide="mail"></i>', 'Email', profile.email || 'Kiritilmegen'],
            ['<i data-lucide="cake"></i>', 'Tuwılǵan sáne', profile.birth_date || 'Kiritilmegen'],
            ['<i data-lucide="briefcase"></i>', 'Ishke qabıllanǵan', profile.hire_date || 'Kiritilmegen']
          ].map(([icon, label, value]) => `
            <div style="display:flex;align-items:center;gap:12px;padding:12px 16px;background:var(--bg-tertiary);border-radius:var(--radius-md)">
              <div style="color:var(--primary-500);flex-shrink:0">${icon}</div>
              <div>
                <div style="font-size:0.6875rem;color:var(--text-tertiary);text-transform:uppercase;letter-spacing:0.05em">${label}</div>
                <div style="font-weight:600">${value}</div>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
    refreshIcons();
  } catch (e) { toast.error(e.message); }
}

// ─── Textbooks ───
async function loadTeacherTextbooks() {
  try {
    const data = await api.get('/teacher/textbooks');
    const container = document.getElementById('tTextbooksList');
    if (data.length === 0) {
      container.innerHTML = '<div style="text-align:center;color:var(--text-tertiary);padding:32px"><i data-lucide="book-copy" style="width:48px;height:48px;margin-bottom:12px;opacity:0.3"></i><div>Hálí dárslikler júklenmegen</div><div style="font-size:0.8125rem;margin-top:4px">Joqarıdaǵı "Dárslik júklew" túymesín basıń</div></div>';
      refreshIcons();
      return;
    }
    container.innerHTML = data.map(t => {
      const ext = (t.file_name || '').split('.').pop().toUpperCase();
      const size = t.file_size ? (t.file_size / 1024 / 1024).toFixed(1) + ' MB' : '';
      const icon = ext === 'PDF' ? '📕' : ext === 'DOC' || ext === 'DOCX' ? '📘' : ext === 'XLS' || ext === 'XLSX' ? '📗' : '📄';
      return `
        <div style="display:flex;align-items:center;gap:12px;padding:12px 0;border-bottom:1px solid var(--border-light)">
          <div style="font-size:2rem">${icon}</div>
          <div style="flex:1;min-width:0">
            <div style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${t.title}</div>
            <div style="font-size:0.75rem;color:var(--text-tertiary)">${t.subject || ''} ${t.class_name ? '• ' + t.class_name : ''} • ${ext} • ${size}</div>
          </div>
          <a href="${t.file_path}" target="_blank" class="btn btn-ghost btn-sm" title="Ashıw">
            <i data-lucide="external-link" style="width:16px;height:16px"></i>
          </a>
        </div>
      `;
    }).join('');
    refreshIcons();
  } catch (e) { toast.error(e.message); }
}

window.uploadTeacherTextbook = async function(e) {
  e.preventDefault();
  const formData = new FormData();
  formData.append('title', document.getElementById('tbTitle').value);
  formData.append('subject', document.getElementById('tbSubject').value);
  formData.append('class_name', document.getElementById('tbClass').value);
  formData.append('file', document.getElementById('tbFile').files[0]);

  try {
    const token = localStorage.getItem('darsai-token');
    const res = await fetch('/api/teacher/textbooks', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: formData
    });
    if (!res.ok) { const err = await res.json(); throw new Error(err.error); }
    toast.success('Dárslik júklendi!');
    document.getElementById('tbUploadForm').classList.add('hidden');
    e.target.reset();
    loadTeacherTextbooks();
  } catch (err) { toast.error(err.message); }
};

// ─── Plans ───
async function loadPlans() {
  try {
    const plans = await api.get('/teacher/plans');
    const container = document.getElementById('tPlansList');
    if (plans.length === 0) {
      container.innerHTML = '<div style="text-align:center;color:var(--text-tertiary);padding:32px"><i data-lucide="notebook-pen" style="width:48px;height:48px;margin-bottom:12px;opacity:0.3"></i><div>Hálí dárs rejesi qosılmaǵan</div><div style="font-size:0.8125rem;margin-top:4px">"Qolda qosıw" yamasa "Fayl júklew" arqalı reja qosıń</div></div>';
      refreshIcons();
      return;
    }
    container.innerHTML = plans.map(p => {
      if (p.is_file) {
        const ext = (p.file_name || '').split('.').pop().toUpperCase();
        return `
          <div style="display:flex;align-items:center;gap:12px;padding:14px 0;border-bottom:1px solid var(--border-light)">
            <div style="font-size:2rem">📎</div>
            <div style="flex:1">
              <div style="font-weight:600">${p.topic}</div>
              <div style="font-size:0.75rem;color:var(--text-tertiary)">${p.class_name} • ${ext} fayl • ${p.created_at?.split('T')[0] || ''}</div>
            </div>
            <a href="${p.file_path}" target="_blank" class="btn btn-ghost btn-sm" title="Ashıw">
              <i data-lucide="external-link" style="width:16px;height:16px"></i>
            </a>
            <button class="btn btn-ghost btn-sm" onclick="deletePlan(${p.id})" title="Óshiriw">
              <i data-lucide="trash-2" style="width:16px;height:16px"></i>
            </button>
          </div>
        `;
      }
      return `
        <div style="padding:14px 0;border-bottom:1px solid var(--border-light)">
          <div style="display:flex;align-items:center;justify-content:space-between">
            <div>
              <div style="font-weight:700;font-size:1rem">${p.topic}</div>
              <div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:6px;font-size:0.8125rem;color:var(--text-secondary)">
                <span><span class="badge badge-primary">${p.class_name}</span></span>
                <span>📅 ${p.plan_date}</span>
                ${p.start_time ? `<span>🕐 ${p.start_time}${p.end_time ? ' — ' + p.end_time : ''}</span>` : ''}
                ${p.days_of_week ? `<span>📆 Kúnler: ${p.days_of_week}</span>` : ''}
              </div>
              ${p.notes ? `<div style="margin-top:6px;font-size:0.8125rem;color:var(--text-tertiary);font-style:italic">💡 ${p.notes}</div>` : ''}
            </div>
            <button class="btn btn-ghost btn-sm" onclick="deletePlan(${p.id})" title="Óshiriw">
              <i data-lucide="trash-2" style="width:16px;height:16px"></i>
            </button>
          </div>
        </div>
      `;
    }).join('');
    refreshIcons();
  } catch (e) { toast.error(e.message); }
}

window.addManualPlan = async function(e) {
  e.preventDefault();
  try {
    await api.post('/teacher/plans', {
      class_name: document.getElementById('planClass').value,
      plan_date: document.getElementById('planDate').value,
      start_time: document.getElementById('planStart').value,
      end_time: document.getElementById('planEnd').value,
      topic: document.getElementById('planTopic').value,
      days_of_week: document.getElementById('planDays').value,
      notes: document.getElementById('planNotes').value
    });
    toast.success('Reja qosıldı!');
    document.getElementById('planManualForm').classList.add('hidden');
    e.target.reset();
    document.getElementById('planStart').value = '11:00';
    document.getElementById('planEnd').value = '12:45';
    loadPlans();
  } catch (err) { toast.error(err.message); }
};

window.uploadPlanFile = async function(e) {
  e.preventDefault();
  const formData = new FormData();
  formData.append('title', document.getElementById('planFileTitle').value);
  formData.append('class_name', document.getElementById('planFileClass').value);
  formData.append('file', document.getElementById('planFile').files[0]);

  try {
    const token = localStorage.getItem('darsai-token');
    const res = await fetch('/api/teacher/plans/upload', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: formData
    });
    if (!res.ok) { const err = await res.json(); throw new Error(err.error); }
    toast.success('Reja faylı júklendi!');
    document.getElementById('planFileForm').classList.add('hidden');
    e.target.reset();
    loadPlans();
  } catch (err) { toast.error(err.message); }
};

window.deletePlan = async function(id) {
  if (!confirm('Bul rejanı óshiresiz be?')) return;
  try {
    await api.delete(`/teacher/plans/${id}`);
    toast.success('Reja óshirildi');
    loadPlans();
  } catch (e) { toast.error(e.message); }
};
