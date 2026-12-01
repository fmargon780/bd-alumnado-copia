/* Las notas de la ficha, guardadas como un cambio en la carpeta (instrucción 172, tramo 2). Sustituye, para las notas, el camino de peticiones (escritura.js): la página aplica ella misma la regla de siempre
   (`NotasReglas`, generada de NotasReglas.gs: mismos mensajes, solo quien la escribió corrige o borra, las del Excel no se tocan) y deja un fichero en la subcarpeta `cambios` (cambios-carpeta.js):
     añadir   → poner  `_notas` / <id de la nota> / { clave, fecha, autor, texto, corregidaFecha, tipo, via, resultado }   (el id de la nota es el del cambio)
     corregir → poner  lo mismo con el texto nuevo y `corregidaFecha`
     borrar   → quitar `_notas` / <id>
   La ficha de los ficheros (que Google rehace cada hora desde su pestaña) no trae lo escrito aquí: `superponer` pone lo de la carpeta encima, por id (las lápidas de `quitadas` quitan también las que
   vienen de los ficheros), así que recargar enseña lo mismo. Mientras se guarda la nota sale marcada «guardando…» (como hasta ahora). Solo se usa si la subcarpeta `cambios` existe: la crea Google en el
   traspaso (tramo 4); sin ella, las notas siguen yendo por peticiones. */
