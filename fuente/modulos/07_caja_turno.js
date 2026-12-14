  /* ---------- caja de efectivo: bitácora del turno (15 nov 2026) ----------
     Herramienta de la cajera de DataE: abre el turno en cero, anota retiros a la caja fuerte, salidas de
     efectivo, conteos de control y novedades, y cierra con el conteo final. Solo registro: no compara con
     DataE, no resta y no marca diferencias (§0.A; los descuadres son de la contadora). */
  var VISTAS_PEDIDOS = ['verificar', 'mesas', 'cajaventas', 'nueva', 'detalle', 'prod', 'mover', 'dividir', 'cobro', 'conteo', 'cierres'];
  var TIPO_T = { apertura: 'Base al abrir', control: 'Conteo de control', retiro: 'Retiro a caja fuerte', cierre: 'Conteo de cierre', salida: 'Salida de efectivo', novedad: 'Novedad' };
  var CONTEO_T = {
    retiro: { t: 'Retiro a caja fuerte', s: 'Cuenta la plata que bajas del cajón a la caja fuerte.', b: 'Guardar retiro', ok: 'Retiro anotado' },
    parcial: { t: 'Conteo de control', s: 'Cuenta lo que hay en el cajón. No se saca nada.', b: 'Guardar conteo', ok: 'Conteo anotado' },
    cierre: { t: 'Cerrar turno', s: 'Cuenta todo el efectivo del cajón. Después lo escribes en DataE.', b: 'Cerrar el turno', ok: 'Turno cerrado' }
  };
  function diaHora(ts) { return new Date(ts).toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short' }) + ' · ' + hora(ts); }
  function lineasConteo(c) {
    return Object.keys(c || {}).sort(function (a, b) { return b - a; }).map(function (d) {
      return '<div class="tot"><span>' + c[d] + ' × ' + plata(+d) + '</span><span class="din">' + plata(d * c[d]) + '</span></div>';
    }).join('');
  }
  function entradaTurno(x, conAcc) {
    var t = TIPO_T[x.tipo] || e(x.tipo), sub = hora(x.ts) + ' · ' + e(x.por);
    if (x.tipo === 'novedad') return '<div class="bt"><div><b>' + t + '</b><small>' + sub + '</small><p class="pre">' + e(x.texto) + '</p></div></div>';
    if (x.tipo === 'salida') {
      var acc = '';
      if (conAcc && !x.anulada) acc = S.conf === 'tx' + x.id ? '<button type="button" class="b3 peligro" data-a="tAnularSi" data-id="' + e(x.id) + '">Sí, anular</button><button type="button" class="b3" data-a="noConf">No</button>' : '<button type="button" class="b3" data-a="tAnular" data-id="' + e(x.id) + '">Anular</button>';
      return '<div class="bt' + (x.anulada ? ' x' : '') + '"><div><b>' + t + '</b><small>' + sub + (x.anulada ? ' · anulada' + (x.anulada_por ? ' por ' + e(x.anulada_por) : '') : '') + '</small><p class="pre">' + e(x.concepto) + '</p>' + (acc ? '<div>' + acc + '</div>' : '') + '</div><span class="din">' + plata(x.valor) + '</span></div>';
    }
    var lin = x.solo_total ? '' : lineasConteo(x.conteo);
    if (!lin) return '<div class="bt"><div><b>' + t + '</b><small>' + sub + (x.solo_total ? ' · solo el total' : '') + '</small></div><span class="din">' + plata(x.total) + '</span></div>';
    return '<details class="bt"><summary><div><b>' + t + '</b><small>' + sub + '</small><span class="mas">Ver billetes y monedas</span></div><span class="din">' + plata(x.total) + '</span></summary>' + lin + '</details>';
  }
  function vTurno() {
    var T = S.t, h = cab('Caja') + avisoAyerAgotados();
    if (!T.cargado) return h + '<p class="vacio">Cargando…</p><div class="pie">' + nav() + '</div>';
    if (!T.turno) {
      h += '<p class="sub" style="margin-top:16px">No hay un turno abierto. El turno empieza en cero.</p>';
      h += '<div class="acc"><button type="button" class="b1" data-a="tAbrir">Abrir turno</button></div>';
      if (T.ultimo) h += '<p class="nota">Último turno: lo cerró ' + e(T.ultimo.cerrada_por) + ' el ' + e(diaHora(T.ultimo.cerrada_ts)) + '</p>'; // la hora ya termina en «p. m.»
      if (puedeImprimirUltimo()) h += bloqueImprimir('Imprimir el turno que cerraste', 8);
      if (T.pedidos) h += '<div class="acc" style="margin-top:8px"><button type="button" class="b3" data-a="cierresV">Ver cajas anteriores</button></div>';
      return h + '<div class="pie">' + nav() + '</div>';
    }
    var tu = T.turno, bit = (tu.bitacora || []).slice().reverse();
    h += '<p class="sub" style="margin:14px 0 0"><span class="est ok">Turno abierto</span> desde ' + e(diaHora(tu.abierta_ts)) + ' · ' + e(tu.abierta_por) + '</p>';
    h += '<p class="aviso">Primero cuenta. Después escribe en DataE.</p>';
    h += '<div class="tb"><button type="button" data-a="tContar" data-m="retiro">Retiro a caja fuerte</button><button type="button" data-a="tSalida">Salida de efectivo</button>' +
      '<button type="button" data-a="tContar" data-m="parcial">Conteo de control</button><button type="button" data-a="tNovedad">Novedad</button></div>';
    h += '<p class="et">Bitácora del turno</p>';
    h += bit.length ? bit.map(function (x) { return entradaTurno(x, true); }).join('') : '<p class="vacio">Todavía no hay nada anotado en este turno.</p>';
    h += bloqueImprimir('Imprimir en la caja', 16);
    h += '<div class="acc" style="margin-top:20px"><button type="button" class="b2" data-a="tContar" data-m="cierre">Cerrar turno</button></div>';
    if (T.pedidos) h += '<div class="acc"><button type="button" class="b3" data-a="ir" data-v="cajaventas">Ver ventas de la caja</button></div>';
    return h + '<p class="nota">La bitácora es un apoyo para llevar el efectivo del turno. La venta y el cuadre siguen en DataE. Lo anotado no se borra: si algo quedó mal, cuenta otra vez o escribe una novedad.</p><div class="pie">' + nav() + '</div>';
  }
  function totalTurnoConteo() {
    var k = S.tc, t = 0;
    if (k.modo === 'total') return digitos(k.total);
    Object.keys(k.c).forEach(function (d) { t += (+d) * digitos(k.c[d]); });
    return t;
  }
  function pieTurnoConteo() {
    var k = S.tc, tx = CONTEO_T[k.momento], tot = totalTurnoConteo();
    var h = '<div class="tot g"><span>Total contado</span><b id="tcT">' + plata(tot) + '</b></div>';
    if (k.conf) return h + '<div class="cf" style="border-color:var(--line-hi)"><b>¿Cerrar el turno con ' + plata(tot) + ' contados?</b><br>Después ya no se puede anotar en este turno.<div class="acc"><button type="button" class="b1" data-a="tGuardar">Sí, cerrar el turno</button><button type="button" class="b3" data-a="tNoConf">No, volver</button></div></div>';
    return h + '<div class="acc"><button type="button" class="b1" data-a="tGuardar">' + tx.b + '</button></div>';
  }
  function vTurnoConteo() {
    var k = S.tc; if (!k || !S.t.turno) { S.tc = null; S.v = 'caja'; return vTurno(); }
    var tx = CONTEO_T[k.momento], h = cab(tx.t, 'tVolver'), grupo = null;
    h += '<p class="sub" style="margin:12px 0 0">' + tx.s + '</p>';
    h += '<div class="seg"><button type="button" class="' + (k.modo === 'billetes' ? 'on' : '') + '" data-a="tModo" data-m="billetes">Por billetes y monedas</button><button type="button" class="' + (k.modo === 'total' ? 'on' : '') + '" data-a="tModo" data-m="total">Solo el total</button></div>';
    if (k.modo === 'total') {
      h += '<label class="lab">Total en pesos<input type="tel" inputmode="numeric" id="tTot" autocomplete="off" placeholder="0" value="' + e(k.total) + '"></label>';
    } else {
      (S.t.denom || []).forEach(function (d) {
        var g = d >= 2000 ? 'Billetes' : 'Monedas', n = digitos(k.c[d]);
        if (g !== grupo) { h += '<p class="et">' + g + '</p>'; grupo = g; }
        h += '<div class="pr"><div class="pr-f"><div><b>' + plata(d) + '</b><small id="tdn' + d + '">' + plata(d * n) + '</small></div><input type="tel" inputmode="numeric" class="num" data-tden="' + d + '" autocomplete="off" placeholder="0" aria-label="Cantidad de ' + plata(d) + '" value="' + e(k.c[d] || '') + '"></div></div>';
      });
    }
    if (k.momento === 'cierre') h += '<label class="lab">Nota del cierre (opcional)<input type="text" id="tNota" maxlength="200" autocomplete="off" value="' + e(k.nota) + '"></label>';
    return h + '<div class="pie"><div id="tcPie">' + pieTurnoConteo() + '</div></div>';
  }
  function vTurnoSalida() {
    if (!S.t.turno) { S.v = 'caja'; return vTurno(); }
    var h = cab('Salida de efectivo', 'tVolver') + '<p class="sub" style="margin:12px 0 0">Plata que sale del cajón para pagar algo. Queda anotada en la bitácora del turno.</p>';
    return h + '<form data-f="gasto"><label class="lab">En qué se gastó<input type="text" id="gasC" maxlength="80" autocomplete="off" value="' + e(S.gasto.c) + '"></label><label class="lab">Valor en pesos<input type="tel" inputmode="numeric" id="gasV" autocomplete="off" placeholder="0" value="' + e(S.gasto.v) + '"></label><div class="acc" style="margin-top:16px"><button class="b1">Guardar salida</button></div></form>';
  }
  function vTurnoNovedad() {
    if (!S.t.turno) { S.v = 'caja'; return vTurno(); }
    var h = cab('Novedad', 'tVolver') + '<p class="sub" style="margin:12px 0 0">Lo que pasó en el turno y conviene dejar escrito. Por ejemplo: faltó cambio, un billete dañado, llegó el relevo.</p>';
    return h + '<form data-f="tnovedad"><label class="lab">Qué pasó<textarea id="tNov" maxlength="280" rows="4" autocomplete="off">' + e(S.tn.t) + '</textarea></label><div class="acc" style="margin-top:16px"><button class="b1">Guardar novedad</button></div></form>';
  }

