// Runs before the page paints so there is no flash of the wrong theme. (An external file, not inline, so strict security headers allow it.)
try {
  var t = localStorage.getItem('gc_theme');
  document.documentElement.dataset.theme = t === 'light' ? 'light' : 'dark';
} catch (e) {
  document.documentElement.dataset.theme = 'dark';
}
