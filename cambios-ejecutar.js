/* Ejecutar en el navegador la función de verdad de Google y guardar lo que cambió como un cambio en la carpeta (instrucción 172, tramo 3b, paso b).
   Las pantallas de «Quién viene», la admisión, las estadísticas y la mesa no pintan lo guardado, sino un resultado que calcula Google a partir de muchas pestañas; reescribir esas reglas en el navegador sería copiarlas a mano. Aquí no se copia
   ninguna: se monta el programa de Google (cuentas-programa.js, salido de los .gs) sobre un cuaderno de mentira (cuentas-mundo.js) cuyas pestañas son las que Google dejó en `_cuentas-entradas.json` (`hojasEscritura`) con lo ya guardado en `cambios` encima,
   se llama a la función con sus mismos argumentos y su mismo resultado y, mirando qué pestañas cambiaron, se saca el cambio (`poner`, `quitar` o `sustituir`, el formato de cambios-carpeta.js).
     `ejecutar({ entradas, lectura, funcion, args, correo, ahora, preparar, tablas })` → { ok, resultado, error, doc, ops, fuera }
       entradas = lo de CuentasWeb.montar (carpetas, hojas, notas, centro, curso); lectura = lo que da CambiosCarpeta.leer (para poner lo ya guardado encima); `args` sin el correo, que se añade al final como hace el servidor;
       `doc` es el cambio listo para dejar con CambiosCarpeta.dejar (null si la función no cambió nada o falló); `fuera` = pestañas cambiadas que no están en `tablas` (no se guardan: si salen, falta declararlas).
   Cada pestaña es una tabla de filas; la primera es la cabecera. Con `CLAVES` (columnas que forman la clave de una fila) cada fila es una operación suelta y dos personas que tocan filas distintas no se pisan; sin ella, la pestaña entera se sustituye
   y manda la última. La cabecera va con la clave «#cabecera». Las fechas viajan como { "$f": milisegundos }. Nada de lo leído se guarda en el navegador. */
