// ArtHome: qué peticiones pueden cambiar algo en el servicio.
// El servicio solo escucha en la propia tele (127.0.0.1), pero cualquier página web abierta en
// ella (el navegador) podía pulsar teclas, pasar a Modo Arte, apagar el vigilante o escribir la
// copia con un simple GET. Ahora las órdenes van por POST con la cabecera X-ArtHome. El
// navegador pide permiso antes de mandar esa cabecera (preflight), y el servicio solo se lo da
// al launcher: las apps empaquetadas de Tizen mandan Origin «null» (o «file://»). Las
// peticiones sin Origin (herramientas en la propia tele) también valen. Leer sigue siendo GET.
'use strict';

var CABECERA = 'x-arthome';
// Rutas que cambian algo siempre. /vigilante y /copia solo cuando llevan qué cambiar
// (restaurar también: gasta la copia subida desde el Mac).
var ORDENES = { '/watch': 1, '/apps': 1, '/leave': 1, '/home': 1, '/arte': 1, '/tecla': 1, '/tele': 1 };

function origenDelLauncher(req) {
  var origen = req.headers.origin;
  return origen === undefined || origen === 'null' || origen === 'file://';
}

// ¿Es una orden? Para rechazar las de antes, que llegaban por GET.
function esOrden(ruta, query) {
  return ORDENES[ruta] === 1 ||
    (ruta === '/vigilante' && query.activo !== undefined) ||
    (ruta === '/copia' && (query.datos !== undefined || query.restaurar !== undefined));
}

// POST con la cabecera y desde el launcher.
function permitida(req) {
  return req.method === 'POST' && req.headers[CABECERA] === '1' && origenDelLauncher(req);
}

// Respuesta al permiso previo del navegador. Sin permiso, el navegador no manda la orden.
function permisoPrevio(req, res) {
  if (!origenDelLauncher(req)) {
    res.writeHead(403, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' });
    res.end('origen');
    return;
  }
  res.writeHead(204, {
    'Access-Control-Allow-Origin': req.headers.origin || '*',
    'Access-Control-Allow-Methods': 'POST',
    'Access-Control-Allow-Headers': 'X-ArtHome, Content-Type',
    'Access-Control-Max-Age': '600',
    'Vary': 'Origin'
  });
  res.end();
}

// El cuerpo de una orden (solo /copia lo usa). Como mucho 64 KB; lo que pase de ahí se
// descarta sin guardarlo.
function leerCuerpo(req, cb) {
  var trozos = [], total = 0, hecho = false;
  req.on('data', function (trozo) {
    if (hecho) { return; }
    total += trozo.length;
    if (total > 65536) { hecho = true; trozos = null; cb(null); return; }
    trozos.push(trozo);
  });
  req.on('end', function () { if (!hecho) { hecho = true; cb(Buffer.concat(trozos).toString('utf8')); } });
  req.on('error', function () { if (!hecho) { hecho = true; cb(null); } });
}

module.exports = { esOrden: esOrden, permitida: permitida, permisoPrevio: permisoPrevio, leerCuerpo: leerCuerpo };
