// ============================================
// Bilim.uz — Admin Panel Logic (Clean)
// ============================================

function refreshIcons() {
  if (window.lucide) setTimeout(() => lucide.createIcons(), 10);
}

document.addEventListener('DOMContentLoaded', () => {
  // Auth check
  if (!api.isAuthenticated()) {
    window.location.href = '/';
    return;
  }
  const user = api.getUser();
  if (!user) { api.logout(); return; }

  // Update UI with user info
  document.getElementById('userName').textContent = user.fullName;
  document.getElementById('userAvatar').textContent = user.fullName.charAt(0).toUpperCase();

  // Set today's date
  const today = new Date().toISOString().split('T')[0];
  document.getElementById('globalDatePicker').value = today;

  // Initialize
  loadDashboard();
  loadTeachersView();
  loadStudentsView();

  // Date picker change
  document.getElementById('globalDatePicker').addEventListener('change', (e) => {
    loadLessonsByDate(e.target.value);
  });

  // Students class filter
  document.getElementById('studentClassFilter').addEventListener('change', (e) => {
    loadStudentsView(e.target.value);
  });

  // Mobile menu
  document.getElementById('menuToggle').addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('open');
    document.getElementById('sidebarOverlay').classList.toggle('active');
  });
  document.getElementById('sidebarOverlay').addEventListener('click', () => {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebarOverlay').classList.remove('active');
  });

  // Load initial date lessons
  loadLessonsByDate(today);
});

// ─── Page Navigation ───
window.showPage = function(pageId) {
  document.querySelectorAll('.page-content').forEach(p => p.classList.add('hidden'));
  const page = document.getElementById(`page-${pageId}`);
  if (page) {
    page.classList.remove('hidden');
    page.style.animation = 'fadeIn 0.3s var(--ease-out)';
  }
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const navBtn = document.querySelector(`.nav-item[data-page="${pageId}"]`);
  if (navBtn) navBtn.classList.add('active');

  const titles = {
    'dashboard': ['Bas bet', 'Sabaq tahlilları hám statistika'],
    'lessons': ['Sabaqlar', 'Sáne boyınsha sabaqlar dizimi'],
    'analysis': ['Sabaq tahlili', 'Sabaqtıń tolıq AI tahlili'],
    'teachers-view': ['Oqıtıwshılar', 'Barsha oqıtıwshılar dizimi'],
    'students-view': ['Oqıwshılar', 'Barsha oqıwshılar dizimi'],
    'curriculum-view': ['Sabaq rejesi', 'Jıllıq sabaq rejesi'],
  };
  const [title, sub] = titles[pageId] || ['', ''];
  document.getElementById('pageTitle').textContent = title;
  document.getElementById('pageSubtitle').textContent = sub;

  // Close mobile sidebar
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebarOverlay').classList.remove('active');
};

window.handleLogout = function() {
  api.logout();
};

// ─── Dashboard ───
async function loadDashboard() {
  try {
    const [teachers, students, lessons] = await Promise.all([
      api.get('/teachers'),
      api.get('/students'),
      api.get('/lessons'),
    ]);

    const analyzedLessons = lessons.filter(l => l.status === 'analyzed');
    const avgScore = analyzedLessons.length > 0
      ? Math.round(analyzedLessons.reduce((sum, l) => sum + (l.overall_teacher_score || 0), 0) / analyzedLessons.length)
      : 0;

    document.getElementById('dashboardStats').innerHTML = `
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
        <div class="stat-icon accent"><i data-lucide="book-open"></i></div>
        <div class="stat-info">
          <div class="stat-value">${lessons.length}</div>
          <div class="stat-label">Jámi sabaqlar</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon warning"><i data-lucide="star"></i></div>
        <div class="stat-info">
          <div class="stat-value">${avgScore}<span style="font-size:0.75rem;opacity:0.6">/100</span></div>
          <div class="stat-label">Ortasha ball</div>
        </div>
      </div>
    `;
    refreshIcons();

    // Recent lessons
    const recent = lessons.slice(0, 5);
    renderLessonCards(recent, 'recentLessons');

  } catch (error) {
    toast.error(error.message);
  }
}

// ─── Load Lessons by Date ───
async function loadLessonsByDate(date) {
  try {
    const lessons = await api.get(`/lessons?date=${date}`);
    renderLessonCards(lessons, 'lessonsList');
    renderLessonCards(lessons, 'recentLessons');
  } catch (error) {
    toast.error(error.message);
  }
}

