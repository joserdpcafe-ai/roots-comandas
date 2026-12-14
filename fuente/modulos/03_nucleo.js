<script>(function () {
  'use strict';
  var API = __API_URL__, LLAVE = __API_LLAVE__, WA = __WA__, SES = 'rootsComandasSesion', CADA_MS = 4000;
  var FORMAS = ['Efectivo', 'Datáfono', 'Transferencia', 'Crédito'];
  var ACC0 = function () { return { p: 'lista', id: null, pin: '', err: '', actual: '', nueva: '' }; };
  var DATOS0 = function () { return { r: 0, caja: null, ultima: null, gastos: [], comandas: [], rondas: [] }; };
  var TURNO0 = function () { return { r: 0, turno: null, ultimo: null, denom: [], pedidos: false, cargado: false }; }; // caja de efectivo: bitácora del turno (15 nov 2026)
  var MT0 = function () { return { d: null, t: 0, conf: null, bus: false, err: false }; }; // Mi turno: marcar entrada y salida (17 nov 2026)
  var S = {
    ses: null, perfiles: [], carta: null, d: DATOS0(), v: 'lista', id: null, filtro: 'mias', draft: {}, q: '', cat: 0, nueva: null,
    conf: null, envio: null, vistos: {}, alertas: [], div: null, cobro: null, cont: null, cierres: null, gasto: { c: '', v: '', id: null }, prop: {}, acc: ACC0(), red: true, ocupado: false, pendAnt: null, cargado: false,
    t: TURNO0(), tc: null, tn: { t: '', id: null }, tAbrir: null, mt: MT0(),
    imp: null, impresora: false, impLista: [], impOcupada: false, // imprimir la bitácora en la caja (15 nov 2026)
    ag: null, agq: '', agPide: false, agT: 0, // agotados de la caja (26 nov 2026)
    rec: null, recq: '', recAb: null, recPide: false, recT: 0, recErr: false, /* recetas de cocina y barra (0018, D-15) */
    rc: null, /* cambios de receta (0021): se arma al entrar, ver 23_receta_cambios.js */
    bj: null /* bajas (0019, D-08 a D-10): se arma al entrar, ver 22_bajas.js */
  };
  var $app = document.getElementById('app');
  function D0() { return { par: null, inv: null, iq: '', ini: null, pend: null, enc: null, ago: null, plant: null, notas: null, t: 0, aq: '', cat: '', encPara: 'No sé', encTexto: '', encId: null, resp: {}, ap: null, apClave: '', nota: null, undo: null, irA: null, mes: hoyIso().slice(0, 7), pn: null, nm: null, sem: lunesN(hoyIso()), nt: 'trab', nf: { p: '', f: '', e: '', s: '' }, qb: null, pf: { n: '', c: 'AUXILIAR DE SERVICIO', d: '', t: '' }, pq: null, cargos: null, cs: false, caja: null, mq: null, ub: { r: '', h: '', conf: false, bus: false }, og: { festivo: false, conf: false, bus: false }, pd: null, pdCat: null, pdL: null, pdAviso: '' }; }
  var D = D0();
  if (/^#dueno\/te-necesito/.test(location.hash)) D.irA = 'dnecesito'; // la alerta del celular abre aquí
  // Pantallas del dueño escondidas: sin uso o con datos quietos (Sistemas e IA, por encargo de Roots, 12 nov 2026).
  // No se borran. Para volver a prender una, se quita de esta lista y se arma el sitio otra vez.
  var OCULTAS_D = ['dencargos', 'dnotas', 'dinventario'];
  function visibleD(v) { return OCULTAS_D.indexOf(v) < 0; }

  /* ---------- utilidades ---------- */
  function e(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function plata(n) { return '$' + String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function hora(ts) { return new Date(ts).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' }); }
  function hoy(ts) { return new Date(ts).toDateString() === new Date().toDateString(); }
  function norma(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ').trim(); }
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, function () { return (Math.random() * 16 | 0).toString(16); });
  }
  function aviso(t) { var d = document.getElementById('tst'); d.innerHTML = '<div class="toast" role="status">' + e(t) + '</div>'; clearTimeout(aviso.t); aviso.t = setTimeout(function () { d.innerHTML = ''; }, 2800); }
  function leerSesion() { try { return JSON.parse(localStorage.getItem(SES) || 'null'); } catch (x) { return null; } }
  function guardarSesion(s) { S.ses = s; try { if (s) localStorage.setItem(SES, JSON.stringify(s)); else localStorage.removeItem(SES); } catch (x) {} }
  var TEXTOS = {
    red: 'Sin conexión. Intenta otra vez.', dato: 'Revisa lo que escribiste.', pendiente: 'Ese asunto ya no está.', clase: 'Eso no se responde así.', estado: 'Esa respuesta no vale para este asunto.', clave: 'Esa clave no es.', bloqueado: 'Demasiados intentos. Espera unos minutos y vuelve a intentar.',
    permiso: 'Tu perfil no puede hacer eso.', cerrada: 'Esa cuenta ya cambió. Revisa la lista.', caja_cerrada: 'Primero hay que abrir la caja.',
    ya_abierta: 'La caja ya está abierta.', producto: 'Ese producto ya no está en la carta.', mesa: 'Esa mesa no existe.',
    clave_formato: 'Esa clave nueva no sirve: revisa cuántos números lleva.', pedidos_apagados: 'La app no toma pedidos ahora: van por DataE.', base: 'Escribe la base de caja en pesos.', sin_productos: 'Elige al menos un producto.', cantidad: 'Revisa la cantidad.', pago: 'Elige la forma de pago.',
    dividir_todo: 'Deja al menos un producto en esta cuenta.', gasto_concepto: 'Escribe en qué se gastó.', gasto_valor: 'Escribe el valor del gasto.',
    propina_valor: 'La propina no puede ser mayor que la cuenta.', pago_suma: 'Los pagos deben sumar el total.', credito_nombre: 'Escribe a nombre de quién queda el crédito.', recibido: 'Lo recibido es menos que el efectivo.', cuenta_cero: 'Esta cuenta está en $0. Anúlala desde Mesas.', conteo: 'Revisa las cantidades.',
    receta_cargo: 'Los cambios de receta los anota el chef o el líder de barra.', cambio_datos: 'Revisa lo que escogiste.', cambio_producto: 'Ese producto ya no está en las recetas. Recarga la pantalla.', cambio_insumo: 'Escoge cuál ingrediente, o escribe cuál se agrega.', cambio_cantidad: 'Escribe cuánto lleva ahora.', cambio_texto: 'Cuéntalo con tus palabras.', cambio_motivo: 'Escribe por qué no.', cambio_estado: 'Ese cambio ya no está en ese paso. Recarga la pantalla.', cambio_ya_visto: 'Roots ya lo revisó: no se puede retirar.', cambio_no_existe: 'Ese cambio ya no está.',
    baja_datos: 'Revisa la cantidad y la causa.', baja_clave: 'Eso ya no está en la lista. Recarga la pantalla.', baja_nota: 'Escribe una nota para «Otro».', baja_plazo: 'Ya pasó el tiempo para deshacerla. Avísale a Roots.', baja_ya_anulada: 'Esa baja ya estaba deshecha.', baja_no_existe: 'Esa baja ya no está.', baja_motivo: 'Escribe el motivo.',
    texto: 'Escribe la novedad (hasta 280 letras).', extra: 'Eso se suma a una bebida: no se marca agotado.', cargo: 'Ese cargo no existe en la app. Elige uno de la lista.',
    sin_ubicacion_cafe: 'Todavía no se puede marcar: Roots aún no fija dónde está el café.', sin_nomina: 'Todavía no estás en la nómina. Avísale a Roots.',
    marcas_pendientes: 'Hay marcas sin revisar en esta semana. Revísalas antes de cerrarla.',
    turno_pagado: 'Ese turno ya está en una orden de pago: no se cambia.', orden_emitida: 'Esa orden de pago ya se emitió: no se cambia.',
    orden_ya_emitida: 'Otra persona ya emitió la orden de esta semana. Recargué la pantalla: puedes bajar la que quedó guardada.', precision: 'El celular no sabe dónde estás con claridad. Acércate a una ventana e intenta otra vez.',
    sin_turno: 'No hay un turno para imprimir. Se imprime el turno abierto o el que cerraste en las últimas 12 horas.',
    /* Pedido (17 nov 2026): cada llave lleva «rq_» para no cambiar lo que dicen otras acciones con el mismo error de la base */
    rq_cantidad: 'Una cantidad no vale: debe ser un número mayor que cero.', rq_fuera_del_catalogo: 'Un producto ya no está en el catálogo. Recargué la pantalla: revisa tu lista.',
    rq_insumo_repetido: 'Hay un producto repetido en la lista.', rq_proveedor: 'El proveedor de un producto no coincide con el catálogo. Recarga la pantalla.',
    rq_texto: 'Escribe el texto de lo que está fuera de la lista y el concepto de cada monto.', rq_monto: 'Cada monto debe ser un número mayor que cero.',
    rq_lista_vacia: 'La lista está vacía: escribe cuántos pides de al menos un producto.', rq_forma: 'La lista no tiene la forma correcta. Recarga la pantalla.',
    rq_nota_larga: 'Una nota es muy larga (máximo 300 letras).', rq_sin_catalogo: 'El catálogo todavía no está cargado. Avísale a Compras.',
    rq_version: 'La lista cambió en otro teléfono. Recargué la pantalla: revisa y vuelve a intentar.', rq_estado: 'Esa lista ya no se puede cambiar así.',
    rq_finalizada: 'Esa lista ya está finalizada: vuelve a borrador para cambiarla.', rq_orden_emitida: 'Esa orden ya se emitió: no se cambia.',
    rq_sin_presentacion: 'Un producto no tiene en el maestro cómo viene. Recargué la pantalla: pídelo en «Algo que no está en la lista».',
    rq_reemplaza: 'Esa orden ya no se puede corregir. Revisa la lista de órdenes emitidas.', rq_reemplazo_repetido: 'Ya hay otra corrección de esa orden esperando a Compras.'
  };
  function textoError(x) {
    var m = String(x && x.message || 'red');
    if (m.indexOf('agotado:') === 0) return m.slice(8) + ' está agotado.';
    return TEXTOS[m] || 'No se pudo. Intenta otra vez.';
  }
  function rpc(fn, args) {
    return fetch(API + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: LLAVE, 'Content-Type': 'application/json' }, body: JSON.stringify(args || {}) })
      .catch(function () { throw new Error('red'); })
      .then(function (r) {
        return r.text().then(function (t) {
          var j = null; try { j = t ? JSON.parse(t) : null; } catch (x) {}
          if (!r.ok) throw new Error(j && j.message || 'red');
          return j;
        });
      });
  }
  function tk(o) { return Object.assign({ p_token: S.ses.token }, o || {}); }
  function fallo(x) { if (x && x.message === 'sesion') return cerrarSesion('Tu sesión terminó. Entra otra vez.'); if (x && x.message === 'red') S.red = false; aviso(textoError(x)); pintar(); }
  function hacer(fn, ok) { // una acción a la vez: un doble toque no envía dos veces
    if (S.ocupado) return Promise.resolve(false);
    S.ocupado = true;
    return fn().then(function (v) {
      S.ocupado = false; if (ok) aviso(ok);
      return tick(true).then(function () { return v == null ? true : v; });
    }).catch(function (x) { S.ocupado = false; fallo(x); return false; });
  }

  /* ---------- datos ---------- */
  function comandas(est) { return S.d.comandas.filter(function (c) { return !est || c.estado === est; }).sort(function (a, b) { return a.ts < b.ts ? 1 : -1; }); }
  function abiertas() { return S.d.comandas.filter(function (c) { return c.estado === 'abierta' || c.estado === 'por_cobrar'; }).sort(function (a, b) { return a.ts < b.ts ? 1 : -1; }); }
  function comanda(id) { return S.d.comandas.filter(function (c) { return c.id === id; })[0] || null; }
  function rondasDe(id) { return S.d.rondas.filter(function (r) { return r.comanda_id === id; }).sort(function (a, b) { return a.ts < b.ts ? -1 : 1; }); }
  function subtotal(id) { return rondasDe(id).reduce(function (t, r) { return t + r.items.reduce(function (s, i) { return s + (i.fuera ? 0 : i.q * i.p); }, 0); }, 0); }
  function conPropina(c) { return S.prop[c.id] === undefined ? c.propina !== false : S.prop[c.id]; }
  function cuentas(c, usarLocal) {
    if (c.total != null) return { sub: c.sub, pr: c.propina_v, tot: c.total };
    var sub = subtotal(c.id), si = usarLocal ? conPropina(c) : c.propina !== false, pr = si ? (c.propina_valor != null ? c.propina_valor : Math.round(sub * (S.carta ? S.carta.tasa : 0))) : 0;
    return { sub: sub, pr: pr, tot: sub + pr };
  }
  function pedidosPorVerificar() {
    return S.d.rondas.filter(function (r) {
      var c = comanda(r.comanda_id);
      return !r.verificada && c && (c.estado === 'abierta' || c.estado === 'por_cobrar') && (r.corregida || r.items.some(function (i) { return !i.fuera; })); // también si ya pidió cobro: hay meseros que lo piden apenas envían el pedido, y hay que prepararlo igual
    }).sort(function (a, b) { return a.ts < b.ts ? -1 : 1; });
  }
  function cobrosPorVerificar() { return comandas('por_cobrar').sort(function (a, b) { return a.cobro_ts < b.cobro_ts ? -1 : 1; }); }
  function pendientes() { return pedidosPorVerificar().length + cobrosPorVerificar().length; }
  function barra() {
    var limite = Date.now() - 18 * 3600000;
    return S.d.rondas.filter(function (r) {
      var c = comanda(r.comanda_id);
      return !r.lista && (S.d.barra_espera === false || r.verificada_ts) && new Date(r.ts).getTime() > limite && c && c.estado !== 'anulada' && r.items.some(function (i) { return !i.fuera; });
    }).sort(function (a, b) { return a.ts < b.ts ? -1 : 1; });
  }
  function esCajera() { return S.ses && S.ses.rol === 'cajera'; }
  function esDueno() { return S.ses && S.ses.rol === 'dueno'; }
  function esCocina() { return S.ses && (S.ses.rol === 'cocina' || S.ses.rol === 'barra'); } /* cocina y barra: solo lo que falta preparar, sin dinero (0017, 26 nov 2026) */
  function esSebas() { return S.ses && S.ses.rol === 'sebas'; } // quien lleva la nómina: ve solo Nómina (10 nov 2026)
  function vistaCuentas() { return esCajera() ? 'mesas' : 'lista'; }

  /* ---------- sonido para la cajera ---------- */
  var audio = null;
  document.addEventListener('pointerdown', function () { if (!esCajera()) return; if (!audio) { try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (x) {} pintaAlerta(); } else if (audio.state === 'suspended') { try { audio.resume(); } catch (x) {} } });
  function pitar() {
    try { if (navigator.vibrate) navigator.vibrate([120, 60, 120]); } catch (x) {}
    if (!audio) return;
    try { var o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 880; g.gain.value = 0.15; o.connect(g); g.connect(audio.destination); o.start(); o.stop(audio.currentTime + 0.25); } catch (x) {}
  }
  var candado = null;
  function sonarNueva() {
    try { if (navigator.vibrate) navigator.vibrate([300, 120, 300, 120, 300]); } catch (x) {}
    if (!audio) return;
    try {
      if (audio.state === 'suspended') audio.resume();
      [0, 0.28, 0.56].forEach(function (t, i) {
        var o = audio.createOscillator(), g = audio.createGain();
        o.frequency.value = i === 2 ? 1320 : 990; g.gain.value = 0.3; o.connect(g); g.connect(audio.destination);
        o.start(audio.currentTime + t); o.stop(audio.currentTime + t + 0.2);
      });
    } catch (x) {}
  }
  function claveAlerta(r) { return r.id + (r.corregida ? '|c' + r.items.filter(function (i) { return i.fuera; }).length : ''); } // cada corrección vuelve a avisar
  function revisarAlertas() {
    if (!esCajera()) return;
    var vivas = {}, nueva = false;
    pedidosPorVerificar().forEach(function (r) {
      if (r.lista && !r.corregida) return; // ya está hecho: sale en Por verificar, sin alerta
      var k = claveAlerta(r); vivas[k] = 1;
      if (!S.vistos[k]) { S.vistos[k] = 1; S.alertas.push(k); nueva = true; }
    });
    S.alertas = S.alertas.filter(function (k) { return vivas[k]; });
    if (nueva) sonarNueva();
    pintaAlerta();
  }
  function rondaDeAlerta() { var k = S.alertas[0]; return k ? S.d.rondas.filter(function (x) { return x.id === k.split('|')[0]; })[0] : null; }
  function pintaAlerta() { // aparte de la pantalla: no interrumpe a quien está escribiendo
    var d = document.getElementById('alerta'), h = '', r = esCajera() && S.t.pedidos ? rondaDeAlerta() : null, c = r && comanda(r.comanda_id);
    if (r && c) {
      var tipo = r.corregida ? 'Pedido corregido' : rondasDe(c.id)[0].id === r.id ? 'Nueva mesa' : 'Pedido agregado', mas = S.alertas.length - 1;
      h += '<div class="alerta" role="alert"><p class="tipo"><span>' + tipo + '</span>' + (mas ? '<span>+ ' + mas + (mas === 1 ? ' pedido más' : ' pedidos más') + '</span>' : '') + '</p><h2>' + e(c.mesa) + '</h2><p class="quien">' + e(r.por) + ' · ' + hora(r.ts) + (c.estado === 'por_cobrar' ? ' · ya pidió cobro' : '') + '</p>';
      r.items.forEach(function (i) { if (!i.fuera) h += '<div class="linea">' + i.q + ' × ' + e(i.n) + (i.nota ? '<small>' + e(i.nota) + '</small>' : '') + '</div>'; });
      h += '<div class="bot"><button type="button" class="ya" data-a="alertaSi">' + (r.verificada_ts ? 'Confirmar corrección' : 'Mandar a preparar') + '</button><button type="button" class="luego" data-a="alertaNo">Después</button></div></div>';
    }
    if (esCajera() && S.t.pedidos && !audio) h += '<button type="button" class="al-son" data-a="sonido">Toca aquí para activar el sonido de las alertas</button>';
    if (pintaAlerta.u !== h) { pintaAlerta.u = h; d.innerHTML = h; }
  }
  function pantallaEncendida() { if (!esCajera() || !S.t.pedidos || candado || !navigator.wakeLock) return; /* solo hace falta para las alertas de pedidos */ navigator.wakeLock.request('screen').then(function (c) { candado = c; c.addEventListener('release', function () { candado = null; }); }).catch(function () {}); }

  /* ---------- WhatsApp: solo para la factura del cliente ---------- */
  function waCuenta(c) {
    var t = cuentas(c, true), ls = [];
    rondasDe(c.id).forEach(function (r) { r.items.forEach(function (i) { if (!i.fuera) ls.push(i.q + ' x ' + i.n + ': ' + plata(i.q * i.p)); }); });
    var msg = ['Cuenta para facturar', 'Mesa: ' + c.mesa, 'Mesero: ' + c.mesero_nombre, 'Nombre y cédula o NIT: ' + (c.cliente || ''), ''].concat(ls, ['', 'Subtotal: ' + plata(t.sub), t.pr ? 'Propina voluntaria: ' + plata(t.pr) : 'Sin propina', 'Total: ' + plata(t.tot)]);
    return 'https://wa.me/' + WA + '?text=' + encodeURIComponent(msg.join('\n'));
  }

