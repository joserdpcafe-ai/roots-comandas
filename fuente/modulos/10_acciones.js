  /* ---------- acciones ---------- */
  function confirmar() {
    var ks = Object.keys(S.draft); if (!ks.length) return;
    var items = ks.map(function (k) { var d = S.draft[k], i = { k: k, q: d.q }; if (d.nota && d.nota.trim()) i.nota = d.nota.trim(); return i; });
    var n = S.nueva, destino = n ? n.mesa : comanda(S.id).mesa;
    if (!S.envio) S.envio = { ronda: uuid(), comanda: n ? uuid() : S.id }; // el mismo id si se reintenta: no se duplica
    hacer(function () { return rpc('agregar_pedido', tk({ p_ronda: S.envio.ronda, p_comanda: S.envio.comanda, p_mesa: n ? n.mesa : '', p_cliente: n ? (n.cliente || '') : '', p_items: items })).catch(function (x) {
      if (x && x.message === 'pedidos_apagados') { S.envio = null; S.nueva = null; S.draft = {}; S.q = ''; S.v = 'lista'; } /* D-16: se borra el borrador y vuelve a la lista */
      throw x;
    }); }).then(function (v) {
      if (!v) return;
      S.id = S.envio.comanda; S.envio = null; S.nueva = null; S.draft = {}; S.q = ''; ir('detalle'); aviso((esCajera() ? 'Listo · ' : 'Enviado a caja · ') + destino);
    });
  }
  function cambiaPropina(id, si, valor) { hacer(function () { return rpc('cambiar_propina', tk({ p_comanda: id, p_propina: si, p_valor: valor })); }, si ? 'Propina actualizada' : 'Propina quitada'); }
  function tocado() { S.envio = null; }
  var A = {
    dig: function (d) { if (S.acc.pin.length < 8) { S.acc.pin += d.d; S.acc.err = ''; pintar(); } },
    bor: function () { S.acc.pin = S.acc.pin.slice(0, -1); pintar(); },
    pinOk: pinOk,
    elegir: function (d) { S.acc = Object.assign(ACC0(), { p: 'pin', id: d.id }); pintar(); window.scrollTo(0, 0); },
    alista: function () { S.acc = ACC0(); pintar(); },
    ir: function (d) { ir(d.v); },
    aLista: function () { S.nueva = null; ir(vistaCuentas()); },
    iPerfil: function () { S.acc = ACC0(); ir('perfil'); },
    filtro: function (d) { S.filtro = d.f; pintar(); },
    nueva: function () { S.nueva = {}; S.id = null; ir('nueva'); },
    mesa: function (d) {
      var cl = document.getElementById('cliN'), oc = abiertas().some(function (c) { return c.mesa === d.m; });
      S.nueva = { mesa: d.m, cliente: cl ? cl.value : '' }; S.draft = {}; S.q = ''; S.cat = 0; S.envio = null;
      if (oc) pintar(); else ir('prod');
    },
    otraM: function () { S.nueva = { cliente: S.nueva.cliente }; pintar(); },
    aparte: function () { ir('prod'); },
    otraCuenta: function () { var c = comanda(S.id); S.nueva = { mesa: c.mesa, cliente: '' }; S.draft = {}; S.q = ''; S.cat = 0; S.envio = null; ir('prod'); },
    abrir: function (d) { S.id = d.id; S.nueva = null; ir('detalle'); },
    agregar: function () { S.draft = {}; S.q = ''; S.cat = 0; S.envio = null; ir('prod'); },
    volverP: function () { var n = S.nueva; S.draft = {}; S.q = ''; S.envio = null; if (n) { S.nueva = { cliente: n.cliente }; ir('nueva'); } else ir('detalle'); },
    cat: function (d) { S.cat = +d.i; S.q = ''; var b = document.getElementById('busca'); if (b) b.value = ''; repintarProductos(); window.scrollTo(0, 0); },
    mas: function (d) { var p = S.carta.productos.filter(function (i) { return i.k === d.k; })[0]; if (!p) return; var x = S.draft[d.k] || { n: p.n, p: p.p, q: 0, nota: '' }; x.q = Math.min(99, x.q + 1); S.draft[d.k] = x; tocado(); repintarProductos(); },
    menos: function (d) { var x = S.draft[d.k]; if (!x) return; x.q--; if (x.q <= 0) delete S.draft[d.k]; tocado(); repintarProductos(); },
    confirmar: confirmar,
    quitar: function (d) { S.conf = 'q' + d.k; pintar(); },
    noConf: function () { S.conf = null; pintar(); },
    quitarSi: function (d) { var p = d.k.split('|'); S.conf = null; hacer(function () { return rpc('quitar_item', tk({ p_ronda: p[0], p_idx: +p[1] })); }, 'Producto quitado'); },
    pedirCobro: function () { var c = comanda(S.id); hacer(function () { return rpc('pedir_cobro', tk({ p_comanda: c.id, p_propina: conPropina(c) })); }, 'Cuenta enviada a caja').then(function (v) { if (v && esCajera()) ir('verificar'); }); },
    retirar: function () { hacer(function () { return rpc('retirar_cobro', tk({ p_comanda: S.id })); }); },
    anular: function () { S.conf = 'anular'; pintar(); },
    anularSi: function () { var id = S.id; S.conf = null; hacer(function () { return rpc('anular_comanda', tk({ p_comanda: id })); }, 'Comanda anulada').then(function (v) { if (v) ir(vistaCuentas()); }); },
    listo: function (d) { hacer(function () { return rpc('marcar_listo', tk({ p_ronda: d.id })); }); },
    verificar: function (d) { var r = S.d.rondas.filter(function (x) { return x.id === d.id; })[0]; hacer(function () { return rpc('verificar_pedido', tk({ p_ronda: d.id })); }, r && r.lista ? 'Verificado' : 'Mandado a preparar'); },
    aCobro: function (d) { S.id = d.id; S.cobro = { pagos: {}, todo: null, recibe: '', credito: null }; ir('cobro'); },
    aVerificar: function () { S.cobro = null; ir('verificar'); },
    pagoTodo: function (d) { S.cobro.todo = d.f; pintar(); },
    propAuto: function () { cambiaPropina(S.id, true, null); },
    cobrarSi: function () {
      var c = comanda(S.id), co = S.cobro, d = estadoCobro(c), pagos = {};
      FORMAS.forEach(function (f) { var v = digitos(co.pagos[f]); if (v) pagos[f] = v; });
      hacer(function () { return rpc('cobrar', tk({ p_comanda: c.id, p_pagos: pagos, p_recibido: d.efe && d.rec ? d.rec : null, p_credito_a: d.cre ? d.nombre : null })); }).then(function (v) {
        if (v) { S.cobro = null; ir('verificar'); aviso('Cobrada · ' + plata(v.total) + (v.cambio ? ' · Cambio ' + plata(v.cambio) : '')); }
      });
    },
    contar: function () { S.cont = { momento: 'parcial', c: {}, id: null, nota: '' }; ir('conteo'); },
    aCaja: function () { S.cont = null; ir('caja'); },
    contarOk: function () {
      var k = S.cont, conteo = {};
      Object.keys(k.c).forEach(function (d) { var n = digitos(k.c[d]); if (n) conteo[d] = n; });
      if (!Object.keys(conteo).length && !k.cero) { k.cero = true; return aviso('El total está en $0. Si es así, toca otra vez.'); }
      if (!k.id) k.id = uuid(); // el mismo id si se reintenta: no se duplica
      var fn = { apertura: 'abrir_caja_conteo', parcial: 'registrar_arqueo', cierre: 'cerrar_caja_conteo' }[k.momento], args = { p_id: k.id, p_conteo: conteo }, msg = { apertura: 'Caja abierta', parcial: 'Conteo guardado', cierre: 'Caja cerrada' }[k.momento];
      if (k.momento === 'cierre') args.p_nota = k.nota || '';
      if (document.activeElement) document.activeElement.blur();
      hacer(function () { return rpc(fn, tk(args)); }, msg).then(function (v) { if (v) { S.cont = null; ir('caja'); } });
    },
    cierresV: function () { S.cierres = null; ir('cierres'); rpc('cierres', tk({ p_limite: 30 })).then(function (l) { S.cierres = l || []; pintar(); }).catch(fallo); },
    copiarCierre: function (d) { var c = S.cierres[+d.i]; copiar(textoResumen(c.resumen || {}, new Date(c.cerrada_ts).toLocaleDateString('es-CO') + ' ' + hora(c.cerrada_ts), 'Abrió: ' + c.abierta_por + ' · Cerró: ' + c.cerrada_por + ' · Base: ' + plata(c.base))); },
    devolver: function (d) { S.conf = 'dev' + d.id; pintar(); },
    devolverSi: function (d) { S.conf = null; hacer(function () { return rpc('devolver_cobro', tk({ p_comanda: d.id })); }, 'La cuenta volvió a Por verificar'); },
    cerrar: function () { S.conf = 'cerrar'; pintar(); },
    cerrarSi: function () { var n = document.getElementById('notaC'); S.cont = { momento: 'cierre', c: {}, id: null, nota: n ? n.value : '' }; S.conf = null; ir('conteo'); },
    copiarCaja: function () { var c = S.d.caja; copiar(textoResumen(c.total || {}, 'caja abierta desde ' + hora(c.abierta_ts), 'Abrió: ' + c.abierta_por + ' · Base: ' + plata(c.base))); },
    alertaSi: function () { var r = rondaDeAlerta(), c = r && comanda(r.comanda_id); if (!r) return; hacer(function () { return rpc('verificar_pedido', tk({ p_ronda: r.id })); }, 'Mandado a preparar · ' + (c ? c.mesa : '')); },
    alertaNo: function () { S.alertas.shift(); pintaAlerta(); },
    sonido: function () { sonarNueva(); pintaAlerta(); },
    aDetalle: function () { S.div = null; ir('detalle'); },
    mover: function () { ir('mover'); },
    moverA: function (d) { S.conf = 'mv:' + d.m; pintar(); },
    moverSi: function () { var m = S.conf.slice(3), id = S.id; S.conf = null; hacer(function () { return rpc('cambiar_mesa', tk({ p_comanda: id, p_mesa: m })); }).then(function (v) { if (v) { ir('detalle'); aviso('Cuenta pasada a ' + m); } }); },
    dividir: function () { S.div = { sel: {}, nueva: null, cliente: '' }; ir('dividir'); },
    divMas: function (d) { S.div.sel[d.k] = (S.div.sel[d.k] || 0) + 1; S.div.nueva = null; pintar(); },
    divMenos: function (d) { var q = (S.div.sel[d.k] || 0) - 1; if (q > 0) S.div.sel[d.k] = q; else delete S.div.sel[d.k]; S.div.nueva = null; pintar(); },
    dividirSi: function () {
      var dv = S.div, id = S.id, items = Object.keys(dv.sel).map(function (k) { var p = k.split('|'); return { r: p[0], i: +p[1], q: dv.sel[k] }; });
      if (!dv.nueva) dv.nueva = uuid(); // el mismo id si se reintenta: no se duplica
      hacer(function () { return rpc('dividir_cuenta', tk({ p_comanda: id, p_nueva: dv.nueva, p_cliente: dv.cliente || '', p_items: items })); }).then(function (v) {
        if (v) { S.div = null; ir('detalle'); aviso('Cuenta dividida'); }
      });
    },
    gastoQuitar: function (d) { S.conf = 'gx' + d.id; pintar(); },
    gastoQuitarSi: function (d) { S.conf = null; hacer(function () { return rpc('anular_gasto', tk({ p_id: d.id })); }, 'Gasto quitado'); },
    clave: function () { S.acc = Object.assign(ACC0(), { p: 'actual' }); ir('clave'); },
    salir: function () { cerrarSesion(); },
    // caja de efectivo: bitácora del turno
    tAbrir: function () {
      if (!S.tAbrir) S.tAbrir = uuid(); // el mismo id si se reintenta: no abre dos turnos
      var id = S.tAbrir;
      hacer(function () { return rpc('caja_turno_abrir', tk({ p_id: id })); }, 'Turno abierto').then(function (v) { if (v) S.tAbrir = null; });
    },
    tContar: function (d) { S.tc = { momento: d.m, modo: 'billetes', c: {}, total: '', nota: '', id: null, cero: false, conf: false }; ir('tconteo'); },
    tModo: function (d) { var k = S.tc; k.modo = d.m; k.id = null; k.cero = false; k.conf = false; pintar(); },
    tNoConf: function () { S.tc.conf = false; pintar(); },
    tVolver: function () { S.tc = null; ir('caja'); },
    tGuardar: function () {
      var k = S.tc, tot = totalTurnoConteo(), conteo = null, total = null, tx = CONTEO_T[k.momento];
      if (k.modo === 'total') { if (!String(k.total).replace(/\D/g, '')) return aviso('Escribe el total en pesos.'); total = tot; }
      else { conteo = {}; Object.keys(k.c).forEach(function (d) { var n = digitos(k.c[d]); if (n) conteo[d] = n; }); }
      if (k.momento === 'retiro' && !tot) return aviso('Escribe cuánto bajas a la caja fuerte.');
      if (!tot && !k.cero) { k.cero = true; return aviso('El total está en $0. Si es así, toca otra vez.'); }
      if (k.momento === 'cierre' && !k.conf) { k.conf = true; var pie = document.getElementById('tcPie'); if (pie) pie.innerHTML = pieTurnoConteo(); return; }
      if (!k.id) k.id = uuid(); // el mismo id si se reintenta: no se duplica
      if (document.activeElement) document.activeElement.blur();
      var fn = k.momento === 'cierre' ? 'caja_turno_cerrar' : 'caja_turno_contar', args = { p_id: k.id, p_conteo: conteo, p_total: total };
      if (k.momento === 'cierre') args.p_nota = k.nota || ''; else args.p_momento = k.momento;
      hacer(function () { return rpc(fn, tk(args)); }, tx.ok + ' · ' + plata(tot)).then(function (v) { if (v) { S.tc = null; if (k.momento === 'cierre') S.imp = null; ir('caja'); } });
    },
    tSalida: function () { S.gasto = { c: '', v: '', id: null }; ir('tsalida'); },
    tNovedad: function () { S.tn = { t: '', id: null }; ir('tnovedad'); },
    tAnular: function (d) { S.conf = 'tx' + d.id; pintar(); },
    tAnularSi: function (d) { S.conf = null; hacer(function () { return rpc('anular_gasto', tk({ p_id: d.id })); }, 'Salida anulada'); },
    // imprimir la bitácora en la impresora de la caja
    tImprimir: function () {
      var p = S.imp;
      if (p && p.enviada && !p.impresa) return; /* ya va en camino */
      if (!p || p.enviada) p = S.imp = { id: uuid(), enviada: false }; /* el mismo id si se reintenta: no pide dos */
      hacer(function () { return rpc('caja_imprimir', tk({ p_id: p.id })); }, 'Enviado a la impresora de la caja').then(function (v) {
        if (v && S.imp === p) { p.enviada = true; p.desde = Date.now(); pintar(); }
      });
    },
    impPrueba: function () { imprimir(docPrueba()); S.impLista.push({ t: 'Prueba', ts: new Date().toISOString() }); pintar(); },
    impApagar: function () {
      try { localStorage.removeItem(IMPRESORA); } catch (x) {}
      if (/[?&]impresora/.test(location.search)) { try { history.replaceState(null, '', location.pathname + location.hash); } catch (x) {} }
      S.impresora = false; S.impLista = []; ir('caja'); tick(true);
    }
  };
