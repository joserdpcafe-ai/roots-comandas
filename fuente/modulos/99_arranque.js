  /* ---------- arranque ---------- */
  S.impresora = leeImpresora();
  var guardada = leerSesion();
  if (guardada && guardada.token) {
    S.ses = guardada; S.v = esDueno() ? (D.irA || 'dinicio') : (esSebas() ? 'dnomina' : (esCajera() ? 'caja' : (esCocina() ? 'barra' : 'lista')));
    cargar();
  } else { if (D.irA) S.acc = Object.assign(ACC0(), { p: 'pin', id: 'dueno' }); pintar(); cargarPerfiles(); }
})();</script>
</body>
</html>
