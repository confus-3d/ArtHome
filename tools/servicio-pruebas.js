// Servicio de pruebas para ver ArtHome en el navegador del Mac con la obra real de la tele.
// Contesta como launcher/service/index.js pero solo lee: no pasa a Modo Arte ni pulsa teclas.
// Uso: ARTHOME_TELE=192.168.31.232 node tools/servicio-pruebas.js   (escucha en el 47790)
'use strict';
var http = require('http');
var url = require('url');
var tele = require('../launcher/service/tele');
var copia = null;  // copia de ajustes en memoria, para probar

function responder(res, codigo, tipo, cuerpo) {
  res.writeHead(codigo, { 'Access-Control-Allow-Origin': '*', 'Content-Type': tipo, 'Cache-Control': 'no-store' });
  res.end(cuerpo);
}
http.createServer(function (req, res) {
  var u = url.parse(req.url, true);
  // Las órdenes llegan por POST con X-ArtHome (ver launcher/service/ordenes.js). Aquí se
  // acepta cualquier origen, porque la vista previa se sirve desde localhost.
  if (req.method === 'OPTIONS') {
    res.writeHead(204, { 'Access-Control-Allow-Origin': req.headers.origin || '*', 'Access-Control-Allow-Methods': 'POST',
      'Access-Control-Allow-Headers': 'X-ArtHome, Content-Type', 'Access-Control-Max-Age': '600' });
    res.end(); return;
  }
  if (req.method === 'POST') {
    if (req.headers['x-arthome'] !== '1') { responder(res, 403, 'text/plain', 'orden'); return; }
    var trozos = [];
    req.on('data', function (t) { trozos.push(t); });
    req.on('end', function () { atender(u, Buffer.concat(trozos).toString('utf8')); });
    return;
  }
  atender(u, null);
  function atender(u, cuerpo) {
  if (u.pathname === '/obra') {
    tele.obraActual(function (e, id) { responder(res, 200, 'application/json', JSON.stringify(e ? { error: e.message } : { id: id })); });
  } else if (u.pathname === '/obra.jpg') {
    tele.imagenObra(String(u.query.id || ''), function (e, img) {
      if (e) { responder(res, 502, 'text/plain', e.message); } else { responder(res, 200, 'image/jpeg', img); }
    });
  } else if (u.pathname === '/obras') {
    responder(res, 200, 'application/json', JSON.stringify({ obras: { MY_F0032: { titulo: 'El tres de mayo (listado subido)', autor: 'Francisco de Goya', anio: '1814' } } }));
  } else if (u.pathname === '/copia') {
    if (cuerpo && u.query.restaurar !== '1') { copia = { guardada: Date.now(), ajustes: JSON.parse(cuerpo) }; responder(res, 200, 'application/json', '{"guardada":true}'); }
    else { responder(res, 200, 'application/json', JSON.stringify(copia || {})); }
  } else if (u.pathname === '/siguiente') {
    responder(res, 200, 'application/json', JSON.stringify({ id: 'MY_F0005', prueba: true }));
  } else if (u.pathname === '/cartela') {
    responder(res, 200, 'application/json', JSON.stringify({ guardada: true, recibido: cuerpo ? JSON.parse(cuerpo) : null }));
  } else {
    responder(res, 200, 'application/json', JSON.stringify({ ok: true, prueba: true, metodo: req.method }));
  }
  }
}).listen(47790, '127.0.0.1', function () { console.log('Servicio de pruebas de ArtHome en http://127.0.0.1:47790'); });
