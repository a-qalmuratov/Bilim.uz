// ============================================
// Bilim.uz — Theme Manager (Kun/Tun rejimi)
// ============================================

(function() {
  const THEME_KEY = 'bilim-theme';

  function getStoredTheme() {
    return localStorage.getItem(THEME_KEY) || 'dark';
  }

  function setTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);

    // Sync all checkbox-based theme toggles
    document.querySelectorAll('.theme-checkbox').forEach(cb => {
      cb.checked = (theme === 'light');
    });

    // Sync button-based theme toggles
    document.querySelectorAll('[data-theme-toggle]').forEach(btn => {
      const sunIcon = btn.querySelector('.theme-icon-sun');
      const moonIcon = btn.querySelector('.theme-icon-moon');
      if (sunIcon && moonIcon) {
        sunIcon.style.display = theme === 'dark' ? 'block' : 'none';
        moonIcon.style.display = theme === 'light' ? 'block' : 'none';
      }
    });
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || 'dark';
    setTheme(current === 'dark' ? 'light' : 'dark');
  }

  // Apply theme immediately (before DOM ready) to prevent flash
  setTheme(getStoredTheme());

  // Expose globally
  window.BilimTheme = { setTheme, toggleTheme, getStoredTheme };

  // Auto-bind toggle elements after DOM loads
  document.addEventListener('DOMContentLoaded', () => {
    // Checkbox toggles
    document.querySelectorAll('.theme-checkbox').forEach(cb => {
      cb.checked = (getStoredTheme() === 'light');
      cb.addEventListener('change', (e) => {
        setTheme(e.target.checked ? 'light' : 'dark');
      });
    });

    // Button toggles
    document.querySelectorAll('[data-theme-toggle]').forEach(btn => {
      btn.addEventListener('click', toggleTheme);
    });
  });
})();