function renderLessonCards(lessons, containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;

  if (lessons.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon"><i data-lucide="book-open"></i></div>
        <div class="empty-state-title">Sabaq tabılmadı</div>
        <div class="empty-state-desc">Bul sánede heshqanday sabaq jazılmaǵan</div>
      </div>
    `;
    refreshIcons();
    return;
  }

  container.innerHTML = lessons.map(lesson => {
    const score = lesson.overall_teacher_score || 0;
    const scoreClass = score >= 85 ? 'excellent' : score >= 70 ? 'good' : score >= 50 ? 'average' : 'poor';
    const statusBadge = lesson.status === 'analyzed' ? '<span class="badge badge-success">Tahlil qılınǵan</span>' :
                       lesson.status === 'processing' ? '<span class="badge badge-warning">Islenbekte</span>' :
                       lesson.status === 'recording' ? '<span class="badge badge-danger">Jazılmaqta</span>' :
                       '<span class="badge badge-danger">Qátelik</span>';

    return `
      <div class="lesson-card" onclick="viewLessonAnalysis(${lesson.id})">
        <div class="lesson-score-badge ${scoreClass}">${score}</div>
        <div class="lesson-info">
          <div class="lesson-topic">${lesson.topic || lesson.planned_topic || 'Tema belgilenbeǵen'}</div>
          <div class="lesson-meta">
            <span class="lesson-meta-item"><i data-lucide="user" style="width:14px;height:14px"></i> ${lesson.teacher_name || 'Belgisiz'}</span>
            <span class="lesson-meta-item"><i data-lucide="calendar" style="width:14px;height:14px"></i> ${lesson.lesson_date}</span>
            <span class="lesson-meta-item"><i data-lucide="clock" style="width:14px;height:14px"></i> ${lesson.start_time || ''} - ${lesson.end_time || ''}</span>
            <span class="lesson-meta-item">${lesson.class_name}</span>
            ${statusBadge}
          </div>
        </div>
        <div class="lesson-stats">
          <div class="lesson-mini-stat">
            <div class="lesson-mini-stat-value">${lesson.total_students || '-'}</div>
            <div class="lesson-mini-stat-label">Oqıwshı</div>
          </div>
          <div class="lesson-mini-stat">
            <div class="lesson-mini-stat-value">${lesson.active_students || '-'}</div>
            <div class="lesson-mini-stat-label">Aktiv</div>
          </div>
          <div class="lesson-mini-stat">
            <div class="lesson-mini-stat-value">${lesson.avg_understanding_percent ? Math.round(lesson.avg_understanding_percent) + '%' : '-'}</div>
            <div class="lesson-mini-stat-label">Túsiniw</div>
          </div>
        </div>
      </div>
    `;
  }).join('');
  refreshIcons();
}

// ─── View Full Lesson Analysis ───
window.viewLessonAnalysis = async function(lessonId) {
  showPage('analysis');
  const container = document.getElementById('analysisContent');
  container.innerHTML = `<div class="page-loader"><div class="spinner"></div><span>Tahlil júklenip atır...</span></div>`;

  try {
    const data = await api.get(`/lessons/${lessonId}`);
    if (!data || !data.lesson) {
      container.innerHTML = '<div class="empty-state"><div class="empty-state-icon"><i data-lucide="x-circle"></i></div><div class="empty-state-title">Sabaq tabılmadı</div></div>';
      refreshIcons();
      return;
    }

    const { lesson, analysis, studentAnalyses } = data;

    if (!analysis) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon"><i data-lucide="hourglass"></i></div>
          <div class="empty-state-title">Tahlil tayın emes</div>
          <div class="empty-state-desc">Bul sabaq hálí AI tárepinen tahlil qılınbaǵan</div>
        </div>
      `;
      refreshIcons();
      return;
    }

    container.innerHTML = renderFullAnalysis(lesson, analysis, studentAnalyses);
    refreshIcons();
    setTimeout(() => animateScoreCircles(), 100);

  } catch (error) {
    toast.error(error.message);
    container.innerHTML = `<div class="empty-state"><div class="empty-state-icon"><i data-lucide="x-circle"></i></div><div class="empty-state-title">${error.message}</div></div>`;
    refreshIcons();
  }
};

