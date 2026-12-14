  /* Caja de efectivo (15 nov 2026): la bitácora de cada turno de la cajera. Solo la ven ella (su turno abierto) y Roots. Sin restas. */
  function vDCaja() {
    var c = D.caja; if (!c) return cargandoD('Caja de efectivo');
    var h = cab('Caja de efectivo', 'dAInicio') + '<p class="nota" style="margin-top:12px">La bitácora que lleva la cajera en cada turno: retiros a la caja fuerte, salidas de efectivo, conteos y novedades. No compara con DataE ni calcula diferencias.</p>';
    h += '<p class="et">Pedidos y cobro en la app</p><div class="seg"><button type="button" class="' + (c.pedidos ? '' : 'on') + '" data-a="dCajaPed" data-s="0">Ocultos</button><button type="button" class="' + (c.pedidos ? 'on' : '') + '" data-a="dCajaPed" data-s="1">A la vista</button></div>';
    h += '<p class="nota" style="margin-top:8px">Ocultos: la cajera solo ve la caja. A la vista: también ve Por verificar y Mesas, como en los días sin DataE.</p>';
    h += '<p class="et">Turnos · últimos 14 días</p>';
    if (!(c.turnos || []).length) return h + '<p class="vacio">No hay turnos en estos días.</p>' + navD();
    c.turnos.forEach(function (t, i) {
      var b = t.bitacora || [], fin = t.cerrada_ts ? 'cerró ' + e(t.cerrada_por) + ' a las ' + e(hora(t.cerrada_ts)) : '<span class="est ok">Abierto</span>';
      h += '<details class="det"' + (i ? '' : ' open') + '><summary><span>' + e(diaHora(t.abierta_ts)) + ' · abrió ' + e(t.abierta_por) + '<br>' + fin + '</span><span class="din">' + b.length + (b.length === 1 ? ' anotación' : ' anotaciones') + '</span></summary>' +
        (b.length ? b.map(function (x) { return entradaTurno(x, false); }).join('') : '<p class="nota" style="margin:6px 0">Sin anotaciones.</p>') +
        (t.nota ? '<p class="nota">Nota: ' + e(t.nota) + '</p>' : '') + '</details>';
    });
    return h + navD();
  }
  function vDAlertas() {
    if (!D.al) return cargandoD('Alertas');
    var h = cab('Alertas', 'dAPerfil') + '<p class="nota" style="margin-top:12px">Cuando el sistema te necesite, tu teléfono avisa aunque esté bloqueado. El aviso nunca trae datos del café: solo dice que abras esta página.</p>';
    h += '<p class="et">Cómo conectarlas</p><ol class="pre" style="margin:0;padding-left:22px;color:var(--fg2)"><li>Instala la app <b>ntfy</b> (Android o iPhone).</li><li>Ábrela y toca «+».</li><li>Pega el nombre de abajo y suscríbete. Si pide servidor, deja el que trae.</li><li>Toca «Mandarme una prueba» y mira si llega con el teléfono bloqueado.</li></ol>';
    h += '<label class="lab">Nombre de tu canal (es como una clave: no lo compartas)<input type="text" readonly id="temaAl" value="' + e(D.al.tema) + '"></label>';
    h += '<div class="acc"><button type="button" class="b2" data-a="dCopiaTema">Copiar el nombre</button><button type="button" class="b1" data-a="dProbarAl">Mandarme una prueba</button></div>';
    return h + navD();
  }
  function vDPerfil() {
    var h = cab('Mi perfil') + '<p style="margin:16px 0 0"><b style="font-size:20px;font-weight:600">' + e(S.ses.nombre) + '</b><br><span style="color:var(--mute)">' + e(S.ses.cargo) + '</span></p>';
    h += '<div class="acc" style="margin-top:18px"><button type="button" class="b2" data-a="clave">Cambiar mi clave</button><button type="button" class="b2" data-a="ir" data-v="dalertas">Conectar alertas al celular</button><button type="button" class="b2" data-a="salir">Salir</button></div>';
    return h + navD();
  }

  function tarjetaPend(p) {
    var cl = { decision: 'Decidir', archivo: 'Necesito un archivo', aprobacion: 'Necesito tu sí', dato: 'Una pregunta' }[p.clase] || '';
    var h = '<div class="tarj' + (p.urgente ? ' cobro' : '') + '"><h2>' + e(p.titulo) + '</h2><p>' + e(cl) + (p.urgente ? ' · urgente' : '') + (p.limite ? ' · para el ' + e(fechaCorta(p.limite)) : '') + (p.recogida_ts ? ' · el sistema ya lo vio' : '') + '</p>';
    if (p.detalle) h += '<p class="pre" style="color:var(--fg2);font-size:15px">' + e(p.detalle) + '</p>';
    if (p.clase === 'decision') {
      h += '<input type="text" maxlength="500" placeholder="Una nota (opcional)" data-dq="resp" data-id="' + p.id + '" value="' + e(D.resp[p.id] || '') + '" autocomplete="off">' +
        '<div class="pago" style="margin-top:8px">' + [['decidida', 'Decidido'], ['delegada', 'Delegado'], ['descartada', 'Descartado']].map(function (b) { return '<button type="button" data-a="dResp" data-id="' + p.id + '" data-s="' + b[0] + '">' + b[1] + '</button>'; }).join('') + '</div>';
    } else if (p.clase === 'archivo') {
      var u = https(p.enlace) || enlaceBuzon();
      if (u) h += '<a class="b1" href="' + e(u) + '" target="_blank" rel="noopener noreferrer">Abrir el buzón de Drive</a>';
      h += '<div class="acc"><button type="button" class="b2" data-a="dResp" data-id="' + p.id + '" data-s="resuelta">Ya lo subí</button></div>';
    } else if (p.clase === 'dato') {
      h += '<input type="text" maxlength="500" placeholder="Tu respuesta" data-dq="resp" data-id="' + p.id + '" value="' + e(D.resp[p.id] || '') + '" autocomplete="off">' +
        '<div class="acc"><button type="button" class="b1" data-a="dResp" data-id="' + p.id + '" data-s="resuelta">Responder</button></div>';
    } else if (p.clase === 'aprobacion') {
      if (p.borrador) h += '<div class="cf pre" style="border-color:var(--line-hi);font-size:15px">' + e(p.borrador) + '</div>';
      if (D.ap === p.id) {
        h += '<label class="lab">Escribe tu clave para aprobar<input type="password" inputmode="numeric" maxlength="8" autocomplete="off" data-dq="apClave" value="' + e(D.apClave) + '"></label>' +
          '<div class="acc"><button type="button" class="b1" data-a="dApSi">Aprobar</button><button type="button" class="b3" data-a="dApNo">No, volver</button></div>';
      } else {
        h += '<div class="acc"><button type="button" class="b1" data-a="dAp" data-id="' + p.id + '">Aprobar</button><button type="button" class="b2" data-a="dRech" data-id="' + p.id + '">Rechazar</button></div>';
      }
    }
    return h + '</div>';
  }
  function vDNecesito() {
    if (!D.pend) return cargandoD('Te necesito');
    var ab = D.pend.filter(function (p) { return p.estado === 'abierta'; }), ya = D.pend.filter(function (p) { return p.estado !== 'abierta'; });
    var h = cab('Te necesito');
    h += ab.length ? ab.map(tarjetaPend).join('') : '<p class="vacio">Nada te espera ahora.</p>';
    var an = (D.ini && D.ini.anuladas) || [];
    if (an.length) {
      h += '<p class="et">Cuentas anuladas · últimos 3 días</p>' + an.slice(0, 8).map(function (x) {
        return '<div class="fila"><div><b style="font-size:16px">' + e(x.mesa) + '</b><small>' + e(hora(x.ts)) + ' · anuló ' + e(x.por) + (x.mesero && x.mesero !== x.por ? ' · la atendía ' + e(x.mesero) : '') + '</small></div></div>';
      }).join('') + (an.length > 8 ? '<p class="nota">Y ' + (an.length - 8) + ' más.</p>' : '') + '<p class="nota">Es solo un registro de lo que pasó. Pregunta al equipo si fue una prueba o un error.</p>';
    }
    if (ya.length) {
      h += '<p class="et">Respondidas esta semana</p>';
      ya.forEach(function (p) { h += '<div class="fila"><div><b>' + e(p.titulo) + '</b><small>' + e(PEND_EST[p.estado] || p.estado) + (p.respuesta ? ' · ' + e(p.respuesta) : '') + (p.recogida_ts ? ' · el sistema ya lo vio' : ' · el sistema aún no lo ve') + '</small></div></div>'; });
    }
    return h + navD();
  }

  function vDEncargos() {
    if (!D.enc) return cargandoD('Encargos');
    var h = cab('Encargos') + '<p class="nota" style="margin-top:12px">Dile al sistema qué necesitas. Si lo que pides cambia algo, primero te llega para tu sí.</p>';
    h += '<label class="lab">Qué necesitas<textarea rows="4" maxlength="600" data-dq="encTexto">' + e(D.encTexto) + '</textarea></label>' +
      '<label class="lab">Para quién<select data-dq="encPara">' + ENC_PARA.map(function (x) { return '<option' + (x === D.encPara ? ' selected' : '') + '>' + e(x) + '</option>'; }).join('') + '</select></label>' +
      '<div class="acc"><button type="button" class="b1" data-a="dEnc">Enviar encargo</button></div>';
    if (D.enc.length) h += '<p class="et">Tus encargos</p>';
    D.enc.forEach(function (x) {
      h += '<div class="fila"><div><b class="pre" style="font-size:16px;font-weight:500">' + e(x.texto) + '</b><small>' + e(x.para) + ' · ' + e(fechaCorta(x.fecha)) + ' · <span class="est ' + (x.estado === 'hecho' ? 'ok' : x.estado === 'no_se_pudo' ? 'mal' : 'esp') + '">' + e(ENC_EST[x.estado] || x.estado) + '</span></small>' +
        (x.respuesta ? '<small class="pre" style="color:var(--fg2)">' + e(x.respuesta) + '</small>' : '') + '</div>' +
        (x.estado === 'nuevo' ? (S.conf === 'rt' + x.id ? '<button type="button" class="b3 peligro" data-a="dRetSi" data-id="' + e(x.id) + '">Sí, retirar</button>' : '<button type="button" class="b3" data-a="dRet" data-id="' + e(x.id) + '">Retirar</button>') : '') + '</div>';
    });
    return h + navD();
  }

  function vDPartes() {
    if (!D.par) return cargandoD('Partes de los agentes');
    var N = { kate: 'Inventario · existencias', richi: 'Compras · pedido', jose: 'Informes · estado general' }; // las llaves de la base siguen siendo kate, richi y jose
    var h = cab('Partes de la semana') + '<p class="nota" style="margin-top:12px">Resumen que cada rol deja el lunes. Las cifras salen de DataE; si algo no cuadra, míralo allá.</p>';
    if (!D.par.length) h += '<p class="vacio">Todavía no hay partes. Llegan los lunes.</p>';
    D.par.forEach(function (x) {
      h += '<div class="fila" style="display:block"><b style="font-size:17px">' + e(N[x.a] || x.a) + '</b><small>Semana del ' + e(fechaCorta(x.s)) + '</small><small class="pre" style="color:var(--fg2);margin-top:6px;white-space:pre-wrap">' + e(x.r) + '</small></div>';
    });
    h += '<div class="acc" style="margin-top:14px"><button type="button" class="b3" data-a="ir" data-v="dinicio">Volver al inicio</button></div>';
    return h + navD();
  }

  function vDInventario() {
    if (!D.inv) return cargandoD('Inventario');
    var q = norma(D.iq), its = D.inv.items.filter(function (p) { return !q || norma(p.n + ' ' + p.g).indexOf(q) >= 0; });
    var tot = its.reduce(function (a, p) { return a + (Number(p.t) || 0); }, 0);
    var h = cab('Inventario') + '<p class="nota" style="margin-top:12px">Copia de lo que muestra DataE (solo café), leída ' + e(D.inv.leido ? 'hace ' + haceTxt(D.inv.leido) : 'sin fecha') + '. Manda DataE: si algo no cuadra, míralo allá.</p>';
    h += '<input type="search" placeholder="Buscar un producto" autocomplete="off" data-dq="iq" value="' + e(D.iq) + '" id="iqBusca" style="margin-top:12px">';
    h += '<p class="et">' + its.length + ' productos · valor ' + e(pesosN(tot)) + '</p>';
    if (!its.length) h += '<p class="vacio">No hay nada con ese nombre.</p>';
    its.forEach(function (p) {
      h += '<div class="fila"><div><b style="font-size:17px">' + e(p.n) + '</b><small>' + e(String(p.g || 'Sin categoría').replace(/\/$/, '')) + ' · costo ' + e(pesosN(Number(p.u))) + '</small></div><b style="font-size:20px">' + e(String(Number(p.q))) + '</b></div>';
    });
    h += '<div class="acc" style="margin-top:14px"><button type="button" class="b3" data-a="ir" data-v="dinicio">Volver al inicio</button></div>';
    return h + navD();
  }

  function vDAgotados() {
    if (!D.ago) return cargandoD('Agotados');
    var cats = []; D.ago.forEach(function (p) { if (cats.indexOf(p.c) < 0) cats.push(p.c); });
    var q = norma(D.aq), ps = D.ago.filter(function (p) { return q ? norma(p.n).indexOf(q) >= 0 : (!D.cat || p.c === D.cat); });
    var h = cab('Agotados') + '<div class="acc"><button type="button" class="b3" data-a="ir" data-v="dbajas">Ver las bajas de hoy</button></div>' + '<input type="search" id="aqBusca" placeholder="Buscar un producto" autocomplete="off" data-dq="aq" value="' + e(D.aq) + '" style="margin-top:12px">';
    h += '<div class="chips"><button type="button" class="' + (!D.cat && !q ? 'on' : '') + '" data-a="dCat" data-c="">Todos</button>' + cats.map(function (c) { return '<button type="button" class="' + (D.cat === c && !q ? 'on' : '') + '" data-a="dCat" data-c="' + e(c) + '">' + e(c) + '</button>'; }).join('') + '</div>';
    if (D.undo) h += '<div class="cf" style="border-color:var(--gold);display:flex;gap:10px;align-items:center"><span style="flex:1">' + e(D.undo.n) + (D.undo.ahora ? ' quedó agotado.' : ' volvió a estar disponible.') + '</span><button type="button" class="b3" data-a="dDeshacer">Deshacer</button></div>';
    if (!ps.length) h += '<p class="vacio">No hay nada con ese nombre.</p>';
    ps.forEach(function (p) {
      h += '<div class="fila"><div><b style="font-size:17px">' + e(p.n) + '</b><small>' + (p.a ? '<span class="est mal">Agotado</span>' : '') + '</small></div>' +
        '<button type="button" class="b3' + (p.a ? '' : ' peligro') + '" data-a="dAgo" data-k="' + e(p.k) + '" data-v="' + (p.a ? '0' : '1') + '">' + (p.a ? 'Ya hay' : 'Se acabó') + '</button></div>';
    });
    return h + navD();
  }

  function vDNotas() {
    if (!D.plant || !D.notas) return cargandoD('Notas');
    if (D.nota) return vDNotaForm();
    var h = cab('Notas') + '<p class="nota" style="margin-top:12px">Escribe una nota con la misma plantilla de siempre. Llega sola a tu bandeja.</p><p class="et">Nueva nota</p>';
    var b = leeBorrador();
    if (b && b.tipo) h += '<div class="acc"><button type="button" class="b2" data-a="dNotaSigue">Seguir con mi borrador sin enviar</button></div>';
    D.plant.forEach(function (t) { h += '<button type="button" class="fila" data-a="dNotaNueva" data-t="' + e(t.tipo) + '"><div><b>' + e(t.nombre) + '</b><small>' + e(t.para_que) + '</small></div><span aria-hidden="true">›</span></button>'; });
    if (D.notas.length) h += '<p class="et">Enviadas</p>';
    D.notas.forEach(function (n) {
      h += '<div class="fila"><div><b style="font-size:16px">' + e(n.titulo) + '</b><small>' + e(fechaCorta(n.fecha)) + ' · ' + (n.error ? '<span class="est mal">Con problema</span>' : n.recogida_ts ? '<span class="est ok">En tu bandeja</span>' : '<span class="est esp">Esperando</span>') + '</small></div></div>';
    });
    return h + navD();
  }
  function plantillaDe(tipo) { return D.plant.filter(function (t) { return t.tipo === tipo; })[0]; }
  function vDNotaForm() {
    var n = D.nota, t = plantillaDe(n.tipo);
    if (!t) { D.nota = null; guardaBorrador(); return vDNotas(); }
    var f = t.form, h = cab(t.nombre, 'dNotaAtras');
    h += '<p class="nota" style="margin-top:12px">' + e(t.para_que) + '</p>';
    h += '<label class="lab">Título<input type="text" maxlength="120" data-dq="nT" autocomplete="off" value="' + e(n.titulo) + '"></label>';
    f.meta.forEach(function (m) {
      h += '<label class="lab">' + e(m.label) + (m.opciones ? '<select data-dq="nM" data-k="' + e(m.k) + '"><option value="">—</option>' + m.opciones.map(function (o) { return '<option' + ((n.meta[m.k] || '') === o ? ' selected' : '') + '>' + e(o) + '</option>'; }).join('') + '</select>'
        : '<input type="text" maxlength="120" data-dq="nM" data-k="' + e(m.k) + '" autocomplete="off" value="' + e(n.meta[m.k] || '') + '">') + '</label>';
    });
    f.bloques.forEach(function (b) {
      var v = n.b[b.id];
      h += '<p class="et">' + e(b.titulo) + '</p>';
      if (b.tipo === 'texto') h += '<textarea rows="4" maxlength="4000" data-dq="nB" data-b="' + b.id + '">' + e(v || '') + '</textarea>';
      else if (b.tipo === 'campos') (b.campos || []).forEach(function (c) { h += '<label class="lab">' + e(c) + '<input type="text" maxlength="300" data-dq="nC" data-b="' + b.id + '" data-c="' + e(c) + '" autocomplete="off" value="' + e((v || {})[c] || '') + '"></label>'; });
      else if (b.tipo === 'casillas') (b.items || []).forEach(function (c) { h += '<label class="cas"><input type="checkbox" data-dq="nX" data-b="' + b.id + '" data-c="' + e(c) + '"' + ((v || {})[c] ? ' checked' : '') + '><span>' + e(c) + '</span></label>'; });
      else if (b.tipo === 'tabla') {
        var filas = v || (b.filas_fijas ? b.filas_fijas.map(function () { return b.columnas.slice(1).map(function () { return ''; }); }) : [b.columnas.map(function () { return ''; })]);
        filas.forEach(function (fila, ri) {
          h += '<div class="tarj" style="margin-top:8px">' + (b.filas_fijas ? '<p style="margin:0 0 6px"><b>' + e(b.filas_fijas[ri]) + '</b></p>' : '');
          fila.forEach(function (cel, ci) {
            var col = b.filas_fijas ? b.columnas[ci + 1] : b.columnas[ci];
            h += '<label class="lab" style="margin-top:6px">' + e(col) + '<input type="text" maxlength="200" data-dq="nTb" data-b="' + b.id + '" data-r="' + ri + '" data-c="' + ci + '" autocomplete="off" value="' + e(cel) + '"></label>';
          });
          h += '</div>';
        });
        if (!b.filas_fijas) h += '<div class="acc"><button type="button" class="b3" data-a="dFila" data-b="' + b.id + '">+ Agregar fila</button></div>';
      } else h += '<textarea rows="3" maxlength="2000" data-dq="nB" data-b="' + b.id + '" placeholder="Uno por renglón">' + e(v || '') + '</textarea>';
    });
    h += '<div class="acc" style="margin-top:18px"><button type="button" class="b1" data-a="dNotaEnviar">Enviar nota</button><button type="button" class="b3" data-a="dNotaAtras">Guardar borrador y volver</button></div><p class="nota">Tu borrador queda en este teléfono hasta que lo envíes.</p>';
    return h + navD();
  }
  function datosNota() {
    var n = D.nota, f = plantillaDe(n.tipo).form, bl = {};
    f.bloques.forEach(function (b) {
      var v = n.b[b.id];
      if (b.tipo === 'texto') bl[b.id] = String(v || '');
      else if (b.tipo === 'campos' || b.tipo === 'casillas') bl[b.id] = v || {};
      else if (b.tipo === 'tabla') bl[b.id] = (v || []).map(function (fila, ri) { return b.filas_fijas ? [b.filas_fijas[ri]].concat(fila) : fila; });
      else bl[b.id] = String(v || '').split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
    });
    return { titulo: n.titulo.trim(), meta: n.meta, bloques: bl };
  }

  function inputDueno(t) {
    var k = t.getAttribute('data-dq'), n = D.nota, b = t.getAttribute('data-b'), c = t.getAttribute('data-c');
    if (k === 'resp') D.resp[t.getAttribute('data-id')] = t.value;
    else if (k === 'apClave') D.apClave = t.value.replace(/\D/g, '').slice(0, 8);
    else if (k === 'encTexto') { D.encTexto = t.value; D.encId = null; }
    else if (k === 'encPara') D.encPara = t.value;
    else if (k === 'nfP') D.nf.p = t.value;
    else if (k === 'nfF') D.nf.f = t.value;
    else if (k === 'nfE') D.nf.e = t.value;
    else if (k === 'nfS') D.nf.s = t.value;
    else if (k === 'pfN') D.pf.n = t.value;
    else if (k === 'pfC') D.pf.c = t.value;
    else if (k === 'pfD') D.pf.d = t.value;
    else if (k === 'pfT') D.pf.t = t.value.replace(/\D/g, '').slice(0, 7);
    else if (k === 'ogF') { D.og.festivo = !!t.checked; pintar(); }
    else if (k === 'mqE') { if (D.mq) D.mq.e = t.value; }
    else if (k === 'mqS') { if (D.mq) D.mq.s = t.value; }
    else if (k === 'mqM') { if (D.mq) D.mq.m = t.value; }
    else if (k === 'ubR') D.ub.r = t.value.replace(/\D/g, '').slice(0, 4);
    else if (k === 'ubH') D.ub.h = t.value.replace(/\D/g, '').slice(0, 2);
    else if (k === 'pqV') { if (D.pq) D.pq.v = D.pq.modo === 'tarifa' ? t.value.replace(/\D/g, '').slice(0, 7) : t.value; }
    else if (k.indexOf('rq') === 0) rqInput(t, k);
    else if (k === 'iq') { D.iq = t.value; pintar(); var j = document.getElementById('iqBusca'); if (j) { j.focus(); j.setSelectionRange(j.value.length, j.value.length); } }
    else if (k === 'aq') { D.aq = t.value; pintar(); var i = document.getElementById('aqBusca'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }
    else if (n) {
      if (k === 'nT') n.titulo = t.value;
      else if (k === 'nM') n.meta[t.getAttribute('data-k')] = t.value;
      else if (k === 'nB') n.b[b] = t.value;
      else if (k === 'nC') { n.b[b] = n.b[b] || {}; n.b[b][c] = t.value; }
      else if (k === 'nX') { n.b[b] = n.b[b] || {}; n.b[b][c] = t.checked; }
      else if (k === 'nTb') { var fila = filasDe(b); fila[+t.getAttribute('data-r')][+c] = t.value; }
      guardaBorrador();
    }
  }
  function filasDe(bid) { // las filas de una tabla de la nota; si no existen aún, nacen con la forma de la plantilla
    var f = plantillaDe(D.nota.tipo).form, b = f.bloques.filter(function (x) { return x.id === bid; })[0];
    if (!D.nota.b[bid]) D.nota.b[bid] = b.filas_fijas ? b.filas_fijas.map(function () { return b.columnas.slice(1).map(function () { return ''; }); }) : [b.columnas.map(function () { return ''; })];
    return D.nota.b[bid];
  }
  function ponAgotado(k, v, n, antes) {
    return hacer(function () { return rpc('dueno_agotado', tk({ p_k: k, p_agotado: v })); }).then(function (r) {
      if (!r) return;
      clearTimeout(ponAgotado.t); D.undo = { k: k, n: n, ahora: v, antes: antes };
      ponAgotado.t = setTimeout(function () { D.undo = null; if (S.v === 'dagotados') refrescar(); }, 10000);
      pintar();
    });
  }
