  /* ---------- aviso de versión nueva (18 nov 2026) ----------
     La página trae su sello (BUILD, puesto por armar.py) y version.json lo repite. Si el de afuera es otro, hay una
     versión nueva publicada: se avisa arriba y se recarga al tocar. No recarga sola (podría borrar lo que se escribe). */
  var BUILD = __BUILD__, AVISO_V = false;
  function revisarVersion() {
    if (AVISO_V || !window.fetch) return;
    fetch('version.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j || !j.v || j.v === BUILD || AVISO_V) return;
      AVISO_V = true;
      var d = document.getElementById('nueva');
      if (d) { d.innerHTML = '<button type="button">Hay una versión nueva. Toca para recargar.</button>'; d.className = 'on'; }
    }).catch(function () { /* sin señal: se vuelve a preguntar luego */ });
  }
  (function () {
    var d = document.getElementById('nueva');
    if (d) d.addEventListener('click', function () { location.reload(); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) revisarVersion(); });
    setInterval(revisarVersion, 5 * 60000);
    setTimeout(revisarVersion, 4000);
  })();