function renderFullAnalysis(lesson, analysis, studentAnalyses) {
  const scores = [
    { key: 'teacher_preparation_score', label: 'Tayarlıq', icon: 'clipboard-pen', description: 'Sabaqqa qanshama tayarlanǵan' },
    { key: 'topic_coverage_score', label: 'Temanı ashıw', icon: 'book-open-check', description: 'Temanı qanshama tolıq ashıp bergen' },
    { key: 'plan_adherence_score', label: 'Rejege moslik', icon: 'list-checks', description: "Sabaq rejesindegi temag'a moslik" },
    { key: 'teaching_methodology_score', label: 'Usıl', icon: 'brain', description: 'Oqıtıw metodikası' },
    { key: 'student_engagement_score', label: 'Jelplewshlik', icon: 'target', description: 'Oqıwshılardı ózine tarta alıwı' },
    { key: 'board_usage_score', label: 'Doska', icon: 'monitor', description: 'Elektron doskanı paydalanıw' },
    { key: 'communication_score', label: 'Muláqat', icon: 'messages-square', description: 'Muláqat kónikpesi' },
    { key: 'time_management_score', label: 'Waqıt', icon: 'timer', description: 'Waqıttı basqarıw' },
  ];

  const overallScore = analysis.overall_teacher_score || 0;
  const overallColor = overallScore >= 85 ? '#10B981' : overallScore >= 70 ? '#06B6D4' : overallScore >= 50 ? '#F59E0B' : '#EF4444';

  return `
    <!-- Lesson Info Header -->
    <div class="card mb-lg" style="background:var(--gradient-hero);color:white;border:none;">
      <div class="flex items-center gap-lg" style="flex-wrap:wrap">
        <div style="flex:1;min-width:250px">
          <h2 style="margin-bottom:var(--space-xs);color:white">${lesson.topic || lesson.planned_topic || 'Tema'}</h2>
          <div style="display:flex;gap:var(--space-lg);flex-wrap:wrap;opacity:0.85;font-size:0.875rem">
            <span>${lesson.teacher_name || ''}</span>
            <span>${lesson.lesson_date}</span>
            <span>${lesson.start_time || ''} - ${lesson.end_time || ''}</span>
            <span>${lesson.class_name}</span>
          </div>
        </div>
        <div style="text-align:center">
          <div style="font-size:3.5rem;font-weight:900;font-family:var(--font-mono);line-height:1">${overallScore}</div>
          <div style="font-size:0.875rem;opacity:0.85;margin-top:4px">Ulıwma ball / 100</div>
        </div>
      </div>
    </div>

    <!-- Score Gauges -->
    <div class="analysis-section">
      <div class="section-header">
        <h3 class="section-title"><i data-lucide="bar-chart" style="width:20px;height:20px"></i> Oqıtıwshı bahası (100 ballıq sistema)</h3>
      </div>
      <div class="gauge-grid stagger">
        ${scores.map(s => {
          const val = analysis[s.key] || 0;
          const color = val >= 85 ? '#10B981' : val >= 70 ? '#06B6D4' : val >= 50 ? '#F59E0B' : '#EF4444';
          const circumference = 2 * Math.PI * 48;
          const offset = circumference - (val / 100) * circumference;
          return `
            <div class="gauge-item" title="${s.description}">
              <div class="score-circle">
                <svg viewBox="0 0 120 120">
                  <circle class="track" cx="60" cy="60" r="48"></circle>
                  <circle class="progress" cx="60" cy="60" r="48"
                    stroke="${color}"
                    stroke-dasharray="${circumference}"
                    stroke-dashoffset="${circumference}"
                    data-target-offset="${offset}"></circle>
                </svg>
                <div class="score-value" style="color:${color}">${val}</div>
              </div>
              <div class="score-label"><i data-lucide="${s.icon}" style="width:14px;height:14px"></i> ${s.label}</div>
            </div>
          `;
        }).join('')}
      </div>
    </div>

    <!-- Tabs -->
    <div class="tabs">
      <button class="tab-btn active" onclick="switchTab('teacher-analysis', this)">Oqıtıwshı</button>
      <button class="tab-btn" onclick="switchTab('class-analysis', this)">Klass</button>
      <button class="tab-btn" onclick="switchTab('students-analysis', this)">Oqıwshılar</button>
      <button class="tab-btn" onclick="switchTab('board-analysis', this)">Doska</button>
      <button class="tab-btn" onclick="switchTab('recommendations', this)">Usınıslar</button>
    </div>

    <!-- Tab: Teacher Analysis -->
    <div class="tab-content active" id="tab-teacher-analysis">
      <div class="analysis-card">
        <div class="analysis-card-header"><i data-lucide="clipboard-pen" style="width:18px;height:18px"></i> Oqıtıwshı tahlili — dálil hám bahalar</div>
        <div class="analysis-card-body">
          <div class="analysis-text">${formatAnalysisText(analysis.teacher_analysis_text)}</div>
          ${analysis.plan_comparison_text ? `
            <div class="analysis-evidence" style="margin-top:var(--space-lg)">
              <strong>Reja salıstırması:</strong><br>
              ${formatAnalysisText(analysis.plan_comparison_text)}
            </div>
          ` : ''}
          ${analysis.speech_analysis ? `
            <div class="analysis-evidence" style="margin-top:var(--space-md)">
              <strong>Nutq tahlili:</strong><br>
              ${formatAnalysisText(analysis.speech_analysis)}
            </div>
          ` : ''}
        </div>
      </div>
    </div>

    <!-- Tab: Class Analysis -->
    <div class="tab-content" id="tab-class-analysis">
      <div class="grid grid-3 gap-lg mb-lg stagger">
        <div class="stat-card">
          <div class="stat-icon primary"><i data-lucide="users"></i></div>
          <div class="stat-info">
            <div class="stat-value">${analysis.total_students || 0}</div>
            <div class="stat-label">Jámi oqıwshı</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon success"><i data-lucide="check-circle-2"></i></div>
          <div class="stat-info">
            <div class="stat-value">${analysis.active_students || 0}</div>
            <div class="stat-label">Aktiv oqıwshılar</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon danger"><i data-lucide="x-circle"></i></div>
          <div class="stat-info">
            <div class="stat-value">${analysis.passive_students || 0}</div>
            <div class="stat-label">Passiv oqıwshılar</div>
          </div>
        </div>
      </div>

      <div class="card mb-lg">
        <div class="card-header">
          <span class="card-title"><i data-lucide="trending-up" style="width:16px;height:16px"></i> Ortasha túsiniw darejesi</span>
          <span class="font-mono font-bold">${Math.round(analysis.avg_understanding_percent || 0)}%</span>
        </div>
        <div class="progress-bar" style="height:12px">
          <div class="progress-fill ${(analysis.avg_understanding_percent || 0) >= 70 ? 'success' : (analysis.avg_understanding_percent || 0) >= 50 ? 'warning' : 'danger'}"
               style="width:${analysis.avg_understanding_percent || 0}%"></div>
        </div>
      </div>

      <div class="analysis-card">
        <div class="analysis-card-header"><i data-lucide="bar-chart" style="width:18px;height:18px"></i> Klass tahlili</div>
        <div class="analysis-card-body">
          <div class="analysis-text">${formatAnalysisText(analysis.class_analysis_text)}</div>
        </div>
      </div>
    </div>

    <!-- Tab: Individual Students -->
    <div class="tab-content" id="tab-students-analysis">
      <div class="table-container">
        <table class="table">
          <thead>
            <tr>
              <th>#</th><th>Oqıwshı atı</th><th>Diqqat</th><th>Túsiniw</th><th>Qatnasıw</th><th>Monitor</th><th>Ulıwma</th><th>AI bahası</th>
            </tr>
          </thead>
          <tbody>
            ${(studentAnalyses || []).map((sa, i) => {
              const overallC = sa.overall_score >= 85 ? 'success' : sa.overall_score >= 70 ? 'primary' : sa.overall_score >= 50 ? 'warning' : 'danger';
              return `
                <tr>
                  <td>${i + 1}</td>
                  <td><strong>${sa.student_name}</strong></td>
                  <td>${renderMiniBar(sa.attention_score)}</td>
                  <td>${renderMiniBar(sa.understanding_score)}</td>
                  <td>${renderMiniBar(sa.participation_score)}</td>
                  <td>${renderMiniBar(sa.monitor_activity_score)}</td>
                  <td><span class="badge badge-${overallC}">${sa.overall_score}%</span></td>
                  <td style="max-width:250px;font-size:0.8125rem;color:var(--text-secondary)">${sa.ai_comment || '-'}</td>
                </tr>
              `;
            }).join('')}
            ${(!studentAnalyses || studentAnalyses.length === 0) ? '<tr><td colspan="8" style="text-align:center;padding:var(--space-xl);color:var(--text-tertiary)">Oqıwshılar tahlili joq</td></tr>' : ''}
          </tbody>
        </table>
      </div>
    </div>

    <!-- Tab: Board -->
    <div class="tab-content" id="tab-board-analysis">
      <div class="analysis-card">
        <div class="analysis-card-header"><i data-lucide="monitor" style="width:18px;height:18px"></i> Elektron doska tahlili</div>
        <div class="analysis-card-body">
          <div class="analysis-text">${formatAnalysisText(analysis.board_content_summary)}</div>
        </div>
      </div>
    </div>

    <!-- Tab: Recommendations -->
    <div class="tab-content" id="tab-recommendations">
      <div class="analysis-card">
        <div class="analysis-card-header"><i data-lucide="lightbulb" style="width:18px;height:18px"></i> AI usınısları hám tawsiyalar</div>
        <div class="analysis-card-body">
          <div class="analysis-text">${formatAnalysisText(analysis.recommendations)}</div>
        </div>
      </div>
    </div>
  `;
}

