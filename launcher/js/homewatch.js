// Habla con el servicio de fondo (service/index.js). Las apps web ocultas se congelan en la
// tele, así que la vigilancia y las peticiones a la tele van allí; el launcher solo cuenta qué
// abre y cuándo vuelve a estar delante. Basado en AeroTizen (MIT).
(function (A) {
  'use strict';

  var cfg = A.config, tz = A.tizen;
  var leaving = false;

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
    x.onerror = x.ontimeout = function () { if (tz) { start(); } if (cb) { cb(null); } };
    x.send(orden ? (cuerpo || '') : null);
  }
  function orden(ruta, cb, espera, cuerpo) { pedir(ruta, cb, espera, true, cuerpo); }

  function start() {
    if (!tz) { return; }
    try {
      tz.application.launchAppControl(new tz.ApplicationControl('http://tizen.org/appcontrol/operation/service'),
        cfg.SERVICE_ID, null, null);
    } catch (e) { /* sin servicio, Home lleva al inicio de Samsung */ }
  }

  A.homewatch = {
    start: start,
    // El launcher va a abrir `appId`; Home dentro de ella debe volver aquí.
    watch: function (appId) { orden('/watch?id=' + encodeURIComponent(A.catalog.preloadedStoreId(appId) || appId)); },  // appId ya es el número de tienda si se conoce
    reportApps: function (ids) { orden('/apps?ids=' + ids.map(encodeURIComponent).join(',')); },
    // Salida al inicio de Samsung hasta que se vuelva a abrir ArtHome.
    useSamsungHome: function () {
      leaving = true;
      orden('/leave');
      try { tz.application.getCurrentApplication().exit(); } catch (e) { A.toast('Pulsa Home para ir al inicio de Samsung'); }
    },
    isLeaving: function () { return leaving; },
    // ArtHome
    tele: function () { orden('/tele'); },
    vigilante: function (activo, cb) { orden('/vigilante?activo=' + (activo ? '1' : '0'), cb); },
    arte: function (cb) { orden('/arte', cb, 6000); },
    tecla: function (nombre, cb) { orden('/tecla?k=' + encodeURIComponent(nombre), cb, 35000); },
    obra: function (cb) { pedir('/obra', cb, 10000); },
    obras: function (cb) { pedir('/obras', cb, 3000); },
    guardarCopia: function (ajustes) { orden('/copia', null, 3000, JSON.stringify(ajustes)); },
    leerCopia: function (restaurar, cb) { if (restaurar) { orden('/copia?restaurar=1', cb, 3000); } else { pedir('/copia', cb, 3000); } }
  };

  document.addEventListener('visibilitychange', function () { if (!document.hidden) { orden('/home'); } });
})(window.AeroTizen);
