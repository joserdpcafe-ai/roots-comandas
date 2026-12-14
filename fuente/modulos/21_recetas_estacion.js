  /* ---------- Recetas de cocina y barra (Fase 3.A rehecha, D-15, 30 nov 2026; migración 0018) ----------
     Manual de receta estándar: los productos de la carta de su estación con ingredientes, cantidad y unidad,
     y las sub recetas que usan con su rendimiento. Lo arma Costos desde el recetario (recetas_app.py).
     Sin precios ni costos: la base nunca los manda. */
  function cargarRecetas() {
    if (!esCocina() || S.recPide) return Promise.resolve();
    S.recPide = true; S.recT = Date.now();
    return rpc('recetas_estacion', tk()).then(function (j) {
      S.recPide = false;
      if (j && Array.isArray(j.productos)) { S.rec = j; S.recErr = false; if (S.v === 'recetas') refrescar(); }
    }).catch(function (x) {
      S.recPide = false;
      if (x && x.message === 'sesion') return cerrarSesion('Tu sesión terminó. Entra otra vez.');
      S.recErr = true; if (S.v === 'recetas') refrescar();
    });
  }
  /* cantidad legible: una porción de algo entero sale como fracción (0,0833 und → 1/12 und); lo demás, con 2 decimales a lo sumo */
  function numR(q) {
    q = Number(q); if (!isFinite(q)) return '';
    if (q > 0 && q < 1) { var n = Math.round(1 / q); if (n > 1 && Math.abs(1 / q - n) < 0.02) return '1/' + n; }
    return String(Math.round(q * 100) / 100).replace('.', ',');
  }
  function cantR(i) { return (i.q == null ? '' : numR(i.q) + ' ') + e(i.u || ''); }
  function tablaR(ing) {
    if (!ing || !ing.length) return '<p class="nota">Sin ingredientes anotados.</p>';
    return ing.map(function (i) {
      return '<div class="lin"><div style="flex:1">' + e(i.n) + (i.s ? '<small>sub receta, abajo</small>' : '') + '</div><b style="white-space:nowrap">' + cantR(i) + '</b></div>';
    }).join('');
  }
  function detalleR(p) {
    if (p.pend) return '<p class="nota" style="margin:0 0 10px">Esta receta todavía no está en el recetario. Avísale a Roots.</p>' + rcBoton(p);
    var h = '<div class="cf" style="margin:0 0 12px">' + tablaR(p.ing);
    (p.sub || []).forEach(function (s) {
      var x = (S.rec.subs || {})[s]; if (!x) return;
      h += '<p class="et">' + e(s) + '</p>' + (x.rend && x.rend.q != null ? '<p class="sub" style="margin:0 0 4px">Rinde ' + cantR(x.rend) + '</p>' : '') + tablaR(x.ing);
    });
    return h + '</div>' + rcBoton(p);
  }
  function listaRecetas() {
    var q = norma(S.recq), ps = S.rec.productos.filter(function (p) { return !q || norma(p.n + ' ' + p.c).indexOf(q) >= 0; }), h = '', cat = null;
    if (!ps.length) return '<p class="vacio">' + (S.rec.productos.length ? 'No hay nada con ese nombre.' : 'Todavía no hay recetas en la app. Avísale a Roots.') + '</p>';
    ps.forEach(function (p) {
      if (p.c !== cat) { cat = p.c; h += '<p class="et">' + e(cat) + '</p>'; }
      var ab = S.recAb === p.n;
      h += '<div class="fila" data-a="recAbrir" data-n="' + e(p.n) + '" role="button" tabindex="0" style="cursor:pointer"><div><b>' + e(p.n) + '</b><small>' +
        (p.pend ? 'Receta pendiente' : p.ing.length + (p.ing.length === 1 ? ' ingrediente' : ' ingredientes') + (p.sub && p.sub.length ? ' · ' + p.sub.length + (p.sub.length === 1 ? ' sub receta' : ' sub recetas') : '')) +
        '</small></div><b aria-hidden="true">' + (ab ? '−' : '+') + '</b></div>';
      if (ab) h += detalleR(p);
    });
    return h;
  }
  function repintarRecetas() { var l = document.getElementById('recLista'); if (l && S.rec) l.innerHTML = listaRecetas(); }
  function vRecetas() {
    var h = cab('Recetas');
    if (!S.rec) {
      if (!S.recErr) cargarRecetas();
      return h + '<p class="vacio">' + (S.recErr ? 'No se pudieron traer las recetas. Revisa la señal; se vuelve a intentar solo.' : 'Cargando…') + '</p><div class="pie">' + nav() + '</div>';
    }
    h += '<p class="sub" style="margin-top:12px">La receta estándar de cada producto: ingredientes y medidas. Toca un producto para verla.</p>' + rcAyuda();
    h += '<input type="search" id="recBusca" placeholder="Buscar un producto" autocomplete="off" value="' + e(S.recq) + '" style="margin-top:12px">';
    h += '<div id="recLista">' + listaRecetas() + '</div>' + rcMias();
    return h + '<p class="nota">Sale del recetario del café. Si una medida no cuadra, avísale a Roots.</p><div class="pie">' + nav() + '</div>';
  }
  Object.assign(A, {
    recAbrir: function (d) { S.recAb = S.recAb === d.n ? null : d.n; repintarRecetas(); }
  });