(function (raiz) {
  'use strict';
  var K = raiz.CambiosCarpeta || (typeof require !== 'undefined' ? require('./cambios-carpeta.js') : null);

  /* Las pestañas que estas funciones leen y escriben (las que Google deja en `hojasEscritura`; CuentasEntradas.gs lleva la misma lista y una prueba lo comprueba). */
  var TABLAS = ['_esperados_manual', '_espera_gestion', '_admision_grados', '_sobres', '_provisionales', '_planificacion', '_resolucion', '_objetivos', '_estadisticas'];
  /* Las que se leen y no se escriben (qué curso está en preparación…). Google deja las dos listas juntas en `hojasEscritura` (`PESTANAS`). */
  var LEE = ['_cursos'];
  var PESTANAS = LEE.concat(TABLAS);
  /* De las que tienen una clave natural: las columnas (desde 0) que la forman. Cambiar esto cambia cómo se leen los cambios ya guardados: no se toca sin pasar por un formato nuevo. */
  var CLAVES = { _esperados_manual: [0, 1], _objetivos: [0], _estadisticas: [0] };
  var CABECERA = '#cabecera';
  /* Pestañas que sale de calcular() y no son entrada ni salida de estas funciones. */
  var DERIVADAS = ['ALUMNADO', 'AVISOS', 'NEAE', 'PRIMARIA', 'SECUNDARIA', 'MATRÍCULA', 'HISTORIAL', 'CUADRE PERSONAS', 'CUADRE MATERIAS', 'CUADRE CONTROLES'];

  function celda(x) { return x instanceof Date ? { '$f': x.getTime() } : (x === undefined || x === null ? '' : x); }
  function viva(x) { return x && typeof x === 'object' && Object.keys(x).length === 1 && typeof x['$f'] === 'number' ? new Date(x['$f']) : x; }
  function vacia(f) { return !f.some(function (x) { return x !== ''; }); }
  /* Las filas de una pestaña listas para JSON y para comparar: sin huecos, sin filas en blanco al final. */
  function codificar(filas) {
    var o = (filas || []).map(function (f) { return (f || []).map(celda); });
    while (o.length && vacia(o[o.length - 1])) o.pop();
    o.forEach(function (f) { while (f.length && f[f.length - 1] === '') f.pop(); });
    return o;
  }
  function decodificar(filas) { return filas.map(function (f) { return f.map(viva); }); }
  function igual(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  function pad(n) { return ('0000' + n).slice(-4); }

  /* La clave de una fila de una tabla con `CLAVES`; '' si no sale. */
  function claveDe(tabla, fila) {
    return CLAVES[tabla].map(function (i) { var v = fila[i]; return typeof v === 'object' && v ? JSON.stringify(v) : String(v === undefined ? '' : v); }).join('|');
  }
  /* Las filas (sin cabecera) como lista de { clave, fila }; null si alguna clave sale vacía o repetida (no se puede tratar fila a fila). */
  function conClaves(tabla, filas) {
    var lista = [], vistas = {};
    for (var i = 1; i < filas.length; i++) {
      var k = claveDe(tabla, filas[i]);
      if (!k.replace(/\|/g, '') || vistas[k] || k === CABECERA) return null;
      vistas[k] = true; lista.push({ clave: k, fila: filas[i] });
    }
    return lista;
  }

  /* Lo que cambió en una tabla, como operaciones; [] si no cambió nada. `antes` y `despues` ya codificadas. */
  function diferencia(tabla, antes, despues) {
    if (igual(antes, despues)) return [];
    var a = CLAVES[tabla] ? conClaves(tabla, antes.length ? antes : [[]]) : null, d = CLAVES[tabla] ? conClaves(tabla, despues.length ? despues : [[]]) : null;
    if (a && d) {
      var ops = [], mapaA = {}, mapaD = {};
      a.forEach(function (x) { mapaA[x.clave] = x.fila; });
      d.forEach(function (x) { mapaD[x.clave] = x.fila; });
      if (!igual(antes[0] || [], despues[0] || [])) ops.push({ tabla: tabla, op: 'poner', clave: CABECERA, valores: { fila: despues[0] || [] } });
      a.forEach(function (x) { if (!mapaD[x.clave]) ops.push({ tabla: tabla, op: 'quitar', clave: x.clave }); });
      d.forEach(function (x) { if (!mapaA[x.clave] || !igual(mapaA[x.clave], x.fila)) ops.push({ tabla: tabla, op: 'poner', clave: x.clave, valores: { fila: x.fila } }); });
      return ops;
    }
    var filas = despues.map(function (f, i) { return { clave: i === 0 ? CABECERA : pad(i), valores: { fila: f } }; });
    return [{ tabla: tabla, op: 'sustituir', filas: filas }];
  }

  /* La tabla que sale de poner lo guardado en `cambios` encima de lo que dejó Google. `base` = filas (con fechas vivas); `lectura` = lo que da CambiosCarpeta.leer. Si nadie ha tocado la tabla, devuelve la base. */
  function aplicar(tabla, base, lectura) {
    var T = lectura && lectura.hay && lectura.tablas && lectura.tablas[tabla];
    var quitadas = (lectura && lectura.quitadas && lectura.quitadas[tabla]) || [];
    if (!T && !quitadas.length) return base;
    var cod = codificar(base);
    if (!CLAVES[tabla]) {
      if (!T) return base;
      return decodificar(T.filas.map(function (f) { return f.valores.fila.slice(); }));
    }
    var cab = cod[0] || [], lista = conClaves(tabla, cod.length ? cod : [[]]) || [];
    if (T) T.filas.forEach(function (f) {
      var fila = f.valores.fila.slice();
      if (f.clave === CABECERA) { cab = fila; return; }
      var i = -1;
      lista.forEach(function (x, j) { if (x.clave === f.clave) i = j; });
      if (i === -1) lista.push({ clave: f.clave, fila: fila }); else lista[i] = { clave: f.clave, fila: fila };
    });
    quitadas.forEach(function (k) {
      if (T && T.filas.some(function (f) { return f.clave === k; })) return;   // quitada y vuelta a poner después: ya vale lo último
      lista = lista.filter(function (x) { return x.clave !== k; });
    });
    return decodificar([cab].concat(lista.map(function (x) { return x.fila; })));
  }

  /* Las hojas de Google con lo guardado en `cambios` encima (solo las `tablas`). */
  function sobreponer(hojas, lectura, tablas) {
    var salida = Object.assign({}, hojas || {});
    (tablas || TABLAS).forEach(function (t) {
      var T = lectura && lectura.hay && lectura.tablas && lectura.tablas[t], Q = lectura && lectura.quitadas && lectura.quitadas[t];
      if (T || (Q && Q.length)) salida[t] = aplicar(t, salida[t] || [], lectura);
    });
    return salida;
  }

  function fotoDeLibro(libro) {
    var f = {};
    Object.keys(libro.hojas).forEach(function (n) { f[n] = codificar(libro.hojas[n].filas); });
    return f;
  }

  /* Corre `funcion(...args, correo)` del programa de Google sobre las pestañas (con lo guardado encima) y saca el cambio. Nunca lanza: un fallo de la función sale en `error` con su mensaje y no deja cambio. */
  function ejecutar(o) {
    var W = raiz.CuentasWeb, tablas = o.tablas || TABLAS;
    if (!W || !W.montar) throw new Error('Falta cuentas-web.js.');
    var entradas = Object.assign({}, o.entradas || {}, { hojas: sobreponer((o.entradas || {}).hojas, o.lectura, tablas) });
    var m = W.montar(entradas);
    if (typeof o.preparar === 'function') o.preparar(m.mundo, m.P);
    var antes = fotoDeLibro(m.mundo.libro), resultado, error = '';
    try {
      var f = m.P.leer(o.funcion);
      if (typeof f !== 'function') throw new Error('Esta versión de la aplicación no sabe hacer eso todavía.');
      resultado = f.apply(null, (o.args || []).concat([o.correo || '']));
    } catch (e) { error = String(e && e.message ? e.message : e); if (error === 'No existe: ' + o.funcion) error = 'Esta versión de la aplicación no sabe hacer eso todavía.'; }
    if (error) return { ok: false, resultado: undefined, error: error, doc: null, ops: [], fuera: [] };
    var despues = fotoDeLibro(m.mundo.libro), ops = [], fuera = [];
    Object.keys(Object.assign({}, antes, despues)).sort().forEach(function (t) {
      if (DERIVADAS.indexOf(t) !== -1) return;
      var d = diferencia(t, antes[t] || [], despues[t] || []);
      if (!d.length) return;
      if (tablas.indexOf(t) === -1) { fuera.push(t); return; }
      ops = ops.concat(d);
    });
    return { ok: true, resultado: resultado, error: '', doc: ops.length ? K.nuevo(o.funcion, o.correo || '', ops, o.ahora) : null, ops: ops, fuera: fuera };
  }

  var api = { TABLAS: TABLAS, LEE: LEE, PESTANAS: PESTANAS, CLAVES: CLAVES, CABECERA: CABECERA, codificar: codificar, decodificar: decodificar, diferencia: diferencia, aplicar: aplicar, sobreponer: sobreponer, ejecutar: ejecutar };
  raiz.CambiosEjecutar = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
