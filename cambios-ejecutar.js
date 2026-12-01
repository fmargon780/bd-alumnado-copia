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

  /* Las pestañas que estas funciones ESCRIBEN (y leen). Google las deja en `hojasEscritura` (CuentasEntradas.gs lleva las mismas listas y una prueba lo comprueba). `_mesa_preferencias` la toca la planificación de sobres (`mesaGuardarFaltaSobre_`);
     la mesa (instrucción 172, tramo 3c) escribe `_mesa_bloques` (clave = curso, también los grupos) y `_mesa_modelos` (clave = Id del modelo: la fila entera, con su JSON y su versión). Las marcas (`_mesa_marcas`) van por la ficha. */
  var TABLAS = ['_esperados_manual', '_espera_gestion', '_resolucion', '_objetivos', '_estadisticas', '_mesa_preferencias', '_mesa_bloques', '_mesa_modelos', '_mesa_marcas', 'PLAN B PLANTILLA', '_tutores', '_transito_config', '_transito', '_notas'];
  /* Las que solo se LEEN (qué curso está en preparación, y lo que Google lee de los ficheros: solicitudes de admisión, sobres, provisionales, planificación). Nunca salen como cambio: si una función las cambia, sale en `fuera`. */
  var LEE = ['_cursos', '_admision_grados', '_sobres', '_provisionales', '_planificacion', '_tutores_transito'];
  /* `_notas`, `_mesa_marcas` y `_transito` ya vienen en `hojas` (las leen también las cuentas): no se repiten en `hojasEscritura`. */
  var YA_EN_HOJAS = ['_notas', '_mesa_marcas', '_transito'];
  var PESTANAS = LEE.concat(TABLAS.filter(function (t) { return YA_EN_HOJAS.indexOf(t) === -1; }));
  /* De las que tienen una clave natural: las columnas (desde 0) que la forman. Cambiar esto cambia cómo se leen los cambios ya guardados: no se toca sin pasar por un formato nuevo. */
  var CLAVES = { _esperados_manual: [0, 1], _espera_gestion: [0], _objetivos: [0], _estadisticas: [0], _mesa_preferencias: [0], _mesa_bloques: [0], _mesa_modelos: [0], _tutores: [0], _transito: [0] };
  var CABECERA = '#cabecera';
  /* Un nombre de tabla de un cambio no admite espacios: la pestaña «PLAN B PLANTILLA» (el texto de las hojas) viaja como `_plantilla`. */
  var ALIAS = { 'PLAN B PLANTILLA': '_plantilla' };
  function enCambio(t) { return ALIAS[t] || t; }
  /* `_notas` ya se guarda por cambios desde la ficha (cambios-notas.js) con campos con nombre, no con la fila entera: aquí se escribe igual para que las dos vías se lean entre sí. La clave es el Id de la nota; las fechas, en texto ISO. */
  var CAB_NOTAS = ['Id', 'Clave', 'Fecha', 'Autor', 'Texto', 'CorregidaFecha', 'Tipo', 'Via', 'Resultado'];
  var CAMPOS_NOTAS = ['clave', 'fecha', 'autor', 'texto', 'corregidaFecha', 'tipo', 'via', 'resultado'];
  function texto(x) { return x && typeof x === 'object' && typeof x['$f'] === 'number' ? new Date(x['$f']).toISOString() : String(x === undefined || x === null ? '' : x); }
  /* `_mesa_marcas` ya se guarda por cambios desde la ficha (cambios-ficha.js): clave = la del alumno, valores { conflictivo, bilingue, exentoFrances } (la marca entera). Igual aquí, para que la mesa y la ficha se lean entre sí; `Actualizado` no se guarda. */
  var CAB_MARCAS = ['Clave', 'Conflictivo', 'Pide bilingüe', 'Exento de francés', 'Actualizado'];
  var FORMAS = { _mesa_marcas: {
    cabecera: CAB_MARCAS,
    aValores: function (f) { return { conflictivo: !!f[1], bilingue: !!f[2], exentoFrances: !!f[3] }; },
    aFila: function (id, v) { return [id, !!v.conflictivo, !!v.bilingue, !!v.exentoFrances, '']; }
  }, _notas: {
    cabecera: CAB_NOTAS,
    aValores: function (f) { var v = {}; CAMPOS_NOTAS.forEach(function (c, i) { v[c] = texto(f[i + 1]); }); return v; },
    aFila: function (id, v) { return [id].concat(CAMPOS_NOTAS.map(function (c) { return v[c] === undefined ? '' : v[c]; })); }
  } };
  /* Pestañas que sale de calcular() y no son entrada ni salida de estas funciones. */
  /* `_documentos` son las huellas de «ha cambiado» de los documentos: Google las rehace al leer los cambios, no se guardan. */
  var DERIVADAS = ['_documentos', 'ALUMNADO', 'AVISOS', 'NEAE', 'PRIMARIA', 'SECUNDARIA', 'MATRÍCULA', 'HISTORIAL', 'CUADRE PERSONAS', 'CUADRE MATERIAS', 'CUADRE CONTROLES'];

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
    if (FORMAS[tabla]) {
      var F = FORMAS[tabla], mapaA = {}, mapaD = {}, ordenD = [], opsF = [];
      antes.slice(1).forEach(function (f) { if (f[0] !== '') mapaA[String(f[0])] = f; });
      despues.slice(1).forEach(function (f) { if (f[0] !== '') { mapaD[String(f[0])] = f; ordenD.push(String(f[0])); } });
      Object.keys(mapaA).forEach(function (k) { if (!mapaD[k]) opsF.push({ tabla: tabla, op: 'quitar', clave: k }); });
      ordenD.forEach(function (k) { if (!mapaA[k] || !igual(F.aValores(mapaA[k]), F.aValores(mapaD[k]))) opsF.push({ tabla: tabla, op: 'poner', clave: k, valores: F.aValores(mapaD[k]) }); });
      return opsF;
    }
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
    var T = lectura && lectura.hay && lectura.tablas && lectura.tablas[enCambio(tabla)];
    var quitadas = (lectura && lectura.quitadas && lectura.quitadas[enCambio(tabla)]) || [];
    if (!T && !quitadas.length) return base;
    var cod = codificar(base);
    if (FORMAS[tabla]) {
      var F = FORMAS[tabla], lis = cod.slice(1).filter(function (f) { return f[0] !== ''; });
      if (T) T.filas.forEach(function (f) {
        var fila = F.aFila(f.clave, f.valores || {}), i = -1;
        lis.forEach(function (x, j) { if (String(x[0]) === f.clave) i = j; });
        if (i === -1) lis.push(fila); else lis[i] = fila;
      });
      quitadas.forEach(function (k) { if (!(T && T.filas.some(function (f) { return f.clave === k; }))) lis = lis.filter(function (x) { return String(x[0]) !== k; }); });
      return decodificar([cod[0] || F.cabecera].concat(lis));
    }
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
      var T = lectura && lectura.hay && lectura.tablas && lectura.tablas[enCambio(t)], Q = lectura && lectura.quitadas && lectura.quitadas[enCambio(t)];
      if (T || (Q && Q.length)) salida[t] = aplicar(t, salida[t] || [], lectura);
    });
    return salida;
  }

  function fotoDeLibro(libro) {
    var f = {};
    Object.keys(libro.hojas).forEach(function (n) { f[n] = codificar(libro.hojas[n].filas); });
    return f;
  }

  /* Monta el programa de Google con las pestañas (y lo guardado encima) y, si se pide, la tabla del alumnado. Devuelve { m } o { error }. */
  function armar(o) {
    var W = raiz.CuentasWeb, tablas = o.tablas || TABLAS;
    if (!W || !W.montar) throw new Error('Falta cuentas-web.js.');
    var entradas = Object.assign({}, o.entradas || {}, { hojas: sobreponer((o.entradas || {}).hojas, o.lectura, tablas) });
    var m = W.montar(entradas);
    if (typeof o.preparar === 'function') o.preparar(m.mundo, m.P);
    /* Algunas funciones leen la tabla del alumnado (ALUMNADO…): con `conTabla` se hace antes, con las mismas dos vueltas que la puesta al día (`calcular`). Lo que sale de ahí no es un cambio: la foto de «antes» se toma después. */
    if (o.conTabla) {
      var hecha = false;
      try { m.P.leer('cargarHistorico')(); hecha = m.P.leer('construirAlumnado')() && m.P.leer('construirAlumnado')(); } catch (e) { hecha = false; }
      if (!hecha) return { error: 'No se ha podido hacer la tabla del alumnado con los ficheros de Séneca.' };
    }
    return { m: m };
  }

  /* Varias lecturas con UN solo montaje del programa (la mesa lee un nivel entero con varios modelos): `hacer(leer)` recibe `leer(nombre)`, que da la función del programa de Google por su nombre, y devuelve lo que quiera. Nunca deja un
     cambio. Lanza el error de lo que falle, con su mensaje. */
  function calcular(o, hacer) {
    var a = armar(o);
    if (a.error) throw new Error(a.error);
    return hacer(function (nombre) { return a.m.P.leer(nombre); });
  }

  /* Corre `funcion(...args, correo)` del programa de Google sobre las pestañas (con lo guardado encima) y saca el cambio. Nunca lanza: un fallo de la función sale en `error` con su mensaje y no deja cambio. */
  function ejecutar(o) {
    var tablas = o.tablas || TABLAS;
    var a = armar(o);
    if (a.error) return { ok: false, resultado: undefined, error: a.error, doc: null, ops: [], fuera: [] };
    var m = a.m;
    var antes = fotoDeLibro(m.mundo.libro), resultado, error = '';
    try {
      var f = m.P.leer(o.funcion);
      if (typeof f !== 'function') throw new Error('Esta versión de la aplicación no sabe hacer eso todavía.');
      resultado = f.apply(null, (o.args || []).concat([o.correo || '']));
    } catch (e) { error = String(e && e.message ? e.message : e); if (error === 'No existe: ' + o.funcion) error = 'Esta versión de la aplicación no sabe hacer eso todavía.'; }
    if (error) return { ok: false, resultado: undefined, error: error, doc: null, ops: [], fuera: [] };
    if (o.soloLeer) return { ok: true, resultado: resultado, error: '', doc: null, ops: [], fuera: [] };   // leer no deja cambio, pase lo que pase en la memoria
    var despues = fotoDeLibro(m.mundo.libro), ops = [], fuera = [];
    Object.keys(Object.assign({}, antes, despues)).sort().forEach(function (t) {
      if (DERIVADAS.indexOf(t) !== -1) return;
      var d = diferencia(t, antes[t] || [], despues[t] || []);
      if (!d.length) return;
      if (tablas.indexOf(t) === -1) { fuera.push(t); return; }
      ops = ops.concat(d.map(function (o) { return Object.assign({}, o, { tabla: enCambio(o.tabla) }); }));
    });
    return { ok: true, resultado: resultado, error: '', doc: ops.length ? K.nuevo(o.funcion, o.correo || '', ops, o.ahora) : null, ops: ops, fuera: fuera };
  }

  /* Leer con el programa de Google lo que una pantalla pide (por ejemplo `webQuienViene`), con lo guardado en `cambios` encima y sin dejar nada. Mismos parámetros que `ejecutar`. */
  function leer(o) { return ejecutar(Object.assign({}, o, { soloLeer: true })); }

  /* El adaptador para cambios-entradas.js de cualquier función de `funciones` ({ nombre: 1 }): `convertir` ejecuta la función real y da el cambio y lo que ella contestó; lanza el mismo error que la función. `contexto()` da lo que pide
     `ejecutar` (entradas, conTabla…). La pantalla no pinta entradas sueltas: vuelve a leer con `leer` después de guardar. */
  function adaptador(funciones, contexto) {
    return {
      funciones: funciones,
      convertir: function (funcion, args, ctx) {
        var r = ejecutar(Object.assign({ lectura: ctx.lectura, funcion: funcion, args: args, correo: ctx.miCorreo, ahora: ctx.ahora }, contexto ? contexto() : {}));
        if (!r.ok) throw new Error(r.error);
        if (r.fuera.length) throw new Error('Esta operación toca pestañas que la web nueva todavía no sabe guardar (' + r.fuera.join(', ') + ').');
        return { doc: r.doc, resultado: r.resultado };
      },
      entradas: function () { return []; }
    };
  }

  var api = { leer: leer, calcular: calcular, adaptador: adaptador, TABLAS: TABLAS, LEE: LEE, PESTANAS: PESTANAS, CLAVES: CLAVES, CABECERA: CABECERA, codificar: codificar, decodificar: decodificar, diferencia: diferencia, aplicar: aplicar, sobreponer: sobreponer, ejecutar: ejecutar };
  raiz.CambiosEjecutar = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
