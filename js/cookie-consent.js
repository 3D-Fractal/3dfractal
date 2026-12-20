/* ============================================================
   3D Fractal — Cookie Consent Manager (GDPR / Consent Mode v2)
   ============================================================ */
(function () {
  var STORAGE_KEY = '3df-consent';
  var banner = document.getElementById('cookieBanner');
  var panel = document.getElementById('cookieCustomizePanel');
  var analytics = document.getElementById('consentAnalytics');
  var customize = banner.querySelector('.cookie-btn--custom');
  var saved = null;
  var opener = null;

  /* ── Storage helpers — try localStorage, sessionStorage, cookie ── */
  function getConsent() {
    var raw = null;
    try { raw = localStorage.getItem(STORAGE_KEY); } catch (e) {}
    if (!raw) { try { raw = sessionStorage.getItem(STORAGE_KEY); } catch (e) {} }
    if (!raw) {
      try {
        var m = document.cookie.match('(^|;)\\s*' + STORAGE_KEY + '=([^;]+)');
        if (m) raw = decodeURIComponent(m[2]);
      } catch (e) {}
    }
    if (!raw) return null;
    // Self-heal: restore any missing layer
    try { if (!localStorage.getItem(STORAGE_KEY)) localStorage.setItem(STORAGE_KEY, raw); } catch (e) {}
    try { if (!sessionStorage.getItem(STORAGE_KEY)) sessionStorage.setItem(STORAGE_KEY, raw); } catch (e) {}
    try { return JSON.parse(raw); } catch (e) { return null; }
  }

  function saveConsent(obj) {
    var val = JSON.stringify(obj);
    try { localStorage.setItem(STORAGE_KEY, val); } catch (e) {}
    try { sessionStorage.setItem(STORAGE_KEY, val); } catch (e) {}
    try {
      var exp = new Date();
      exp.setFullYear(exp.getFullYear() + 1);
      document.cookie = STORAGE_KEY + '=' + encodeURIComponent(val) +
        '; expires=' + exp.toUTCString() + '; path=/; SameSite=Lax; Secure';
    } catch (e) {}
  }

  function applyConsent(obj) {
    if (typeof gtag === 'function') {
      gtag('consent', 'update', {
        analytics_storage:  obj.analytics ? 'granted' : 'denied',
        ad_storage:         'denied',
        ad_user_data:       'denied',
        ad_personalization: 'denied'
      });
    }
  }

  function setExpanded(open) {
    panel.style.display = open ? 'block' : 'none';
    customize.setAttribute('aria-expanded', String(open));
  }

  // A saved choice hides the first-visit prompt, but never blocks reopening preferences.
  function resetBanner() {
    analytics.checked = !!(saved && saved.analytics);
    setExpanded(false);
    banner.classList.toggle('is-open', !saved);
    if (saved) document.documentElement.setAttribute('data-consent', 'given');
    else document.documentElement.removeAttribute('data-consent');
  }

  function closePreferences() {
    resetBanner();
    if (opener) opener.focus();
    opener = null;
  }

  function choose(approved) {
    saved = { analytics: approved };
    saveConsent(saved);
    applyConsent(saved);
    closePreferences();
  }

  window.dfConsent = {
    acceptAll: function () { choose(true); },
    rejectAll: function () { choose(false); },
    saveCustom: function () { choose(analytics.checked); },

    customize: function () {
      setExpanded(panel.style.display !== 'block');
    },

    closePreferences: closePreferences,

    openPreferences: function () {
      opener = document.activeElement;
      analytics.checked = !!(saved && saved.analytics);
      banner.classList.add('is-open');
      setExpanded(true);
      analytics.focus();
    }
  };

  banner.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && panel.style.display === 'block') {
      if (!saved && !opener) customize.focus();
      closePreferences();
    }
  });

  function checkConsent() {
    opener = null;
    saved = getConsent();
    if (saved) applyConsent(saved);
    resetBanner();
  }

  // Run immediately (fresh load — banner element already exists in DOM above this script)
  checkConsent();

  // Also re-run on bfcache restore (iOS Safari back/forward navigation)
  window.addEventListener('pageshow', function (e) {
    if (e.persisted) checkConsent();
  });
})();
