  /* ---------- Panel y Nómina en la nube (3 nov 2026) ---------- */
  var MESES_N = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'], DIAS_N = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  function hoyIso() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function utcN(i) { var p = i.split('-').map(Number); return new Date(Date.UTC(p[0], p[1] - 1, p[2])); }
  function addN(i, n) { var d = utcN(i); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function lunesN(i) { return addN(i, -((utcN(i).getUTCDay() + 6) % 7)); }
  function cortoN(i) { var p = i.split('-').map(Number); return DIAS_N[utcN(i).getUTCDay()] + ' ' + p[2] + ' ' + MESES_N[p[1] - 1].slice(0, 3); }
  function moverMesN(m, d) { var p = m.split('-').map(Number), x = new Date(p[0], p[1] - 1 + d, 1); return x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2); }
  function nombreMesN(m) { var p = m.split('-').map(Number); return MESES_N[p[1] - 1] + ' ' + p[0]; }
  function pesosN(n) { return typeof n === 'number' ? '$\u00a0' + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') : 'Sin dato'; }
  function minN(h) { var m = /^(\d{1,2}):(\d{2})/.exec(h || ''); return m ? (+m[1]) * 60 + (+m[2]) : null; }
  function horasN(a, b) { var x = minN(a), y = minN(b); if (x == null || y == null || x === y) return null; return ((y - x + 1440) % 1440) / 60; }
  function fhN(h) { var s = (Math.round(h * 10) / 10).toFixed(1).replace('.', ','); return (s.slice(-2) === ',0' ? s.slice(0, -2) : s) + ' h'; }
  function docDe(l, id) { var x = (l || []).filter(function (d) { return d.id === id; })[0]; return x ? x.data : null; }
  function leerCol(c) { return rpc('nube_leer', tk({ p_coleccion: c })).then(function (l) { return l || []; }); }
  /* La venta sale de la tabla del cierre del día (0014, dueno_ventas). Si la base todavía no la tiene, se lee la copia de antes. */
  function leerVentas(v) {
    var hm = hoyIso().slice(0, 7), ms = v === 'dmes' ? [hm, moverMesN(hm, -1)] : [D.mes];
    return Promise.all(ms.map(function (m) { return rpc('dueno_ventas', tk({ p_mes: m })).then(function (j) { return { id: m, version: 1, data: j }; }); }))
      .catch(function (x) { if (x && x.message === 'sesion') throw x; return leerCol('panel.ventas'); });
  }
  function cargaNube(v) {
    if (v === 'dpanel' || v === 'dmes') return leerVentas(v).then(function (r) { D.pn = { ven: r }; }); /* solo la venta: ya no se leen compras, maestro, archivos ni el buzón (18 nov 2026) */
    if (v === 'dnomina') return Promise.all([leerCol('nomina.personal'), leerCol('nomina.programacion'), leerCol('nomina.trabajado'), leerCol('nomina.semanas'), leerCol('nomina.liquidaciones'), leerCol('nomina.config'), leerCol('nomina.marcas'),
      rpc('nomina_cargos', tk()).catch(function (x) { if (x && x.message === 'sesion') throw x; return null; })]).then(function (r) { D.nm = { per: r[0], prog: r[1], trab: r[2], sem: r[3], liq: r[4], cfg: r[5], mar: r[6] }; D.cargos = Array.isArray(r[7]) ? r[7] : null; }); /* cargos de la base (0018, D-13) */
    if (v === 'dpedido') return Promise.all([leerCol('compras.catalogo'), leerCol('compras.listas')]).then(function (r) { rqCarga(r[0], r[1]); });
    return null;
  }
  function valorN(t) {
    var h = horasN(t.entra, t.sale); if (h == null) return { inc: true, v: 0, h: 0 };
    var p = docDe(D.nm.per, t.persona), tar = p ? Number(p.tarifa) : 0;
    if (!(tar > 0)) return { sin: true, v: 0, h: h };
    var base = Math.round(h * tar), v = base, cfg = docDe(D.nm.cfg, 'parametros'), pd = cfg ? Number(cfg.piso_domingo) : 0;
    if (pd && utcN(t.fecha).getUTCDay() === 0 && base < pd) v = pd;
    return { v: v, h: h, base: base };
  }
  function datoDel(dias) { /* «dato del …»: la fecha del último día con dato (venta o «sin venta»), no la de la subida; con su origen si la base lo trae */
    var ks = Object.keys(dias || {}).filter(function (k) { return dias[k] && (typeof dias[k].subtotal === 'number' || dias[k].sin_venta); }).sort();
    if (!ks.length) return '<p class="nota" style="margin-top:4px">Sin dato de venta todavía.</p>';
    var d = dias[ks[ks.length - 1]], o = d.origen === 'export_datae' ? 'leído por Claude del export de DataE' : d.origen === 'importado' ? 'del ledger de cierres' : '';
    return '<p class="nota" style="margin-top:4px">Dato del ' + e(cortoN(ks[ks.length - 1])) + (o ? ' · ' + o : '') + '.</p>';
  }
  function nombreP(sl) { var p = docDe(D.nm.per, sl); return p ? p.nombre : sl; }
  function filaN(a, b, fuerte) { return '<div class="fn"><span>' + a + '</span><' + (fuerte ? 'b' : 'span') + '>' + b + '</' + (fuerte ? 'b' : 'span') + '></div>'; }

  /* Dashboard del mes en curso (5 nov 2026): solo lee lo que ya está en la app; no calcula utilidad ni inventa días sin cierre. */
  function vDMes() {
    if (!D.pn) return cargandoD('Mes en curso');
    var hoy = hoyIso(), mes = hoy.slice(0, 7), nd = +hoy.slice(8, 10);
    var v = docDe(D.pn.ven, mes), ant = docDe(D.pn.ven, moverMesN(mes, -1));
    var dias = v && v.dias || {}, h = cab('Mes en curso', 'dInicio');
    h += '<div class="mesh"><img class="lam" src="img/granos-negro.svg" alt="" aria-hidden="true" width="76" height="76"><p class="nota" style="margin:0"><b style="text-transform:capitalize">' + e(nombreMesN(mes)) + '</b>, del 1 al ' + nd + '.</p></div>';
    var pts = [], suma = 0, reg = 0, mejor = null, i, k, d, SIN_VENTA = {}; /* vacía desde el 18 nov 2026: Roots dijo que todo noviembre cuenta (el 3 nov tuvo venta en DataE); los días sin venta llegan de la base */
    for (i = 1; i <= nd; i++) {
      k = mes + '-' + ('0' + i).slice(-2); d = dias[k];
      var val = d && typeof d.subtotal === 'number' ? d.subtotal : null;
      var sinV = !!(d && d.sin_venta) || !!SIN_VENTA[k];
      pts.push({ k: k, n: i, v: val, sin: sinV && val == null, nota: d && d.sin_venta ? (d.nota || 'sin venta') : SIN_VENTA[k], hoy: k === hoy && val == null });
      if (val != null) { suma += val; reg++; if (!mejor || val > mejor.v) mejor = { k: k, v: val }; }
    }
    var prom = reg ? suma / reg : null;
    h += '<div class="kpi"><div><small>Venta neta del mes</small><b>' + pesosN(reg ? suma : null) + '</b></div><div><small>Días con cierre</small><b>' + reg + ' de ' + nd + '</b></div><div><small>Promedio por día con cierre</small><b>' + pesosN(prom) + '</b></div></div>' + datoDel(dias);
    h += '<p class="nota">Venta neta es sin impuesto.</p>';
    /* gráfica de barras: un día = una barra; el día sin cierre queda como marca vacía, nunca como cero */
    h += '<p class="et">Venta por día</p>';
    if (!reg) h += '<p class="nota" style="margin-top:0">Todavía no hay cierres registrados en este mes.</p>';
    else {
      var W = 600, H = 190, pl = 6, pr = 6, pt = 18, pb = 26, mx = mejor.v, bw = (W - pl - pr) / nd, svg = '';
      var yv = function (x) { return pt + (H - pt - pb) * (1 - x / mx); };
      pts.forEach(function (p, j) {
        var x = pl + j * bw + bw * 0.14, w = bw * 0.72;
        if (p.v != null) svg += '<rect x="' + x.toFixed(1) + '" y="' + yv(p.v).toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + Math.max(1, (H - pb) - yv(p.v)).toFixed(1) + '" rx="2" fill="var(--gold)"/>';
        else svg += '<rect x="' + x.toFixed(1) + '" y="' + (H - pb - 14) + '" width="' + w.toFixed(1) + '" height="14" rx="2" fill="none" stroke="' + (p.sin || p.hoy ? 'var(--mute)' : 'var(--mal)') + '" stroke-dasharray="3 2"/>';
        if (p.n === 1 || p.n === nd || p.n % 5 === 0) svg += '<text x="' + (x + w / 2).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" font-size="11" fill="var(--mute)">' + p.n + '</text>';
      });
      svg += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + yv(prom).toFixed(1) + '" y2="' + yv(prom).toFixed(1) + '" stroke="var(--blue)" stroke-dasharray="5 4" stroke-width="1.5"/>';
      svg += '<text x="' + (W - pr) + '" y="' + (yv(prom) - 5).toFixed(1) + '" text-anchor="end" font-size="11" fill="var(--blue)">promedio</text>';
      svg += '<text x="' + pl + '" y="11" font-size="11" fill="var(--mute)">' + e(pesosN(mx)) + '</text>';
      h += '<svg class="graf" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Venta neta por día de ' + e(nombreMesN(mes)) + '. Mejor día: ' + e(cortoN(mejor.k)) + ', ' + e(pesosN(mejor.v)) + '. ' + reg + ' de ' + nd + ' días con cierre.">' + svg + '</svg>';
      h += '<p class="nota" style="margin-top:6px">Mejor día: ' + e(cortoN(mejor.k)) + ' · ' + pesosN(mejor.v) + '. Barra vacía de borde rojo: día sin dato de venta. De borde gris: día que no cuenta (hoy, o sin venta).</p>';
    }
    var falta = pts.filter(function (p) { return p.v == null && !p.sin && !p.hoy; }).map(function (p) { return cortoN(p.k); });
    if (reg && falta.length) h += '<p class="nota">Sin dato de venta: ' + e(falta.join(', ')) + '.</p>';
    pts.forEach(function (p) { if (p.sin) h += '<p class="nota" style="margin-top:4px">' + e(cortoN(p.k)) + ': ' + e(p.nota) + '.</p>'; });
    if (pts.length && pts[pts.length - 1].hoy) h += '<p class="nota" style="margin-top:4px">Hoy todavía no hay dato: el día se lee del export de DataE cuando Roots lo sube.</p>';
    /* con el mes pasado, mismo tramo */
    if (ant && ant.dias) {
      var sa = 0, ra = 0, pm = moverMesN(mes, -1);
      for (i = 1; i <= nd; i++) { var da = ant.dias[pm + '-' + ('0' + i).slice(-2)]; if (da && typeof da.subtotal === 'number') { sa += da.subtotal; ra++; } }
      h += '<p class="et">Contra el mes pasado (mismo tramo)</p>' + filaN('Este mes (' + reg + (reg === 1 ? ' día' : ' días') + ' con cierre)', pesosN(reg ? suma : null), true) + filaN('Mes pasado (' + ra + (ra === 1 ? ' día' : ' días') + ' con cierre)', pesosN(ra ? sa : null), true);
      h += '<p class="nota">' + (reg && ra && reg === ra ? 'Cambio: ' + (sa ? Math.round((suma - sa) / sa * 100) + ' %' : 'sin dato') + '.' : 'No se compara en porcentaje porque los días con cierre no son los mismos.') + '</p>';
    }
    h += '<div class="acc"><button type="button" class="b2" data-a="ir" data-v="dpanel">Ver el Panel completo</button></div>';
    return h + navD();
  }

  function vDPanel() {
    if (!D.pn) return cargandoD('Panel del café');
    var v = docDe(D.pn.ven, D.mes), t = v && v.totales;
    var h = cab('Panel del café', 'dAMes');
    h += '<div class="navm"><button type="button" data-a="dMes" data-n="-1" aria-label="Mes anterior">←</button><b>' + e(nombreMesN(D.mes)) + '</b><button type="button" data-a="dMes" data-n="1" aria-label="Mes siguiente"' + (D.mes >= hoyIso().slice(0, 7) ? ' disabled' : '') + '>→</button></div>';
    var tieneV = t && typeof t.subtotal === 'number';
    h += '<div class="kpi"><div><small>Venta neta</small><b>' + pesosN(tieneV ? t.subtotal : null) + '</b></div></div>' + datoDel(v && v.dias);
    h += '<p class="nota">Venta neta es sin impuesto.</p>';
    h += '<p class="et">Venta por día</p>';
    var dias = v && v.dias || {}, ll = Object.keys(dias).sort();
    h += ll.length ? ll.map(function (k) { return filaN(e(cortoN(k)), dias[k].sin_venta ? 'Sin venta' : pesosN(dias[k].subtotal), true); }).join('') : '<p class="nota">Todavía no hay cierres registrados en este mes.</p>';
    if (ll.length) {
      var hoyM = D.mes === hoyIso().slice(0, 7), ult = new Date(+D.mes.slice(0, 4), +D.mes.slice(5, 7), 0).getDate(), tope = hoyM ? +hoyIso().slice(8, 10) : (D.mes < hoyIso().slice(0, 7) ? ult : 0), falta = [];
      for (var i = 1; i <= tope; i++) { var k = D.mes + '-' + ('0' + i).slice(-2); if (!dias[k]) falta.push(cortoN(k)); }
      h += '<p class="nota">' + (falta.length ? 'Sin dato de venta: ' + e(falta.join(', ')) + '.' : 'Todos los días del mes tienen cierre.') + '</p>';
    }
    return h + navD();
  }

