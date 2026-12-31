/* Pre-paint theme: a saved choice wins, otherwise follow the system. Runs
   before first paint so there is no flash of the wrong theme. */
(function () {
  var saved = null;
  try { saved = localStorage.getItem('theme'); } catch (e) { /* storage unavailable */ }
  var dark = saved === 'dark' ||
    (saved !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  if (dark) document.documentElement.classList.add('dark');
})();
