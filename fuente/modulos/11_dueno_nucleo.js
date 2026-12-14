  /* ---------- parte del dueño (3 nov 2026) ----------
     Rama aparte: no llama a «estado» ni toca nada de mesero o cajera. Todo texto que viene de la base pasa por e(). */
  var ENC_PARA = ['No sé', 'Costos y Carta', 'Comercial', 'Inventario y Compras', 'Operación', 'Auditoría'];
  var ENC_EST = { nuevo: 'Enviado', visto: 'Visto', en_curso: 'En curso', hecho: 'Hecho', no_se_pudo: 'No se pudo', retirado: 'Retirado' };
  var PEND_EST = { decidida: 'Decidido', delegada: 'Delegado', descartada: 'Descartado', aprobada: 'Aprobada', rechazada: 'Rechazada', resuelta: 'Resuelto' };
  var BORRADOR = 'rootsDuenoBorrador';
  function https(u) { return /^https:\/\//i.test(String(u || '')) ? String(u) : ''; }
  function haceTxt(ts) {
    var m = Math.max(0, Math.round((Date.now() - new Date(ts).getTime()) / 60000));
    return m < 1 ? 'menos de un minuto' : m < 60 ? m + ' min' : m < 1440 ? Math.round(m / 60) + ' h' : Math.round(m / 1440) + ' días';
  }
  function fechaCorta(f) { return f ? new Date(String(f).slice(0, 10) + 'T12:00:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }) : ''; }
  function enlaceBuzon() { var l = (D.ini && D.ini.enlaces || []).filter(function (x) { return /buz[oó]n/i.test(x.n) && https(x.u); })[0]; return l ? l.u : ''; }
  function guardaBorrador() { try { if (D.nota) localStorage.setItem(BORRADOR, JSON.stringify(D.nota)); else localStorage.removeItem(BORRADOR); } catch (x) {} }
  function leeBorrador() { try { return JSON.parse(localStorage.getItem(BORRADOR) || 'null'); } catch (x) { return null; } }

  function tickDueno(forzar) {
    if (!S.ses || (document.hidden && !forzar)) return Promise.resolve();
    if (!forzar && Date.now() - D.t < 12000) return Promise.resolve();
    D.t = Date.now();
    var v = S.v, pides = [rpc('dueno_inicio', tk())];
    pides.push(v === 'dnecesito' ? rpc('dueno_pendientes', tk()) : null);
    pides.push(v === 'dencargos' ? rpc('dueno_encargos', tk()) : null);
    pides.push(v === 'dagotados' ? rpc('dueno_agotados', tk()) : null);
    pides.push(v === 'dnotas' ? rpc('dueno_notas', tk()) : null);
    pides.push(v === 'dnotas' && !D.plant ? rpc('dueno_plantillas', tk()) : null);
    pides.push(v === 'dalertas' && !D.al ? rpc('dueno_alertas', tk()) : null);
    pides.push(cargaNube(v));
    pides.push(v === 'dinventario' ? rpc('dueno_inventario', tk()) : null);
    pides.push(v === 'dpartes' ? rpc('dueno_partes', tk()) : null);
    pides.push(v === 'dcaja' ? rpc('dueno_caja_turnos', tk({ p_dias: 14 })) : null);
    /* el tablero por tarjetas (0020, D-04); si la base no lo tiene, el tablero por módulos (0013); si tampoco, el Inicio sigue como antes */
    pides.push(v === 'dinicio' ? rpc('dueno_tarjetas', tk()).catch(function (x) { if (x && x.message === 'sesion') throw x; return rpc('dueno_tablero', tk()); }).catch(function (x) { if (x && x.message === 'sesion') throw x; return null; }) : null);
    return Promise.all(pides).then(function (r) {
      S.red = true; S.cargado = true; D.ini = r[0];
      if (r[1]) D.pend = r[1]; if (r[2]) D.enc = r[2]; if (r[3]) D.ago = r[3]; if (r[4]) D.notas = r[4]; if (r[5]) D.plant = r[5]; if (r[6]) D.al = r[6]; if (r[8]) D.inv = r[8]; if (r[9]) D.par = r[9]; if (r[10]) D.caja = r[10]; if (r[11]) D.tab = r[11];
      document.title = (D.ini.necesitan ? '(' + D.ini.necesitan + ') ' : '') + 'RootsTool';
      refrescar();
    }).catch(function (x) {
      if (x && x.message === 'sesion') return cerrarSesion('Tu sesión terminó. Entra otra vez.');
      if (S.red) { S.red = false; refrescar(); }
    });
  }
  function tickSebas(forzar) { // Sebas solo lee y escribe la nómina; ninguna otra función
    if (!S.ses || (document.hidden && !forzar)) return Promise.resolve();
    if (!forzar && Date.now() - D.t < 12000) return Promise.resolve();
    D.t = Date.now();
    return cargaNube('dnomina').then(function () { S.red = true; S.cargado = true; refrescar(); }).catch(function (x) {
      if (x && x.message === 'sesion') return cerrarSesion('Tu sesión terminó. Entra otra vez.');
      if (S.red) { S.red = false; refrescar(); }
    });
  }
  function navD() {
    var n = D.ini ? D.ini.necesitan : 0, tabs = [['dinicio', 'Inicio', 0], ['dnecesito', 'Te necesito', n], ['dnomina', 'Nómina', 0], ['dmes', 'Mes', 0], ['dmas', 'Más', 0]];
    return '<div class="pie"><nav class="nav d5" aria-label="Secciones">' + tabs.map(function (t) {
      return '<button type="button" class="' + (S.v === t[0] || (t[0] === 'dmas' && DMAS_V.indexOf(S.v) >= 0) ? 'on' : '') + '" data-a="ir" data-v="' + t[0] + '">' + t[1] + (t[2] ? '<i>' + t[2] + '</i>' : '') + '</button>';
    }).join('') + '</nav></div>';
  }
  /* Pestaña «Más» del dueño (14 dic 2026): lo que antes solo se alcanzaba desde adentro, en grupos. Las pantallas escondidas (OCULTAS_D) no salen. */
  var DMAS_GRUPOS = [['Cada día', [['dagotados', 'Agotados'], ['dbajas', 'Bajas'], ['dcaja', 'Caja de efectivo'], ['dpedido', 'Pedido']]], ['Carta y cocina', [['drecetas', 'Recetas'], ['dpartes', 'Partes'], ['dinventario', 'Inventario'], ['dencargos', 'Encargos'], ['dnotas', 'Notas']]], ['Café', [['dpanel', 'Panel del café'], ['dalertas', 'Alertas'], ['perfil', 'Mi perfil y salir']]]];
  var DMAS_V = ['dmas', 'dagotados', 'dbajas', 'dcaja', 'dpedido', 'drecetas', 'dpartes', 'dinventario', 'dencargos', 'dnotas', 'dpanel', 'dalertas', 'perfil'];
  function vDMas() {
    var h = cab('Más');
    DMAS_GRUPOS.forEach(function (g) {
      var f = g[1].filter(function (x) { return visibleD(x[0]); });
      if (!f.length) return;
      h += '<p class="et">' + e(g[0]) + '</p>';
      f.forEach(function (x) { h += '<button type="button" class="fila" data-a="ir" data-v="' + x[0] + '"><div><b>' + e(x[1]) + '</b></div><span aria-hidden="true">›</span></button>'; });
    });
    return h + navD();
  }
  function pintarDueno() {
    if (!visibleD(S.v)) S.v = 'dinicio'; // una dirección vieja o una vista guardada de una pantalla escondida lleva al Inicio
    var f = { dinicio: vDInicio, dnecesito: vDNecesito, dencargos: vDEncargos, dagotados: vDAgotados, dbajas: vDBajas, drecetas: vDRecetas, dinventario: vDInventario, dpartes: vDPartes, dnotas: vDNotas, dalertas: vDAlertas, dpanel: vDPanel, dmes: vDMes, dnomina: vDNomina, dcaja: vDCaja, dpedido: vDPedido, dmas: vDMas, perfil: vDPerfil }[S.v] || vDInicio;
    return f();
  }
