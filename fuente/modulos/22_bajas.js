  /* ---------- Bajas (Fase 3.B del plan de la app, D-08 a D-10, 1 dic 2026; migración 0019) ----------
     Una baja es lo que sale del inventario sin venderse. Cocina, barra y caja la anotan en segundos: escogen qué
     se perdió de una lista (insumo, preparación o plato), cuánto y por qué. Quien la anotó la puede deshacer en los
     primeros minutos; después solo Roots, con motivo. Nada se borra. Sin precios: la base nunca los manda. */
  var BJ_TIPOS = [['insumo', 'Insumo'], ['sub', 'Preparación'], ['plato', 'Plato']];
  var BJ_CAUSAS = [['vencido', 'Vencido'], ['danado', 'Dañado o se cayó'], ['mal_preparado', 'Mal preparado o devuelto'], ['cortesia', 'Cortesía'], ['prueba', 'Prueba o degustación'], ['otro', 'Otro']];
  function bjF0(tipo) { return { tipo: tipo || 'insumo', q: '', clave: null, nom: '', u: '', cant: '', causa: null, nota: '', id: null }; }
  function bjE() { return S.bj || (S.bj = { cat: null, hoy: null, pide: false, t: 0, err: false, f: bjF0(), an: null, mot: '' }); }
  function bjNombreCausa(c) { var r = BJ_CAUSAS.filter(function (x) { return x[0] === c; })[0]; return r ? r[1] : c; }
  function bjVivo() { return S.v === 'bajas' || S.v === 'dbajas'; }
  /* cantidad escrita a mano: «250», «0,5» o «0.5». «1.000» es ambiguo en Colombia (mil o uno): devuelve -1 y se pregunta. Lo demás, NaN. */
  function bjNum(s) {
    var t = String(s == null ? '' : s).trim();
    if (/^[1-9]\d{0,2}(\.\d{3})+$/.test(t)) return -1;
    return /^\d+([.,]\d+)?$/.test(t) ? Number(t.replace(',', '.')) : NaN;
  }
  function cargarBajas(conCatalogo) {
    var b = bjE();
    if (b.pide) return Promise.resolve();
    b.pide = true; b.t = Date.now();
    var ps = [rpc('bajas_hoy', tk()).then(function (j) { if (j && Array.isArray(j.bajas)) b.hoy = j; })];
    if (!esDueno() && (conCatalogo || !b.cat)) ps.push(rpc('baja_catalogo', tk()).then(function (j) { if (j && Array.isArray(j.insumos)) b.cat = j; }));
    return Promise.all(ps).then(function () {
      b.pide = false; b.err = false; if (bjVivo()) refrescar();
    }).catch(function (x) {
      b.pide = false;
      if (x && x.message === 'sesion') return cerrarSesion('Tu sesión terminó. Entra otra vez.');
      b.err = true; if (bjVivo()) refrescar();
    });
  }
  /* lo que se puede escoger según el tipo: { k: llave, n: nombre, u: unidad } */
  function bjOpciones(b) {
    var f = b.f, c = b.cat, q = norma(f.q);
    var lista = f.tipo === 'plato' ? c.platos.map(function (p) { return { k: p.k, n: p.n, u: 'und' }; })
      : (f.tipo === 'sub' ? c.subs : c.insumos).map(function (p) { return { k: p.n, n: p.n, u: p.u }; });
    return lista.filter(function (x) { return !q || norma(x.n).indexOf(q) >= 0; });
  }
  function bjResultados() {
    var b = bjE(), f = b.f, ops, h = '';
    if (f.clave) return '<div class="fila"><div><b>' + e(f.nom) + '</b><small>' + e(f.u) + '</small></div><button type="button" class="b3" data-a="bjCambia">Cambiar</button></div>';
    ops = bjOpciones(b);
    if (!ops.length) return '<p class="vacio">' + (f.q ? 'No hay nada con ese nombre.' : (f.tipo === 'plato' ? 'No hay platos en la lista.' : 'Esta lista todavía no está cargada. Avísale a Costos.')) + '</p>';
    ops.slice(0, 8).forEach(function (x) {
      h += '<button type="button" class="fila" data-a="bjElige" data-k="' + e(x.k) + '"><div><b>' + e(x.n) + '</b><small>' + e(x.u) + '</small></div><span aria-hidden="true">›</span></button>';
    });
    if (ops.length > 8) h += '<p class="nota">Hay ' + (ops.length - 8) + ' más. Escribe para buscar.</p>';
    return h;
  }
  function repintarBajasRes() { var l = document.getElementById('bjRes'); if (l && S.bj && S.bj.cat) l.innerHTML = bjResultados(); }
  function bjHora(iso) { try { return new Date(iso).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Bogota' }); } catch (x) { return ''; } }
  function bjLista(dueno) {
    var b = bjE(), L = b.hoy ? b.hoy.bajas : [], h = '';
    if (!L.length) return '<p class="vacio">' + (dueno ? 'Hoy nadie ha anotado una baja.' : 'Todavía no has anotado ninguna hoy.') + '</p>';
    L.forEach(function (x) {
      h += '<div class="fila"><div><b' + (x.an ? ' style="text-decoration:line-through;opacity:.6"' : '') + '>' + e(x.n) + '</b><small>' + numR(x.q) + ' ' + e(x.u) + ' · ' + e(bjNombreCausa(x.c)) + ' · ' + e(bjHora(x.h)) +
        (dueno ? ' · ' + e(x.por) : '') + (x.nota ? ' · ' + e(x.nota) : '') + (x.an ? ' · deshecha' + (x.motivo ? ': ' + e(x.motivo) : '') : '') + '</small></div>' +
        (x.puedo ? '<button type="button" class="b3 peligro" data-a="' + (dueno ? 'bjAnula' : 'bjDeshace') + '" data-id="' + e(x.id) + '">' + (dueno ? 'Anular' : 'Deshacer') + '</button>' : '') + '</div>';
      if (dueno && b.an === x.id) {
        h += '<div class="cf"><input type="text" id="bjMot" maxlength="200" placeholder="Motivo (obligatorio)" autocomplete="off" value="' + e(b.mot) + '">' +
          '<div class="acc"><button type="button" class="b2" data-a="bjAnulaOk" data-id="' + e(x.id) + '">Anular esta baja</button><button type="button" class="b3" data-a="bjAnulaNo">No</button></div></div>';
      }
    });
    return h;
  }
  function vBajas() {
    var b = bjE(), f = b.f, h = cab('Bajas', 'bjAtras'), u = f.u || '';
    if (!b.cat || !b.hoy) {
      if (!b.err && !b.pide) cargarBajas(true);
      return h + '<p class="vacio">' + (b.err ? 'No se pudo traer la lista. Revisa la señal; se vuelve a intentar sola.' : 'Cargando…') + '</p><div class="pie">' + nav() + '</div>';
    }
    h += '<p class="sub" style="margin-top:12px">Anota lo que se perdió, se cayó o se regaló. Es para saber por qué falta, no para señalar a nadie.</p>';
    h += '<div class="chips">' + BJ_TIPOS.map(function (t) { return '<button type="button" class="' + (f.tipo === t[0] ? 'on' : '') + '" data-a="bjTipo" data-t="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>';
    if (!f.clave) h += '<input type="search" id="bjBusca" placeholder="Buscar" autocomplete="off" value="' + e(f.q) + '" style="margin-top:12px">';
    h += '<div id="bjRes">' + bjResultados() + '</div>';
    if (f.clave) {
      h += '<p class="et">Cuánto' + (u ? ' (' + e(u) + ')' : '') + '</p><input type="text" id="bjCant" inputmode="decimal" autocomplete="off" placeholder="Cantidad" value="' + e(f.cant) + '">';
      h += '<p class="et">Por qué</p><div class="chips" style="flex-wrap:wrap;overflow:visible">' + BJ_CAUSAS.map(function (c) { return '<button type="button" class="' + (f.causa === c[0] ? 'on' : '') + '" data-a="bjCausa" data-c="' + c[0] + '">' + c[1] + '</button>'; }).join('') + '</div>';
      h += '<input type="text" id="bjNota" maxlength="200" autocomplete="off" placeholder="' + (f.causa === 'otro' ? 'Escribe qué pasó (obligatorio)' : 'Nota (opcional)') + '" value="' + e(f.nota) + '" style="margin-top:10px">';
      h += '<div class="acc"><button type="button" class="b1" data-a="bjGuardar">Anotar baja</button></div>';
    }
    h += '<p class="et">Mis bajas de hoy</p><div id="bjLista">' + bjLista(false) + '</div>';
    return h + '<p class="nota">Puedes deshacer una baja durante los primeros ' + e(String(b.hoy.minutos)) + ' minutos. Después solo Roots. Lo anotado aquí lo confirma el conteo del lunes.</p><div class="pie">' + nav() + '</div>';
  }
  /* la vista de Roots: todas las de hoy, y las anula con motivo */
  function vDBajas() {
    var b = bjE();
    if (!b.hoy) { if (!b.err && !b.pide) cargarBajas(true); return cab('Bajas de hoy', 'bjAtras') + '<p class="vacio">' + (b.err ? 'No se pudo traer la lista. Se vuelve a intentar sola.' : 'Cargando…') + '</p>' + navD(); }
    return cab('Bajas de hoy', 'bjAtras') + '<p class="sub" style="margin-top:12px">Lo que cocina, barra y caja anotaron hoy. Tú puedes anular una con motivo; nada se borra.</p><div id="bjLista">' + bjLista(true) + '</div>' + navD();
  }
  function bjRecarga() { return cargarBajas(false).then(function () { pintar(); }); }
  Object.assign(A, {
    bjAtras: function () { ir(esDueno() ? 'dagotados' : (esCajera() ? 'agotados' : 'barra')); },
    bjTipo: function (d) { var b = bjE(); if (b.f.tipo !== d.t) b.f = bjF0(d.t); pintar(); },
    bjElige: function (d) {
      var b = bjE(), x = bjOpciones(b).filter(function (o) { return o.k === d.k; })[0]; if (!x) return;
      b.f.clave = x.k; b.f.nom = x.n; b.f.u = x.u; pintar();
    },
    bjCambia: function () { var b = bjE(); b.f.clave = null; b.f.nom = ''; b.f.u = ''; b.f.q = ''; b.f.id = null; pintar(); },
    bjCausa: function (d) { bjE().f.causa = d.c; pintar(); },
    bjGuardar: function () {
      var b = bjE(), f = b.f, q = bjNum(f.cant);
      if (!f.clave) return aviso('Escoge qué se perdió.');
      if (q === -1) return aviso('Escribe la cantidad sin punto de miles (1000). Si lleva decimales, usa la coma (0,5).');
      if (!(q > 0)) return aviso(TEXTOS.cantidad);
      if (!f.causa) return aviso('Escoge por qué.');
      if (f.causa === 'otro' && !f.nota.trim()) return aviso(TEXTOS.baja_nota);
      if (!f.id) f.id = uuid(); /* el mismo id si se reintenta: no se duplica */
      hacer(function () { return rpc('baja_registrar', tk({ p_id: f.id, p_tipo: f.tipo, p_clave: f.clave, p_cantidad: q, p_causa: f.causa, p_nota: f.nota.trim() || null })); }, 'Baja anotada').then(function (r) {
        if (!r) return;
        b.f = bjF0(f.tipo); pintar(); bjRecarga();
      });
    },
    bjDeshace: function (d) {
      hacer(function () { return rpc('baja_anular', tk({ p_id: d.id })); }, 'Baja deshecha').then(function (r) { if (r) bjRecarga(); });
    },
    bjAnula: function (d) { var b = bjE(); b.an = d.id; b.mot = ''; pintar(); },
    bjAnulaNo: function () { var b = bjE(); b.an = null; b.mot = ''; pintar(); },
    bjAnulaOk: function (d) {
      var b = bjE(), m = b.mot.trim();
      if (!m) return aviso(TEXTOS.baja_motivo);
      hacer(function () { return rpc('baja_anular', tk({ p_id: d.id, p_motivo: m })); }, 'Baja anulada').then(function (r) { if (r) { b.an = null; b.mot = ''; bjRecarga(); } });
    }
  });
