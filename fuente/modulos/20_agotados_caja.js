  /* ---------- Agotados de la caja (Fase 1 del plan de la app, 26 nov 2026; migración 0016) ----------
     La cajera marca «Se acabó» o «Hay». La carta del QR lo lee de la base por llave (carta_viva_llaves).
     Lo que se acabó ayer vuelve solo a «Hay» a las 4 a. m. y sale arriba para volver a marcarlo con un toque.
     El mesero no ve esta pantalla y la base no lo deja marcar (agotado_marcar exige cajera o dueno). */
  function cargarAgotados() {
    if (!esCajera() || S.agPide) return Promise.resolve();
    S.agPide = true; S.agT = Date.now();
    return rpc('caja_agotados', tk()).then(function (j) {
      S.agPide = false;
      if (j && Array.isArray(j.productos)) { S.ag = j; if (S.v === 'agotados' || S.v === 'caja') refrescar(); }
    }).catch(function (x) { S.agPide = false; if (x && x.message === 'sesion') return cerrarSesion('Tu sesión terminó. Entra otra vez.'); });
  }
  function filaAgotado(p) {
    return '<div class="fila"><div><b style="font-size:17px">' + e(p.n) + '</b><small>' + (p.a ? '<span class="est mal">Se acabó</span>' : '<span class="est ok">Hay</span>') + '</small></div>' +
      '<button type="button" class="b3' + (p.a ? '' : ' peligro') + '" data-a="agPon" data-k="' + e(p.k) + '" data-v="' + (p.a ? '0' : '1') + '">' + (p.a ? 'Ya hay' : 'Se acabó') + '</button></div>';
  }
  function listaAgotados() {
    var q = norma(S.agq), ps = S.ag.productos.filter(function (p) { return !q || norma(p.n + ' ' + p.c).indexOf(q) >= 0; }), h = '', cat = null;
    if (!ps.length) return '<p class="vacio">No hay nada con ese nombre.</p>';
    ps.forEach(function (p) {
      if (p.c !== cat) { cat = p.c; h += '<p class="et">' + e(cat) + '</p>'; }
      h += filaAgotado(p);
    });
    return h;
  }
  function repintarAgotados() { var l = document.getElementById('agLista'); if (l && S.ag) l.innerHTML = listaAgotados(); }
  function vAgotados() {
    var h = cab('Agotados');
    if (!S.ag) { cargarAgotados(); return h + '<p class="vacio">Cargando…</p><div class="pie">' + nav() + '</div>'; }
    var ya = S.ag.productos.filter(function (p) { return p.a; }), porK = {};
    S.ag.productos.forEach(function (p) { porK[p.k] = p; });
    var ayer = (S.ag.ayer || []).map(function (k) { return porK[k]; }).filter(function (p) { return p && !p.a; });
    h += '<p class="sub" style="margin-top:12px">' + (ya.length ? (ya.length === 1 ? '1 producto se acabó.' : ya.length + ' productos se acabaron.') : 'Hoy hay de todo.') + ' La carta del QR lo muestra en menos de un minuto.</p>';
    if (ayer.length) {
      h += '<div class="cf" style="border-color:var(--gold)"><p style="margin:0 0 6px"><b>Ayer se acabaron y volvieron a «Hay».</b> Si todavía no hay, márcalo otra vez.</p>';
      ayer.forEach(function (p) { h += filaAgotado(p); });
      h += '</div>';
    }
    h += '<div class="acc"><button type="button" class="b3" data-a="ir" data-v="bajas">Anotar una baja</button></div>';
    h += '<input type="search" id="agBusca" placeholder="Buscar un producto" autocomplete="off" value="' + e(S.agq) + '" style="margin-top:12px">';
    h += '<div id="agLista">' + listaAgotados() + '</div>';
    return h + '<p class="nota">Todo vuelve solo a «Hay» a las 4 a. m. Lo que se marca aquí queda anotado con tu nombre.</p><div class="pie">' + nav() + '</div>';
  }
  /* aviso en la caja: lo de ayer que volvió a «Hay» (la cajera abre en Caja) */
  function avisoAyerAgotados() {
    if (!S.ag) return '';
    var n = (S.ag.ayer || []).length;
    return n ? '<p class="aviso">' + (n === 1 ? '1 producto se acabó ayer y volvió a «Hay».' : n + ' productos se acabaron ayer y volvieron a «Hay».') + '</p><div class="acc"><button type="button" class="b3" data-a="ir" data-v="agotados">Revisar los agotados</button></div>' : '';
  }
  Object.assign(A, {
    agPon: function (d) {
      var p = S.ag && S.ag.productos.filter(function (x) { return x.k === d.k; })[0]; if (!p) return;
      var v = d.v === '1';
      hacer(function () { return rpc('agotado_marcar', tk({ p_k: d.k, p_agotado: v })); }, v ? p.n + ': se acabó' : p.n + ': ya hay').then(function (r) {
        if (!r) return;
        p.a = v; S.ag.ayer = (S.ag.ayer || []).filter(function (k) { return k !== d.k; });  /* ya lo tocó alguien hoy */
        pintar(); cargarAgotados();
      });
    }
  });
