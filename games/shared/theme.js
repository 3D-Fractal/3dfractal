// Select the site's palette synchronously, before the first paint.
(() => {
  const theme = new URLSearchParams(location.search).get('theme');
  let saved;
  try { saved = localStorage.getItem('3df-theme'); } catch {}
  document.documentElement.dataset.theme = [theme, saved].find(t => t === 'light' || t === 'dark')
    || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
})();
