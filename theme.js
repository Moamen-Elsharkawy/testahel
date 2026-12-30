// Runs before the first paint, so a chosen theme never flashes the other one.
try {
  var t = JSON.parse(localStorage.getItem('testahel-prefs') || '{}').theme
  if (t === 'light' || t === 'dark' || t === 'pink') document.documentElement.dataset.theme = t
} catch (e) {}
