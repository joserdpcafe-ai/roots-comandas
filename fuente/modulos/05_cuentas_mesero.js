  /* ---------- vistas del mesero ---------- */
  function etiquetaCuenta(c) { return c.estado === 'por_cobrar' ? ' <span class="est esp">En caja</span>' : ''; }
  /* D-16 (Roots, 30 nov 2026): con «Pedidos y cobro» apagado los pedidos van por DataE. La base lo trae en estado.pedidos (0018);
     si no lo trae (base anterior), todo sigue como antes. El mesero conserva «Seguir atendiendo» y «Anular» para limpiar lo abierto. */
  function pedidosOn() { return S.d.pedidos !== false; }
  function meseroSinPedidos() { return !esCajera() && !pedidosOn(); }
  function porCobrar() { return abiertas().reduce(function (s, c) { return s + subtotal(c.id); }, 0); }
  function vLista() {
    var todas = abiertas(), mias = todas.filter(function (c) { return c.mesero_id === S.ses.id; }), cj = esCajera(), ver = cj || S.filtro === 'todas' ? todas : mias;
    var h = cab(cj ? 'Mesas' : 'Comandas');
    var sinP = meseroSinPedidos();
    if (sinP) h += '<p class="aviso">Los pedidos van por DataE. La app no toma pedidos mientras Roots tenga apagado «Pedidos y cobro».</p>';
    else if (S.cargado && !S.d.caja) h += '<p class="aviso">La caja está cerrada. Puedes tomar pedidos, pero no se cobra hasta que la abran.</p>';
    if (cj) h += '<div class="tot" style="margin-top:14px"><span>' + todas.length + (todas.length === 1 ? ' cuenta abierta' : ' cuentas abiertas') + '</span><span class="din">' + plata(porCobrar()) + '</span></div>';
    else h += '<div class="seg"><button type="button" class="' + (S.filtro === 'mias' ? 'on' : '') + '" data-a="filtro" data-f="mias">Mías (' + mias.length + ')</button><button type="button" class="' + (S.filtro === 'todas' ? 'on' : '') + '" data-a="filtro" data-f="todas">Todas (' + todas.length + ')</button></div>';
    if (!ver.length) h += '<p class="vacio">' + (S.cargado ? (sinP ? 'No hay comandas abiertas.' : 'No hay comandas abiertas. Toca «Nueva comanda» para abrir la primera.') : 'Cargando…') + '</p>';
    ver.forEach(function (c) {
      h += '<button type="button" class="fila" data-a="abrir" data-id="' + e(c.id) + '"><div><b>' + e(c.mesa) + '</b>' + etiquetaCuenta(c) + '<small>' + (c.cliente ? e(c.cliente) + ' · ' : '') + e(c.mesero_nombre) + ' · ' + hora(c.ts) + '</small></div><span class="din">' + plata(subtotal(c.id)) + '</span></button>';
    });
    return h + '<div class="pie">' + (sinP ? '' : '<div><button type="button" class="b1" data-a="nueva"' + (S.carta ? '' : ' disabled') + '>Nueva comanda</button></div>') + nav() + '</div>';
  }
  function vNueva() {
    var ab = abiertas(), n = S.nueva || {}, h = cab('Nueva comanda', 'aLista');
    h += '<label class="lab">Nombre del cliente (opcional)<input type="text" id="cliN" maxlength="40" autocomplete="off" value="' + e(n.cliente || '') + '"></label>';
    if (n.mesa) {
      h += '<p class="et">' + e(n.mesa) + ' ya tiene cuenta abierta</p>';
      ab.filter(function (c) { return c.mesa === n.mesa; }).forEach(function (c) {
        h += '<button type="button" class="fila" data-a="abrir" data-id="' + e(c.id) + '"><div><b>Agregar a esta cuenta</b><small>' + (c.cliente ? e(c.cliente) + ' · ' : '') + e(c.mesero_nombre) + ' · ' + hora(c.ts) + '</small></div><span class="din">' + plata(subtotal(c.id)) + '</span></button>';
      });
      return h + '<div class="acc" style="margin-top:14px"><button type="button" class="b2" data-a="aparte">Abrir cuenta aparte en esta mesa</button><button type="button" class="b3" data-a="otraM">Elegir otra mesa</button></div>';
    }
    var grupo = null;
    (S.carta ? S.carta.mesas : []).forEach(function (m) {
      if (m.g !== grupo) { h += (grupo ? '</div>' : '') + '<p class="et">' + e(m.g) + '</p><div class="mesas">'; grupo = m.g; }
      var oc = ab.filter(function (c) { return c.mesa === m.n; });
      h += '<button type="button" class="' + (oc.length ? 'ocu' : '') + '" data-a="mesa" data-m="' + e(m.n) + '">' + e(m.n) + (oc.length ? '<small>' + plata(oc.reduce(function (s, c) { return s + subtotal(c.id); }, 0)) + '</small>' : '') + '</button>';
    });
    return h + (grupo ? '</div>' : '');
  }
  function vDetalle() {
    var c = comanda(S.id); if (!c) { S.v = vistaCuentas(); return vLista(); }
    var viva = c.estado === 'abierta' || c.estado === 'por_cobrar', rs = rondasDe(c.id), t = cuentas(c, true), h = cab(c.mesa, 'aLista'), sinP = meseroSinPedidos();
    h += '<p class="sub" style="margin:10px 0 0">' + (c.cliente ? e(c.cliente) + ' · ' : '') + 'Mesero: ' + e(c.mesero_nombre) + ' · ' + hora(c.ts) + (viva ? '' : ' · <b>' + (c.estado === 'cobrada' ? 'Cobrada · ' + e(c.pago) : 'Anulada') + '</b>') + '</p>';
    if (c.estado === 'por_cobrar') h += esCajera() ? '<div class="aviso">La cuenta está esperando el cobro. <button type="button" class="b3" data-a="ir" data-v="verificar">Ir a cobrar</button></div>' : '<p class="aviso">La cuenta está en caja, esperando el cobro.</p>';
    if (viva && !sinP) h += '<div class="seg"><button type="button" data-a="mover">Cambiar de mesa</button><button type="button" data-a="dividir"' + (unidades(c.id) > 1 ? '' : ' disabled') + '>Dividir cuenta</button></div>';
    if (!rs.length) h += '<p class="vacio">Esta cuenta aún no tiene productos.</p>';
    rs.forEach(function (r, n) {
      var est = r.corregida && !r.verificada ? '<span class="est cor">Corregido</span>' : r.lista ? '<span class="est ok">Listo</span>' : r.verificada ? '<span class="est ok">En preparación</span>' : '<span class="est esp">Esperando a caja</span>';
      h += '<section class="ronda"><h3><span>' + (n ? 'Agregado' : 'Primer pedido') + ' · ' + hora(r.ts) + ' · ' + e(r.por) + '</span>' + est + '</h3>';
      r.items.forEach(function (i, x) {
        var k = r.id + '|' + x;
        h += '<div class="lin ' + (i.fuera ? 'x' : '') + '"><div>' + i.q + ' × ' + e(i.n) + (i.nota ? '<small>' + e(i.nota) + '</small>' : '') + (i.movido ? '<small>Pasó a otra cuenta</small>' : '') + '</div><span class="din">' + plata(i.q * i.p) + '</span>' +
          (viva && !i.fuera ? '<button type="button" class="quita" data-a="quitar" data-k="' + e(k) + '" aria-label="Quitar ' + e(i.n) + '">✕</button>' : '') + '</div>';
        if (S.conf === 'q' + k) h += '<div class="cf">¿Quitar ' + e(i.n) + ' de la cuenta?' + (esCajera() ? '' : ' La cajera lo verá.') + ' <button type="button" class="b3 peligro" data-a="quitarSi" data-k="' + e(k) + '">Sí, quitar</button><button type="button" class="b3" data-a="noConf">No</button></div>';
      });
      h += '</section>';
    });
    h += '<div class="pie"><div><div class="tot"><span>Subtotal</span><span class="din">' + plata(t.sub) + '</span></div>';
    if (viva) h += '<label class="tip"><input type="checkbox" id="propC"' + (conPropina(c) ? ' checked' : '') + '><span style="flex:1">Propina voluntaria ' + Math.round((S.carta ? S.carta.tasa : 0) * 100) + ' %</span><span class="din">' + plata(t.pr) + '</span></label>';
    else h += '<div class="tot"><span>Propina</span><span class="din">' + plata(t.pr) + '</span></div>';
    h += '<div class="tot g"><span>Total</span><b aria-live="polite">' + plata(t.tot) + '</b></div><div class="acc">';
    if (viva) {
      if (sinP) { if (c.estado === 'por_cobrar') h += '<button type="button" class="b2" data-a="retirar">Seguir atendiendo</button>'; } /* D-16: solo limpiar lo abierto */
      else {
      h += '<button type="button" class="b1" data-a="agregar">Agregar productos</button><div class="pago" style="grid-template-columns:1fr 1fr">';
      if (c.estado === 'por_cobrar') h += '<button type="button" data-a="retirar">Seguir atendiendo</button>';
      else h += '<button type="button" data-a="pedirCobro"' + (t.sub ? '' : ' disabled') + '>Pedir cobro a caja</button>';
      h += '<a class="b2" style="font-size:14.5px;min-height:52px" target="_blank" rel="noopener" href="' + e(waCuenta(c)) + '">Factura por WhatsApp</a></div>';
      }
      if (S.conf === 'anular') h += '<div class="cf">¿Anular toda la comanda? <button type="button" class="b3 peligro" data-a="anularSi">Sí, anular</button><button type="button" class="b3" data-a="noConf">No</button></div>';
      else h += '<button type="button" class="b3 peligro" data-a="anular">Anular comanda</button>';
    } else if (c.estado === 'cobrada') {
      h += '<button type="button" class="b2" data-a="otraCuenta">Abrir otra cuenta en ' + e(c.mesa) + '</button>';
    }
    return h + '</div></div></div>';
  }
  function lineasVivas(id) { var v = []; rondasDe(id).forEach(function (r) { r.items.forEach(function (i, x) { if (!i.fuera) v.push({ k: r.id + '|' + x, r: r.id, x: x, i: i }); }); }); return v; }
  function unidades(id) { return lineasVivas(id).reduce(function (s, l) { return s + l.i.q; }, 0); }
  function cuentaViva(c) { return c && (c.estado === 'abierta' || c.estado === 'por_cobrar'); }
  function vMover() {
    var c = comanda(S.id);
    if (!cuentaViva(c) || !S.carta) { S.v = 'detalle'; return vDetalle(); }
    var ab = abiertas(), dest = S.conf && S.conf.indexOf('mv:') === 0 ? S.conf.slice(3) : null, grupo = null, h = cab('Cambiar de mesa', 'aDetalle');
    h += '<p class="sub" style="margin:10px 0 0">Cuenta de <b>' + e(c.mesa) + '</b>' + (c.cliente ? ' · ' + e(c.cliente) : '') + ' · ' + plata(subtotal(c.id)) + '. Elige la mesa nueva.</p>';
    S.carta.mesas.forEach(function (m) {
      if (m.g !== grupo) { h += (grupo ? '</div>' : '') + '<p class="et">' + e(m.g) + '</p><div class="mesas">'; grupo = m.g; }
      var oc = ab.filter(function (x) { return x.mesa === m.n && x.id !== c.id; }), aqui = m.n === c.mesa;
      h += '<button type="button" class="' + (oc.length || m.n === dest ? 'ocu' : '') + '" data-a="moverA" data-m="' + e(m.n) + '"' + (aqui ? ' disabled' : '') + '>' + e(m.n) + (aqui ? '<small>Aquí está</small>' : oc.length ? '<small>' + plata(oc.reduce(function (s, x) { return s + subtotal(x.id); }, 0)) + '</small>' : '') + '</button>';
    });
    if (grupo) h += '</div>';
    if (dest) {
      var llena = ab.some(function (x) { return x.mesa === dest && x.id !== c.id; });
      h += '<div class="pie"><div><p style="margin:0 0 4px"><b>¿Pasar la cuenta de ' + e(c.mesa) + ' a ' + e(dest) + '?</b></p>' + (llena ? '<p class="sub" style="margin:0 0 4px">' + e(dest) + ' ya tiene una cuenta abierta. Quedarán dos cuentas en esa mesa, cada una con su total.</p>' : '') +
        '<div class="acc"><button type="button" class="b1" data-a="moverSi">Sí, cambiar de mesa</button><button type="button" class="b3" data-a="noConf">No</button></div></div></div>';
    }
    return h;
  }
  function vDividir() {
    var c = comanda(S.id);
    if (!cuentaViva(c) || !S.div) { S.div = null; S.v = 'detalle'; return vDetalle(); }
    var ls = lineasVivas(c.id), sel = {}, n = 0, t = 0, tot = 0, uds = 0, h = cab('Dividir cuenta', 'aDetalle');
    h += '<p class="sub" style="margin:10px 0 0"><b>' + e(c.mesa) + '</b>. Toca + en lo que paga la otra persona. Lo demás se queda en esta cuenta.</p>';
    h += '<label class="lab">Nombre de quien paga aparte (opcional)<input type="text" id="cliD" maxlength="40" autocomplete="off" value="' + e(S.div.cliente || '') + '"></label><div style="margin-top:8px">';
    ls.forEach(function (l) {
      var q = Math.min(S.div.sel[l.k] || 0, l.i.q);
      if (q) sel[l.k] = q;
      n += q; t += q * l.i.p; uds += l.i.q; tot += l.i.q * l.i.p;
      h += '<div class="pr"><div class="pr-f"><div><b>' + e(l.i.n) + '</b><small>' + l.i.q + ' en la cuenta · ' + plata(l.i.p) + '</small>' + (l.i.nota ? '<small>' + e(l.i.nota) + '</small>' : '') + '</div><div class="step">' +
        (q ? '<button type="button" data-a="divMenos" data-k="' + e(l.k) + '" aria-label="Dejar ' + e(l.i.n) + ' en esta cuenta">−</button><output>' + q + '</output>' : '') +
        '<button type="button" data-a="divMas" data-k="' + e(l.k) + '" aria-label="Pasar ' + e(l.i.n) + ' a la cuenta nueva"' + (q >= l.i.q ? ' disabled' : '') + '>+</button></div></div></div>';
    });
    S.div.sel = sel; // una línea que cambió en otro teléfono no se arrastra
    var todo = n > 0 && n === uds;
    return h + '</div><div class="pie"><div><div class="tot"><span>Se queda en esta cuenta</span><span class="din">' + plata(tot - t) + '</span></div><div class="tot"><span>Pasa a la cuenta nueva</span><span class="din">' + plata(t) + '</span></div>' +
      (todo ? '<p class="sub" style="margin:4px 0;color:var(--mal)">Deja al menos un producto en esta cuenta.</p>' : '') +
      '<div class="acc"><button type="button" class="b1" data-a="dividirSi"' + (n && !todo ? '' : ' disabled') + '>Pasar a cuenta nueva</button></div></div></div>';
  }
  function categorias() { var v = []; S.carta.productos.forEach(function (p) { if (v.indexOf(p.c) < 0) v.push(p.c); }); return v; }
  function filtrados() {
    var q = norma(S.q), cat = categorias()[S.cat];
    return S.carta.productos.filter(function (p) { return q ? norma(p.n).indexOf(q) >= 0 : p.c === cat; });
  }
  function htmlProductos() {
    var ps = filtrados(), h = '';
    if (!ps.length) return '<p class="vacio">No hay productos con ese nombre.</p>';
    ps.forEach(function (p) {
      var d = S.draft[p.k], q = d ? d.q : 0;
      h += '<div class="pr ' + (p.a ? 'a' : '') + '"><div class="pr-f"><div><b>' + e(p.n) + '</b><small>' + (p.x ? '+ ' : '') + plata(p.p) + (p.a ? ' · Agotado' : '') + '</small></div>' +
        (p.a ? '' : '<div class="step">' + (q ? '<button type="button" data-a="menos" data-k="' + e(p.k) + '" aria-label="Quitar ' + e(p.n) + '">−</button><output>' + q + '</output>' : '') + '<button type="button" data-a="mas" data-k="' + e(p.k) + '" aria-label="Agregar ' + e(p.n) + '">+</button></div>') + '</div>' +
        (q ? '<input type="text" data-nota="' + e(p.k) + '" placeholder="Nota: sin azúcar, leche de almendras…" maxlength="80" aria-label="Nota para ' + e(p.n) + '" value="' + e(d.nota || '') + '">' : '') + '</div>';
    });
    return h;
  }
  function htmlBarraP() {
    var c = 0, t = 0;
    Object.keys(S.draft).forEach(function (k) { c += S.draft[k].q; t += S.draft[k].q * S.draft[k].p; });
    return '<div class="tot"><span>' + c + (c === 1 ? ' producto nuevo' : ' productos nuevos') + '</span><span class="din">' + plata(t) + '</span></div><button type="button" class="b1" data-a="confirmar"' + (c ? '' : ' disabled') + '>' + (S.nueva ? (esCajera() ? 'Abrir cuenta' : 'Enviar a caja') : 'Agregar a la cuenta') + '</button>';
  }
  function vProductos() {
    if (!S.carta) { S.v = 'lista'; return vLista(); }
    var mesa = S.nueva ? S.nueva.mesa : (comanda(S.id) || {}).mesa;
    var h = cab(mesa || 'Productos', 'volverP') + '<div style="margin-top:12px"><input type="search" id="busca" placeholder="Buscar producto" aria-label="Buscar producto" value="' + e(S.q) + '"></div>';
    h += '<div class="chips" id="chips">' + categorias().map(function (c, i) { return '<button type="button" class="' + (i === S.cat && !S.q ? 'on' : '') + '" data-a="cat" data-i="' + i + '">' + e(c) + '</button>'; }).join('') + '</div>';
    return h + '<div id="plista">' + htmlProductos() + '</div><div class="pie"><div id="pbar">' + htmlBarraP() + '</div></div>';
  }
  function repintarProductos() {
    var a = document.getElementById('plista'), b = document.getElementById('pbar'), ch = document.getElementById('chips');
    if (a) a.innerHTML = htmlProductos();
    if (b) b.innerHTML = htmlBarraP();
    if (ch) Array.prototype.forEach.call(ch.children, function (x, i) { x.className = i === S.cat && !S.q ? 'on' : ''; });
  }
  function vBarra() {
    var ps = barra(), h = cab(esCocina() ? 'Por preparar' : 'Barra');
    if (!ps.length) h += '<p class="vacio">' + (S.cargado ? 'Nada pendiente. Los pedidos aparecen aquí cuando la cajera los manda a preparar.' : 'Cargando…') + '</p>';
    ps.forEach(function (r) {
      var c = comanda(r.comanda_id), min = Math.max(0, Math.round((Date.now() - new Date(r.ts).getTime()) / 60000));
      h += '<section class="ronda"><h3><span style="color:var(--gold-hi);font-size:18px">' + e(c.mesa) + '</span><span>' + e(r.por) + ' · hace ' + min + ' min</span></h3>';
      r.items.forEach(function (i) { if (!i.fuera) h += '<div class="lin"><div><b>' + i.q + ' ×</b> ' + e(i.n) + (i.nota ? '<small>' + e(i.nota) + '</small>' : '') + '</div></div>'; });
      h += (S.ses.rol === 'mesero' ? '' : '<div class="acc"><button type="button" class="b2" data-a="listo" data-id="' + e(r.id) + '">Listo</button></div>') + '</section>'; /* servicio no marca listo (0017, R-4) */
    });
    return h + '<div class="pie">' + nav() + '</div>';
  }

