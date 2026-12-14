  /* ---------- pintar ---------- */
  function pintar() {
    var y = window.scrollY, html;
    if (!S.ses) html = vAcceso();
    else if (S.v === 'clave') html = vClave();
    else if (esDueno()) html = pintarDueno();
    else if (esSebas()) html = vDNomina();
    else if (esCajera() && S.impresora) html = vImpresora(); // el computador de la caja (15 nov 2026)
    else if (esCajera()) {
      if (!S.t.pedidos && VISTAS_PEDIDOS.indexOf(S.v) >= 0) S.v = 'caja'; // pantallas viejas apagadas por Roots (D3, 10 nov 2026)
      html = ({ miturno: vMiTurno, agotados: vAgotados, bajas: vBajas, caja: vTurno, tconteo: vTurnoConteo, tsalida: vTurnoSalida, tnovedad: vTurnoNovedad, perfil: vPerfil, verificar: vVerificar, mesas: vLista, cajaventas: vCaja, nueva: vNueva, detalle: vDetalle, prod: vProductos, mover: vMover, dividir: vDividir, cobro: vCobro, conteo: vConteo, cierres: vCierres }[S.v] || vTurno)();
    }
    else if (esCocina()) html = ({ miturno: vMiTurno, barra: vBarra, recetas: vRecetas, bajas: vBajas, receta_cambio: vRecetaCambio, perfil: vPerfil }[S.v] || vBarra)(); /* cocina y barra (0017); Recetas (0018, D-15) */
    else if (!pedidosOn() && ['nueva', 'prod', 'mover', 'dividir'].indexOf(S.v) >= 0) { S.v = 'lista'; html = vLista(); } /* D-16: el mesero no toma pedidos con «Pedidos y cobro» apagado */
    else html = ({ miturno: vMiTurno, lista: vLista, nueva: vNueva, detalle: vDetalle, prod: vProductos, barra: vBarra, perfil: vPerfil, mover: vMover, dividir: vDividir }[S.v] || vLista)();
    $app.innerHTML = html; window.scrollTo(0, y);
  }
  function ir(v) { S.v = v; S.conf = null; if (v === 'miturno') { S.mt.conf = null; if (!esDueno() && !esSebas()) cargarMiTurno(true); } if (v === 'agotados') cargarAgotados(); if (v === 'bajas' || v === 'dbajas') cargarBajas(true); if (v === 'recetas' || v === 'drecetas') cargarCambios(); pintar(); window.scrollTo(0, 0); if (esDueno()) tickDueno(true); else if (esSebas()) tickSebas(true); }
  function refrescar() { // llega un cambio de otro teléfono: no interrumpir a quien está escribiendo o eligiendo productos
    var a = document.activeElement;
    if (S.v === 'prod' || S.v === 'clave' || S.v === 'cierres' || (S.v === 'tconteo' && S.tc && S.tc.conf) || (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT') && a.type !== 'checkbox' && $app.contains(a))) return;
    pintar();
  }
  function copiar(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { aviso('Resumen copiado'); }, function () { mostrarTexto(t); }); else mostrarTexto(t);
  }
  function mostrarTexto(t) { $app.insertAdjacentHTML('beforeend', '<label class="lab">Copia este texto<textarea id="txtRes" rows="10">' + e(t) + '</textarea></label>'); var x = document.getElementById('txtRes'); x.focus(); x.select(); }

  /* ---------- sincronía ---------- */
  function cargarCarta() { return rpc('carta', tk()).then(function (c) { c.tasa = Number(c.tasa); S.carta = c; }); }
  function tick(forzar) {
    if (S.ses && S.impresora && esCajera()) return tickImpresora(); // la impresora pregunta aunque la ventana esté detrás de DataE
    if (!S.ses || (document.hidden && !forzar)) return Promise.resolve();
    if (S.v === 'miturno' && !esDueno() && !esSebas()) cargarMiTurno(forzar);
    if (esCajera() && (!S.ag || (S.v === 'agotados' && Date.now() - S.agT > 30000))) cargarAgotados(); /* agotados: al entrar y cada 30 s en su pantalla */
    if (esCocina() && S.v === 'recetas' && (S.recErr ? Date.now() - S.recT > 30000 : S.rec && Date.now() - S.recT > 600000)) cargarRecetas(); /* recetas: al entrar y cada 10 min en su pantalla */
    if (S.rc && rcVivo() && Date.now() - S.rc.t > (S.rc.err ? 30000 : 120000)) cargarCambios(); /* cambios de receta: en Recetas y en la de Roots */
    if (S.bj && S.bj.err && bjVivo() && Date.now() - S.bj.t > 30000) cargarBajas(true); /* bajas: si falló, otra vez cada 30 s en su pantalla */
    if (esDueno()) return tickDueno(forzar);
    if (esSebas()) return tickSebas(forzar);
    var antes = S.red, cambioT = false;
    // la cajera primero trae su bitácora; las pantallas de pedidos solo si Roots las tiene a la vista
    var pt = esCajera() ? rpc('caja_turno', tk({ p_rev: S.t.r })).then(function (t) {
      if (t && t.denom) { S.t = { r: t.r, turno: t.turno, ultimo: t.ultimo, denom: t.denom, pedidos: !!t.pedidos, cargado: true }; cambioT = true; }
    }).then(revisarImpresion) : Promise.resolve();
    return pt.then(function () {
      if (esCajera() && !S.t.pedidos) {
        S.red = true; S.cargado = true; S.alertas = []; pintaAlerta(); document.title = 'RootsTool';
        if (cambioT || !antes) refrescar();
        return;
      }
      return rpc('estado', tk({ p_rev: S.d.r })).then(function (j) {
        S.red = true;
        var cambio = cambioT;
        if (j.comandas && j.r >= S.d.r) { S.d = j; cambio = true; }
        S.cargado = true;
        var p = (!S.carta || (j.cv && S.carta.v !== j.cv)) ? cargarCarta() : Promise.resolve();
        return p.then(function () {
          if (esCajera()) {
            var n = pendientes(), co = cobrosPorVerificar().length;
            if (S.pendAnt !== null && co > S.pendAnt) pitar(); // los pedidos suenan con su alerta
            S.pendAnt = co; document.title = (n ? '(' + n + ') ' : '') + 'RootsTool';
            revisarAlertas();
          }
          if (cambio || !antes) refrescar();
        });
      });
    }).catch(function (x) {
      if (x.message === 'sesion') return cerrarSesion('Tu sesión terminó. Entra otra vez.');
      if (S.red) { S.red = false; refrescar(); }
    });
  }
  function cargar() { pantallaEncendida(); pintar(); return tick(true); }
  setInterval(tick, CADA_MS);
  setInterval(function () { if (esCajera() && S.alertas.length && !document.hidden) sonarNueva(); }, 15000); // insiste hasta que la atiendan
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { pantallaEncendida(); tick(true); } });

