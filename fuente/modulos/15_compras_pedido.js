  /* ---------- Pedido: la lista de requerimiento (Roots, 17 nov 2026) ----------
     Roots escribe cuántos pide de cada producto del catálogo, contando como lo vende el proveedor. La pantalla NO digita precios,
     NO numera la orden y NO convierte unidades: al finalizar, Compras emite el PDF oficial con requerimiento.py --lista. */
  var RQ_LOCAL = 'roots-rq-borrador', RQ_ERR = ['cantidad', 'fuera_del_catalogo', 'insumo_repetido', 'proveedor', 'texto', 'monto', 'lista_vacia', 'forma', 'nota_larga', 'sin_catalogo', 'version', 'estado', 'finalizada', 'orden_emitida', 'sin_presentacion', 'reemplaza', 'reemplazo_repetido'];
  function rq0() { return { id: null, ver: null, creada: null, reemplaza: null, cant: {}, nota: {}, nAb: {}, ab: {}, q: '', fuera: [], glob: [], nf: { p: '', t: '', c: '' }, ng: { c: '', m: '' }, conf: false }; }
  function rqGet() { if (!D.pd) { D.pd = rq0(); rqLee(); } return D.pd; }
  function rqGuardaLocal() { try { var p = D.pd; localStorage.setItem(RQ_LOCAL, JSON.stringify({ id: p.id, ver: p.ver, creada: p.creada, reemplaza: p.reemplaza, cant: p.cant, nota: p.nota, fuera: p.fuera, glob: p.glob })); } catch (x) {} }
  function rqLee() { try { var j = JSON.parse(localStorage.getItem(RQ_LOCAL) || 'null'); if (j && j.cant) Object.assign(D.pd, { id: j.id || null, ver: j.ver || null, creada: j.creada || null, reemplaza: j.reemplaza || null, cant: j.cant, nota: j.nota || {}, fuera: j.fuera || [], glob: j.glob || [] }); } catch (x) {} }
  function rqBorraLocal() { try { localStorage.removeItem(RQ_LOCAL); } catch (x) {} }
  function rqErr(x) { var m = x && x.message; if (['version', 'fuera_del_catalogo', 'proveedor', 'forma', 'sin_presentacion'].indexOf(m) >= 0) { D.t = 0; tickDueno(true); } /* vuelve a leer el catálogo y la lista */ return RQ_ERR.indexOf(m) >= 0 ? new Error('rq_' + m) : x; }
  function rqVacio(p) { return !Object.keys(p.cant).some(function (k) { return String(p.cant[k]).trim(); }) && !p.fuera.length && !p.glob.length; }
  function rqDocs(est) { return (D.pdL || []).filter(function (d) { return d.data && d.data.estado === est; }); }
  function rqAdopta(doc) { /* el borrador que está en la base pasa al editor */
    var d = doc.data, p = rq0();
    p.id = doc.id; p.ver = doc.version; p.creada = d.creada_en ? { en: d.creada_en, por: d.creada_por || '' } : null; p.reemplaza = d.reemplaza || null;
    (d.lineas || []).forEach(function (l) { p.cant[l.insumo] = String(l.cantidad).replace('.', ','); if (l.nota) p.nota[l.insumo] = l.nota; });
    p.fuera = (d.fuera_de_maestro || []).map(function (f) { return { p: f.proveedor || '', t: f.texto, c: String(f.cantidad).replace('.', ',') }; });
    p.glob = (d.globales || []).map(function (g) { return { c: g.concepto, m: String(g.monto) }; });
    D.pd = p; rqGuardaLocal();
  }
  function rqCarga(cat, listas) {
    var p = rqGet(), c = (cat || [])[0]; D.pdCat = c && c.data && Array.isArray(c.data.items) ? c.data : null; D.pdL = listas || [];
    var mia = p.id ? D.pdL.filter(function (d) { return d.id === p.id; })[0] : null;
    if (mia && mia.data.estado !== 'borrador') { D.pd = p = rq0(); rqBorraLocal(); }
    else if (mia && mia.version !== p.ver) { rqAdopta(mia); p = D.pd; D.pdAviso = 'La lista cambió en otro teléfono: cargué la última.'; } /* lo guardado en otro teléfono manda sobre lo que quedó escrito aquí */
    var b = rqDocs('borrador')[0];
    if (!p.id && rqVacio(p) && b) { rqAdopta(b); p = D.pd; }
    if (D.pdCat) { /* un producto que ya no está en el catálogo se quita, y se avisa */
      var nombres = {}, sinPres = {}; D.pdCat.items.forEach(function (it) { nombres[it.n] = 1; if (!it.pres) sinPres[it.n] = 1; });
      var fuera = Object.keys(p.cant).filter(function (k) { return !nombres[k]; }), sp = Object.keys(p.cant).filter(function (k) { return sinPres[k] && String(p.cant[k]).trim(); });
      if (fuera.length) { fuera.forEach(function (k) { delete p.cant[k]; delete p.nota[k]; }); rqGuardaLocal(); D.pdAviso = 'Estos productos ya no están en el catálogo y se quitaron de tu lista: ' + fuera.join(', ') + '.'; }
      if (sp.length) { sp.forEach(function (k) { delete p.cant[k]; delete p.nota[k]; }); rqGuardaLocal(); D.pdAviso = (D.pdAviso ? D.pdAviso + ' ' : '') + 'Estos productos no tienen en el maestro cómo vienen y se quitaron: ' + sp.join(', ') + '. Pídelos en «Algo que no está en la lista».'; }
    }
  }
  function rqNum(s) { var t = String(s == null ? '' : s).trim(); return /^\d+([.,]\d+)?$/.test(t) ? Number(t.replace(',', '.')) : NaN; }
  function rqCuenta() {
    var p = rqGet(), n = 0, pv = {}; (D.pdCat ? D.pdCat.items : []).forEach(function (it) { if (String(p.cant[it.n] || '').trim()) { n++; pv[it.p] = 1; } });
    var x = Object.keys(pv).length, f = p.fuera.length, g = p.glob.length;
    return n + (n === 1 ? ' producto' : ' productos') + ' · ' + x + (x === 1 ? ' proveedor' : ' proveedores') + (f ? ' · ' + f + ' fuera de la lista' : '') + (g ? ' · ' + g + (g === 1 ? ' monto global' : ' montos globales') : '');
  }
  function rqArmar() { /* arma el documento y lo revisa con las mismas reglas que la base; un error dice qué corregir */
    var p = rqGet(), cat = D.pdCat, lineas = [], malas = [];
    if (!cat) return { error: textoError(new Error('rq_sin_catalogo')) };
    cat.items.forEach(function (it) {
      var raw = String(p.cant[it.n] == null ? '' : p.cant[it.n]).trim(); if (!raw) return;
      var n = rqNum(raw); if (!(n > 0)) { malas.push(it.n); return; }
      var l = { insumo: it.n, cantidad: n }; if (it.p) l.proveedor = it.p;
      var nt = String(p.nota[it.n] || '').trim(); if (nt) l.nota = nt.slice(0, 300);
      lineas.push(l);
    });
    if (malas.length) return { error: 'Revisa la cantidad de: ' + malas.slice(0, 3).join(', ') + (malas.length > 3 ? ' y ' + (malas.length - 3) + ' más' : '') + '. Debe ser un número mayor que cero.' };
    var fu = [], gl = [], i;
    for (i = 0; i < p.fuera.length; i++) { var f = p.fuera[i], c = rqNum(f.c); if (!String(f.t).trim() || !(c > 0)) return { error: 'En «Algo que no está en la lista» falta el texto o la cantidad no es un número mayor que cero.' }; fu.push({ proveedor: String(f.p).trim(), texto: String(f.t).trim(), cantidad: c }); }
    for (i = 0; i < p.glob.length; i++) { var g = p.glob[i], m = rqNum(g.m); if (!String(g.c).trim() || !(m > 0)) return { error: 'En «Montos globales» falta el concepto o el monto no es un número mayor que cero.' }; gl.push({ concepto: String(g.c).trim(), monto: m }); }
    var doc = { estado: 'borrador', lineas: lineas, fuera_de_maestro: fu, globales: gl, catalogo_fecha: cat.generado };
    if (p.reemplaza) doc.reemplaza = p.reemplaza;
    return { data: doc };
  }
  function rqEscribe(fin) { /* guarda el borrador; con fin, además lo pasa a finalizada */
    var r = rqArmar(); if (r.error) { aviso(r.error); return Promise.resolve(false); }
    if (fin && !r.data.lineas.length && !r.data.fuera_de_maestro.length && !r.data.globales.length) { aviso(TEXTOS.rq_lista_vacia); return Promise.resolve(false); }
    var p = rqGet(), b = rqDocs('borrador')[0], id = p.id || (b ? b.id : 'L-' + hoyIso() + '-' + Math.random().toString(36).slice(2, 8)), ver = p.id ? p.ver : (b ? b.version : null);
    if (!p.creada) p.creada = { en: new Date().toISOString(), por: S.ses.id };
    var d = r.data; d.creada_en = p.creada.en; d.creada_por = p.creada.por;
    return hacer(function () {
      return rpc('nube_guardar', tk({ p_coleccion: 'compras.listas', p_id: id, p_data: d, p_version: ver })).then(function (v) {
        p.id = id; p.ver = v; rqGuardaLocal();
        if (!fin) return v;
        return rpc('nube_guardar', tk({ p_coleccion: 'compras.listas', p_id: id, p_data: Object.assign({}, d, { estado: 'finalizada' }), p_version: v }));
      }).catch(function (x) { throw rqErr(x); });
    }, fin ? 'Lista finalizada. Compras emite la orden.' : 'Borrador guardado').then(function (ok) {
      if (ok && fin) { D.pd = rq0(); rqBorraLocal(); D.pdAviso = ''; pintar(); }
      return ok;
    });
  }
  function vDPedido() {
    if (!D.pdL) return cargandoD('Pedido');
    var p = rqGet(), h = cab('Pedido', 'dAInicio'), volver = '<div class="acc" style="margin-top:14px"><button type="button" class="b3" data-a="ir" data-v="dinicio">Volver al inicio</button></div>';
    if (!D.pdCat) return h + '<p class="aviso">El catálogo de productos todavía no está cargado. Compras lo carga desde el maestro de insumos.</p>' + volver + navD();
    h += '<p class="nota" style="margin-top:12px">Catálogo del ' + e(fechaCorta(D.pdCat.generado)) + '. Escribe cuántos pides de cada producto, contando como lo vende el proveedor. No lleva precios: la orden con precios la emite Compras.</p>';
    if (D.pdAviso) h += '<p class="aviso">' + e(D.pdAviso) + '</p>';
    var fin = rqDocs('finalizada')[0], emi = rqDocs('emitida').sort(function (a, b) { return String(b.data.emitida_en || '') < String(a.data.emitida_en || '') ? -1 : 1; }).slice(0, 5);
    h += fin ? rqFinalizada(fin) : rqEditor(p);
    if (emi.length) {
      h += '<p class="et">Órdenes emitidas</p>';
      emi.forEach(function (d) {
        var x = d.data, puede = !x.reemplazada_por && !fin;
        h += '<div class="fila"><div><b style="font-size:16px">' + e(x.ref || 'Sin referencia') + '</b><small>' + e(fechaCorta(x.emitida_en)) + ' · ' + (x.lineas || []).length + ' productos</small>' +
          (x.reemplazada_por ? '<small><span class="est esp">Reemplazada por una corrección</span></small>' : '') + (x.reemplaza ? '<small>Corrección de la orden ' + e(x.reemplaza) + '</small>' : '') + '</div>' +
          '<div style="display:grid;gap:4px;justify-items:end">' + (https(x.pdf_url) ? '<a class="b3" href="' + e(https(x.pdf_url)) + '" target="_blank" rel="noopener noreferrer">Abrir la orden</a>' : '') +
          (puede ? '<button type="button" class="b3" data-a="rqCorregir" data-id="' + e(d.id) + '">Corregir</button>' : '') + '</div></div>';
      });
    }
    return h + volver + navD();
  }
  function rqFinalizada(f) {
    var x = f.data, h = '<p class="et">Lista finalizada</p><p class="aviso">Esperando a que Compras emita la orden de requerimiento. Cuando salga, aquí aparece su número.</p>';
    if (x.reemplaza) h += '<p class="aviso">Corrige la orden <b>' + e(x.reemplaza) + '</b>: sale con el mismo número y reemplaza a la anterior.</p>';
    if (x.rojos) h += '<p class="aviso" style="border-color:var(--mal)">Compras la revisó y no pudo emitirla: ' + e(x.rojos) + '</p>';
    (x.lineas || []).forEach(function (l) { h += '<div class="fn"><span>' + e(l.insumo) + (l.nota ? '<br><small style="color:var(--mute)">' + e(l.nota) + '</small>' : '') + '</span><b>' + e(String(l.cantidad).replace('.', ',')) + '</b></div>'; });
    (x.fuera_de_maestro || []).forEach(function (l) { h += '<div class="fn"><span>' + e(l.texto) + '<br><small style="color:var(--mute)">Fuera de la lista · ' + e(l.proveedor || 'sin proveedor') + '</small></span><b>' + e(String(l.cantidad).replace('.', ',')) + '</b></div>'; });
    (x.globales || []).forEach(function (l) { h += '<div class="fn"><span>' + e(l.concepto) + '<br><small style="color:var(--mute)">Monto global</small></span><b>' + e(pesosN(l.monto)) + '</b></div>'; });
    return h + '<div class="acc"><button type="button" class="b3" data-a="rqVolver">Volver a borrador para cambiarla</button></div>';
  }
  function rqEditor(p) {
    var cat = D.pdCat, q = norma(p.q), h = '', provs = [], mapa = {};
    if (p.reemplaza) h += '<p class="aviso">Estás corrigiendo la orden <b>' + e(p.reemplaza) + '</b>. Al emitirla sale con el mismo número y reemplaza a la anterior.</p><div class="acc"><button type="button" class="b3" data-a="rqCorrNo">Cancelar la corrección</button></div>';
    h += '<input type="search" id="rqBusca" placeholder="Buscar un producto" autocomplete="off" data-dq="rqQ" value="' + e(p.q) + '" style="margin-top:12px">';
    h += '<p class="et" id="rqCuenta">' + e(rqCuenta()) + '</p>';
    cat.items.forEach(function (it) { if (q && norma(it.n + ' ' + it.p).indexOf(q) < 0) return; if (!mapa[it.p]) { mapa[it.p] = []; provs.push(it.p); } mapa[it.p].push(it); });
    if (!provs.length) h += '<p class="vacio">No hay nada con ese nombre.</p>';
    provs.forEach(function (pv) {
      var its = mapa[pv], marc = its.filter(function (it) { return String(p.cant[it.n] || '').trim(); }).length, abre = !!q || !!p.ab[pv];
      h += '<button type="button" class="fila rq-pv" data-a="rqProv" data-p="' + e(pv) + '"><div><b>' + e(pv || 'Sin proveedor') + '</b><small>' + its.length + (its.length === 1 ? ' producto' : ' productos') + (marc ? ' · ' + marc + (marc === 1 ? ' marcado' : ' marcados') : '') + '</small></div><span aria-hidden="true">' + (abre ? '⌃' : '›') + '</span></button>';
      if (!abre) return;
      its.forEach(function (it) {
        if (!it.pres) { /* sin saber cómo viene, una cantidad no dice nada */
          h += '<div class="fila rq-f"><div><b style="font-size:16px">' + e(it.n) + '</b><small><span class="est mal">Sin presentación en el maestro</span></small><small>Compras debe completar cómo viene. Mientras tanto, pídelo en «Algo que no está en la lista».</small></div></div>'; return;
        }
        var v = p.cant[it.n] == null ? '' : p.cant[it.n], tieneNota = !!String(p.nota[it.n] || '').trim() || p.nAb[it.n];
        h += '<div class="fila rq-f' + (String(v).trim() ? ' rq-on' : '') + '"><div><b style="font-size:16px">' + e(it.n) + '</b><small>' + (it.pres ? e(it.pres) + ' por presentación' : '<span class="est mal">Sin presentación en el maestro</span>') + '</small>' +
          (tieneNota ? '<input type="text" maxlength="300" class="rq-nt" data-dq="rqN" data-k="' + e(it.n) + '" value="' + e(p.nota[it.n] || '') + '" placeholder="Nota (por ejemplo: 3 kg)" aria-label="Nota de ' + e(it.n) + '" autocomplete="off">' : '<button type="button" class="rq-bn" data-a="rqNota" data-k="' + e(it.n) + '">Agregar nota</button>') +
          '</div><input type="text" inputmode="decimal" class="rq-c" data-dq="rqC" data-k="' + e(it.n) + '" value="' + e(v) + '" placeholder="0" aria-label="Cuántos de ' + e(it.n) + '" autocomplete="off"></div>';
      });
    });
    h += '<p class="et">Algo que no está en la lista</p><p class="nota" style="margin-top:0">Sale en la orden como «no se pudo cotizar». El alta del producto es de Compras.</p>';
    p.fuera.forEach(function (f, i) { h += '<div class="fn"><span>' + e(f.t) + '<br><small style="color:var(--mute)">' + e(f.p || 'Sin proveedor') + '</small></span><span><b>' + e(f.c) + '</b> <button type="button" class="rq-bn" data-a="rqFueraQ" data-i="' + i + '">Quitar</button></span></div>'; });
    h += '<label class="lab">Proveedor<input type="text" maxlength="60" data-dq="rqFP" value="' + e(p.nf.p) + '" autocomplete="off"></label><label class="lab">Qué es<input type="text" maxlength="100" data-dq="rqFT" value="' + e(p.nf.t) + '" autocomplete="off"></label><label class="lab">Cuántos<input type="text" inputmode="decimal" data-dq="rqFC" value="' + e(p.nf.c) + '" autocomplete="off"></label>' +
      '<div class="acc"><button type="button" class="b3" data-a="rqFueraMas">Agregar a la lista</button></div>';
    h += '<p class="et">Montos globales</p><p class="nota" style="margin-top:0">Plata que no se puede cotizar por línea, por ejemplo el mercado abierto. Va aparte de los productos.</p>';
    p.glob.forEach(function (g, i) { h += '<div class="fn"><span>' + e(g.c) + '</span><span><b>' + e(pesosN(Number(g.m))) + '</b> <button type="button" class="rq-bn" data-a="rqGlobQ" data-i="' + i + '">Quitar</button></span></div>'; });
    h += '<label class="lab">Concepto<input type="text" maxlength="80" data-dq="rqGC" value="' + e(p.ng.c) + '" autocomplete="off"></label><label class="lab">Monto en pesos<input type="text" inputmode="numeric" data-dq="rqGM" value="' + e(p.ng.m) + '" autocomplete="off"></label>' +
      '<div class="acc"><button type="button" class="b3" data-a="rqGlobMas">Agregar el monto</button></div>';
    if (p.conf) {
      h += '<div class="cf" style="border-color:var(--gold)"><p style="margin:0 0 8px"><b>¿Finalizar la lista?</b><br>' + e(rqCuenta()) + '. Después Compras emite la orden con precios. Hasta que la emita, puedes volver a borrador.</p><div class="acc"><button type="button" class="b1" data-a="rqFinSi">Sí, finalizar</button><button type="button" class="b3" data-a="rqFinNo">Seguir editando</button></div></div>';
    } else {
      h += '<div class="acc" style="margin-top:18px"><button type="button" class="b1" data-a="rqFinPide">Finalizar la lista</button><button type="button" class="b3" data-a="rqGuardar">Guardar borrador</button></div>';
    }
    return h;
  }
  Object.assign(A, {
    rqProv: function (d) { var p = rqGet(); p.ab[d.p] = !p.ab[d.p]; pintar(); },
    rqNota: function (d) { var p = rqGet(); p.nAb[d.k] = true; pintar(); },
    rqGuardar: function () { rqEscribe(false); },
    rqFinPide: function () { var r = rqArmar(); if (r.error) return aviso(r.error); if (!r.data.lineas.length && !r.data.fuera_de_maestro.length && !r.data.globales.length) return aviso(TEXTOS.rq_lista_vacia); rqGet().conf = true; pintar(); },
    rqFinNo: function () { rqGet().conf = false; pintar(); },
    rqFinSi: function () { rqGet().conf = false; rqEscribe(true); },
    rqFueraMas: function () { var p = rqGet(), f = p.nf; if (!String(f.t).trim() || !(rqNum(f.c) > 0)) return aviso('Escribe qué es y cuántos (un número mayor que cero).'); p.fuera.push({ p: f.p.trim(), t: f.t.trim(), c: f.c.trim() }); p.nf = { p: '', t: '', c: '' }; rqGuardaLocal(); pintar(); },
    rqFueraQ: function (d) { var p = rqGet(); p.fuera.splice(+d.i, 1); rqGuardaLocal(); pintar(); },
    rqGlobMas: function () { var p = rqGet(), g = p.ng; if (!String(g.c).trim() || !(rqNum(g.m) > 0)) return aviso('Escribe el concepto y un monto mayor que cero.'); p.glob.push({ c: g.c.trim(), m: g.m.trim() }); p.ng = { c: '', m: '' }; rqGuardaLocal(); pintar(); },
    rqGlobQ: function (d) { var p = rqGet(); p.glob.splice(+d.i, 1); rqGuardaLocal(); pintar(); },
    rqCorregir: function (d) {
      var p = rqGet(), x = (D.pdL || []).filter(function (l) { return l.id === d.id; })[0];
      if (!x) return;
      if (p.id || !rqVacio(p) || rqDocs('borrador').length || rqDocs('finalizada').length) return aviso('Termina o guarda la lista que tienes antes de corregir una orden.');
      var n = rq0(); n.reemplaza = x.data.ref;
      (x.data.lineas || []).forEach(function (l) { n.cant[l.insumo] = String(l.cantidad).replace('.', ','); if (l.nota) n.nota[l.insumo] = l.nota; });
      n.fuera = (x.data.fuera_de_maestro || []).map(function (f) { return { p: f.proveedor || '', t: f.texto, c: String(f.cantidad).replace('.', ',') }; });
      n.glob = (x.data.globales || []).map(function (g) { return { c: g.concepto, m: String(g.monto) }; });
      D.pd = n; rqGuardaLocal(); D.pdAviso = ''; if (D.pdCat) rqCarga([{ id: 'actual', version: 1, data: D.pdCat }], D.pdL); pintar(); window.scrollTo(0, 0);
    },
    rqCorrNo: function () {
      var p = rqGet();
      if (!p.id) { D.pd = rq0(); rqBorraLocal(); pintar(); return; }
      /* el borrador ya está en la base y no se puede borrar: se vacía y pierde la corrección */
      hacer(function () { return rpc('nube_guardar', tk({ p_coleccion: 'compras.listas', p_id: p.id, p_data: { estado: 'borrador', lineas: [], fuera_de_maestro: [], globales: [], creada_en: p.creada ? p.creada.en : new Date().toISOString(), creada_por: p.creada ? p.creada.por : S.ses.id }, p_version: p.ver })).catch(function (x) { throw rqErr(x); }); }, 'Corrección cancelada').then(function (ok) { if (ok) { D.pd = rq0(); rqBorraLocal(); pintar(); } });
    },
    rqVolver: function () {
      var f = rqDocs('finalizada')[0]; if (!f) return;
      hacer(function () { return rpc('nube_guardar', tk({ p_coleccion: 'compras.listas', p_id: f.id, p_data: Object.assign({}, f.data, { estado: 'borrador' }), p_version: f.version })).catch(function (x) { throw rqErr(x); }); }, 'La lista volvió a borrador');
    }
  });
  function rqInput(t, k) { /* lo que se escribe queda en el estado: un repintado no lo borra */
    var p = rqGet(), n = t.getAttribute('data-k');
    if (k === 'rqC') { var v = t.value.replace(/[^0-9.,]/g, ''); if (v !== t.value) t.value = v; p.cant[n] = v; var c = document.getElementById('rqCuenta'); if (c) c.textContent = rqCuenta(); var fila = t.closest('.rq-f'); if (fila) fila.classList.toggle('rq-on', !!v.trim()); }
    else if (k === 'rqN') p.nota[n] = t.value;
    else if (k === 'rqFP') p.nf.p = t.value;
    else if (k === 'rqFT') p.nf.t = t.value;
    else if (k === 'rqFC') { p.nf.c = t.value.replace(/[^0-9.,]/g, ''); if (p.nf.c !== t.value) t.value = p.nf.c; }
    else if (k === 'rqGC') p.ng.c = t.value;
    else if (k === 'rqGM') { p.ng.m = t.value.replace(/\D/g, '').slice(0, 10); if (p.ng.m !== t.value) t.value = p.ng.m; }
    else if (k === 'rqQ') { p.q = t.value; pintar(); var j = document.getElementById('rqBusca'); if (j) { j.focus(); j.setSelectionRange(j.value.length, j.value.length); } return; }
    rqGuardaLocal();
  }
