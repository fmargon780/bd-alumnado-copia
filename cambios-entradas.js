/* Un control de escritura por cambios en la carpeta con la misma forma que el de peticiones (escritura.js `controlador`: `entradas()`, `pedir()`, `cargar()`), para las pantallas que ya pintan sus cambios desde
   una lista de «entradas» (Revisión, Inicio, y las que vengan) (instrucción 172, tramo 3). La pantalla solo cambia de dónde saca el control; lo que pinta con las entradas, igual.
   Cada pantalla trae un adaptador `{ funciones: { nombre: 1 }, convertir(funcion, args, ctx) → { doc, resultado }, entradas(lectura, info) → [entrada] }`:
   - `convertir` aplica la regla de siempre (lanza el mismo error) y da el cambio a dejar en la carpeta (`doc`, o null si no hay nada que escribir) y lo que contestaba el servidor (`resultado`);
   - `entradas` devuelve, de lo que hay en la carpeta, las entradas «hechas» equivalentes (así recargar enseña lo mismo y lo de otra persona se ve al recargar).
   Mientras se guarda, la entrada sale «pendiente». Dice «Guardando…» y «Guardado», o «No se ha podido guardar: …» como el camino de peticiones. Sin la subcarpeta `cambios`, no se usa. */
(function (raiz) {
  'use strict';
  var K = raiz.CambiosCarpeta || (typeof require !== 'undefined' ? require('./cambios-carpeta.js') : null);

  /* `cambios` = lo que da K.crear(C) (leer, dejar). `op` = { alCambiar, alEstado(texto, esError), alMedir(ms), miCorreo, ahora() (opcional), contexto() (lo que pide convertir), info() (lo que pide entradas) }. */
  function crear(cambios, op, adaptadores) {
    var lectura = { hay: false }, propias = [], ultimo = '', ultimoError = false;
    function adaptadorDe(funcion) { return (adaptadores || []).filter(function (a) { return a.funciones[funcion]; })[0] || null; }
    function estado() { if (propias.length) op.alEstado('Guardando…', false); else op.alEstado(ultimo, ultimoError); }
    function fallo(err) { ultimo = 'No se ha podido guardar: ' + ((err && err.message) || 'error desconocido') + ' Lo que enseñaba la pantalla vuelve a como estaba.'; ultimoError = true; estado(); op.alCambiar(); }
    function entradas() {
      var info = op.info ? op.info() : {}, lista = [];
      (adaptadores || []).forEach(function (a) { lista = lista.concat(a.entradas ? a.entradas(lectura, info) : []); });
      return lista.concat(propias);
    }
    async function cargar() { lectura = await cambios.leer(); op.alCambiar(); }
    async function pedir(funcion, args) {
      var t0 = performance.now(), ahora = op.ahora ? op.ahora() : Date.now(), ad = adaptadorDe(funcion), conv;
      var e = { id: 'p-' + K.idNuevo(ahora), funcion: funcion, args: args, creada: new Date(ahora).toISOString(), estado: 'pendiente', resultado: null, aplicada: '', error: '' };
      if (!ad) { e.estado = 'fallida'; e.error = 'Esta función no se guarda como cambio: ' + funcion + '.'; fallo(new Error(e.error)); return e; }
      try { conv = ad.convertir(funcion, args, Object.assign({ miCorreo: op.miCorreo, ahora: ahora, lectura: lectura }, op.contexto ? op.contexto() : {})); }
      catch (err) { e.estado = 'fallida'; e.error = (err && err.message) || 'error desconocido'; fallo(err); return e; }
      if (!conv.doc) { e.estado = 'hecha'; e.resultado = conv.resultado == null ? null : conv.resultado; ultimo = 'Guardado'; ultimoError = false; estado(); return e; }
      propias.push(e); estado(); op.alCambiar();
      try { await cambios.dejar(conv.doc); lectura = await cambios.leer(); }
      catch (err) { propias.splice(propias.indexOf(e), 1); e.estado = 'fallida'; e.error = (err && err.message) || 'error desconocido'; fallo(err); return e; }
      propias.splice(propias.indexOf(e), 1);
      e.estado = 'hecha'; e.resultado = conv.resultado == null ? null : conv.resultado; e.aplicada = conv.doc.creada;
      ultimo = 'Guardado'; ultimoError = false;
      if (op.alMedir) op.alMedir(performance.now() - t0);
      estado(); op.alCambiar();
      return e;
    }
    return { entradas: entradas, pedir: pedir, cargar: cargar, lectura: function () { return lectura; } };
  }

  var api = { crear: crear };
  raiz.CambiosEntradas = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
