  function vDNomina() {
    var nm = D.nm; if (!nm) return cargandoD('Nómina');
    var lun = D.sem, fin = addN(lun, 6), liq = docDe(nm.liq, lun), sem = docDe(nm.sem, lun), cerrada = !!liq || !!(sem && sem.estado === 'cerrada');
    var lista = nm[D.nt].filter(function (x) { return x.data.fecha >= lun && x.data.fecha <= fin; }).sort(function (a, b) { return (a.data.fecha + a.data.entra) < (b.data.fecha + b.data.entra) ? -1 : 1; });
    var tot = { v: 0, h: 0, inc: 0, sin: 0 }, porP = {};
    lista.forEach(function (x) { if (pagadoDe(x.id, lun)) return; /* ya pagado en una orden anterior: no suma */ var r = valorN(x.data); if (r.inc) { tot.inc++; return; } tot.h += r.h; if (r.sin) { tot.sin++; return; } tot.v += r.v; porP[x.data.persona] = (porP[x.data.persona] || 0) + r.v; });
    var a = lun.split('-').map(Number), b = fin.split('-').map(Number);
    var h = cab('Nómina', esSebas() ? '' : 'dInicio');
    h += '<div class="navm"><button type="button" data-a="dSem" data-n="-1" aria-label="Semana anterior">←</button><b>' + (a[1] === b[1] ? a[2] + ' – ' + b[2] + ' ' + MESES_N[b[1] - 1].slice(0, 3) : a[2] + ' ' + MESES_N[a[1] - 1].slice(0, 3) + ' – ' + b[2] + ' ' + MESES_N[b[1] - 1].slice(0, 3)) + '</b><button type="button" data-a="dSem" data-n="1" aria-label="Semana siguiente">→</button></div>';
    h += '<div class="seg" style="margin-top:12px"><button type="button" class="' + (D.nt === 'trab' ? 'on' : '') + '" data-a="dNt" data-t="trab">Trabajado</button><button type="button" class="' + (D.nt === 'prog' ? 'on' : '') + '" data-a="dNt" data-t="prog">Programado</button></div>';
    h += '<div class="kpi"><div><small>' + (D.nt === 'trab' ? 'A pagar' : 'Costo programado') + '</small><b>' + pesosN(tot.v) + '</b></div><div><small>Horas</small><b>' + fhN(tot.h) + '</b></div><div><small>Turnos</small><b>' + lista.length + '</b></div></div>';
    h += '<p class="nota">' + (liq ? notaLiq(liq) : cerrada ? 'Semana cerrada: ya no se cambia.' : 'Semana abierta.') + (tot.inc ? ' ' + tot.inc + ' turno(s) sin horas completas.' : '') + (tot.sin ? ' ' + tot.sin + ' turno(s) de alguien sin tarifa: no suman.' : '') + '</p>';
    var ps = Object.keys(porP).sort();
    if (ps.length) h += '<p class="et">Por persona</p>' + ps.map(function (k) { return filaN(e(nombreP(k)), pesosN(porP[k]), true); }).join('');
    h += ordenN(lun, liq, sem);
    h += revisarN(lun, cerrada);
    h += '<p class="et">Turnos</p>';
    if (!lista.length) h += '<p class="nota">No hay turnos en esta semana.</p>';
    lista.forEach(function (x) {
      var d = x.data, r = valorN(d), q = D.qb === x.id, pg = pagadoDe(x.id, lun);
      h += '<div class="fn" style="align-items:flex-start"><span><b>' + e(nombreP(d.persona)) + '</b><br><small style="color:var(--mute)">' + e(cortoN(d.fecha)) + ' · ' + e(d.entra) + ' – ' + e(d.sale) + (r.inc ? ' · incompleto' : r.sin ? ' · sin tarifa' : ' · ' + fhN(r.h)) + (pg ? ' · Pagado en ' + e(pg.ref || 'una orden anterior') : '') + '</small></span><span style="text-align:right"><b>' + (r.inc || r.sin || pg ? '—' : pesosN(r.v)) + '</b>' +
        (cerrada || pg ? '' : (q ? '<br><button type="button" class="b3" data-a="dNSi" data-id="' + e(x.id) + '" data-v="' + x.version + '">Sí, quitar</button> <button type="button" class="b3" data-a="dNNo">No</button>' : '<br><button type="button" class="b3" data-a="dNQuitar" data-id="' + e(x.id) + '">Quitar</button>')) + '</span></div>';
    });
    if (!cerrada) {
      var activos = nm.per.filter(function (x) { return x.data.activo !== false; }).sort(function (x, y) { return x.data.nombre.localeCompare(y.data.nombre, 'es'); });
      var opsP = '<option value="">Elige…</option>' + activos.map(function (x) { return '<option value="' + e(x.id) + '"' + (D.nf.p === x.id ? ' selected' : '') + '>' + e(x.data.nombre) + '</option>'; }).join('');
      var opsF = '<option value="">Elige…</option>';
      for (var i = 0; i < 7; i++) { var f = addN(lun, i); opsF += '<option value="' + f + '"' + (D.nf.f === f ? ' selected' : '') + '>' + e(cortoN(f)) + '</option>'; }
      h += '<p class="et">Agregar turno (' + (D.nt === 'trab' ? 'trabajado' : 'programado') + ')</p>' +
        '<label class="lab">Persona<select data-dq="nfP">' + opsP + '</select></label><label class="lab">Día<select data-dq="nfF">' + opsF + '</select></label>' +
        '<label class="lab">Entra<input type="time" data-dq="nfE" value="' + e(D.nf.e) + '"></label><label class="lab">Sale<input type="time" data-dq="nfS" value="' + e(D.nf.s) + '"></label>' +
        '<div class="acc"><button type="button" class="b1" data-a="dNGuardar">Guardar turno</button></div>';
    }
    var pend = (nm.mar || []).filter(function (x) { return x.data.semana === lun && (x.data.estado === 'abierta' || x.data.estado === 'por_revisar' || x.data.estado === 'sin_salida'); }).length;
    if (!cerrada && pend) h += '<p class="et">Cerrar la semana</p><p class="nota" style="margin-top:0">Todavía no se puede cerrar: hay ' + pend + (pend === 1 ? ' marca' : ' marcas') + ' en turno o por revisar. Resuélvelas arriba.</p>';
    if (!cerrada && !pend) {
      h += '<p class="et">Cerrar la semana</p>' + (D.cs
        ? '<p class="nota">Al cerrarla ya no se cambian los turnos de esta semana. ¿Cerrarla?</p><div class="acc"><button type="button" class="b1" data-a="dCerrarSi">Sí, cerrar la semana</button><button type="button" class="b3" data-a="dCerrarNo">No</button></div>'
        : '<div class="acc"><button type="button" class="b2" data-a="dCerrar">Cerrar la semana</button></div>');
    }
    h += ubicacionN();
    h += personalN();
    if (esSebas()) return h + '<div class="acc" style="margin-top:22px"><button type="button" class="b2" data-a="clave">Cambiar mi clave</button><button type="button" class="b2" data-a="salir">Salir</button></div>';
    return h + navD();
  }

  /* ---------- Mi turno: el trabajador marca su entrada y su salida (17 nov 2026, decisiones N1 a N4) ---------- */
  var EST_M = { abierta: ['En turno', 'esp'], por_revisar: ['Por revisar', 'esp'], sin_salida: ['Sin salida', 'mal'], confirmada: ['Confirmada', 'ok'], corregida: ['Corregida', 'cor'], descartada: ['Descartada', 'mal'] };
  function h12(t) { var m = minN(t); if (m == null) return ''; var hh = Math.floor(m / 60), p = hh >= 12 ? 'p. m.' : 'a. m.'; hh = hh % 12 || 12; return hh + ':' + ('0' + (m % 60)).slice(-2) + ' ' + p; }
  function estM(s) { var x = EST_M[s] || [s, 'esp']; return '<span class="est ' + x[1] + '">' + e(x[0]) + '</span>'; }
  function ubicar() { /* la ubicación del celular, con la mayor precisión posible */
    return new Promise(function (res, rej) {
      if (!navigator.geolocation) return rej({ code: 0 });
      navigator.geolocation.getCurrentPosition(res, rej, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
    });
  }
  function geoTexto(x) {
    if (x && x.code === 1) return 'Activa la ubicación del celular para poder hacerlo.';
    if (x && x.code === 0) return 'Este celular no da su ubicación.';
    return 'No se pudo saber dónde estás. Acércate a una ventana e intenta otra vez.';
  }
  function cargarMiTurno(forzar) {
    if (!S.ses || esDueno() || esSebas()) return Promise.resolve();
    if (!forzar && Date.now() - S.mt.t < 20000) return Promise.resolve();
    S.mt.t = Date.now();
    return rpc('nomina_mis_marcas', tk()).then(function (j) { S.mt.d = j; S.mt.err = false; S.red = true; refrescar(); }).catch(function (x) {
      if (x && x.message === 'sesion') return cerrarSesion('Tu sesión terminó. Entra otra vez.');
      S.mt.err = true; if (x && x.message === 'red') S.red = false; /* un error de la función no es falta de internet */ refrescar();
    });
  }
  function vMiTurno() {
    var mt = S.mt, d = mt.d, h = cab('Mi turno'), pie = '<div class="pie">' + nav() + '</div>';
    h += '<p style="margin:16px 0 0"><b style="font-size:20px;font-weight:600">' + e(S.ses.nombre) + '</b><br><span style="color:var(--mute)">' + e(S.ses.cargo) + '</span></p>';
    if (!d && mt.err) return h + '<p class="aviso">No se pudo cargar tu turno. Intenta otra vez.</p><div class="acc"><button type="button" class="b2" data-a="mtReintentar">Intentar otra vez</button></div>' + pie;
    if (!d) return h + '<p class="vacio">Cargando…</p>' + pie;
    if (!d.lista) return h + '<p class="aviso">Todavía no se puede marcar: Roots aún no fija dónde está el café. Cuando lo haga, aquí aparece el botón.</p>' + pie;
    var ab = d.abierta, tipo = ab ? 'salida' : 'entrada', vieja = !!(ab && ab.fecha !== d.hoy);
    if (ab) h += '<div class="kpi"><div><small>Estás en turno desde</small><b>' + e(h12(ab.entra)) + '</b></div><div><small>Día</small><b style="font-size:20px">' + e(cortoN(ab.fecha)) + '</b></div></div>';
    else h += '<p class="nota" style="margin-top:14px">No tienes una entrada abierta.</p>';
    if (vieja) h += '<p class="aviso">Tu entrada del ' + e(cortoN(ab.fecha)) + ' quedó abierta. Si se te olvidó marcar la salida, avísale a Sebas.</p>';
    if (mt.bus) h += '<p class="aviso">Buscando dónde estás… Deja el celular quieto unos segundos.</p>';
    else if (mt.conf) h += '<div class="cf" style="border-color:var(--gold)"><p style="margin:0 0 8px">' + (vieja ? 'Vas a cerrar tu entrada del ' + e(cortoN(ab.fecha)) + '. ' : '') + '¿Marcar tu <b>' + tipo + '</b> ahora? Se guarda la hora de este momento y no se puede cambiar. El celular dirá dónde estás: solo vale dentro del café.</p><div class="acc"><button type="button" class="b1" data-a="mtSi">Sí, marcar ' + tipo + '</button><button type="button" class="b3" data-a="mtNo">No</button></div></div>';
    else h += '<div class="acc" style="margin-top:16px"><button type="button" class="b1" style="min-height:72px;font-size:22px" data-a="mtMarcar" data-t="' + tipo + '">Marcar ' + tipo + '</button></div>';
    var ms = d.marcas || [];
    h += '<p class="et">Mi semana</p><div class="kpi"><div><small>Horas marcadas</small><b>' + fhN((d.minutos || 0) / 60) + '</b></div><div><small>Marcas</small><b>' + ms.length + '</b></div></div>';
    if (!ms.length) h += '<p class="nota">Todavía no has marcado nada esta semana.</p>';
    ms.forEach(function (x) {
      h += '<div class="fn" style="align-items:flex-start"><span><b>' + e(cortoN(x.fecha)) + '</b><br><small style="color:var(--mute)">' + e(h12(x.entra)) + ' – ' + (x.sale ? e(h12(x.sale)) : 'sin salida') +
        ((x.estado === 'corregida' || x.estado === 'descartada') && x.motivo ? ' · ' + e(x.motivo) : '') + '</small></span>' + estM(x.estado) + '</div>';
    });
    h += '<p class="nota">Cada marca la revisa Sebas antes de que cuente. Si se te olvidó marcar o hay un error, avísale.</p>';
    return h + pie;
  }
  function textoMarca(v) {
    return ({
      lejos: 'Estás a ' + v.dist + ' m del café. Solo se marca dentro del café.',
      precision: 'El celular no sabe dónde estás con claridad (error de ' + v.prec + ' m). Acércate a una ventana e intenta otra vez.',
      sin_entrada: 'No tienes una entrada abierta. Marca primero tu entrada.',
      muy_pronto: 'Acabas de marcar tu entrada. Espera un minuto para marcar la salida.',
      entrada_vieja: 'Tu entrada del ' + (v.fecha ? cortoN(v.fecha) : 'otro día') + ' quedó sin salida. Avísale a Sebas; ya puedes marcar una entrada nueva.',
      semana_cerrada: 'Esta semana ya está cerrada. Avísale a Sebas.'
    })[v.error] || 'No se pudo marcar. Intenta otra vez.';
  }
  function resultadoMarca(v, tipo) {
    S.mt.bus = false; S.mt.conf = null;
    if (v && v.ok) { aviso((v.ya ? 'Ya estaba marcada · ' : (tipo === 'entrada' ? 'Entrada marcada · ' : 'Salida marcada · ')) + h12(tipo === 'entrada' ? v.entra : v.sale)); cargarMiTurno(true); }
    else if (v) aviso(textoMarca(v));
    pintar();
  }

  /* ---------- Por revisar: Sebas y Roots confirman, corrigen o descartan lo que marcó cada trabajador ---------- */
  function ordenMarca(a, b) { return (a.data.fecha + (a.data.entra || '')) < (b.data.fecha + (b.data.entra || '')) ? -1 : 1; }
  function programadoDe(d) { var p = (D.nm.prog || []).filter(function (x) { return x.data.persona === d.persona && x.data.fecha === d.fecha; })[0]; return p ? p.data : null; }
  function formMarca(x) {
    var q = D.mq; if (!q || q.id !== x.id) return '';
    var h = '';
    if (q.modo === 'corregir') h += '<label class="lab">Entra<input type="time" data-dq="mqE" value="' + e(q.e) + '"></label><label class="lab">Sale<input type="time" data-dq="mqS" value="' + e(q.s) + '"></label>';
    h += '<label class="lab">' + (q.modo === 'reabrir' ? 'Motivo (obligatorio)' : 'Motivo (obligatorio; lo ve el trabajador)') + '<input type="text" maxlength="120" data-dq="mqM" value="' + e(q.m) + '" autocomplete="off"></label>';
    return h + '<div class="acc"><button type="button" class="b1" data-a="dMEnviar">' + ({ corregir: 'Guardar la corrección', descartar: 'Descartar la marca', reabrir: 'Reabrir la marca' }[q.modo] || 'Enviar') + '</button><button type="button" class="b3" data-a="dMNo">Cancelar</button></div>';
  }
  function revisarN(lun, cerrada) {
    var ms = (D.nm.mar || []).filter(function (x) { return x.data.semana === lun; }).sort(ordenMarca);
    /* 0015 (23 nov 2026): una entrada abierta de max_horas o más ya no está «en turno»: sale aquí como «sin salida» */
    var cfgM = docDe(D.nm.cfg, 'parametros') || {}, maxM = Number(cfgM.max_horas) || 16;
    function vencida(d) { var t = Date.parse(d.entra_ts || ''); return d.estado === 'abierta' && !isNaN(t) && Date.now() - t >= maxM * 3600000; }
    var por = ms.filter(function (x) { return x.data.estado === 'por_revisar' || x.data.estado === 'sin_salida' || vencida(x.data); });
    var vivo = ms.filter(function (x) { return x.data.estado === 'abierta' && !vencida(x.data); });
    var hist = ms.filter(function (x) { return x.data.estado === 'confirmada' || x.data.estado === 'corregida' || x.data.estado === 'descartada'; });
    var h = '<p class="et">Por revisar' + (por.length ? ' · ' + por.length : '') + '</p>';
    if (!por.length) h += '<p class="nota" style="margin-top:0">No hay marcas por revisar en esta semana.</p>';
    por.forEach(function (x) {
      var d = x.data, pr = programadoDe(d), hh = horasN(d.entra, d.sale);
      h += '<div class="fn" style="align-items:flex-start"><span><b>' + e(nombreP(d.persona)) + '</b><br><small style="color:var(--mute)">' + e(cortoN(d.fecha)) + ' · ' + e(h12(d.entra)) + ' – ' + (d.sale ? e(h12(d.sale)) : 'sin salida') + (hh == null ? '' : ' · ' + e(fhN(hh))) + '</small>' +
        '<br><small style="color:var(--mute)">' + (pr ? 'Programado ' + e(h12(pr.entra)) + ' – ' + (pr.sale ? e(h12(pr.sale)) : '?') : 'Sin turno programado') + '</small></span>' + estM(vencida(d) ? 'sin_salida' : d.estado) + '</div>';
      if (D.mq && D.mq.id === x.id) h += formMarca(x);
      else if (!cerrada) h += '<div class="acc" style="grid-template-columns:repeat(auto-fit,minmax(96px,1fr))">' +
        (d.estado === 'por_revisar' ? '<button type="button" class="b2" style="min-height:44px;font-size:15px" data-a="dMConf" data-id="' + e(x.id) + '">Confirmar</button>' : '') +
        '<button type="button" class="b2" style="min-height:44px;font-size:15px" data-a="dMAbrir" data-m="corregir" data-id="' + e(x.id) + '">Corregir</button>' +
        '<button type="button" class="b3 peligro" data-a="dMAbrir" data-m="descartar" data-id="' + e(x.id) + '">Descartar</button></div>';
    });
    if (vivo.length) h += '<p class="nota">En turno ahora: ' + vivo.map(function (x) { return e(nombreP(x.data.persona)) + ' (desde ' + e(h12(x.data.entra)) + ')'; }).join(', ') + '.</p>';
    if (hist.length) {
      h += '<p class="et">Ya revisadas</p>';
      hist.forEach(function (x) {
        var d = x.data, tur = (D.nm.trab || []).filter(function (y) { return y.id === d.turno && y.data.marca === x.id; })[0], sinTurno = (d.estado !== 'descartada') && !tur, pagoMarca = tur ? pagadoDe(tur.id) : null;
        h += '<div class="fn" style="align-items:flex-start"><span><b>' + e(nombreP(d.persona)) + '</b><br><small style="color:var(--mute)">' + e(cortoN(d.fecha)) + ' · ' + e(h12(d.entra)) + ' – ' + (d.sale ? e(h12(d.sale)) : '') +
          (d.estado === 'corregida' ? ' · marcó ' + e(h12(d.entra_marcada)) + ' – ' + e(h12(d.sale_marcada)) : '') + (d.motivo ? ' · ' + e(d.motivo) : '') + (sinTurno ? ' · su turno ya no está' : '') + (pagoMarca ? ' · Pagado en ' + e(pagoMarca.ref || 'una orden anterior') : '') + '</small></span>' + estM(d.estado) + '</div>';
        if (D.mq && D.mq.id === x.id) h += formMarca(x);
        else if (!cerrada && d.estado !== 'descartada' && !pagoMarca) h += '<div class="acc"><button type="button" class="b3" data-a="dMAbrir" data-m="reabrir" data-id="' + e(x.id) + '">Reabrir</button></div>';
      });
    }
    return h;
  }
  function textoRevision(v) {
    return ({
      ya_revisada: 'Esa marca ya fue revisada.', no_reabrible: 'Esa marca no se puede reabrir.',
      sin_salida: 'Esa marca no tiene salida: usa «Corregir» y pon la hora.', semana_cerrada: 'Esa semana ya está cerrada.',
      cruza_medianoche: 'Ese turno pasa de la medianoche. Pártelo en dos turnos con «Agregar turno».',
      turno_muy_largo: 'Ese turno pasa de ' + v.max_horas + ' horas.',
      cruce: 'Esa persona ya tiene un turno que se cruza (' + h12(v.entra) + ' – ' + h12(v.sale) + '). Quítalo o corrige las horas.'
    })[v.error] || 'No se pudo. Intenta otra vez.';
  }
  function revisarMarca(id, accion, q) {
    var args = { p_id: id, p_accion: accion };
    if (q) { args.p_motivo = String(q.m).trim(); if (accion === 'corregir') { args.p_entra = q.e; args.p_sale = q.s; } }
    return hacer(function () { return rpc('nomina_marca_revisar', tk(args)); }).then(function (v) {
      if (v === false) return;
      if (v && v.ok === false) { aviso(textoRevision(v)); return pintar(); }
      D.mq = null; aviso({ confirmar: 'Marca confirmada', corregir: 'Marca corregida', descartar: 'Marca descartada', reabrir: 'Marca reabierta' }[accion]); pintar();
    });
  }
  function ubicacionN() { /* dónde está el café: lo fija Roots, parado en el café */
    var cfg = docDe(D.nm.cfg, 'parametros') || {}, lista = cfg.cafe_lat != null && cfg.radio_m != null && cfg.max_horas != null, u = D.ub;
    var h = '<p class="et">Marcar en el café</p><p class="nota" style="margin-top:0">' + (lista
      ? 'El café está fijado: se marca a menos de ' + e(cfg.radio_m) + ' m, y una entrada sin salida pasa a «sin salida» a las ' + e(cfg.max_horas) + ' h.'
      : 'Todavía no se fijó dónde está el café. Mientras tanto nadie puede marcar.') + '</p>';
    if (!esDueno()) return h;
    h += '<label class="lab">Radio en metros (de 30 a 1.000)<input type="text" inputmode="numeric" data-dq="ubR" value="' + e(u.r) + '" placeholder="Por ejemplo 150" autocomplete="off"></label>' +
      '<label class="lab">Horas máximas de una entrada abierta (de 4 a 24)<input type="text" inputmode="numeric" data-dq="ubH" value="' + e(u.h) + '" placeholder="Por ejemplo 16" autocomplete="off"></label>';
    if (u.bus) return h + '<p class="aviso">Buscando dónde estás… Deja el celular quieto unos segundos.</p>';
    if (u.conf) return h + '<div class="cf" style="border-color:var(--gold)"><p style="margin:0 0 8px">¿Estás parado dentro del café? Se guarda el punto donde estás ahora como el centro del café.</p><div class="acc"><button type="button" class="b1" data-a="dUbSi">Sí, fijar aquí</button><button type="button" class="b3" data-a="dUbNo">No</button></div></div>';
    return h + '<div class="acc"><button type="button" class="b2" data-a="dUbAbrir">' + (lista ? 'Volver a fijar el café aquí' : 'Fijar la ubicación del café aquí') + '</button></div>';
  }

