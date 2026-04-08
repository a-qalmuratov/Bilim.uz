// ============================================
// Bilim.uz — Auth (Login page logic)
// ============================================

document.addEventListener('DOMContentLoaded', () => {
  // If already authenticated, redirect
  if (api.isAuthenticated()) {
    const user = api.getUser();
    if (user) {
      redirectByRole(user.role);
      return;
    }
  }

  const form = document.getElementById('loginForm');
  const errorBox = document.getElementById('loginError');
  const errorText = document.getElementById('loginErrorText');
  const loginBtn = document.getElementById('loginBtn');
  const loginBtnText = document.getElementById('loginBtnText');
  const loginSpinner = document.getElementById('loginSpinner');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;

    if (!username || !password) {
      showError("Login hám parol kirgizin'");
      return;
    }

    // Show loading
    loginBtn.disabled = true;
    loginBtnText.textContent = 'Tekserilmekte...';
    loginSpinner.classList.remove('hidden');
    hideError();

    try {
      const result = await api.login(username, password);

      if (result && result.user) {
        toast.success(`Qosh kelipsiz, ${result.user.fullName}!`);

        // Smooth fade out
        const card = document.querySelector('.login-card');
        if (card) {
          card.style.opacity = '0';
          card.style.transform = 'translateY(-12px)';
        }

        setTimeout(() => {
          redirectByRole(result.user.role);
        }, 500);
      }
    } catch (error) {
      showError(error.message);

      // Shake the card on error
      const card = document.querySelector('.login-card');
      if (card) {
        card.classList.add('shake');
        setTimeout(() => card.classList.remove('shake'), 600);
      }
    } finally {
      loginBtn.disabled = false;
      loginBtnText.textContent = "Kirish";
      loginSpinner.classList.add('hidden');
    }
  });

  function showError(msg) {
    errorText.textContent = msg;
    errorBox.classList.remove('hidden');
  }

  function hideError() {
    errorBox.classList.add('hidden');
  }

  function redirectByRole(role) {
    if (role === 'developer') {
      window.location.href = '/developer.html';
    } else if (role === 'teacher') {
      window.location.href = '/teacher.html';
    } else {
      window.location.href = '/admin.html';
    }
  }

  // Password visibility toggle
  const toggleBtn = document.getElementById('togglePasswordBtn');
  const passField = document.getElementById('password');

  if (toggleBtn && passField) {
    toggleBtn.addEventListener('click', () => {
      const showing = passField.type === 'text';
      passField.type = showing ? 'password' : 'text';

      // Swap icon
      const icon = toggleBtn.querySelector('svg') || toggleBtn.querySelector('i');
      if (icon) {
        icon.setAttribute('data-lucide', showing ? 'eye' : 'eye-off');
        lucide.createIcons();
      }
    });
  }

  // Auto-focus username
  const uField = document.getElementById('username');
  if (uField) uField.focus();
});
