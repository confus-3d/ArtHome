// Arranque y reparto de teclas entre las tres pantallas (inicio, catálogo y ajustes).
(function (A) {
  'use strict';

  var KEY = A.config.KEY;
  var PANTALLAS = { inicio: A.inicio, catalogo: A.catalogo, ajustes: A.ajustes };
  A.pantalla = 'inicio';

  A.ir = function (nombre, opciones) {
    Object.keys(PANTALLAS).forEach(function (n) { A.$(n).hidden = n !== nombre; });
    A.pantalla = nombre;
    PANTALLAS[nombre].alMostrar(opciones);
    A.cabecera.pintar();
  };
  A.redibujar = function () { if (A.pantalla === 'inicio') { A.inicio.render(); } };

  document.addEventListener('keydown', function (e) {
    var k = e.keyCode, activo = document.activeElement;
    // Escribiendo: el teclado en pantalla manda; OK o Hecho guardan, Atrás cancela.
    if (activo && activo.tagName === 'INPUT') {
      var guardar = k === KEY.ENTER || k === KEY.IME_DONE;
      var cancelar = k === KEY.BACK || k === KEY.ESC || k === KEY.IME_CANCEL;
      if (guardar || cancelar) {
        e.preventDefault();
        if (activo.id === 'campo-nombre') { A.catalogo.terminarNombre(guardar); } else { A.ajustes.terminarTexto(guardar); }
      }
      return;
    }
    var hecho = PANTALLAS[A.pantalla].tecla(k);
    // Atrás nunca cierra ArtHome: en el inicio no hace nada.
    if (hecho || k === KEY.BACK) { e.preventDefault(); }
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { return; }
    A.cabecera.pintar();
    A.entradas.cargar(A.redibujar);
    A.arte.cargarObras();
    A.arte.refrescar();
  });

  // ---- arranque ----------------------------------------------------------------------
  // En el navegador del Mac, encajar los 1920×1080 en la ventana.
  if (!A.tizen) {
    var encajar = function () {
      var r = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
      document.body.style.transformOrigin = '0 0';
      document.body.style.transform = 'scale(' + r + ')';
    };
    window.addEventListener('resize', encajar); encajar();
  }
  A.prefs.cargar();
  A.cabecera.start();
  A.network.start();
  A.arte.desdeCache();
  if (!A.prefs.nuevo && A.apps.desdeCache()) { A.ir('inicio'); }  // se ve al instante
  A.arte.cargarObras();
  A.arte.refrescar();
  A.apps.load(function () {
    function seguir() {
      A.prefs.completar(A.apps.all);
      A.prefs.guardar();  // también deja una copia de seguridad al arrancar
      A.entradas.cargar(function () { if (A.pantalla === 'inicio') { A.inicio.render(); } else { A.ir('inicio'); } });
    }
    // Recién instalado: si el servicio guarda una copia de los ajustes, se recupera.
    if (A.prefs.nuevo) {
      A.homewatch.leerCopia(false, function (copia) { if (A.prefs.aplicarCopia(copia)) { A.toast('Ajustes recuperados de la copia'); } seguir(); });
    } else { seguir(); }
    A.homewatch.start();  // se asegura de que el servicio de fondo esté en marcha (fondo, obras, copia)
  });

  // Reposo a Modo Arte por inactividad: si estás en ArtHome y no tocas nada durante los minutos
  // configurados, pasa solo a Modo Arte. Solo cuenta mientras ArtHome está delante; apagado por
  // defecto. El vigilante ya no existe, así que nada reabre ArtHome encima del cuadro.
  var ultimaActividad = Date.now();
  document.addEventListener('keydown', function () { ultimaActividad = Date.now(); }, true);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { ultimaActividad = Date.now(); } });
  setInterval(function () {
    if (!A.prefs.reposoArte || document.hidden || !A.tizen) { return; }
    if (Date.now() - ultimaActividad >= (A.prefs.reposoMinutos || 10) * 60000) {
      ultimaActividad = Date.now();  // no repetir hasta que vuelva a haber inactividad
      A.homewatch.arte(function () {});
    }
  }, 20000);
})(window.AeroTizen);
