'use strict';

// Servicio de fondo de ArtHome, versión mínima.
//
// Vetro (con root) lleva el botón Home: lo mapea para abrir ArtHome. Por eso este servicio ya
// NO vigila ni reabre el launcher; se quitó todo el vigilante (sondeo del API, reapertura,
// botón de TV Plus, seguimiento de apps) y con él la guarda de reapertura, porque ya nada
// reabre ArtHome y no puede ponerse encima del Modo Arte. Si algún día Samsung quita el root,
// se recupera una versión con vigilante del historial de git.
//
// Lo único que hace ahora es dar de comer a la interfaz:
//   /obra, /obra.jpg  la obra del Modo Arte y su miniatura (fondo y cartela)
//   /obras            el listado de obras subido desde el Mac
//   /arte             pasar la tele a Modo Arte
//   /tecla            pulsar una tecla del mando (p. ej. abrir los ajustes de la tele)
//   /copia            guardar o restaurar la copia de los ajustes
//
// Las órdenes (lo que cambia algo) van por POST y solo desde el launcher (ver ordenes.js). El
// estado del Modo Arte (artmode.js) se mantiene para no mandar teclas con el Modo Arte
// encendido; su lógica no se toca. Escucha solo en http://127.0.0.1:47790.
var http = require('http');
var createArtMode = require('./artmode');
var tele = require('./tele');
var ordenes = require('./ordenes');

var server = null;
// Solo se guarda el estado del Modo Arte, para la seguridad de /tecla.
var state = { guard: { artMode: 'unknown' } };
var art = createArtMode({ onChange: function (value) { state.guard.artMode = value; } });

function responder(res, codigo, tipo, cuerpo) {
  res.writeHead(codigo, { 'Access-Control-Allow-Origin': '*', 'Content-Type': tipo, 'Cache-Control': 'no-store' });
  res.end(cuerpo);
}
function json(res, objeto) { responder(res, 200, 'application/json', JSON.stringify(objeto)); }

// Atiende una ruta de ArtHome. `cuerpo` es null en las lecturas (GET) y el texto recibido en
// las órdenes (POST). Devuelve true si la ruta es suya.
function arthome(ruta, query, res, cuerpo) {
  if (ruta === '/obra') {
    tele.obraActual(function (error, id) { json(res, error ? { error: error.message } : { id: id }); });
  } else if (ruta === '/obra.jpg') {
    var id = String(query.id || '');
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) { responder(res, 400, 'text/plain', 'id'); return true; }
    tele.imagenObra(id, function (error, imagen) {
      if (error) { responder(res, 502, 'text/plain', error.message); } else { responder(res, 200, 'image/jpeg', imagen); }
    });
  } else if (ruta === '/arte') {
    tele.ponerModoArte(function (e, contestada) { json(res, { ok: true, contestada: contestada }); });
  } else if (ruta === '/tecla') {
    var nombre = String(query.k || '');
    if (!/^KEY_[A-Z0-9_]{1,24}$/.test(nombre)) { responder(res, 400, 'text/plain', 'tecla'); return true; }
    // En Modo Arte el aviso de permiso no se ve y la tele acaba negando el mando.
    if (state.guard.artMode === 'on') { json(res, { error: 'Modo Arte encendido' }); return true; }
    tele.tecla(nombre, function (error) { json(res, error ? { error: error.message } : { ok: true }); });
  } else if (ruta === '/siguiente') {
    tele.siguienteObra(function (error, id) { json(res, error ? { error: error.message } : { id: id }); });
  } else if (ruta === '/cartela') {
    var label = null; try { label = JSON.parse(cuerpo || ''); } catch (e) {}
    if (!label || !label.id) { responder(res, 400, 'text/plain', 'cartela'); return true; }
    json(res, { guardada: tele.guardarCartela(label.id, label) });
  } else if (ruta === '/obras') {
    json(res, tele.obras() || {});
  } else if (ruta === '/copia') {
    // Restaurar gasta la copia subida desde el Mac, así que también es una orden (POST).
    if (query.restaurar === '1') { json(res, tele.copia(cuerpo !== null) || {}); }
    else if (cuerpo !== null) { json(res, { guardada: tele.guardarCopia(cuerpo) }); }
    else { json(res, tele.copia(false) || {}); }
  } else {
    return false;
  }
  return true;
}

module.exports.onStart = function () {
  art.start();
  server = http.createServer(function (req, res) {
    var url = require('url').parse(req.url, true), query = url.query;
    // Las órdenes solo por POST y desde el launcher (ordenes.js).
    if (req.method === 'OPTIONS') { ordenes.permisoPrevio(req, res); return; }
    if (req.method === 'POST') {
      if (!ordenes.permitida(req)) { responder(res, 403, 'text/plain', 'orden'); return; }
      ordenes.leerCuerpo(req, function (cuerpo) {
        if (cuerpo === null) { responder(res, 413, 'text/plain', 'cuerpo'); return; }
        if (!arthome(url.pathname, query, res, cuerpo)) { responder(res, 404, 'text/plain', 'no'); }
      });
      return;
    }
    if (ordenes.esOrden(url.pathname, query)) { responder(res, 405, 'text/plain', 'POST'); return; }
    if (!arthome(url.pathname, query, res, null)) { json(res, { ok: true, art: art.getState() }); }
  });
  server.listen(47790, '127.0.0.1');
};
module.exports.onRequest = function () {};
module.exports.onExit = function () {
  art.stop();
  if (server) { server.close(); server = null; }
};
