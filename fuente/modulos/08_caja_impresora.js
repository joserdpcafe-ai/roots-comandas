  /* ---------- imprimir la bitácora en la impresora de la caja (pedido de Roots, 15 nov 2026) ----------
     La cajera pide el documento desde su teléfono (caja_imprimir). El computador de la caja tiene la app abierta
     en la pantalla «Impresora de la caja» (se abre con ?impresora=1 en la dirección): pregunta cada 4 segundos,
     toma lo que haya (caja_impresion_siguiente) y lo imprime. El documento es la bitácora en orden: sin sumas,
     sin restas y sin comparar con DataE (§0.A). */
  var IMPRESORA = 'rootsImpresoraCaja', IMP_HORAS = 12;
  function leeImpresora() {
    var pide = /[?&]impresora(=1)?(&|$)/.test(location.search);
    try { if (pide) localStorage.setItem(IMPRESORA, '1'); return localStorage.getItem(IMPRESORA) === '1'; } catch (x) { return pide; }
  }
  function puedeImprimirUltimo() {
    var u = S.t.ultimo;
    return !!(u && S.ses && u.cerrada_ts && u.cerrada_por === S.ses.nombre && Date.now() - new Date(u.cerrada_ts).getTime() < IMP_HORAS * 3600000);
  }
  function bloqueImprimir(t, arriba) {
    var p = S.imp, b = '';
    if (!(p && p.enviada && !p.impresa)) /* si ya va en camino no se pide otra copia */
      b = '<div class="acc" style="margin-top:' + arriba + 'px"><button type="button" class="b2" data-a="tImprimir">' + e(p && p.impresa ? 'Imprimir otra vez' : t) + '</button></div>';
    return b + lineaImpresion();
  }
  function lineaImpresion() {
    var p = S.imp; if (!p || !p.enviada) return '';
    if (p.impresa) return '<p class="nota" role="status">Salió en la impresora de la caja a las ' + e(hora(p.impresa)) + '</p>'; /* la hora ya termina en «p. m.» */
    if (p.tarde) return '<p class="aviso" role="status">La impresora de la caja todavía no lo saca. Revisa que el computador de la caja tenga abierta la ventana «Impresora de la caja». Sale apenas la abran.</p>';
    return '<p class="nota" role="status">Enviado a la impresora de la caja. Sale en unos segundos.</p>';
  }
  function revisarImpresion() { /* el teléfono pregunta si su pedido ya salió */
    var p = S.imp; if (!p || !p.enviada || p.impresa) return Promise.resolve();
    if (Date.now() - p.desde > IMP_HORAS * 3600000) { S.imp = null; return Promise.resolve(); }
    return rpc('caja_impresion_estado', tk({ p_id: p.id })).then(function (j) {
      if (j && j.impresa_ts) { p.impresa = j.impresa_ts; refrescar(); }
      else if (!p.tarde && Date.now() - p.desde > 45000) { p.tarde = true; refrescar(); }
    }).catch(function () {});
  }
  function filaImp(x) {
    var t = TIPO_T[x.tipo] || x.tipo, v = '', det = '', cls = 'imp-f';
    if (x.tipo === 'novedad') det = '<p class="imp-tx">' + e(x.texto) + '</p>';
    else if (x.tipo === 'salida') {
      v = plata(x.valor);
      det = '<p class="imp-tx">' + e(x.concepto) + (x.anulada ? ' · ANULADA' + (x.anulada_por ? ' por ' + e(x.anulada_por) : '') : '') + '</p>';
      if (x.anulada) cls += ' imp-x';
    } else {
      v = plata(x.total);
      det = x.solo_total ? '<p class="imp-tx">Solo el total</p>' : Object.keys(x.conteo || {}).sort(function (a, b) { return b - a; }).map(function (d) {
        return '<div class="imp-c imp-d"><span>' + e(x.conteo[d]) + ' × ' + plata(+d) + '</span><span>' + plata(d * x.conteo[d]) + '</span></div>';
      }).join('');
    }
    return '<div class="' + cls + '"><div class="imp-c"><b>' + e(hora(x.ts)) + ' · ' + e(t) + '</b><b>' + v + '</b></div><p class="imp-por">' + e(x.por) + '</p>' + det + '</div>';
  }
  function docTurno(j) {
    var tu = j.turno || {}, b = j.bitacora || [];
    var h = '<div class="imp-doc"><p class="imp-marca">ROOTS LAGOS CAFÉ</p><p class="imp-tit">Bitácora del turno de caja</p>';
    var cuando = function (ts) { return '<span class="imp-nw">' + e(diaHora(ts)) + '</span>'; }; /* la fecha y la hora no se parten */
    h += '<p class="imp-l">Abrió: ' + e(tu.abierta_por) + ' · ' + cuando(tu.abierta_ts) + '</p>';
    h += tu.cerrada_ts ? '<p class="imp-l">Cerró: ' + e(tu.cerrada_por) + ' · ' + cuando(tu.cerrada_ts) + '</p>' : '<p class="imp-l">El turno sigue abierto</p>';
    h += '<p class="imp-l">Impreso: ' + cuando(j.impresa_ts || new Date().toISOString()) + ' · lo pidió ' + e(j.pedida_por) + '</p><hr>';
    h += b.length ? b.map(filaImp).join('') : '<p class="imp-tx">Todavía no hay nada anotado en este turno.</p>';
    if (tu.nota) h += '<p class="imp-tx" style="margin-top:8px"><b>Nota del cierre:</b> ' + e(tu.nota) + '</p>';
    return h + '<hr><p class="imp-pie">Solo registro. La venta y el cuadre siguen en DataE.</p><p class="imp-firma">Entrega</p><p class="imp-firma">Recibe</p></div>';
  }
  function docPrueba() {
    return '<div class="imp-doc"><p class="imp-marca">ROOTS LAGOS CAFÉ</p><p class="imp-tit">Prueba de la impresora de la caja</p><p class="imp-l">' + e(diaHora(new Date().toISOString())) + '</p><hr><p class="imp-tx">Si lees esto, la impresora de la caja quedó lista.</p></div>';
  }
  function imprimir(html) {
    document.getElementById('imp').innerHTML = html; /* se queda escondido en pantalla; solo se ve en el papel */
    try { window.print(); } catch (x) {}
  }
  function tickImpresora() {
    if (S.impOcupada) return Promise.resolve();
    S.impOcupada = true;
    var antes = S.red;
    return rpc('caja_impresion_siguiente', tk()).then(function (j) {
      S.red = true; S.impOcupada = false;
      if (j && j.id) {
        imprimir(docTurno(j));
        S.impLista.push({ t: 'Bitácora del turno', ts: j.impresa_ts, por: j.pedida_por }); if (S.impLista.length > 30) S.impLista.shift();
        pintar();
        return tickImpresora(); /* puede haber otro en espera */
      }
      if (!antes) pintar();
    }).catch(function (x) {
      S.impOcupada = false;
      if (x && x.message === 'sesion') return cerrarSesion('Tu sesión terminó. Entra otra vez.');
      if (S.red) { S.red = false; pintar(); }
    });
  }
  function vImpresora() {
    var h = cab('Impresora de la caja'), l = S.impLista;
    h += '<p class="sub" style="margin-top:16px">' + (S.red ? '<span class="est ok">Encendida</span> ' : '<span class="est">Sin conexión</span> Cuando vuelva el internet, imprime lo que esté en espera. ') + 'Deja esta ventana abierta en este computador. Lo que la cajera mande a imprimir sale aquí solo.</p>';
    h += '<p class="et">Impreso en esta ventana</p>';
    h += l.length ? l.slice().reverse().map(function (x) { return '<div class="bt"><div><b>' + e(x.t) + '</b><small>' + e(hora(x.ts)) + (x.por ? ' · lo pidió ' + e(x.por) : '') + '</small></div></div>'; }).join('') : '<p class="vacio">Todavía no ha salido nada.</p>';
    h += '<div class="acc" style="margin-top:20px"><button type="button" class="b2" data-a="impPrueba">Imprimir una prueba</button><button type="button" class="b3" data-a="impApagar">Dejar de usar este computador como impresora</button></div>';
    return h + '<p class="nota">Si cada vez sale una ventana para elegir la impresora, avísale a Roots: falta preparar el acceso directo de este computador.</p>';
  }

