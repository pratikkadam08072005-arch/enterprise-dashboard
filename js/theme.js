/* Runs in <head> before first paint so a saved theme does not flash. */
(function () {
  try {
    var saved = localStorage.getItem('theme');
    if (saved === 'dark' || saved === 'light') { document.documentElement.setAttribute('data-theme', saved); }
  } catch (e) { /* storage unavailable: follow system preference */ }
})();
