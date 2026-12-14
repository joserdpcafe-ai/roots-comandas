  /* ---------- Orden de pago desde la app (entrega 4, 17 nov 2026). Una sola cuenta: valorN. ---------- */
  var JSPDF_URL = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
  function cargarJsPdf() { /* solo se pide al emitir o bajar; con tiempo límite */
    if (window.jspdf && window.jspdf.jsPDF) return Promise.resolve(window.jspdf.jsPDF);
    return new Promise(function (res, rej) {
      var sc = document.createElement('script'), fin = setTimeout(function () { rej(new Error('pdf')); }, 20000);
      sc.src = JSPDF_URL; sc.async = true;
      sc.onload = function () { clearTimeout(fin); if (window.jspdf && window.jspdf.jsPDF) res(window.jspdf.jsPDF); else rej(new Error('pdf')); };
      sc.onerror = function () { clearTimeout(fin); rej(new Error('pdf')); };
      document.head.appendChild(sc);
    });
  }
  function pagadoDe(id, lunPropio) { /* la orden que ya cubre este turno (se busca por id en las fotos de nomina.liquidaciones) */
    var l = (D.nm && D.nm.liq) || [];
    for (var i = 0; i < l.length; i++) {
      var d = l[i].data; if (!d || (lunPropio && l[i].id === lunPropio) || !Array.isArray(d.turnos)) continue;
      if (d.turnos.some(function (t) { return t && t.id === id; })) { return Object.assign({}, d, { ref: d.ref || ('NOM-' + l[i].id) }); }
    }
    return null;
  }
  function notaLiq(l) {
    if (l.estado === 'orden_emitida' || l.estado === 'registrada') return 'Orden de pago ' + (l.estado === 'registrada' ? 'registrada' : 'emitida') + ' · ' + e(l.ref || '') + ' · pago ' + (l.pago === 'confirmado' ? 'confirmado' : 'por confirmar') + ' · ' + pesosN(Number(l.total)) + '.' + (l.festivo ? ' Incluye el lunes festivo ' + e(cortoN(l.festivo)) + '.' : '');
    return 'Semana liquidada: ' + e(l.pago || '') + ', ' + pesosN(Number(l.total)) + '.'; /* las liquidaciones viejas se ven como siempre */
  }
  function nombresN(ids) { return ids.map(function (k) { return nombreP(k); }).join(', '); }
  function ordenDe(lun, festivo) {
    var nm = D.nm, fin = addN(lun, 6), fest = festivo ? addN(lun, 7) : null, mapa = {};
    var o = { lun: lun, hasta: fest || fin, festivo: fest, turnos: [], porPersona: [], total: 0, inc: [], sin: [], pend: [], bloqueos: [] };
    nm.trab.filter(function (x) { var fh = x.data.fecha; return (fh >= lun && fh <= fin) || (fest && fh === fest); })
      .sort(function (a, b) { return (a.data.fecha + a.data.entra) < (b.data.fecha + b.data.entra) ? -1 : 1; })
      .forEach(function (x) {
        var d = x.data, r = valorN(d); if (pagadoDe(x.id, lun)) return;
        if (r.inc) { if (o.inc.indexOf(d.persona) < 0) o.inc.push(d.persona); return; }
        if (r.sin) { if (o.sin.indexOf(d.persona) < 0) o.sin.push(d.persona); return; }
        var t = { id: x.id, persona: d.persona, fecha: d.fecha, entra: d.entra, sale: d.sale, horas: Math.round(r.h * 100) / 100, monto: r.v };
        if (r.v > r.base) { t.nivelado = true; t.calculado = r.base; } /* §16: la brecha queda documentada en la orden interna, nunca en el PDF */
        o.turnos.push(t); o.total += r.v;
        var p = mapa[d.persona] = mapa[d.persona] || { persona: d.persona, nombre: nombreP(d.persona), monto: 0, horas: 0 };
        p.monto += r.v; p.horas = Math.round((p.horas + t.horas) * 100) / 100;
      });
    o.porPersona = Object.keys(mapa).map(function (k) { return mapa[k]; }).sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es'); });
    if (fest) (nm.mar || []).forEach(function (x) { if (x.data.fecha === fest && ['abierta', 'por_revisar', 'sin_salida'].indexOf(x.data.estado) >= 0 && o.pend.indexOf(x.data.persona) < 0) o.pend.push(x.data.persona); });
    if (o.inc.length) o.bloqueos.push('Hay turnos sin horas completas (' + nombresN(o.inc) + '). Complétalos antes de emitir.');
    if (o.sin.length) o.bloqueos.push('Hay turnos de alguien sin tarifa (' + nombresN(o.sin) + '). Falta la tarifa antes de emitir.');
    if (o.pend.length) o.bloqueos.push('Hay marcas del lunes festivo sin resolver (' + nombresN(o.pend) + '). Resuélvelas antes de emitir.');
    if (!o.bloqueos.length && !o.turnos.length) o.bloqueos.push('No hay turnos para pagar en esta semana.');
    return o;
  }
  function fotoOrden(o) {
    return { ref: 'NOM-' + o.lun, estado: 'orden_emitida', pago: 'por_confirmar', emitida_en: new Date().toISOString(), emitida_por: S.ses.id, lunes: o.lun, hasta: o.hasta, festivo: o.festivo || null,
      total: o.total, porPersona: o.porPersona, turnos: o.turnos };
  }
  function cuadraOrden(f) { /* total = suma de lo de cada persona = suma de lo de cada turno; si no, no se escribe */
    var a = 0, b = 0; f.porPersona.forEach(function (p) { a += p.monto; }); f.turnos.forEach(function (t) { b += t.monto; });
    return a === f.total && b === f.total && f.total > 0;
  }
  function ordenN(lun, liq, sem) {
    var nm = D.nm, cfg = docDe(nm.cfg, 'parametros') || {}, og = D.og;
    if (liq && (liq.estado === 'orden_emitida' || liq.estado === 'registrada')) return '<p class="et">Orden de pago</p><div class="acc"><button type="button" class="b2" data-a="dOrdBajar">Bajar la orden (PDF)</button></div>';
    if (liq || !(sem && sem.estado === 'cerrada')) return '';
    var h = '<p class="et">Orden de pago</p>', nota = function (t) { return h + '<p class="nota" style="margin-top:0">' + t + '</p>'; };
    if (!cfg.ordenes_desde) return nota('Falta que Roots diga desde qué semana saca las órdenes la app.');
    if (lun < cfg.ordenes_desde) return nota('Esta semana se liquidó por fuera de la app.');
    var o = ordenDe(lun, og.festivo), fest = addN(lun, 7), puedeFest = fest <= hoyIso();
    if (og.bus) return h + '<p class="aviso">Guardando la orden…</p>';
    var bl = o.bloqueos.map(function (t) { return '<p class="aviso">' + e(t) + '</p>'; }).join('');
    var casilla = puedeFest ? '<label class="lab" style="display:flex;gap:10px;align-items:flex-start"><input type="checkbox" data-dq="ogF"' + (og.festivo ? ' checked' : '') + ' style="width:auto;margin-top:4px"><span>El lunes siguiente (' + e(cortoN(fest)) + ') fue festivo: incluir sus turnos</span></label>' : '';
    if (og.conf) {
      return h + '<div class="cf" style="border-color:var(--gold)"><p style="margin:0 0 8px">Vas a emitir la orden de pago de <b>' + e(cortoN(lun)) + ' a ' + e(cortoN(o.hasta)) + '</b>' + (o.bloqueos.length ? '.' : ': <b>' + pesosN(o.total) + '</b> para <b>' + o.porPersona.length + (o.porPersona.length === 1 ? ' persona' : ' personas') + '</b> (' + o.turnos.length + (o.turnos.length === 1 ? ' turno' : ' turnos') + '). Después no se cambia.') + '</p>' + casilla + bl +
        '<div class="acc">' + (o.bloqueos.length ? '' : '<button type="button" class="b1" data-a="dOrdSi">Sí, emitir y bajar el PDF</button>') + '<button type="button" class="b3" data-a="dOrdNo">' + (o.bloqueos.length ? 'Cerrar' : 'No') + '</button></div></div>';
    }
    return h + (o.bloqueos.length && !o.turnos.length ? bl : '') + '<div class="acc"><button type="button" class="b2" data-a="dOrdAbrir">Emitir orden de pago (PDF)</button></div>';
  }
  function bajarOrden(f) {
    return cargarJsPdf().then(function (J) { var doc = PdfOrden.armar(J, f); doc.save(PdfOrden.nombre(f)); aviso('PDF bajado'); })
      .catch(function () { aviso('No se pudo armar el PDF; la orden quedó guardada, intenta bajarla otra vez.'); });
  }
  /* PDF-ORDEN-INICIO (la prueba en Node extrae este bloque tal cual; no uses nada de afuera) */
  var PdfOrden = (function () {
    var MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'], DIA = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    var C = { marfil: [244, 232, 208], carbon: [28, 28, 28], pie: [82, 79, 73], linea: [214, 190, 140], doradoTexto: [132, 99, 34], doradoHondo: [154, 116, 40], azulTexto: [0, 104, 201], dorado: [212, 176, 106], superficie: [12, 12, 12] };
    function parte(i) { var p = String(i).split('-').map(Number), d = new Date(Date.UTC(p[0], p[1] - 1, p[2])); return { d: p[2], m: MES[p[1] - 1], y: p[0], dia: DIA[d.getUTCDay()] }; }
    function sumar(i, n) { var p = String(i).split('-').map(Number), d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n)); return d.toISOString().slice(0, 10); }
    function pesos(n) { return '$ ' + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
    function h12(t) { var m = /^(\d{1,2}):(\d{2})/.exec(t || ''); if (!m) return ''; var hh = +m[1], p = hh >= 12 ? 'p. m.' : 'a. m.'; hh = hh % 12 || 12; return hh + ':' + m[2] + ' ' + p; }
    function fh(h) { var s = (Math.round(h * 10) / 10).toFixed(1).replace('.', ','); return (s.slice(-2) === ',0' ? s.slice(0, -2) : s) + ' h'; }
    function periodo(f) {
      var a = parte(f.lunes), b = parte(f.hasta || sumar(f.lunes, 6));
      return a.d + (a.m === b.m ? '' : ' ' + a.m) + ' al ' + b.d + ' ' + b.m + ' ' + b.y + (f.festivo ? ' (' + parte(f.festivo).d + ' festivo)' : '');
    }
    function armar(J, f) {
      var doc = new J({ unit: 'pt', format: 'a4' }), W = 595.28, H = 841.89, M = 48, y = 0;
      function fondo() { doc.setFillColor(C.marfil[0], C.marfil[1], C.marfil[2]); doc.rect(0, 0, W, H, 'F'); }
      function tinta(c) { doc.setTextColor(c[0], c[1], c[2]); }
      function pagina() { doc.addPage(); fondo(); y = M + 24; }
      fondo();
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9); tinta(C.doradoTexto); doc.text('ROOTS LAGOS CAFÉ', M, 52);
      tinta(C.azulTexto); doc.text('NÓMINA', W - M, 52, { align: 'right' });
      doc.setFont('times', 'normal'); doc.setFontSize(32); tinta(C.carbon); doc.text('Orden de pago', M, 96);
      doc.setDrawColor(C.doradoHondo[0], C.doradoHondo[1], C.doradoHondo[2]); doc.setLineWidth(1.6); doc.line(M, 108, M + 64, 108);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(12); tinta(C.carbon);
      doc.text('Semana del ' + periodo(f), M, 134); doc.text('Referencia ' + f.ref, M, 152);
      doc.setDrawColor(C.carbon[0], C.carbon[1], C.carbon[2]); doc.setLineWidth(1); doc.rect(W - M - 196, 70, 196, 26);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); tinta(C.carbon); doc.text('Calculada con los turnos trabajados', W - M - 98, 86, { align: 'center' });
      y = 190;
      f.porPersona.forEach(function (p) {
        var ts = f.turnos.filter(function (t) { return t.persona === p.persona; }).sort(function (a, b) { return (a.fecha + a.entra) < (b.fecha + b.entra) ? -1 : 1; });
        if (y + 34 + ts.length * 17 > H - 150) pagina();
        doc.setFont('helvetica', 'bold'); doc.setFontSize(12); tinta(C.carbon); doc.text(p.nombre, M, y);
        doc.text(pesos(p.monto), W - M, y, { align: 'right' });
        doc.setDrawColor(C.doradoHondo[0], C.doradoHondo[1], C.doradoHondo[2]); doc.setLineWidth(0.8); doc.line(M, y + 7, W - M, y + 7);
        y += 24; doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
        ts.forEach(function (t) {
          var q = parte(t.fecha);
          doc.setTextColor(C.carbon[0], C.carbon[1], C.carbon[2]); doc.text(q.dia + ' ' + q.d + ' ' + q.m + '  ·  ' + h12(t.entra) + ' – ' + h12(t.sale) + '  ·  ' + fh(t.horas), M + 8, y);
          y += 17;
        });
        doc.setDrawColor(C.linea[0], C.linea[1], C.linea[2]); doc.setLineWidth(0.5); doc.line(M, y - 4, W - M, y - 4);
        y += 18;
      });
      if (y + 70 > H - 70) pagina();
      doc.setFillColor(C.superficie[0], C.superficie[1], C.superficie[2]); doc.rect(M, y, W - 2 * M, 58, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9); tinta(C.dorado); doc.text('TOTAL A PAGAR', M + 16, y + 24);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.text(f.porPersona.length + (f.porPersona.length === 1 ? ' persona' : ' personas') + '  ·  ' + f.turnos.length + (f.turnos.length === 1 ? ' turno' : ' turnos'), M + 16, y + 42);
      doc.setFont('times', 'normal'); doc.setFontSize(28); doc.text(pesos(f.total), W - M - 16, y + 38, { align: 'right' });
      var n = doc.internal.getNumberOfPages();
      for (var i = 1; i <= n; i++) {
        doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); tinta(C.pie);
        doc.text('Roots Lagos Café  ·  Orden ' + f.ref + '  ·  Página ' + i + ' de ' + n, M, H - 34);
      }
      return doc;
    }
    function nombre(f) { return 'ORDEN DE PAGO NOMINA ' + f.lunes + '.pdf'; }
    return { armar: armar, nombre: nombre, periodo: periodo };
  })();
  /* PDF-ORDEN-FIN */

  function slugN(t) { return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); }
  function docV(l, id) { return (l || []).filter(function (d) { return d.id === id; })[0] || null; }
  /* los cargos los da la base (nomina_cargos, 0018): cambiar un cargo cambia el perfil de la app (D-13, 30 nov 2026) */
  function cargosN() { return (D.cargos || []).map(function (c) { return c.c; }); }
  function selCargoN(dq, val) { return '<select data-dq="' + dq + '">' + cargosN().map(function (c) { return '<option' + (val === c ? ' selected' : '') + '>' + e(c) + '</option>'; }).join('') + '</select>'; }
  function personalN() { // altas, bajas, reactivar y tarifa: el personal de la app es la única lista (10 nov 2026)
    var per = D.nm.per.slice().sort(function (a, b) { var x = a.data.activo !== false ? 0 : 1, y = b.data.activo !== false ? 0 : 1; return x - y || a.data.nombre.localeCompare(b.data.nombre, 'es'); });
    var h = '<p class="et">Personal</p>';
    per.forEach(function (x) {
      var d = x.data, act = d.activo !== false, q = D.pq && D.pq.id === x.id ? D.pq : null, tar = Number(d.tarifa);
      h += '<div class="fn" style="align-items:flex-start"><span><b>' + e(d.nombre) + '</b><br><small style="color:var(--mute)">' + e(d.cargo || '') + ' · ' + (act ? 'activo' : 'inactivo' + (d.baja ? ' · ' + e(d.baja) : '')) + ' · ' + (tar > 0 ? pesosN(tar) + ' por hora' : 'sin tarifa') + (d.pendiente ? ' · por sincronizar' : '') + '</small></span></div>';
      if (q && q.modo === 'tarifa') h += '<label class="lab">Valor de la hora<input type="text" inputmode="numeric" data-dq="pqV" value="' + e(q.v) + '" autocomplete="off"></label><div class="acc"><button type="button" class="b1" data-a="dPGuardarTarifa" data-id="' + e(x.id) + '">Guardar tarifa</button><button type="button" class="b3" data-a="dPNo">Cancelar</button></div>';
      else if (q && q.modo === 'baja') h += '<label class="lab">Último día<input type="date" data-dq="pqV" value="' + e(q.v) + '"></label><div class="acc"><button type="button" class="b1" data-a="dPBajaSi" data-id="' + e(x.id) + '">Confirmar baja</button><button type="button" class="b3" data-a="dPNo">Cancelar</button></div>';
      else if (q && q.modo === 'cargo') h += (D.cargos ? '<label class="lab">Cargo nuevo' + selCargoN('pqV', q.v) + '</label><p class="nota">Va a tener que volver a entrar con su clave.</p><div class="acc"><button type="button" class="b1" data-a="dPGuardarCargo" data-id="' + e(x.id) + '">Guardar cargo</button><button type="button" class="b3" data-a="dPNo">Cancelar</button></div>' : '<p class="nota">No se pudo traer la lista de cargos. Sal de Nómina y vuelve a entrar.</p><div class="acc"><button type="button" class="b3" data-a="dPNo">Cerrar</button></div>');
      else if (q && q.modo === 'reactivar') h += '<p class="nota">¿Volver a activar a ' + e(d.nombre) + '?</p><div class="acc"><button type="button" class="b1" data-a="dPReactivarSi" data-id="' + e(x.id) + '">Sí, reactivar</button><button type="button" class="b3" data-a="dPNo">No</button></div>';
      else h += '<div class="acc">' + (act ? '<button type="button" class="b3" data-a="dPAbrir" data-m="cargo" data-id="' + e(x.id) + '">Cambiar cargo</button><button type="button" class="b3" data-a="dPAbrir" data-m="baja" data-id="' + e(x.id) + '">Dar de baja</button>' : '<button type="button" class="b3" data-a="dPAbrir" data-m="reactivar" data-id="' + e(x.id) + '">Reactivar</button>') + '<button type="button" class="b3" data-a="dPAbrir" data-m="tarifa" data-id="' + e(x.id) + '">Tarifa</button></div>';
    });
    h += '<p class="et">Agregar persona</p><label class="lab">Nombre<input type="text" maxlength="60" data-dq="pfN" value="' + e(D.pf.n) + '" autocomplete="off"></label>' +
      (D.cargos ? '<label class="lab">Cargo' + selCargoN('pfC', D.pf.c) + '</label>' : '<p class="nota">No se pudo traer la lista de cargos. Sal de Nómina y vuelve a entrar.</p>') +
      '<label class="lab">Desde<input type="date" data-dq="pfD" value="' + e(D.pf.d || hoyIso()) + '"></label>' +
      '<label class="lab">Valor de la hora (opcional)<input type="text" inputmode="numeric" data-dq="pfT" value="' + e(D.pf.t) + '" autocomplete="off"></label>' +
      '<div class="acc"><button type="button" class="b1" data-a="dPAlta">Agregar persona</button></div>';
    return h;
  }
  function cargandoD(titulo) { return cab(titulo) + '<p class="vacio">Cargando…</p>' + (esSebas() ? '' : navD()); }

  function vDInicio() {
    var i = D.ini; if (!i) return cargandoD('Inicio');
    var h = cab('Hola, ' + S.ses.nombre);
    // orden del 12 nov 2026: avisos, cifras, lo del día, enlaces, partes y clave
    // jerarquía (grupo B, 14 nov 2026): avisos, una tarjeta principal, dos secundarias, los enlaces como lista, partes y clave
    h += '<button type="button" class="ini-p' + (i.necesitan ? '' : ' cero') + '" data-a="ir" data-v="dnecesito"><small>Te necesito</small><b>' + i.necesitan + '</b>' +
      '<span' + (i.urgentes ? ' class="urg"' : '') + '>' + (i.urgentes ? i.urgentes + (i.urgentes === 1 ? ' urgente' : ' urgentes') : 'Nada urgente') + '</span><em>Ver lo que te necesito</em></button>';
    if (D.tab && (D.tab.tarjetas || D.tab.modulos)) h += tableroHtml();
    else {
      var mesN = MESES_N[new Date().getMonth()];
      h += '<div class="ini-s"><button type="button" data-a="ir" data-v="dagotados"><small>Agotados</small><b>' + i.agotados + '</b></button>' +
        '<button type="button" data-a="ir" data-v="dmes"><small>Mes en curso</small><b>' + mesN.charAt(0).toUpperCase() + mesN.slice(1) + '</b></button></div>';
    }
    var grupo = null, abierto = false;
    (i.enlaces || []).forEach(function (x) {
      if (!https(x.u)) return;
      if (x.g !== grupo) { if (abierto) h += '</div>'; grupo = x.g; abierto = true; h += '<p class="et">' + e(x.g) + '</p><div class="ini-ls">'; }
      h += '<a href="' + e(x.u) + '" target="_blank" rel="noopener noreferrer"><span>' + e(x.n) + '</span><i aria-hidden="true">↗</i></a>';
    });
    if (abierto) h += '</div>';
    h += '<p class="et">Compras</p><div class="ini-ls"><button type="button" data-a="ir" data-v="dpedido"><span>Pedido de compras · lista de requerimiento</span><i aria-hidden="true">→</i></button></div>';
    h += '<p class="et">Recetas</p><div class="ini-ls"><button type="button" data-a="ir" data-v="drecetas"><span>Cambios de receta de cocina y barra</span><i aria-hidden="true">→</i></button></div>';
    h += '<p class="et">Caja</p><div class="ini-ls"><button type="button" data-a="ir" data-v="dcaja"><span>Caja de efectivo · turnos</span><i aria-hidden="true">→</i></button></div>';
    if (visibleD('dinventario')) h += '<p class="et">De DataE</p><div class="ini-ls"><button type="button" data-a="ir" data-v="dinventario"><span>Existencias de DataE</span><i aria-hidden="true">→</i></button></div>';
    h += '<div class="acc" style="margin-top:22px"><button type="button" class="b3" data-a="ir" data-v="perfil">Mi clave y salir</button></div>';
    return h + navD();
  }
