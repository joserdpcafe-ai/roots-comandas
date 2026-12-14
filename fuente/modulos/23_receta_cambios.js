  /* ---------- Cambios de receta (D-12 de la entrevista del 2 dic 2026; migración 0021) ----------
     Cuando algo se hace distinto a la receta, el chef o el líder de barra (hoy el auxiliar de barra, como suplente) lo
     anotan desde el producto. NO cambia la receta: es una propuesta que revisa Costos y aprueba Roots. Quién puede lo
     decide la base. Si la base todavía no tiene la 0021, la pantalla de recetas se ve como antes. */
  var RC_TIPOS = [['cantidad', 'Cambia una cantidad'], ['insumo', 'Cambia un ingrediente'], ['preparacion', 'Se prepara o se monta distinto']];
  var RC_MOTIVOS = [['mejor', 'Sabe o se ve mejor'], ['no_hay', 'No hay el ingrediente'], ['proveedor', 'Cambió el proveedor'], ['rapido', 'Sale más rápido o rinde más'], ['otro', 'Otro']];
  var RC_ESTADOS = { nueva: 'Por revisar', aprobada: 'Aprobado: falta pasarlo al recetario', rechazada: 'No se cambia', aplicada: 'Ya quedó en la receta', retirada: 'Retirado' };
  function rcF0(prod) { return { prod: prod || null, tipo: null, ik: null, nuevo: '', ahora: '', cuanto: '', motivo: null, texto: '', prov: '', id: null }; }
  function rcE() { return S.rc || (S.rc = { d: null, pide: false, t: 0, err: false, f: rcF0(), an: null, mot: '' }); }
  function rcVivo() { return S.v === 'recetas' || S.v === 'drecetas'; }
  function rcPuede() { var c = S.rc; return !!(c && c.d && c.d.puedo); }
  function rcNombre(lista, k) { var r = lista.filter(function (x) { return x[0] === k; })[0]; return r ? r[1] : k; }
  function cargarCambios() {
    var c = rcE();
    if (c.pide || !(esCocina() || esDueno())) return Promise.resolve();
    c.pide = true; c.t = Date.now();
    return rpc('receta_cambios', tk()).then(function (j) {
      c.pide = false; c.err = false;
      if (j && Array.isArray(j.cambios)) { c.d = j; if (rcVivo()) refrescar(); }
    }).catch(function (x) {
      c.pide = false;
      if (x && x.message === 'sesion') return cerrarSesion('Tu sesión terminó. Entra otra vez.');
      c.err = true; if (S.v === 'drecetas') refrescar();
    });
  }
  /* los ingredientes del producto y los de sus sub recetas, para escogerlos con un toque */
  function rcIngredientes(nombre) {
    var p = S.rec && S.rec.productos.filter(function (x) { return x.n === nombre; })[0], out = [];
    if (!p) return out;
    (p.ing || []).forEach(function (i) { out.push({ n: i.n, q: i.q, u: i.u, sub: null }); });
    (p.sub || []).forEach(function (s) { (((S.rec.subs || {})[s] || {}).ing || []).forEach(function (i) { out.push({ n: i.n, q: i.q, u: i.u, sub: s }); }); });
    return out;
  }
  function rcResumen(x) {
    var d = x.sub ? ' (en ' + x.sub + ')' : '';
    if (x.tipo === 'cantidad') return x.insumo + d + ': ' + numR(x.antes) + ' → ' + numR(x.ahora) + ' ' + (x.u || '');
    if (x.tipo === 'preparacion') return 'Preparación o montaje';
    var lleva = x.cuanto ? ' (' + x.cuanto + ')' : '';
    if (!x.insumo) return 'Se agrega ' + x.nuevo + lleva;
    return x.nuevo ? x.insumo + d + ' → ' + x.nuevo + lleva : 'Se quita ' + x.insumo + d;
  }
  function rcTarjeta(x, dueno) {
    var c = rcE(), h = '<div class="fila"><div style="flex:1"><b>' + e(x.producto) + '</b><small>' + e(rcResumen(x)) + '</small>' +
      (x.texto ? '<small>«' + e(x.texto) + '»</small>' : '') +
      '<small>' + e(rcNombre(RC_MOTIVOS, x.motivo)) + (x.prov ? ' · lo trae: ' + e(x.prov) : '') + (dueno ? ' · ' + e(x.por) + (x.supl ? ' (suplente)' : '') : '') + '</small>' +
      '<small>' + e(RC_ESTADOS[x.estado] || x.estado) + (x.resp ? ': ' + e(x.resp) : '') + '</small></div></div>';
    if (!dueno) {
      if (x.estado === 'nueva' && x.mia) h += '<div class="acc"><button type="button" class="b3 peligro" data-a="rcRetira" data-id="' + e(x.id) + '">Retirar</button></div>';
      return h;
    }
    if (x.estado !== 'nueva' && x.estado !== 'aprobada') return h;
    if (c.an === x.id) {
      return h + '<div class="cf"><input type="text" id="rcMot" maxlength="200" placeholder="Por qué no (obligatorio)" autocomplete="off" value="' + e(c.mot) + '">' +
        '<div class="acc"><button type="button" class="b2" data-a="rcNoOk" data-id="' + e(x.id) + '">No cambiar la receta</button><button type="button" class="b3" data-a="rcNoCancela">Volver</button></div></div>';
    }
    return h + '<div class="acc">' + (x.estado === 'nueva'
      ? '<button type="button" class="b2" data-a="rcSi" data-id="' + e(x.id) + '">Aprobar</button>'
      : '<button type="button" class="b2" data-a="rcHecho" data-id="' + e(x.id) + '">Ya quedó en el recetario</button>') +
      '<button type="button" class="b3 peligro" data-a="rcNo" data-id="' + e(x.id) + '">Rechazar</button></div>';
  }
  /* lo que se ve arriba y abajo de la pantalla de recetas */
  function rcAyuda() {
    var c = rcE();
    if (!c.d) { if (!c.pide && !c.err) cargarCambios(); return ''; }
    if (c.d.puedo) return '<p class="nota">¿Algo se hace diferente? Abre el producto y toca «Se hace diferente».' + (c.d.puedo === 'suplente' ? ' Quedas anotado como suplente del líder de barra.' : '') + '</p>';
    return '<p class="nota">¿Algo se hace diferente? Cuéntaselo ' + (S.ses.rol === 'barra' ? 'al líder de barra' : 'al chef') + ' para que lo anote.</p>';
  }
  function rcBoton(p) { return rcPuede() ? '<div class="acc" style="margin:0 0 14px"><button type="button" class="b2" data-a="rcNuevo" data-n="' + e(p.n) + '">Se hace diferente</button></div>' : ''; }
  function rcMias() {
    var c = S.rc, L = c && c.d ? c.d.cambios : [];
    return L.length ? '<p class="et">Cambios que anoté</p>' + L.map(function (x) { return rcTarjeta(x, false); }).join('') : '';
  }
  function rcChips(lista, sel, accion) {
    return '<div class="chips" style="flex-wrap:wrap;overflow:visible">' + lista.map(function (t) {
      return '<button type="button" class="' + (sel === t[0] ? 'on' : '') + '" data-a="' + accion + '" data-k="' + e(t[0]) + '">' + e(t[1]) + '</button>';
    }).join('') + '</div>';
  }
  function vRecetaCambio() {
    var f = rcE().f, h = cab('Se hace diferente', 'rcAtras');
    if (!S.rec || !f.prod || !rcPuede()) return h + '<p class="vacio">Vuelve a Recetas y escoge el producto.</p><div class="pie">' + nav() + '</div>';
    var ings = rcIngredientes(f.prod), sel = f.ik != null && f.ik !== 'nuevo' ? ings[Number(f.ik)] : null;
    var opciones = ings.map(function (i, k) { return [String(k), i.n + (i.sub ? ' (en ' + i.sub + ')' : '')]; });
    h += '<p style="margin:14px 0 0"><b style="font-size:20px;font-weight:600">' + e(f.prod) + '</b></p>';
    h += '<p class="et">Qué cambia</p>' + rcChips(ings.length ? RC_TIPOS : RC_TIPOS.slice(1), f.tipo, 'rcTipo');
    if (f.tipo === 'cantidad') {
      h += '<p class="et">De cuál</p>' + rcChips(opciones, f.ik, 'rcIng');
      if (sel) h += '<p class="sub" style="margin:4px 0">La receta dice: <b>' + (sel.q == null ? 'sin medida' : cantR(sel)) + '</b></p><label class="lab">Cuánto lleva ahora' + (sel.u ? ' (' + e(sel.u) + ')' : '') +
        '<input type="text" id="rcAhora" inputmode="decimal" autocomplete="off" placeholder="0 si ya no se usa" value="' + e(f.ahora) + '"></label>';
    }
    if (f.tipo === 'insumo') {
      h += '<p class="et">Cuál</p>' + rcChips(opciones.concat([['nuevo', '+ Se agrega uno']]), f.ik, 'rcIng');
      if (f.ik != null) h += '<label class="lab">' + (sel ? 'Se cambia por (vacío si solo se quita)' : 'Qué se agrega') + '<input type="text" id="rcNuevoTx" maxlength="80" autocomplete="off" value="' + e(f.nuevo) + '"></label>' +
        '<label class="lab">Cuánto lleva, con su medida<input type="text" id="rcCuanto" maxlength="60" autocomplete="off" placeholder="Ejemplo: 30 ml" value="' + e(f.cuanto) + '"></label>';
    }
    if (!f.tipo) return h + '<div class="pie">' + nav() + '</div>';
    if (f.tipo === 'preparacion') h += '<label class="lab">Escribe cómo se hace ahora<textarea id="rcTexto" maxlength="600" rows="6" placeholder="Pasos, vaso o plato, decoración">' + e(f.texto) + '</textarea></label>';
    h += '<p class="et">Por qué</p>' + rcChips(RC_MOTIVOS, f.motivo, 'rcMotivo');
    if (f.tipo !== 'preparacion') {
      h += '<label class="lab">' + (f.motivo === 'otro' ? 'Cuéntalo (obligatorio)' : 'Algo más (opcional)') + '<textarea id="rcTexto" maxlength="600" rows="3">' + e(f.texto) + '</textarea></label>';
      h += '<label class="lab">Quién lo trae, si sabes (opcional)<input type="text" id="rcProv" maxlength="80" autocomplete="off" value="' + e(f.prov) + '"></label>';
    }
    h += '<div class="acc"><button type="button" class="b1" data-a="rcEnviar">Enviar a revisar</button></div>';
    return h + '<p class="nota">La receta no cambia sola: la revisa Costos y la aprueba Roots.</p><div class="pie">' + nav() + '</div>';
  }
  function vDRecetas() {
    var c = rcE(), h = cab('Cambios de receta', 'rcAtras');
    if (!c.d) { if (!c.err && !c.pide) cargarCambios(); return h + '<p class="vacio">' + (c.err ? 'No se pudo traer la lista. Se vuelve a intentar sola.' : 'Cargando…') + '</p>' + navD(); }
    h += '<p class="sub" style="margin-top:12px">Lo que cocina y barra hacen distinto a la receta. Aprobar no cambia la receta: Costos la pasa al recetario.</p>';
    h += c.d.cambios.length ? c.d.cambios.map(function (x) { return rcTarjeta(x, true); }).join('') : '<p class="vacio">No hay cambios anotados.</p>';
    return h + navD();
  }
  function rcResolver(id, estado, resp, ok) {
    hacer(function () { return rpc('receta_cambio_resolver', tk({ p_id: id, p_estado: estado, p_respuesta: resp || null })); }, ok).then(function (r) {
      if (!r) return;
      var c = rcE(); c.an = null; c.mot = ''; cargarCambios().then(function () { pintar(); });
    });
  }
  Object.assign(A, {
    rcAtras: function () { ir(esDueno() ? 'dinicio' : 'recetas'); },
    rcNuevo: function (d) { var c = rcE(); if (c.f.prod !== d.n) c.f = rcF0(d.n); ir('receta_cambio'); },
    rcTipo: function (d) { var c = rcE(), f = c.f; if (f.tipo !== d.k) { f.tipo = d.k; f.ik = null; f.ahora = ''; f.nuevo = ''; f.cuanto = ''; f.id = null; } pintar(); },
    rcIng: function (d) { var f = rcE().f; f.ik = d.k; f.ahora = ''; f.id = null; pintar(); },
    rcMotivo: function (d) { rcE().f.motivo = d.k; pintar(); },
    rcEnviar: function () {
      var c = rcE(), f = c.f, sel = f.ik != null && f.ik !== 'nuevo' ? rcIngredientes(f.prod)[Number(f.ik)] : null, q = null;
      if (f.tipo === 'cantidad') {
        if (!sel) return aviso('Escoge de cuál ingrediente.');
        q = bjNum(f.ahora);
        if (q === -1) return aviso('Escribe la cantidad sin punto de miles (1000). Si lleva decimales, usa la coma (0,5).');
        if (!(q >= 0)) return aviso(TEXTOS.cambio_cantidad);
      }
      if (f.tipo === 'insumo' && (f.ik == null || (!sel && !f.nuevo.trim()))) return aviso(TEXTOS.cambio_insumo);
      if (f.tipo === 'preparacion' && !f.texto.trim()) return aviso('Escribe cómo se hace ahora.');
      if (!f.motivo) return aviso('Escoge por qué.');
      if (f.motivo === 'otro' && !f.texto.trim()) return aviso(TEXTOS.cambio_texto);
      if (!f.id) f.id = uuid(); /* el mismo id si se reintenta: no se duplica */
      var datos = { p_id: f.id, p_producto: f.prod, p_tipo: f.tipo, p_motivo: f.motivo, p_insumo: sel ? sel.n : null, p_sub: sel ? sel.sub : null,
        p_nuevo: f.tipo === 'insumo' ? f.nuevo.trim() || null : null, p_ahora: q, p_cuanto: f.tipo === 'insumo' ? f.cuanto.trim() || null : null,
        p_texto: f.texto.trim() || null, p_proveedor: f.tipo === 'preparacion' ? null : f.prov.trim() || null };
      hacer(function () { return rpc('receta_cambio_registrar', tk(datos)); }, 'Enviado a revisar').then(function (r) {
        if (!r) return;
        c.f = rcF0(); ir('recetas'); cargarCambios().then(function () { pintar(); });
      });
    },
    rcRetira: function (d) { rcResolver(d.id, 'retirada', null, 'Retirado'); },
    rcSi: function (d) { rcResolver(d.id, 'aprobada', null, 'Aprobado'); },
    rcHecho: function (d) { rcResolver(d.id, 'aplicada', null, 'Marcado'); },
    rcNo: function (d) { var c = rcE(); c.an = d.id; c.mot = ''; pintar(); },
    rcNoCancela: function () { var c = rcE(); c.an = null; c.mot = ''; pintar(); },
    rcNoOk: function (d) { var m = rcE().mot.trim(); if (!m) return aviso(TEXTOS.cambio_motivo); rcResolver(d.id, 'rechazada', m, 'Rechazado'); }
  });
