// Classic (non-module) script: apply saved display prefs before first paint.
// Mirror of IndexedDB settings; see js/core/storage.js. Falls back silently.
(function () {
  try {
    var p = JSON.parse(localStorage.getItem('rh.prefs') || 'null');
    if (!p) return;
    var r = document.documentElement;
    if (p.theme === 'light' || p.theme === 'dark') r.setAttribute('data-theme', p.theme);
    if (p.contrast === 'high') r.setAttribute('data-contrast', 'high');
    if (['1', '1.15', '1.3', '1.5'].indexOf(p.textScale) !== -1) r.setAttribute('data-text-scale', p.textScale);
    if (p.senior === true) r.setAttribute('data-senior', 'true');
    if (['1.25', '1.5', '2'].indexOf(p.arabicScale) !== -1) r.setAttribute('data-arabic-scale', p.arabicScale);
    if (p.reducedMotion === true) r.setAttribute('data-reduced-motion', 'true');
  } catch (e) { /* storage blocked */ }
})();
