/* Comandas Roots: que la app vuelva a abrir sin señal (crítica de las pantallas, 28 dic 2026).
   Guarda en el teléfono solo los archivos públicos de la app: la página, las letras y los dibujos. Nunca guarda nada de la base, ni a dónde se escribe.
   Con señal manda siempre lo publicado; lo guardado sale solo si no hay señal, si el sitio contesta mal o si tarda más de 5 segundos.
   version.json no pasa por aquí: tiene que decir la verdad. Las otras páginas de la dirección (/cerebro) tampoco.
   PARA APAGARLO: publicar este archivo con PRENDIDO = false. Cada teléfono borra lo guardado y queda como antes. */
var PRENDIDO = true, CAJA = 'roots-app-1', PAGINA = './';
var PIEZAS = /\/(fonts|icons|img|lib)\/[^/]+$|\/manifest\.webmanifest$/;
self.addEventListener('install', function (ev) {
  self.skipWaiting();
  if (PRENDIDO) ev.waitUntil(caches.open(CAJA).then(function (c) { return c.add(new Request(PAGINA, { cache: 'no-cache' })); }).catch(function () { /* se guarda en la próxima abierta */ }));
});
self.addEventListener('activate', function (ev) {
  ev.waitUntil(caches.keys().then(function (L) { return Promise.all(L.filter(function (k) { return /^roots-app-/.test(k) && (!PRENDIDO || k !== CAJA); }).map(function (k) { return caches.delete(k); })); })
    .then(function () { return PRENDIDO ? self.clients.claim() : self.registration.unregister(); }));
});
function deAfuera(req, llave, ms) {
  return new Promise(function (ok, no) {
    var corta = new AbortController(), t = setTimeout(function () { corta.abort(); no(new Error('tarda')); }, ms); /* lo que no contesta se suelta: si no, tapa a los pedidos que siguen */
    fetch(req, { cache: 'no-cache', signal: corta.signal }).then(function (r) {
      clearTimeout(t); if (!r.ok) return no(new Error('mal'));
      var copia = r.clone(); caches.open(CAJA).then(function (c) { return c.put(llave, copia); }).catch(function () { /* sin espacio: sigue sin guardar */ }); ok(r);
    }, function (x) { clearTimeout(t); no(x); });
  });
}
self.addEventListener('fetch', function (ev) {
  var q = ev.request, u = new URL(q.url), base = new URL('./', self.location).pathname;
  if (!PRENDIDO || q.method !== 'GET' || u.origin !== self.location.origin) return;
  if (q.mode === 'navigate') {
    if (u.pathname !== base && u.pathname !== base + 'index.html') return;
    ev.respondWith(deAfuera(q.url, PAGINA, 5000).catch(function () { return caches.match(PAGINA).then(function (r) { return r || fetch(q); }); }));
  } else if (PIEZAS.test(u.pathname)) { /* las piezas casi nunca cambian: primero la guardada, y se renueva por detrás */
    ev.respondWith(caches.match(q.url).then(function (r) { var n = deAfuera(q.url, q.url, 8000); if (r) { n.catch(function () {}); return r; } return n.catch(function () { return fetch(q); }); }));
  }
});
