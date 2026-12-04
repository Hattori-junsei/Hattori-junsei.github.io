(function () {
  const STORAGE_KEY = 'preferred-lang';
  const langToggle = document.getElementById('lang-toggle');
  const menuToggle = document.getElementById('menu-toggle');
  const navLinks = document.getElementById('nav-links');
  const toastEl = document.getElementById('toast');
  let toastTimer = null;

  function setLanguage(lang) {
    const normalized = lang === 'en' ? 'en' : 'ja';
    document.body.setAttribute('data-lang', normalized);
    document.documentElement.setAttribute('lang', normalized);
    try {
      localStorage.setItem(STORAGE_KEY, normalized);
    } catch (_) {
      // Ignore storage errors in restricted environments
    }
  }

  // Initialize language from saved preference
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'ja') {
      setLanguage(saved);
    }
  } catch (_) {
    // Default stays 'ja'
  }

  if (langToggle) {
    langToggle.addEventListener('click', function () {
      const current = document.body.getAttribute('data-lang');
      setLanguage(current === 'ja' ? 'en' : 'ja');
    });
  }

  if (menuToggle && navLinks) {
    menuToggle.addEventListener('click', function () {
      const isOpen = navLinks.classList.toggle('open');
      menuToggle.setAttribute('aria-expanded', String(isOpen));
    });

    navLinks.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        navLinks.classList.remove('open');
        menuToggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.classList.remove('show');
    }, 2400);
  }

  document.querySelectorAll('.copy-email-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const email = btn.getAttribute('data-email');
      if (!email) return;
      const lang = document.body.getAttribute('data-lang');
      const successMsg = lang === 'en' ? 'Copied email address!' : 'メールアドレスをコピーしました';

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(email).then(
          function () { showToast(successMsg); },
          function () { window.location.href = 'mailto:' + email; }
        );
      } else {
        window.location.href = 'mailto:' + email;
      }
    });
  });
})();
