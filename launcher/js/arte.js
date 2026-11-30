// Fondo y cartela: la obra que está mostrando el Modo Arte, difuminada, con su título y autor.
// El difuminado sale casi gratis: se desenfoca una vez la miniatura en un lienzo pequeño y el
// navegador lo estira a 1920×1080. Nada de filtros en vivo, que el motor de la tele va justo.
(function (A) {
  'use strict';

  var cfg = A.config;
  // Desenfoque aplicado una sola vez sobre un lienzo de 384×216; después el navegador lo estira.
  var DESENFOQUE = { suave: 3, media: 7, fuerte: 13 };
  var ANCHO = 384, ALTO = 216;
  var actual = null, imagen = null;
  var CACHE_FONDO = 'arthome.fondo.v1';
  function guardarFondo() {
    try { localStorage.setItem(CACHE_FONDO, JSON.stringify({ id: actual, img: A.$('fondo').toDataURL('image/jpeg', 0.75) })); } catch (e) {}
  }

  function dibujar() {
    var lienzo = A.$('fondo');
    if (!lienzo || !imagen) { return; }
    var radio = DESENFOQUE[A.prefs.difuminado] || DESENFOQUE.media;
    lienzo.width = ANCHO; lienzo.height = ALTO;
    try {
      var ctx = lienzo.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.filter = 'blur(' + radio + 'px)';
      // Recorte «cover» a 16:9 por si la obra no lo es; un poco más grande para que el borde
      // desenfocado no deje un marco oscuro.
      var r = Math.max(ANCHO / imagen.width, ALTO / imagen.height) * 1.08, w = imagen.width * r, h = imagen.height * r;
      ctx.drawImage(imagen, (ANCHO - w) / 2, (ALTO - h) / 2, w, h);
      lienzo.classList.add('listo');
      guardarFondo();
    } catch (e) { /* imagen no disponible: queda el fondo liso */ }
  }

  function cartela() {
    var caja = A.$('cartela'), obra = actual && window.OBRAS && window.OBRAS[actual];
    if (!caja) { return; }
    if (!A.prefs.cartela || !obra) { caja.hidden = true; return; }
    A.$('cartela-titulo').textContent = obra.t;
    A.$('cartela-autor').textContent = obra.a + (obra.y ? ', ' + obra.y : '');
    caja.hidden = false;
  }

  function cargar(id) {
    var img = new Image();
    img.crossOrigin = 'anonymous';  // el servicio permite leerla; así el lienzo se puede guardar
    img.onload = function () { imagen = img; dibujar(); };
    img.src = cfg.SERVICE_URL + '/obra.jpg?id=' + encodeURIComponent(id);
  }

  // Listado de obras: el que va dentro de la app, completado con el subido desde el Mac.
  function cargarObras() {
    A.homewatch.obras(function (datos) {
      if (!datos || !datos.obras) { return; }
      var nuevas = {};
      Object.keys(window.OBRAS || {}).forEach(function (id) { nuevas[id] = window.OBRAS[id]; });
      Object.keys(datos.obras).forEach(function (id) {
        var o = datos.obras[id];
        if (o && o.titulo) { nuevas[id] = { t: o.titulo, a: o.autor || '', y: o.anio || '' }; }
      });
      window.OBRAS = nuevas;
      cartela();
    });
  }

  // Arranque rápido: el último fondo ya difuminado y su cartela, mientras llega la obra actual.
  function desdeCache() {
    try {
      var c = JSON.parse(localStorage.getItem(CACHE_FONDO));
      if (!c || !c.img) { return; }
      actual = c.id;
      var img = new Image();
      img.onload = function () {
        var lienzo = A.$('fondo');
        lienzo.width = ANCHO; lienzo.height = ALTO;
        lienzo.getContext('2d').drawImage(img, 0, 0, ANCHO, ALTO);
        lienzo.classList.add('listo');
      };
      img.src = c.img;
      cartela();
    } catch (e) {}
  }

  A.arte = {
    desdeCache: desdeCache,
    cargarObras: cargarObras,
    redibujar: function () { if (imagen) { dibujar(); } else if (actual) { cargar(actual); } cartela(); },
    refrescar: function () {
      A.homewatch.obra(function (datos) {
        // Si la tele no contesta (canal ocupado, recién encendida), se reintenta en un rato.
        if (!datos || !datos.id) { clearTimeout(A.arte.reintento); A.arte.reintento = setTimeout(A.arte.refrescar, 8000); return; }
        if (datos.id !== actual) { actual = datos.id; cargar(actual); }
        cartela();
      });
    },
    poner: function () {
      if (!A.tizen) { return A.toast('Pasaría a Modo Arte'); }
      A.homewatch.arte(function (r) { if (!r) { A.toast('No se pudo pasar a Modo Arte'); } });
    },
    // Pasa a la siguiente obra (sin tocar la rotación del Modo Arte) y refresca fondo y cartela.
    siguiente: function () {
      if (!A.tizen) { return A.toast('Pasaría a la siguiente obra'); }
      A.homewatch.siguiente(function (d) {
        if (d && d.id) { actual = d.id; cargar(actual); cartela(); A.toast('Siguiente obra'); }
        else { A.toast('No se pudo cambiar de obra'); }
      });
    },
    actualId: function () { return actual; },
    // Guarda la cartela editada: actualiza el listado en memoria y lo persiste en el servicio.
    guardarCartela: function (id, label) {
      if (!id) { return; }
      window.OBRAS = window.OBRAS || {};
      window.OBRAS[id] = { t: label.titulo || '', a: label.autor || '', y: label.anio || '' };
      if (id === actual) { cartela(); }
      A.homewatch.guardarCartela(id, label);
    }
  };
})(window.AeroTizen);
