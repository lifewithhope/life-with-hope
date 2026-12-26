import { supabase } from './supabase-client.js';

const message = (text, type = 'info') => {
  const el = document.getElementById('formMessage');
  if (!el) return;
  el.className = `alert alert-${type}`;
  el.textContent = text;
  el.classList.remove('d-none');
};

const registerForm = document.getElementById('registerForm');
if (registerForm) {
  registerForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = registerForm.querySelector('button[type="submit"]');
    button.disabled = true;
    const fullName = document.getElementById('fullName').value.trim();
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;
    const consent = document.getElementById('privacyConsent').checked;
    if (!consent) { message('Please read and accept the privacy notice before creating an account.', 'warning'); button.disabled = false; return; }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName }, emailRedirectTo: `${window.location.origin}/pages/dashboard.html` }
    });
    if (error) message(error.message, 'danger');
    else if (data.session) window.location.href = 'dashboard.html';
    else message('Account created. Please check your email for the confirmation link, then log in.', 'success');
    button.disabled = false;
  });
}

const loginForm = document.getElementById('loginForm');
if (loginForm) {
  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = loginForm.querySelector('button[type="submit"]');
    button.disabled = true;
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) message(error.message, 'danger');
    else window.location.href = 'dashboard.html';
    button.disabled = false;
  });
}