(function (raiz) {
  'use strict';
  var R = raiz.NotasReglas || (typeof require !== 'undefined' ? require('./notas-reglas.js') : null);
  var K = raiz.CambiosCarpeta || (typeof require !== 'undefined' ? require('./cambios-carpeta.js') : null);
  var TABLA = '_notas', FUNCIONES = { webNotaAnadir: 1, webNotaCorregir: 1, webNotaBorrar: 1 };

  function clonar(x) { return JSON.parse(JSON.stringify(x)); }
  function deFila(f) { var v = f.valores || {}; return { id: f.clave, clave: String(v.clave || ''), fecha: String(v.fecha || ''), autor: String(v.autor || ''), texto: String(v.texto || ''),
    corregidaFecha: String(v.corregidaFecha || ''), tipo: String(v.tipo || ''), via: String(v.via || ''), resultado: String(v.resultado || '') }; }
  function aValores(n) { return { clave: n.clave, fecha: n.fecha, autor: n.autor, texto: n.texto, corregidaFecha: n.corregidaFecha || '', tipo: n.tipo || '', via: n.via || '', resultado: n.resultado || '' }; }
  function masNueva(a, b) { return a.fecha < b.fecha ? 1 : (a.fecha > b.fecha ? -1 : 0); }

  /* La ficha `base` con las notas de la carpeta encima (`lectura` = lo que da cambios-carpeta.js) y, si hay, lo que se está guardando (`pendientes`: [{ funcion, id, nota }]). Una copia; sin nada, la misma. */
  function superponer(base, lectura, claveNotas, pendientes) {
    var filas = lectura && lectura.hay && lectura.tablas && lectura.tablas[TABLA] ? lectura.tablas[TABLA].filas : [];
    var quitadas = (lectura && lectura.quitadas && lectura.quitadas[TABLA]) || [];
    if (!filas.length && !quitadas.length && !(pendientes && pendientes.length)) return base;
    var a = clonar(base), notas = (a.notas || []).filter(function (n) { return quitadas.indexOf(n.id) === -1; });
    filas.forEach(function (f) {
      var n = deFila(f);
      if (n.clave !== claveNotas) return;
      var i = notas.findIndex(function (x) { return x.id === n.id; });
      if (i === -1) notas.push(n); else notas[i] = n;
    });
    (pendientes || []).forEach(function (p) {
      if (p.funcion === 'webNotaAnadir') { if (!notas.some(function (x) { return x.id === p.id; })) notas.push(Object.assign({}, p.nota, { pendiente: true })); }
      else if (p.funcion === 'webNotaCorregir') notas = notas.map(function (x) { return x.id === p.id ? Object.assign({}, p.nota, { pendiente: true }) : x; });
      else if (p.funcion === 'webNotaBorrar') notas = notas.filter(function (x) { return x.id !== p.id; });
    });
    a.notas = notas.map(function (n, i) { return { n: n, i: i }; }).sort(function (x, y) { return masNueva(x.n, y.n) || x.i - y.i; }).map(function (x) { return x.n; });
    return a;
  }

  /* De la petición de siempre (función y argumentos) al cambio. `ctx` = { notas (las que se ven ahora), miCorreo, ahora }. Lanza el mismo error que la regla de hoy. Devuelve { doc, nota } (`doc` null si no hay nada que hacer). */
  function convertir(funcion, args, ctx) {
    var ar = args || [], ahora = ctx.ahora == null ? Date.now() : ctx.ahora, iso = new Date(ahora).toISOString(), quien = ctx.miCorreo;
    function buscar(id) { return (ctx.notas || []).filter(function (n) { return n.id === id; })[0] || null; }
    if (funcion === 'webNotaAnadir') {
      var texto = R.nueva(ar[1], '');
      var id = K.idNuevo(ahora);
      var nota = { id: id, clave: String(ar[0]), fecha: iso, autor: quien, texto: texto, corregidaFecha: '', tipo: '', via: '', resultado: '' };
      return { doc: K.nuevo(funcion, quien, [{ tabla: TABLA, op: 'poner', clave: id, valores: aValores(nota) }], ahora, id), nota: nota, pend: { funcion: funcion, id: id, nota: nota } };
    }
    if (funcion === 'webNotaCorregir') {
      var n = buscar(ar[0]), t = R.corregir(n, ar[1], quien);
      var corregida = Object.assign({}, n, { texto: t, corregidaFecha: iso });
      delete corregida.pendiente;
      return { doc: K.nuevo(funcion, quien, [{ tabla: TABLA, op: 'poner', clave: n.id, valores: aValores(corregida) }], ahora), nota: corregida, pend: { funcion: funcion, id: n.id, nota: corregida } };
    }
    if (funcion === 'webNotaBorrar') {
      var b = buscar(ar[0]);
      if (!R.borrar(b, quien)) return { doc: null, nota: null, pend: null };
      return { doc: K.nuevo(funcion, quien, [{ tabla: TABLA, op: 'quitar', clave: b.id }], ahora), nota: b, pend: { funcion: funcion, id: b.id, nota: b } };
    }
    throw new Error('Esta función no se guarda como cambio: ' + funcion + '.');
  }

  /* El control de la ficha para las notas: `op` = { alCambiar, alEstado(texto, esError), alMedir(ms), notas() (las que se ven ahora), miCorreo, ahora() (opcional), convertir(funcion, args, ctx) (opcional: por defecto el de las notas; devuelve { doc, pend }), contexto() (opcional: se suma al `ctx` de convertir) }. `cambios` = lo que da K.crear(C)
     (leer, dejar). Dice «Guardando…» y «Guardado», o «No se ha podido guardar: …» con las mismas palabras que el camino de peticiones. */
  function controlador(cambios, op) {
    var lectura = { hay: false }, pendientes = [], ultimo = '', ultimoError = false;
    function estado() { if (pendientes.length) op.alEstado('Guardando…', false); else op.alEstado(ultimo, ultimoError); }
    async function cargar() { lectura = await cambios.leer(); op.alCambiar(); }
    async function pedir(funcion, args) {
      var t0 = performance.now(), conv, ahora = op.ahora ? op.ahora() : Date.now();
      try { conv = (op.convertir || convertir)(funcion, args, Object.assign({ notas: op.notas(), miCorreo: op.miCorreo, ahora: ahora }, op.contexto ? op.contexto() : {})); }
      catch (err) { ultimo = 'No se ha podido guardar: ' + ((err && err.message) || 'error desconocido') + ' Lo que enseñaba la pantalla vuelve a como estaba.'; ultimoError = true; estado(); op.alCambiar(); return { estado: 'fallida', error: err && err.message }; }
      if (!conv.doc) { ultimo = 'Guardado'; ultimoError = false; estado(); return { estado: 'hecha' }; }
      var p = conv.pend;
      pendientes.push(p); estado(); op.alCambiar();
      try { await cambios.dejar(conv.doc); lectura = await cambios.leer(); }
      catch (err) {
        pendientes.splice(pendientes.indexOf(p), 1);
        ultimo = 'No se ha podido guardar: ' + ((err && err.message) || 'error desconocido') + ' Lo que enseñaba la pantalla vuelve a como estaba.'; ultimoError = true;
        estado(); op.alCambiar(); return { estado: 'fallida', error: err && err.message };
      }
      pendientes.splice(pendientes.indexOf(p), 1);
      ultimo = 'Guardado'; ultimoError = false;
      if (op.alMedir) op.alMedir(performance.now() - t0);
      estado(); op.alCambiar();
      return { estado: 'hecha', nota: conv.nota || null };
    }
    return { cargar: cargar, pedir: pedir, lectura: function () { return lectura; }, pendientes: function () { return pendientes; } };
  }

  var api = { TABLA: TABLA, FUNCIONES: FUNCIONES, superponer: superponer, convertir: convertir, controlador: controlador };
  raiz.CambiosNotas = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