function renderMiniBar(value) {
  const v = value || 0;
  const color = v >= 85 ? 'var(--success-500)' : v >= 70 ? 'var(--accent-500)' : v >= 50 ? 'var(--warning-500)' : 'var(--danger-500)';
  return `
    <div style="display:flex;align-items:center;gap:6px">
      <div style="width:50px;height:5px;background:var(--border-color);border-radius:4px;overflow:hidden">
        <div style="width:${v}%;height:100%;background:${color};border-radius:4px;transition:width 1s var(--ease-out)"></div>
      </div>
      <span class="font-mono text-xs">${v}%</span>
    </div>
  `;
}

function formatAnalysisText(text) {
  if (!text) return '<span style="color:var(--text-tertiary)">Maǵlıwmat joq</span>';
  return text
    .replace(/\n/g, '<br>')
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/__(.*?)__/g, '<em>$1</em>');
}

// ─── Tab Switching ───
window.switchTab = function(tabId, btn) {
  document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));

  const tab = document.getElementById(`tab-${tabId}`);
  if (tab) {
    tab.classList.add('active');
    if (btn) btn.classList.add('active');
  }
};

// ─── Animate Score Circles ───
function animateScoreCircles() {
  document.querySelectorAll('.progress[data-target-offset]').forEach(circle => {
    const targetOffset = parseFloat(circle.getAttribute('data-target-offset'));
    setTimeout(() => {
      circle.style.strokeDashoffset = targetOffset;
    }, 200);
  });
}

