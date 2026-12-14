  /* ---------- vistas de la cajera: verificar, cobrar y llevar la caja ---------- */
  function lineasHtml(items) {
    return items.map(function (i) { return '<div class="lin ' + (i.fuera ? 'x' : '') + '"><div>' + i.q + ' × ' + e(i.n) + (i.nota ? '<small>' + e(i.nota) + '</small>' : '') + (i.fuera ? '<small>' + (i.movido ? 'Pasó a otra cuenta' : 'Quitado por ' + e(i.fuera_por)) + '</small>' : '') + '</div><span class="din">' + plata(i.q * i.p) + '</span></div>'; }).join('');
  }
  function vVerificar() {
    var cobros = cobrosPorVerificar(), peds = pedidosPorVerificar(), h = cab('Por verificar');
    if (S.cargado && !S.d.caja) h += '<div class="aviso">La caja está cerrada. <button type="button" class="b3" data-a="ir" data-v="caja">Abrir caja</button></div>';
    if (!cobros.length && !peds.length) h += '<p class="vacio">' + (S.cargado ? 'Nada por verificar. Los pedidos de los meseros llegan aquí solos.' : 'Cargando…') + '</p>';
    if (cobros.length) h += '<p class="et">Cuentas por cobrar</p>';
    cobros.forEach(function (c) {
      var t = cuentas(c), todos = [];
      rondasDe(c.id).forEach(function (r) { todos = todos.concat(r.items.filter(function (i) { return !i.fuera; })); });
      h += '<article class="tarj cobro"><h2>' + e(c.mesa) + '</h2><p>' + (c.cliente ? e(c.cliente) + ' · ' : '') + e(c.mesero_nombre) + ' · pidió cobro ' + hora(c.cobro_ts) + '</p>' + lineasHtml(todos) +
        '<div class="tot"><span>Subtotal</span><span class="din">' + plata(t.sub) + '</span></div><label class="tip"><input type="checkbox" data-prop="' + e(c.id) + '"' + (c.propina !== false ? ' checked' : '') + '><span style="flex:1">Propina</span><span class="din">' + plata(t.pr) + '</span></label><div class="tot g"><span>Total</span><b>' + plata(t.tot) + '</b></div>' +
        '<div class="acc"><button type="button" class="b1" data-a="aCobro" data-id="' + e(c.id) + '"' + (S.d.caja ? '' : ' disabled') + '>Cobrar</button></div></article>';
    });
    if (peds.length) h += '<p class="et">Pedidos nuevos</p>';
    peds.forEach(function (r) {
      var c = comanda(r.comanda_id), n = rondasDe(c.id).map(function (x) { return x.id; }).indexOf(r.id);
      var st = r.items.reduce(function (s, i) { return s + (i.fuera ? 0 : i.q * i.p); }, 0);
      h += '<article class="tarj"><h2>' + e(c.mesa) + '</h2><p>' + e(r.por) + ' · ' + hora(r.ts) + ' · ' + (r.corregida ? 'Corregido por el mesero' : n ? 'Agregado a la cuenta' : 'Primer pedido') + (r.lista ? ' · Ya está listo' : '') + '</p>' + lineasHtml(r.items) +
        '<div class="tot"><span>Este pedido</span><span class="din">' + plata(st) + '</span></div><div class="acc"><button type="button" class="b1" data-a="verificar" data-id="' + e(r.id) + '">' + (r.verificada_ts ? 'Confirmar corrección' : r.lista ? 'Verificar' : 'Mandar a preparar') + '</button></div></article>';
    });
    return h + '<div class="pie">' + nav() + '</div>';
  }
  function nombreMomento(m) { return { apertura: 'Apertura', parcial: 'Conteo', cierre: 'Cierre' }[m] || m; }
  function bloqueArqueos(lista) {
    return (lista || []).map(function (a) {
      var ds = Object.keys(a.conteo || {}).sort(function (x, y) { return y - x; });
      return '<details class="det"><summary><span>' + nombreMomento(a.momento) + ' · ' + hora(a.ts) + ' · ' + e(a.por) + '</span><span class="din">' + plata(a.total) + '</span></summary>' +
        ds.map(function (d) { return '<div class="tot"><span>' + a.conteo[d] + ' × ' + plata(+d) + '</span><span class="din">' + plata(d * a.conteo[d]) + '</span></div>'; }).join('') + '</details>';
    }).join('');
  }
  function filasOrden(o) { return Object.keys(o || {}).sort(function (a, b) { return o[b] - o[a]; }); }
  function bloqueResumen(res, extra, conLista) {
    var h = '<div class="kpi"><div><small>Venta cobrada</small><b>' + plata(res.sub) + '</b></div><div><small>Propina</small><b>' + plata(res.propina) + '</b></div><div><small>Total cobrado</small><b>' + plata(res.total) + '</b></div><div><small>Cuentas cobradas</small><b>' + (res.cuentas || 0) + '</b></div>' + (extra || '') + (res.gastos !== undefined ? '<div><small>Gastos</small><b>' + plata(res.gastos) + '</b></div>' : '') + '</div>';
    var pp = Object.keys(res.por_pago || {}), pm = Object.keys(res.por_mesero || {}), pr = res.propina_mesero || {}, gl = res.gastos_lista || [], cr = res.creditos || [], cat = filasOrden(res.por_categoria), pro = filasOrden(res.productos);
    if (res.cuadre_efectivo !== undefined) h += '<div class="tot g" style="margin-top:12px"><span>Cuadre de efectivo</span><b>' + plata(res.cuadre_efectivo) + '</b></div>';
    if (pp.length) h += '<p class="et">Por forma de pago</p>' + pp.map(function (k) { return '<div class="tot"><span>' + e(k) + '</span><span class="din">' + plata(res.por_pago[k]) + '</span></div>'; }).join('');
    if (cr.length) h += '<p class="et">A crédito</p>' + cr.map(function (x) { return '<div class="tot"><span>' + e(x.a) + ' · ' + e(x.mesa) + '</span><span class="din">' + plata(x.valor) + '</span></div>'; }).join('');
    if (pm.length) h += '<p class="et">Por mesero: venta y propina</p>' + pm.map(function (k) { return '<div class="tot"><span>' + e(k) + '</span><span class="din">' + plata(res.por_mesero[k]) + (pr[k] !== undefined ? ' · ' + plata(pr[k]) : '') + '</span></div>'; }).join('');
    if (cat.length) h += '<p class="et">Por categoría</p>' + cat.map(function (k) { return '<div class="tot"><span>' + e(k) + '</span><span class="din">' + plata(res.por_categoria[k]) + '</span></div>'; }).join('');
    if (pro.length) h += '<details class="det" style="margin-top:8px"><summary><span>Productos vendidos</span><span class="din">' + pro.reduce(function (t, k) { return t + res.productos[k]; }, 0) + '</span></summary>' + pro.map(function (k) { return '<div class="tot"><span>' + e(k) + '</span><span class="din">' + res.productos[k] + '</span></div>'; }).join('') + '</details>';
    if (conLista && gl.length) h += '<p class="et">Gastos</p>' + gl.map(function (g) { return '<div class="tot"><span>' + e(g.concepto) + '</span><span class="din">' + plata(g.valor) + '</span></div>'; }).join('');
    if (conLista && (res.arqueos || []).length) h += '<p class="et">Conteos de efectivo</p>' + bloqueArqueos(res.arqueos);
    if (res.mes) h += '<p class="et">Acumulado del mes</p><div class="tot"><span>Venta</span><span class="din">' + plata(res.mes.sub) + '</span></div><div class="tot"><span>Propina</span><span class="din">' + plata(res.mes.propina) + '</span></div><div class="tot"><span>' + res.mes.cuentas + (res.mes.cuentas === 1 ? ' cuenta' : ' cuentas') + '</span><span class="din">' + plata(res.mes.total) + '</span></div>';
    return h;
  }
  function textoResumen(res, cab1, cab2) {
    var l = ['Caja Roots · ' + cab1, cab2, 'Cuentas cobradas: ' + (res.cuentas || 0), 'Venta: ' + plata(res.sub), 'Propina: ' + plata(res.propina), 'Total cobrado: ' + plata(res.total), '', 'Por forma de pago:'], pr = res.propina_mesero || {};
    Object.keys(res.por_pago || {}).forEach(function (k) { l.push(k + ': ' + plata(res.por_pago[k])); });
    l.push('', 'Por mesero:'); Object.keys(res.por_mesero || {}).forEach(function (k) { l.push(k + ': venta ' + plata(res.por_mesero[k]) + (pr[k] !== undefined ? ', propina ' + plata(pr[k]) : '')); });
    if ((res.creditos || []).length) { l.push('', 'A crédito:'); res.creditos.forEach(function (x) { l.push(x.a + ' (' + x.mesa + '): ' + plata(x.valor)); }); }
    (res.arqueos || []).forEach(function (a, i) { if (!i) l.push('', 'Conteos de efectivo:'); l.push(nombreMomento(a.momento) + ' ' + hora(a.ts) + ': ' + plata(a.total) + ' (' + Object.keys(a.conteo || {}).sort(function (x, y) { return y - x; }).map(function (d) { return a.conteo[d] + ' x ' + plata(+d); }).join(', ') + ')'); });
    if (res.cuadre_efectivo !== undefined) l.push('', 'Cuadre de efectivo: ' + plata(res.cuadre_efectivo));
    if (res.gastos !== undefined) { l.push('', 'Gastos: ' + plata(res.gastos)); (res.gastos_lista || []).forEach(function (g) { l.push(g.concepto + ': ' + plata(g.valor) + ' (' + g.por + ')'); }); }
    l.push('', 'Productos:'); Object.keys(res.productos || {}).sort().forEach(function (k) { l.push(res.productos[k] + ' x ' + k); });
    return l.join('\n');
  }
  function digitos(v) { return parseInt(String(v == null ? '' : v).replace(/\D/g, ''), 10) || 0; }
  function pagoTexto(c) {
    if (!c.pagos) return e(c.pago);
    return Object.keys(c.pagos).map(function (f) { return e(f) + ' ' + plata(c.pagos[f]); }).join(' + ') + (c.credito_a ? ' · ' + e(c.credito_a) : '') + (c.cambio ? ' · Cambio ' + plata(c.cambio) : '');
  }
  function estadoCobro(c) {
    var co = S.cobro, tot = cuentas(c).tot, suma = 0;
    if (co.todo) FORMAS.forEach(function (f) { co.pagos[f] = f === co.todo ? String(tot) : ''; });
    FORMAS.forEach(function (f) { suma += digitos(co.pagos[f]); });
    var efe = digitos(co.pagos['Efectivo']), cre = digitos(co.pagos['Crédito']), rec = digitos(co.recibe), nombre = String(co.credito != null ? co.credito : (c.cliente || '')).trim();
    return { tot: tot, suma: suma, efe: efe, cre: cre, rec: rec, nombre: nombre, cambio: efe && rec >= efe ? rec - efe : null, ok: tot > 0 && suma === tot && (!cre || !!nombre) && (!efe || !rec || rec >= efe) };
  }
  function pieCobro(d) {
    var dif = d.tot - d.suma;
    return '<div class="tot"><span>' + (dif > 0 ? 'Falta' : dif < 0 ? 'Sobra' : 'Pagos completos') + '</span><span class="din">' + (dif ? plata(Math.abs(dif)) : '') + '</span></div>' +
      (d.cambio != null ? '<div class="tot g"><span>Cambio</span><b>' + plata(d.cambio) + '</b></div>' : '') +
      '<div class="acc"><button type="button" class="b1" data-a="cobrarSi"' + (d.ok ? '' : ' disabled') + '>Cobrar ' + plata(d.tot) + '</button></div>';
  }
  function pintaCobro() {
    var c = comanda(S.id); if (!c || !S.cobro) return;
    var d = estadoCobro(c), p = document.getElementById('cobPie'), a = document.getElementById('cobEfe'), b = document.getElementById('cobCre');
    if (p) p.innerHTML = pieCobro(d);
    if (a) a.hidden = !d.efe;
    if (b) b.hidden = !d.cre;
  }
  function vCobro() {
    var c = comanda(S.id), co = S.cobro;
    if (!c || c.estado !== 'por_cobrar' || !co) { if (co) aviso(TEXTOS.cerrada); S.cobro = null; S.v = 'verificar'; return vVerificar(); }
    var t = cuentas(c), d = estadoCobro(c), si = c.propina !== false, tasa = Math.round((S.carta ? S.carta.tasa : 0) * 100), todos = [], h = cab('Cobrar · ' + c.mesa, 'aVerificar');
    rondasDe(c.id).forEach(function (r) { todos = todos.concat(r.items.filter(function (i) { return !i.fuera; })); });
    h += '<p class="sub" style="margin:10px 0 6px">' + (c.cliente ? e(c.cliente) + ' · ' : '') + e(c.mesero_nombre) + '</p>' + lineasHtml(todos);
    h += '<div class="tot" style="margin-top:8px"><span>Subtotal</span><span class="din">' + plata(t.sub) + '</span></div>';
    h += '<label class="tip"><input type="checkbox" id="propS"' + (si ? ' checked' : '') + '><span style="flex:1">Propina' + (si && c.propina_valor == null ? ' ' + tasa + ' %' : '') + '</span><span class="din">' + plata(t.pr) + '</span></label>';
    if (si) h += '<div class="pr-f"><div style="color:var(--fg2);font-size:14px">Escribir otro valor</div><input type="tel" inputmode="numeric" class="num" id="propV" autocomplete="off" aria-label="Valor de la propina" value="' + t.pr + '">' + (c.propina_valor != null ? '<button type="button" class="b3" data-a="propAuto">' + tasa + ' %</button>' : '') + '</div>';
    h += '<div class="tot g"><span>Total</span><b>' + plata(t.tot) + '</b></div>';
    h += '<p class="et">Cómo paga</p>';
    FORMAS.forEach(function (f) {
      h += '<div class="pr"><div class="pr-f"><div><b>' + e(f) + '</b></div><input type="tel" inputmode="numeric" class="num" data-pago="' + e(f) + '" autocomplete="off" aria-label="Valor en ' + e(f) + '" placeholder="0" value="' + e(co.pagos[f] || '') + '"><button type="button" class="b3" data-a="pagoTodo" data-f="' + e(f) + '">Todo</button></div></div>';
    });
    h += '<div id="cobEfe"' + (d.efe ? '' : ' hidden') + '><label class="lab">El cliente entrega (para saber el cambio)<input type="tel" inputmode="numeric" id="cobRec" autocomplete="off" placeholder="0" value="' + e(co.recibe) + '"></label></div>';
    h += '<div id="cobCre"' + (d.cre ? '' : ' hidden') + '><label class="lab">A nombre de quién. Solo hotel, restaurante o personal activo<input type="text" id="cobCreN" maxlength="60" autocomplete="off" value="' + e(co.credito != null ? co.credito : (c.cliente || '')) + '"></label></div>';
    return h + '<div class="pie"><div id="cobPie">' + pieCobro(d) + '</div></div>';
  }
  function totalConteo() { var t = 0; Object.keys(S.cont.c).forEach(function (d) { t += (+d) * digitos(S.cont.c[d]); }); return t; }
  function vConteo() {
    var k = S.cont; if (!k || !S.carta) { S.cont = null; S.v = 'caja'; return vCaja(); }
    var titulo = { apertura: 'Abrir caja', parcial: 'Contar efectivo', cierre: 'Cerrar caja' }[k.momento], boton = { apertura: 'Abrir caja', parcial: 'Guardar conteo', cierre: 'Sí, cerrar caja' }[k.momento], grupo = null;
    var h = cab(titulo, 'aCaja') + '<p class="sub" style="margin:10px 0 0">Escribe cuántos hay de cada uno.</p>';
    (S.carta.denom || []).forEach(function (d) {
      var g = d >= 2000 ? 'Billetes' : 'Monedas', n = digitos(k.c[d]);
      if (g !== grupo) { h += '<p class="et">' + g + '</p>'; grupo = g; }
      h += '<div class="pr"><div class="pr-f"><div><b>' + plata(d) + '</b><small id="dn' + d + '">' + plata(d * n) + '</small></div><input type="tel" inputmode="numeric" class="num" data-den="' + d + '" autocomplete="off" placeholder="0" aria-label="Cantidad de ' + plata(d) + '" value="' + e(k.c[d] || '') + '"></div></div>';
    });
    return h + '<div class="pie"><div><div class="tot g"><span>Total contado</span><b id="contT">' + plata(totalConteo()) + '</b></div><div class="acc"><button type="button" class="b1" data-a="contarOk">' + boton + '</button></div></div></div>';
  }
  function vCierres() {
    var h = cab('Cajas anteriores', 'aCaja');
    if (!S.cierres) return h + '<p class="vacio">Cargando…</p>';
    if (!S.cierres.length) return h + '<p class="vacio">Todavía no hay cajas cerradas.</p>';
    S.cierres.forEach(function (c, i) {
      var r = c.resumen || {}, fin = (r.arqueos || []).filter(function (a) { return a.momento === 'cierre'; }).pop();
      h += '<details class="det"><summary><span>' + new Date(c.cerrada_ts).toLocaleDateString('es-CO') + ' · ' + hora(c.cerrada_ts) + ' · ' + e(c.cerrada_por) + '</span><span class="din">' + plata(r.total) + '</span></summary>' +
        '<div class="tot"><span>Base inicial</span><span class="din">' + plata(c.base) + '</span></div>' + (fin ? '<div class="tot"><span>Efectivo contado al cerrar</span><span class="din">' + plata(fin.total) + '</span></div>' : '') +
        bloqueResumen(r, '', true) + (c.nota ? '<p class="nota">' + e(c.nota) + '</p>' : '') + '<div class="acc" style="margin:12px 0"><button type="button" class="b2" data-a="copiarCierre" data-i="' + i + '">Copiar resumen</button></div></details>';
    });
    return h;
  }
  function vCaja() {
    var ca = S.d.caja, h = cab('Ventas de la caja', 'aCaja');
    if (!S.cargado) return h + '<p class="vacio">Cargando…</p><div class="pie">' + nav() + '</div>';
    if (!ca) { S.v = 'caja'; return vTurno(); } // sin turno abierto no hay ventas que mostrar: el turno se abre en la bitácora
    var res = ca.total || {}, cob = S.d.comandas.filter(function (c) { return c.caja_id === ca.id && c.estado === 'cobrada'; }).sort(function (a, b) { return a.cobrada_ts < b.cobrada_ts ? 1 : -1; });
    h += '<p class="sub" style="margin-top:14px"><span class="est ok">Abierta</span> desde ' + hora(ca.abierta_ts) + ' · ' + e(ca.abierta_por) + ' · Base ' + plata(ca.base) + '</p>' + bloqueResumen(res, '<div><small>Por cobrar · ' + abiertas().length + (abiertas().length === 1 ? ' cuenta' : ' cuentas') + '</small><b>' + plata(porCobrar()) + '</b></div>');
    h += '<div class="acc" style="margin-top:14px"><button type="button" class="b2" data-a="copiarCaja">Copiar resumen</button></div>';
    h += '<p class="et">Conteos de efectivo</p>' + bloqueArqueos(res.arqueos) + '<div class="acc" style="margin-top:8px"><button type="button" class="b2" data-a="contar">Contar efectivo</button></div>';
    var gs = (S.d.gastos || []).slice().sort(function (a, b) { return a.ts < b.ts ? 1 : -1; });
    h += '<p class="et">Gastos de la caja</p>';
    gs.forEach(function (g) {
      h += '<div class="fila"><div><b>' + e(g.concepto) + '</b><small>' + e(g.por) + ' · ' + hora(g.ts) + '</small></div><span class="din">' + plata(g.valor) + '</span>' +
        (S.conf === 'gx' + g.id ? '<button type="button" class="b3 peligro" data-a="gastoQuitarSi" data-id="' + e(g.id) + '">Sí, quitar</button>' : '<button type="button" class="b3" data-a="gastoQuitar" data-id="' + e(g.id) + '">Quitar</button>') + '</div>';
    });
    h += '<form data-f="gasto"><label class="lab">En qué se gastó<input type="text" id="gasC" maxlength="80" autocomplete="off" value="' + e(S.gasto.c) + '"></label><label class="lab">Valor en pesos<input type="tel" inputmode="numeric" id="gasV" autocomplete="off" placeholder="0" value="' + e(S.gasto.v) + '"></label><div class="acc"><button class="b2">Registrar gasto</button></div></form>';
    if (cob.length) h += '<p class="et">Cuentas cobradas</p>';
    cob.forEach(function (c) {
      h += '<div class="fila"><div><b>' + e(c.mesa) + '</b><small>' + e(c.mesero_nombre) + ' · ' + hora(c.cobrada_ts) + ' · ' + pagoTexto(c) + '</small></div><span class="din">' + plata(c.total) + '</span>' +
        (S.conf === 'dev' + c.id ? '<button type="button" class="b3 peligro" data-a="devolverSi" data-id="' + e(c.id) + '">Sí, devolver</button>' : '<button type="button" class="b3" data-a="devolver" data-id="' + e(c.id) + '">Corregir</button>') + '</div>';
    });
    if (S.conf === 'cerrar') {
      var sinC = abiertas().length, sinV = pedidosPorVerificar().length;
      h += '<div class="cf" style="margin-top:18px"><b>¿Cerrar la caja?</b>' + (sinC ? '<br>Quedan ' + sinC + ' cuenta(s) sin cobrar.' : '') + (sinV ? '<br>Quedan ' + sinV + ' pedido(s) sin verificar.' : '') +
        '<label class="lab">Nota (opcional)<input type="text" id="notaC" maxlength="200" autocomplete="off"></label><div class="acc"><button type="button" class="b1" data-a="cerrarSi">Seguir: contar el efectivo</button><button type="button" class="b3" data-a="noConf">No</button></div></div>';
    } else h += '<div class="acc" style="margin-top:18px"><button type="button" class="b2" data-a="cerrar">Cerrar caja</button><button type="button" class="b3" data-a="cierresV">Ver cajas anteriores</button></div>';
    return h + '<p class="nota">Esto es un registro de servicio, no una factura. Lo cobrado se carga en DataE cuando vuelva. Los gastos quedan solo anotados: la contabilidad sigue con la contadora.</p><div class="pie">' + nav() + '</div>';
  }

