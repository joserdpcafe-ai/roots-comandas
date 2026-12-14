  /* ---------- entrada y clave ---------- */
  function tecla(n) { return '<button type="button" data-a="dig" data-d="' + n + '">' + n + '</button>'; }
  function teclado(pin, txt) {
    var p = ''; for (var i = 0; i < pin.length; i++) p += '<i></i>';
    return '<div class="puntos" aria-label="' + pin.length + ' números escritos">' + p + '</div><p class="err" role="alert">' + e(S.acc.err) + '</p>' +
      '<div class="tec">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(tecla).join('') + '<button type="button" data-a="bor" aria-label="Borrar">⌫</button>' + tecla(0) + '<button type="button" class="ent" data-a="pinOk">' + e(txt) + '</button></div>';
  }
  function vAcceso() {
    var a = S.acc, m = S.perfiles.filter(function (x) { return x.id === a.id; })[0], h = '<div class="acceso"><img class="logo-acc" src="img/logo-roots.webp" alt="Roots Lagos Café" width="118" height="118"><p class="marca">RootsTool</p><p class="tag">Roots Lagos Café</p>';
    if (a.p === 'lista') {
      h += '<p class="sub">' + (S.perfiles.length ? '¿Quién eres?' : (S.red ? 'Cargando perfiles…' : 'Sin conexión. Revisa el internet del teléfono.')) + '</p>';
      S.perfiles.forEach(function (x) { h += '<button type="button" class="fila" data-a="elegir" data-id="' + e(x.id) + '"><div><b>' + e(x.nombre) + '</b><small>' + e(x.cargo) + '</small></div><span aria-hidden="true">›</span></button>'; });
      h += '<div class="acc" style="margin-top:22px"><button type="button" class="b3" data-a="dEntrada">Entrada del dueño</button><button type="button" class="b3" data-a="sEntrada">Entrada de nómina</button></div>';
    } else {
      h += '<p class="sub">' + (a.id === 'dueno' ? 'Entrada del dueño. Escribe tu clave de 8 números.' : a.id === 'sebas' ? 'Entrada de nómina. Escribe tu clave.' : 'Hola, ' + e(m ? m.nombre : '') + '. Escribe tu clave.') + '</p>' + teclado(a.pin, 'Entrar') + '<div class="acc"><button type="button" class="b3" data-a="alista">No soy yo</button></div>';
    }
    return h + '</div>';
  }
  /* lo mismo que pide la base (cambiar_clave, 0006): dueño 8 números; mesero, cocina y barra de 4 a 8; cajera y Sebas de 6 a 8 (A-3, 30 nov 2026) */
  function claveMin() { return esDueno() ? 8 : (['mesero', 'cocina', 'barra'].indexOf(S.ses && S.ses.rol) >= 0 ? 4 : 6); }
  function claveTxt() { return claveMin() === 8 ? '8 números' : 'de ' + claveMin() + ' a 8 números'; }
  function vClave() {
    var a = S.acc, t = { actual: 'Escribe tu clave de ahora.', nueva: 'Escribe tu clave nueva: ' + claveTxt() + '.', repite: 'Escríbela otra vez para confirmar.' }[a.p];
    return cab('Cambiar mi clave', 'iPerfil') + '<p class="sub" style="margin-top:14px">' + e(t) + '</p>' + teclado(a.pin, a.p === 'repite' ? 'Guardar' : 'Seguir');
  }
  function pinOk() {
    var a = S.acc;
    if (!a.pin) return;
    if (a.p === 'pin') {
      var clave = a.pin; a.pin = '';
      return hacerEntrada(a.id, clave);
    }
    if (a.p === 'actual') { a.actual = a.pin; a.pin = ''; a.err = ''; a.p = 'nueva'; return pintar(); }
    if (a.p === 'nueva') {
      if (!new RegExp('^[0-9]{' + claveMin() + ',8}$').test(a.pin)) { a.pin = ''; a.err = 'Tu clave debe tener ' + claveTxt() + '.'; return pintar(); }
      a.nueva = a.pin; a.pin = ''; a.err = ''; a.p = 'repite'; return pintar();
    }
    if (a.pin !== a.nueva) { a.pin = ''; a.nueva = ''; a.p = 'nueva'; a.err = 'No coinciden. Empieza de nuevo.'; return pintar(); }
    var act = a.actual, nue = a.nueva;
    hacer(function () { return rpc('cambiar_clave', tk({ p_actual: act, p_nueva: nue })); }, 'Clave cambiada').then(function (v) {
      S.acc = v ? ACC0() : Object.assign(ACC0(), { p: 'actual', err: 'No se cambió. Revisa tu clave de ahora.' });
      if (v) ir('perfil'); else pintar();
    });
  }
  function hacerEntrada(id, clave) {
    if (S.ocupado) return;
    S.ocupado = true; S.acc.err = 'Entrando…'; pintar();
    rpc('entrar', { p_id: id, p_clave: clave }).then(function (j) {
      S.ocupado = false;
      if (j && j.error) { S.acc.err = TEXTOS.clave + ' Intenta otra vez.'; return pintar(); }
      var irA = D.irA; D = D0(); guardarSesion(j); S.acc = ACC0(); S.t = TURNO0(); S.mt = MT0(); S.tc = null; S.imp = null; S.ag = null; S.agq = ''; S.rec = null; S.recq = ''; S.recAb = null; S.recErr = false; S.bj = null; S.v = esDueno() ? (irA || 'dinicio') : (esSebas() ? 'dnomina' : (esCajera() ? 'caja' : (esCocina() ? 'barra' : 'lista'))); S.d = DATOS0(); S.pendAnt = null; S.cargado = false;
      return cargar();
    }).catch(function (x) { S.ocupado = false; S.acc.err = textoError(x); pintar(); });
  }
  function cerrarSesion(msg) {
    var t = S.ses && S.ses.token;
    if (t) rpc('salir', { p_token: t }).catch(function () {});
    D = D0(); guardarSesion(null); S.d = DATOS0(); S.t = TURNO0(); S.mt = MT0(); S.tc = null; S.imp = null; S.ag = null; S.agq = ''; S.rec = null; S.recq = ''; S.recAb = null; S.recErr = false; S.bj = null; S.carta = null; S.acc = ACC0(); S.v = 'lista'; S.id = null; S.draft = {}; S.nueva = null; S.prop = {}; S.vistos = {}; S.alertas = []; pintaAlerta();
    if (candado) { try { candado.release(); } catch (x) {} candado = null; }
    document.title = 'RootsTool';
    if (msg) aviso(msg);
    cargarPerfiles(); pintar(); window.scrollTo(0, 0);
  }
  function cargarPerfiles() { return rpc('perfiles_lista').then(function (l) { S.perfiles = l || []; S.red = true; if (!S.ses) pintar(); }).catch(function () { S.red = false; if (!S.ses) pintar(); }); }

  /* ---------- vistas comunes ---------- */
  function cajeraAtajos() { // cajera: «Por verificar» (con su contador) y Perfil salen de la barra y viven arriba
    if (!esCajera() || S.impresora) return '';
    var n = S.t.pedidos ? pendientes() : 0;
    return (S.t.pedidos ? '<button type="button" class="atajo' + (n ? ' hay' : '') + '" data-a="ir" data-v="verificar" aria-label="Por verificar' + (n ? ': ' + n : '') + '">Verificar' + (n ? '<i>' + n + '</i>' : '') + '</button>' : '') + '<button type="button" class="atajo yo" data-a="ir" data-v="perfil" aria-label="Mi perfil y salir">' + e(String((S.ses && S.ses.nombre) || '?').charAt(0).toUpperCase()) + '</button>';
  }
  function cab(t, atras) {
    var chip = S.red ? '<span class="modo linea">En vivo</span>' : '<span class="modo fuera">Sin conexión</span>';
    return '<header class="top">' + (atras ? '<button type="button" class="atras" data-a="' + atras + '" aria-label="Volver">‹</button>' : '') + '<h1>' + e(t) + '</h1>' + cajeraAtajos() + '<img class="lg" src="img/logo-roots.webp" alt="" aria-hidden="true" width="34" height="34">' + chip + '</header>';
  }
  function nav() {
    var tabs = esCajera() ? (S.t.pedidos ? [['mesas', 'Mesas', abiertas().length], ['caja', 'Caja', 0], ['agotados', 'Agotados', 0], ['miturno', 'Mi turno', 0]] : [['caja', 'Caja', 0], ['agotados', 'Agotados', 0], ['miturno', 'Mi turno', 0]]) : esCocina() ? [['barra', 'Por preparar', barra().length], ['recetas', 'Recetas', 0], ['bajas', 'Bajas', 0], ['miturno', 'Mi turno', 0], ['perfil', 'Perfil', 0]] : [['lista', 'Comandas', 0], ['barra', 'Barra', barra().length], ['miturno', 'Mi turno', 0], ['perfil', 'Perfil', 0]];
    return '<nav class="nav' + (tabs.length > 4 ? ' d5' : '') + '" aria-label="Secciones">' + tabs.map(function (t) {
      return '<button type="button" class="' + (S.v === t[0] ? 'on' : '') + '" data-a="ir" data-v="' + t[0] + '">' + t[1] + (t[2] ? '<i>' + t[2] + '</i>' : '') + '</button>';
    }).join('') + '</nav>';
  }
  function vPerfil() {
    var m = S.ses, h = cab('Mi perfil');
    h += '<p style="margin:16px 0 0"><b style="font-size:20px;font-weight:600">' + e(m.nombre) + '</b><br><span style="color:var(--mute)">' + e(m.cargo) + '</span></p>';
    if (!esCajera() && !esCocina()) {
      var mias = comandas().filter(function (c) { return c.mesero_id === m.id; }), ab = mias.filter(function (c) { return c.estado === 'abierta' || c.estado === 'por_cobrar'; }).length;
      var cob = mias.filter(function (c) { return c.estado === 'cobrada' && hoy(c.cobrada_ts); });
      h += '<p class="et">Mi día</p><div class="kpi"><div><small>Abiertas</small><b>' + ab + '</b></div><div><small>Cobradas hoy</small><b>' + cob.length + '</b></div><div><small>Vendido hoy</small><b>' + plata(cob.reduce(function (s, c) { return s + c.sub; }, 0)) + '</b></div><div><small>Propina hoy</small><b>' + plata(cob.reduce(function (s, c) { return s + c.propina_v; }, 0)) + '</b></div></div>';
    }
    h += '<div class="acc" style="margin-top:18px"><button type="button" class="b2" data-a="clave">Cambiar mi clave</button><button type="button" class="b2" data-a="salir">Salir</button></div>';
    if (S.carta && S.carta.url) h += '<div class="acc"><a class="b3" style="text-align:center" href="' + e(S.carta.url) + '" target="_blank" rel="noopener">Ver la carta</a></div>';
    return h + '<div class="pie">' + nav() + '</div>';
  }

