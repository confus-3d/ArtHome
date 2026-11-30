// Habla con el servicio de fondo (service/index.js). Las apps web ocultas se congelan en la
// tele, así que las peticiones a la tele (obra, Modo Arte, teclas, copia) van por el servicio.
// Desde que Vetro lleva el botón Home, ya no hay vigilante: esto solo pide datos y da órdenes.
// Basado en AeroTizen (MIT).
(function (A) {
  'use strict';

  var cfg = A.config, tz = A.tizen;

  // Leer va por GET. Lo que cambia algo (orden) va por POST con la cabecera X-ArtHome: el
  // servicio solo acepta órdenes del propio launcher (service/ordenes.js).
  function pedir(ruta, cb, espera, orden, cuerpo) {
    var x = new XMLHttpRequest();
    x.open(orden ? 'POST' : 'GET', cfg.SERVICE_URL + ruta);
    if (orden) { x.setRequestHeader('X-ArtHome', '1'); x.setRequestHeader('Content-Type', 'text/plain'); }
    x.timeout = espera || 1500;
    x.onload = function () {
      var datos = null;
      try { datos = JSON.parse(x.responseText); } catch (e) {}
      if (cb) { cb(datos); }
    };
    // Si el servicio no responde, intenta levantarlo (está declarado on-boot, esto es un seguro).
    x.onerror = x.ontimeout = function () { if (tz) { start(); } if (cb) { cb(null); } };
    x.send(orden ? (cuerpo || '') : null);
  }
  function orden(ruta, cb, espera, cuerpo) { pedir(ruta, cb, espera, true, cuerpo); }

  function start() {
    if (!tz) { return; }
    try {
      tz.application.launchAppControl(new tz.ApplicationControl('http://tizen.org/appcontrol/operation/service'),
        cfg.SERVICE_ID, null, null);
    } catch (e) { /* sin servicio, solo se queda sin fondo hasta que arranque */ }
  }

  A.homewatch = {
    start: start,
    // Abre el inicio de Samsung. Vetro se queda el botón Home (abre ArtHome), así que ya no
    // vale salir de ArtHome (caerías en la antena o el HDMI): hay que lanzar la casa de Samsung.
    useSamsungHome: function () {
      if (!tz || !tz.application) { return A.toast('Abriría el inicio de Samsung'); }
      function porControl() {
        try {
          var ctrl = new tz.ApplicationControl('http://tizen.org/appcontrol/operation/default');
          tz.application.launchAppControl(ctrl, cfg.SAMSUNG_HOME, null, null,
            function () { A.toast('No se pudo abrir el inicio de Samsung'); });
        } catch (e) { A.toast('No se pudo abrir el inicio de Samsung'); }
      }
      try {
        tz.application.launch(cfg.SAMSUNG_HOME, function () {}, porControl);  // plan B si el lanzamiento directo falla
      } catch (e) { porControl(); }
    },
    // ArtHome
    arte: function (cb) { orden('/arte', cb, 6000); },
    siguiente: function (cb) { orden('/siguiente', cb, 10000); },
    guardarCartela: function (id, label, cb) { orden('/cartela', cb, 4000, JSON.stringify({ id: id, titulo: label.titulo, autor: label.autor, anio: label.anio })); },
    tecla: function (nombre, cb) { orden('/tecla?k=' + encodeURIComponent(nombre), cb, 35000); },
    obra: function (cb) { pedir('/obra', cb, 10000); },
    obras: function (cb) { pedir('/obras', cb, 3000); },
    guardarCopia: function (ajustes) { orden('/copia', null, 3000, JSON.stringify(ajustes)); },
    leerCopia: function (restaurar, cb) { if (restaurar) { orden('/copia?restaurar=1', cb, 3000); } else { pedir('/copia', cb, 3000); } }
  };
})(window.AeroTizen);
