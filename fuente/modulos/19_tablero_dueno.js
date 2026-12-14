  /* ---------- tablero de Roots (18 nov 2026) ----------
     Lee SOLO public.dueno_tablero: un resultado por indicador, con su fecha del dato, su origen y un estado que calcula la base.
     La pantalla no suma, no resta y no calcula el estado. Un módulo apagado sale en gris, al final. */
  var ETQ_E = { al_dia: 'Al día', viejo: 'Viejo', sin_dato: 'Sin dato', apagado: 'Apagado' };
  var IR_MOD = { caja: 'dmes', nomina: 'dnomina', compras: 'dpedido', carta: 'dagotados' }; /* a dónde lleva tocar la tarjeta */
  function valorTab(r) {
    if (typeof r.valor === 'number') {
      if (r.unidad === 'COP') return pesosN(r.valor);
      if (r.unidad === 'h') return fhN(r.valor);
      return String(r.valor).replace('.', ',') + (r.unidad ? ' ' + r.unidad : '');
    }
    return r.texto ? r.texto : 'Sin dato';
  }
  function tarjetaTab(m) {
    var on = !!m.encendido, ir = IR_MOD[m.clave], h = '';
    h += '<span class="tabm-h"><span class="pt ' + e(m.estado) + '" aria-hidden="true"></span><b>' + e(m.nombre) + '</b><em>' + e(ETQ_E[m.estado] || m.estado) + '</em>' + (on && ir ? '<i aria-hidden="true">→</i>' : '') + '</span>';
    if (!on) h += '<small>' + e(m.nota || '') + '</small>';
    else (m.resultados || []).forEach(function (r) {
      var sin = r.estado === 'sin_dato' || !r.fecha_dato;
      h += '<span class="tabm-r"><span>' + e(r.titulo) + '</span><b>' + e(sin && typeof r.valor !== 'number' && !r.texto ? 'Sin dato' : valorTab(r)) + '</b></span>' +
        '<small class="' + e(r.estado) + '">' + (sin ? 'sin dato' : 'dato del ' + e(cortoN(String(r.fecha_dato).slice(0, 10))) + ' · ' + e(r.origen)) + (r.estado === 'viejo' ? ' · viejo' : '') + '</small>';
    });
    return on && ir ? '<button type="button" class="tabm ' + e(m.estado) + '" data-a="ir" data-v="' + ir + '">' + h + '</button>' : '<div class="tabm ' + e(m.estado) + '">' + h + '</div>';
  }
  /* Tablero por tarjetas (0020, Fase 4, D-04): una tarjeta por pregunta, en el orden que manda la base. La pantalla no suma ni decide el
     estado. Un módulo apagado no sale (la base solo cuenta cuántos están escondidos). Si la base no tiene la 0020, se usa el tablero por módulos. */
  function tarjetaPregunta(c) {
    var h = '<span class="tabm-h"><span class="pt ' + e(c.estado) + '" aria-hidden="true"></span><b>' + e(c.pregunta) + '</b><em>' + e(ETQ_E[c.estado] || c.estado) + '</em>' + (c.ir ? '<i aria-hidden="true">→</i>' : '') + '</span>';
    (c.lineas || []).forEach(function (r) {
      var sin = r.estado === 'sin_dato';
      h += '<span class="tabm-r"><span>' + e(r.titulo) + '</span><b>' + e(sin && typeof r.valor !== 'number' && !r.texto ? 'Sin dato' : valorTab(r)) + '</b></span>';
    });
    h += '<small class="' + e(c.estado) + '">' + (c.fecha_dato ? 'dato del ' + e(cortoN(String(c.fecha_dato).slice(0, 10))) + ' · ' + e(c.origen) : 'sin dato · ' + e(c.origen)) + (c.estado === 'viejo' ? ' · viejo' : '') + '</small>';
    return c.ir ? '<button type="button" class="tabm ' + e(c.estado) + '" data-a="ir" data-v="' + e(c.ir) + '">' + h + '</button>' : '<div class="tabm ' + e(c.estado) + '">' + h + '</div>';
  }
  function tableroHtml() {
    var t = D.tab || {};
    if (t.tarjetas) {
      var h2 = '<p class="et">Cómo va el café</p>';
      t.tarjetas.forEach(function (c) { h2 += tarjetaPregunta(c); });
      if (!t.tarjetas.length) h2 += '<p class="vacio">Sin tarjetas por mostrar.</p>';
      return h2;
    }
    var ms = t.modulos || [], h = '<p class="et">Cómo va el café</p>';
    ms.filter(function (m) { return m.encendido; }).forEach(function (m) { h += tarjetaTab(m); });
    var off = ms.filter(function (m) { return !m.encendido; });
    if (off.length) { h += '<p class="et">Apagados</p>'; off.forEach(function (m) { h += tarjetaTab(m); }); }
    return h;
  }
