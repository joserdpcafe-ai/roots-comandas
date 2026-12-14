  var AD = {
    dInicio: function () { ir('dinicio'); },
    dAMes: function () { ir('dmes'); },
    dAPerfil: function () { ir('perfil'); },
    dAInicio: function () { ir('dinicio'); },
    dCajaPed: function (d) { var si = d.s === '1'; hacer(function () { return rpc('dueno_caja_pedidos', tk({ p_visible: si })); }, si ? 'Pedidos y cobro a la vista de la cajera' : 'Pedidos y cobro ocultos'); },
    dMes: function (d) { D.mes = moverMesN(D.mes, +d.n); pintar(); },
    dSem: function (d) { D.sem = addN(D.sem, 7 * +d.n); D.nf.f = ''; D.qb = null; D.og = { festivo: false, conf: false, bus: false }; pintar(); },
    dCerrar: function () { D.cs = true; pintar(); },
    dCerrarNo: function () { D.cs = false; pintar(); },
    dCerrarSi: function () {
      var lun = D.sem, fin = addN(lun, 6), ex = docV(D.nm.sem, lun), n = D.nm.trab.filter(function (x) { return x.data.fecha >= lun && x.data.fecha <= fin; }).length;
      hacer(function () { return rpc('nube_guardar', tk({ p_coleccion: 'nomina.semanas', p_id: lun, p_data: { estado: 'cerrada', turnos: n, cerradaEn: new Date().toISOString(), cerradaPor: S.ses.id }, p_version: ex ? ex.version : null })); }, 'Semana cerrada').then(function () { D.cs = false; pintar(); });
    },
    dPAbrir: function (d) { var x = docV(D.nm.per, d.id); D.pq = { id: d.id, modo: d.m, v: d.m === 'baja' ? hoyIso() : (d.m === 'cargo' && x ? String(x.data.cargo || '') : '') }; pintar(); },
    dPGuardarCargo: function (d) { /* el perfil de la app sigue a la nómina: la base cambia el rol y cierra la sesión (0018, D-13) */
      var x = docV(D.nm.per, d.id), c = D.pq && D.pq.v; if (!x) return;
      if (cargosN().indexOf(c) < 0) return aviso('Elige el cargo de la lista.');
      if (c === x.data.cargo) { D.pq = null; pintar(); return; }
      var nd = Object.assign({}, x.data, { cargo: c, en: new Date().toISOString(), por: S.ses.id });
      hacer(function () { return rpc('nube_guardar', tk({ p_coleccion: 'nomina.personal', p_id: d.id, p_data: nd, p_version: x.version })); }, 'Cargo cambiado').then(function (ok) { if (ok) { D.pq = null; pintar(); } });
    },
    dPNo: function () { D.pq = null; pintar(); },
    dPGuardarTarifa: function (d) {
      var x = docV(D.nm.per, d.id), v = parseInt(D.pq && D.pq.v, 10);
      if (!x) return; if (!(v >= 1000 && v <= 1000000)) return aviso('Escribe el valor de la hora en pesos (de 1.000 a 1.000.000).');
      var nd = Object.assign({}, x.data, { tarifa: v, en: new Date().toISOString(), por: S.ses.id });
      hacer(function () { return rpc('nube_guardar', tk({ p_coleccion: 'nomina.personal', p_id: d.id, p_data: nd, p_version: x.version })); }, 'Tarifa guardada').then(function () { D.pq = null; pintar(); });
    },
    dPBajaSi: function (d) {
      var x = docV(D.nm.per, d.id), f = D.pq && D.pq.v; if (!x) return;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(f || '')) return aviso('Falta el último día.');
      var nd = Object.assign({}, x.data, { activo: false, ultimoDia: f, baja: 'Último día ' + cortoN(f), pendiente: 'baja', en: new Date().toISOString(), por: S.ses.id });
      hacer(function () { return rpc('nube_guardar', tk({ p_coleccion: 'nomina.personal', p_id: d.id, p_data: nd, p_version: x.version })); }, 'Baja registrada').then(function () { D.pq = null; pintar(); });
    },
    dPReactivarSi: function (d) {
      var x = docV(D.nm.per, d.id); if (!x) return;
      var nd = Object.assign({}, x.data, { activo: true, pendiente: 'reactivar', en: new Date().toISOString(), por: S.ses.id }); delete nd.baja; delete nd.ultimoDia;
      hacer(function () { return rpc('nube_guardar', tk({ p_coleccion: 'nomina.personal', p_id: d.id, p_data: nd, p_version: x.version })); }, 'Persona reactivada').then(function () { D.pq = null; pintar(); });
    },
    dPAlta: function () {
      var f = D.pf, nom = (f.n || '').trim().replace(/\s+/g, ' '), id = slugN(nom), t = parseInt(f.t, 10) || 0;
      if (nom.length < 3 || !id) return aviso('Escribe el nombre completo.');
      if (cargosN().indexOf(f.c) < 0) return aviso('Elige el cargo.');
      var desde = f.d || hoyIso(); if (!/^\d{4}-\d{2}-\d{2}$/.test(desde)) return aviso('Revisa la fecha.');
      if (t && !(t >= 1000 && t <= 1000000)) return aviso('El valor de la hora va de 1.000 a 1.000.000, o déjalo vacío.');
      if (docV(D.nm.per, id)) return aviso('Ya hay una persona con ese nombre. Usa Reactivar.');
      var nd = { nombre: nom, cargo: f.c, activo: true, desde: desde, pendiente: 'alta', fuente: 'app Roots', en: new Date().toISOString(), por: S.ses.id }; if (t) nd.tarifa = t;
      hacer(function () { return rpc('nube_guardar', tk({ p_coleccion: 'nomina.personal', p_id: id, p_data: nd, p_version: null })); }, 'Persona agregada').then(function (ok) { if (ok) { D.pf = { n: '', c: f.c, d: '', t: '' }; pintar(); } });
    },
    dNt: function (d) { D.nt = d.t; D.qb = null; pintar(); },
    dNQuitar: function (d) { D.qb = d.id; pintar(); },
    dNNo: function () { D.qb = null; pintar(); },
    dNSi: function (d) {
      var col = D.nt === 'prog' ? 'nomina.programacion' : 'nomina.trabajado';
      hacer(function () { return rpc('nube_borrar', tk({ p_coleccion: col, p_id: d.id, p_version: +d.v })); }, 'Turno quitado').then(function () { D.qb = null; });
    },
    dNGuardar: function () {
      var f = D.nf, nm = D.nm; if (!nm) return;
      if (!f.p || !f.f || horasN(f.e, f.s) == null) return aviso('Falta la persona, el día o las horas.');
      var col = D.nt === 'prog' ? 'nomina.programacion' : 'nomina.trabajado', base = (D.nt === 'prog' ? 'p-' : 't-') + f.f + '-' + f.p, id = base, n = 2;
      var ids = nm[D.nt].map(function (x) { return x.id; }), para = D.nt + '|' + f.f + '|' + f.p;
      if (f.id && f.para === para) { // reintento del mismo turno: el mismo id, para que no quede dos veces (13 nov 2026)
        if (ids.indexOf(f.id) >= 0) { f.id = null; D.nf.e = ''; D.nf.s = ''; aviso('Ese turno ya había quedado guardado.'); pintar(); return; }
        id = f.id;
      } else {
        while (ids.indexOf(id) >= 0) { id = base + '-' + n++; }
        f.id = id; f.para = para;
      }
      hacer(function () { return rpc('nube_guardar', tk({ p_coleccion: col, p_id: id, p_data: { persona: f.p, fecha: f.f, entra: f.e, sale: f.s, semana: D.sem, nota: '', fuente: 'app Roots', en: new Date().toISOString() } })); }, 'Turno guardado').then(function (ok) { if (ok) { f.id = null; D.nf.e = ''; D.nf.s = ''; pintar(); } });
    },
    dCopiaTema: function () {
      var i = document.getElementById('temaAl'); if (!i) return;
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(i.value).then(function () { aviso('Copiado'); }, function () { i.select(); aviso('Toca y copia el nombre'); });
      else { i.select(); aviso('Toca y copia el nombre'); }
    },
    dProbarAl: function () { hacer(function () { return rpc('dueno_probar_alerta', tk()); }, 'Prueba enviada. Debe llegar en un minuto.'); },
    sEntrada: function () { S.acc = Object.assign(ACC0(), { p: 'pin', id: 'sebas' }); pintar(); window.scrollTo(0, 0); },
    dEntrada: function () { S.acc = Object.assign(ACC0(), { p: 'pin', id: 'dueno' }); pintar(); window.scrollTo(0, 0); },
    dResp: function (d) {
      var txt = (D.resp[d.id] || '').trim(), p = (D.pend || []).filter(function (x) { return String(x.id) === d.id; })[0];
      if (p && p.clase === 'dato' && !txt) return aviso('Escribe tu respuesta.');
      hacer(function () { return rpc('dueno_responder', tk({ p_id: +d.id, p_estado: d.s, p_respuesta: txt })); }, 'Listo').then(function (v) { if (v) { delete D.resp[d.id]; pintar(); } });
    },
    dAp: function (d) { D.ap = +d.id; D.apClave = ''; pintar(); },
    dApNo: function () { D.ap = null; D.apClave = ''; pintar(); },
    dApSi: function () {
      if (!/^[0-9]{8}$/.test(D.apClave)) return aviso('Tu clave tiene 8 números.');
      var id = D.ap, clave = D.apClave; D.apClave = '';
      hacer(function () { return rpc('dueno_aprobar', tk({ p_id: id, p_clave: clave, p_aprobar: true })); }).then(function (v) {
        if (v && v.error) { aviso(TEXTOS.clave); return pintar(); }
        if (v) { D.ap = null; aviso('Aprobado'); pintar(); }
      });
    },
    dRech: function (d) { hacer(function () { return rpc('dueno_aprobar', tk({ p_id: +d.id, p_clave: null, p_aprobar: false })); }, 'Rechazado'); },
    dEnc: function () {
      if (!D.encTexto.trim()) return aviso('Escribe qué necesitas.');
      if (!D.encId) D.encId = uuid(); // el mismo id si se reintenta: no se duplica
      hacer(function () { return rpc('dueno_encargar', tk({ p_id: D.encId, p_para: D.encPara, p_texto: D.encTexto })); }, 'Encargo enviado').then(function (v) { if (v) { D.encTexto = ''; D.encId = null; pintar(); } });
    },
    dRet: function (d) { S.conf = 'rt' + d.id; pintar(); },
    dRetSi: function (d) { S.conf = null; hacer(function () { return rpc('dueno_retirar_encargo', tk({ p_id: d.id })); }, 'Encargo retirado'); },
    dCat: function (d) { D.cat = d.c; D.aq = ''; pintar(); },
    dAgo: function (d) {
      var p = (D.ago || []).filter(function (x) { return x.k === d.k; })[0]; if (!p) return;
      ponAgotado(d.k, d.v === '1', p.n, p.a);
    },
    dDeshacer: function () { var u = D.undo; if (!u) return; clearTimeout(ponAgotado.t); D.undo = null; ponAgotado(u.k, u.antes, u.n, u.ahora).then(function () { D.undo = null; pintar(); }); },
    dNotaNueva: function (d) { D.nota = { id: uuid(), tipo: d.t, titulo: '', meta: {}, b: {} }; guardaBorrador(); pintar(); window.scrollTo(0, 0); },
    dNotaSigue: function () { var b = leeBorrador(); if (b && b.tipo && plantillaDe(b.tipo)) { D.nota = b; pintar(); window.scrollTo(0, 0); } else { aviso('No encontré el borrador.'); } },
    dNotaAtras: function () { guardaBorrador(); D.nota = null; pintar(); window.scrollTo(0, 0); },
    dFila: function (d) { var fs = filasDe(d.b); fs.push(fs[0].map(function () { return ''; })); guardaBorrador(); pintar(); },
    dNotaEnviar: function () {
      var n = D.nota; if (!n.titulo.trim()) return aviso('Ponle un título a la nota.');
      var datos = datosNota(); if (JSON.stringify(datos).length > 19000) return aviso('La nota es muy larga. Divídela en dos.');
      hacer(function () { return rpc('dueno_guardar_nota', tk({ p_id: n.id, p_tipo: n.tipo, p_titulo: n.titulo.trim(), p_datos: datos })); }).then(function (v) {
        if (!v) return;
        D.nota = null; guardaBorrador(); aviso('Nota enviada. Llega a tu bandeja en la próxima revisión.'); pintar();
      });
    }
  };
  Object.assign(A, AD);
  var AM = {
    mtMarcar: function (d) { if (S.mt.bus) return; S.mt.conf = d.t; pintar(); },
    mtNo: function () { S.mt.conf = null; pintar(); },
    mtReintentar: function () { S.mt.err = false; pintar(); cargarMiTurno(true); },
    mtSi: function () {
      var tipo = S.mt.conf; if (!tipo || S.mt.bus) return;
      S.mt.bus = true; pintar();
      ubicar().then(function (p) {
        return hacer(function () { return rpc('nomina_marcar', tk({ p_tipo: tipo, p_lat: p.coords.latitude, p_lon: p.coords.longitude, p_prec: p.coords.accuracy })); });
      }).then(function (v) { resultadoMarca(v, tipo); }, function (x) { S.mt.bus = false; S.mt.conf = null; aviso(geoTexto(x)); pintar(); });
    },
    dMConf: function (d) { revisarMarca(d.id, 'confirmar'); },
    dMAbrir: function (d) { var x = docV(D.nm.mar, d.id); if (!x) return; D.mq = { id: d.id, modo: d.m, e: x.data.entra || '', s: x.data.sale || '', m: '' }; pintar(); },
    dMNo: function () { D.mq = null; pintar(); },
    dMEnviar: function () {
      var q = D.mq; if (!q) return;
      if (String(q.m || '').trim().length < 3) return aviso('Escribe el motivo (mínimo 3 letras).');
      if (q.modo === 'corregir' && horasN(q.e, q.s) == null) return aviso('Revisa la hora de entrada y la de salida.');
      revisarMarca(q.id, q.modo, q);
    },
    dUbAbrir: function () {
      var u = D.ub, r = parseInt(u.r, 10), hh = parseInt(u.h, 10);
      if (!(r >= 30 && r <= 1000)) return aviso('El radio va de 30 a 1.000 metros.');
      if (!(hh >= 4 && hh <= 24)) return aviso('Las horas máximas van de 4 a 24.');
      u.conf = true; pintar();
    },
    dUbNo: function () { D.ub.conf = false; pintar(); },
    dUbSi: function () {
      var u = D.ub; if (u.bus) return;
      var r = parseInt(u.r, 10), hh = parseInt(u.h, 10);
      u.bus = true; pintar();
      ubicar().then(function (p) {
        return hacer(function () { return rpc('dueno_nomina_ubicacion', tk({ p_lat: p.coords.latitude, p_lon: p.coords.longitude, p_prec: p.coords.accuracy, p_radio: r, p_max_horas: hh })); }, 'Café fijado. Ya se puede marcar.');
      }).then(function () { u.bus = false; u.conf = false; pintar(); }, function (x) { u.bus = false; u.conf = false; aviso(geoTexto(x)); pintar(); });
    }
  };
  Object.assign(A, AM);
  var AO = {
    dOrdAbrir: function () { D.og.conf = true; pintar(); },
    dOrdNo: function () { D.og.conf = false; pintar(); },
    dOrdSi: function () {
      var lun = D.sem, o = ordenDe(lun, D.og.festivo);
      if (o.bloqueos.length) return aviso(o.bloqueos[0]);
      var foto = fotoOrden(o);
      if (!cuadraOrden(foto)) return aviso('Las cifras no cuadran. No se emitió nada.');
      D.og.bus = true; pintar();
      hacer(function () {
        return rpc('nube_guardar', tk({ p_coleccion: 'nomina.liquidaciones', p_id: lun, p_data: foto, p_version: null })).catch(function (x) {
          /* choque de versión, o dos personas que insertan a la vez (las dos ven «no existe»): solo aquí quiere decir «ya la emitieron» */
          if (x && (x.message === 'version' || /duplicate key/.test(x.message || ''))) throw new Error('orden_ya_emitida');
          throw x;
        });
      }, 'Orden guardada · ' + foto.ref).then(function (ok) {
        D.og.bus = false; D.og.conf = false;
        if (!ok) { (esSebas() ? tickSebas(true) : tickDueno(true)).then(function () { pintar(); }); return; } /* alguien la emitió primero: se recarga y queda la guardada para bajar */
        pintar(); bajarOrden(foto);
      });
    },
    dOrdBajar: function () { var l = docDe(D.nm.liq, D.sem); if (l) bajarOrden(l); }
  };
  Object.assign(A, AO);
  window.addEventListener('hashchange', function () { if (esDueno() && /^#dueno\/te-necesito/.test(location.hash)) ir('dnecesito'); });
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-a]'); if (!b || b.disabled) return;
    var f = A[b.getAttribute('data-a')]; if (f) f(b.dataset);
  });
  document.addEventListener('submit', function (ev) {
    ev.preventDefault();
    if (ev.target.getAttribute('data-f') === 'gasto') {
      var g = S.gasto, val = parseInt(String(g.v).replace(/\D/g, ''), 10);
      if (!g.c.trim()) return aviso(TEXTOS.gasto_concepto);
      if (!(val > 0)) return aviso(TEXTOS.gasto_valor);
      if (!g.id) g.id = uuid(); // el mismo id si se reintenta: no se duplica
      if (document.activeElement) document.activeElement.blur();
      hacer(function () { return rpc('registrar_gasto', tk({ p_id: g.id, p_concepto: g.c, p_valor: val })); }, S.v === 'tsalida' ? 'Salida anotada · ' + plata(val) : 'Gasto registrado').then(function (v) { if (v) { S.gasto = { c: '', v: '', id: null }; if (S.v === 'tsalida') ir('caja'); else pintar(); } });
      return;
    }
    if (ev.target.getAttribute('data-f') === 'tnovedad') {
      var nv = S.tn;
      if (!nv.t.trim()) return aviso(TEXTOS.texto);
      if (!nv.id) nv.id = uuid(); // el mismo id si se reintenta: no se duplica
      if (document.activeElement) document.activeElement.blur();
      hacer(function () { return rpc('caja_turno_novedad', tk({ p_id: nv.id, p_texto: nv.t })); }, 'Novedad anotada').then(function (v) { if (v) { S.tn = { t: '', id: null }; ir('caja'); } });
      return;
    }
  });
  document.addEventListener('input', function (ev) {
    var t = ev.target;
    if (t.getAttribute('data-dq')) return inputDueno(t);
    if (t.id === 'busca') { S.q = t.value; repintarProductos(); }
    else if (t.id === 'agBusca') { S.agq = t.value; repintarAgotados(); }
    else if (t.id === 'recBusca') { S.recq = t.value; repintarRecetas(); }
    else if (t.id === 'rcAhora') rcE().f.ahora = t.value;
    else if (t.id === 'rcNuevoTx') rcE().f.nuevo = t.value;
    else if (t.id === 'rcCuanto') rcE().f.cuanto = t.value;
    else if (t.id === 'rcTexto') rcE().f.texto = t.value;
    else if (t.id === 'rcProv') rcE().f.prov = t.value;
    else if (t.id === 'rcMot') rcE().mot = t.value;
    else if (t.id === 'bjBusca') { bjE().f.q = t.value; repintarBajasRes(); }
    else if (t.id === 'bjCant') bjE().f.cant = t.value;
    else if (t.id === 'bjNota') bjE().f.nota = t.value;
    else if (t.id === 'bjMot') bjE().mot = t.value;
    else if (t.getAttribute('data-nota')) { var d = S.draft[t.getAttribute('data-nota')]; if (d) { d.nota = t.value; tocado(); } }
    else if (t.id === 'cliN' && S.nueva) S.nueva.cliente = t.value;
    else if (t.id === 'cliD' && S.div) S.div.cliente = t.value;
    else if (t.getAttribute('data-pago') && S.cobro) { S.cobro.pagos[t.getAttribute('data-pago')] = t.value; S.cobro.todo = null; pintaCobro(); }
    else if (t.id === 'cobRec' && S.cobro) { S.cobro.recibe = t.value; pintaCobro(); }
    else if (t.id === 'cobCreN' && S.cobro) { S.cobro.credito = t.value; pintaCobro(); }
    else if (t.getAttribute('data-den') && S.cont) {
      var dn = t.getAttribute('data-den'), sal = document.getElementById('dn' + dn), tt = document.getElementById('contT');
      S.cont.c[dn] = t.value; S.cont.id = null; S.cont.cero = false;
      if (sal) sal.textContent = plata((+dn) * digitos(t.value));
      if (tt) tt.textContent = plata(totalConteo());
    }
    else if (t.getAttribute('data-tden') && S.tc) {
      var td = t.getAttribute('data-tden'), ts = document.getElementById('tdn' + td), tt2 = document.getElementById('tcT');
      S.tc.c[td] = t.value; S.tc.id = null; S.tc.cero = false; S.tc.conf = false;
      if (ts) ts.textContent = plata((+td) * digitos(t.value));
      if (tt2) tt2.textContent = plata(totalTurnoConteo());
    }
    else if (t.id === 'tTot' && S.tc) { S.tc.total = t.value; S.tc.id = null; S.tc.cero = false; S.tc.conf = false; var tt3 = document.getElementById('tcT'); if (tt3) tt3.textContent = plata(totalTurnoConteo()); }
    else if (t.id === 'tNota' && S.tc) S.tc.nota = t.value;
    else if (t.id === 'tNov') { S.tn.t = t.value; S.tn.id = null; }
    else if (t.id === 'gasC') { S.gasto.c = t.value; S.gasto.id = null; }
    else if (t.id === 'gasV') { S.gasto.v = t.value; S.gasto.id = null; }
  });
  /* En el computador la clave también se escribe con el teclado: números, borrar y Enter (pedido de Roots, 15 nov 2026).
     Solo en la pantalla de la clave y nunca mientras se escribe en una casilla. */
  document.addEventListener('keydown', function (ev) {
    var enClave = (!S.ses && S.acc.p === 'pin') || (S.ses && S.v === 'clave'), a = document.activeElement;
    if (!enClave || ev.ctrlKey || ev.metaKey || ev.altKey || (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) return;
    if (/^[0-9]$/.test(ev.key)) { ev.preventDefault(); A.dig({ d: ev.key }); }
    else if (ev.key === 'Backspace') { ev.preventDefault(); A.bor(); }
    else if (ev.key === 'Enter') { ev.preventDefault(); pinOk(); }
  });
  document.addEventListener('change', function (ev) { if (ev.target.getAttribute('data-dq')) return inputDueno(ev.target); if (ev.target.id === 'propC') { if (esCajera()) return cambiaPropina(S.id, ev.target.checked, null); S.prop[S.id] = ev.target.checked; pintar(); }
    else if (ev.target.getAttribute('data-prop')) cambiaPropina(ev.target.getAttribute('data-prop'), ev.target.checked, null);
    else if (ev.target.id === 'propS') cambiaPropina(S.id, ev.target.checked, null);
    else if (ev.target.id === 'propV') cambiaPropina(S.id, true, digitos(ev.target.value));
  });

