// Sets the theme and batch colour before the first paint. It is a file, not an
// inline script, so the site can refuse every inline script.
try {
  if (localStorage.getItem('theme') === 'dark') document.documentElement.classList.add('dark');
  var d = new Date(), b = JSON.parse(localStorage.getItem('internify:batch') || 'null') || d.getFullYear() + (d.getMonth() >= 6 ? 1 : 0);
  document.documentElement.dataset.hue = b === 'all' ? 'all' : (((b - 2025) % 6) + 6) % 6;
} catch { /* storage is blocked: the default colours are fine */ }
