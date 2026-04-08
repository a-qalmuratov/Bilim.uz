// ============================================
// DarsAI — API Client
// ============================================

const API_BASE = '/api';

class ApiClient {
  constructor() {
    this.token = localStorage.getItem('darsai-token');
  }

  setToken(token) {
    this.token = token;
    if (token) {
      localStorage.setItem('darsai-token', token);
    } else {
      localStorage.removeItem('darsai-token');
    }
  }

  getToken() {
    return this.token || localStorage.getItem('darsai-token');
  }

  getUser() {
    const data = localStorage.getItem('darsai-user');
    return data ? JSON.parse(data) : null;
  }

  setUser(user) {
    if (user) {
      localStorage.setItem('darsai-user', JSON.stringify(user));
    } else {
      localStorage.removeItem('darsai-user');
    }
  }

  async request(method, endpoint, data = null) {
    const url = `${API_BASE}${endpoint}`;
    const headers = {
      'Content-Type': 'application/json',
    };

    const token = this.getToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const options = { method, headers };
    if (data && method !== 'GET') {
      options.body = JSON.stringify(data);
    }

    try {
      const response = await fetch(url, options);
      const result = await response.json();

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          this.logout();
          return;
        }
        throw new Error(result.error || 'Qaте júz berdi');
      }

      return result;
    } catch (error) {
      if (error.message === 'Failed to fetch') {
        throw new Error('Serverge ulana almadıq. Internet baylanısın tekserin\'.');
      }
      throw error;
    }
  }

  get(endpoint) { return this.request('GET', endpoint); }
  post(endpoint, data) { return this.request('POST', endpoint, data); }
  put(endpoint, data) { return this.request('PUT', endpoint, data); }
  delete(endpoint) { return this.request('DELETE', endpoint); }

  async login(username, password) {
    const result = await this.post('/auth/login', { username, password });
    if (result && result.token) {
      this.setToken(result.token);
      this.setUser(result.user);
    }
    return result;
  }

  logout() {
    this.setToken(null);
    this.setUser(null);
    window.location.href = '/';
  }

  isAuthenticated() {
    return !!this.getToken();
  }
}

// Toast notification system
class ToastManager {
  constructor() {
    this.container = null;
  }

  getContainer() {
    if (!this.container) {
      this.container = document.getElementById('toastContainer');
      if (!this.container) {
        this.container = document.createElement('div');
        this.container.className = 'toast-container';
        this.container.id = 'toastContainer';
        document.body.appendChild(this.container);
      }
    }
    return this.container;
  }

  show(message, type = 'info', duration = 4000) {
    const container = this.getContainer();
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;

    const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
    toast.innerHTML = `<span>${icons[type] || 'ℹ️'}</span><span>${message}</span>`;

    container.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('toast-exit');
      setTimeout(() => toast.remove(), 300);
    }, duration);
  }

  success(msg) { this.show(msg, 'success'); }
  error(msg) { this.show(msg, 'error'); }
  warning(msg) { this.show(msg, 'warning'); }
  info(msg) { this.show(msg, 'info'); }
}

// Global instances
window.api = new ApiClient();
window.toast = new ToastManager();