// ─── Load Teachers View ───
async function loadTeachersView() {
  try {
    const teachers = await api.get('/teachers');
    const tbody = document.getElementById('teachersTableBody');
    tbody.innerHTML = teachers.map((t, i) => `
      <tr>
        <td>${i + 1}</td>
        <td><strong>${t.full_name}</strong></td>
        <td>${t.subject || '-'}</td>
        <td>${t.phone || '-'}</td>
        <td>${t.email || '-'}</td>
      </tr>
    `).join('');
  } catch (error) {
    toast.error(error.message);
  }
}

// ─── Load Students View ───
async function loadStudentsView(className = '') {
  try {
    const endpoint = className ? `/students?class_name=${encodeURIComponent(className)}` : '/students';
    const students = await api.get(endpoint);
    const tbody = document.getElementById('studentsTableBody');
    tbody.innerHTML = students.map((s, i) => `
      <tr>
        <td>${i + 1}</td>
        <td><strong>${s.full_name}</strong></td>
        <td><span class="badge badge-primary">${s.class_name}</span></td>
        <td>${s.seat_number || '-'}</td>
      </tr>
    `).join('');

    // Load classes for filter
    const classes = await api.get('/students/classes');
    const filter = document.getElementById('studentClassFilter');
    const currentVal = filter.value;
    filter.innerHTML = '<option value="">Barlıq klasslar</option>' +
      classes.map(c => `<option value="${c}" ${c === currentVal ? 'selected' : ''}>${c}</option>`).join('');
  } catch (error) {
    toast.error(error.message);
  }
}
