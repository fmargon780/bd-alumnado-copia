/* Las correcciones del alumno y las marcas de Jefatura de la ficha, como cambios en la carpeta (instrucción 172, tramo 3, primera pareja; las notas, en cambios-notas.js). La página aplica ella misma las
   reglas de siempre (`FichaReglas`, generadas de EscrituraFichaReglas.gs: mismos mensajes, mismo motivo obligatorio, mismo «el censo manda») y deja un fichero en la subcarpeta `cambios`:
     marca      → poner  `_mesa_marcas` / <clave del alumno en la mesa> / { conflictivo, bilingue, exentoFrances }   (la marca entera tras el cambio)
     corrección → poner  `_correcciones` / <clave>|<dato> / { clave, alumno, curso, dato, valor, motivo, quien, cuando }  y quitar la que se deja sin valor; cuando cambia el motivo, también se ponen las
                  demás correcciones de trayectoria con el motivo nuevo (como hace Correcciones.gs)
   `superponer` pone lo de la carpeta encima de la ficha de los ficheros y lo que se está guardando, reutilizando lo que ya sabe pintar ficha-escribir.js (correcciones y marcas, «pendientes de la próxima
   actualización»). Como las notas, solo se usa si existe la subcarpeta `cambios`. */
(function (raiz) {
  'use strict';
  var RF = raiz.FichaReglas || (typeof require !== 'undefined' ? require('./ficha-reglas.js') : null);
  var K = raiz.CambiosCarpeta || (typeof require !== 'undefined' ? require('./cambios-carpeta.js') : null);
  var CN = raiz.CambiosNotas || (typeof require !== 'undefined' ? require('./cambios-notas.js') : null);
  var T_CORR = '_correcciones', T_MARCAS = '_mesa_marcas';
  var FUNCIONES = { webNotaAnadir: 1, webNotaCorregir: 1, webNotaBorrar: 1, webCorreccionGuardar: 1, mesaGuardarMarca: 1 };

  function clonar(x) { return JSON.parse(JSON.stringify(x)); }
  function filas(lectura, tabla) { return lectura && lectura.hay && lectura.tablas && lectura.tablas[tabla] ? lectura.tablas[tabla].filas : []; }
  function quitadas(lectura, tabla) { return (lectura && lectura.quitadas && lectura.quitadas[tabla]) || []; }

  /* De la petición de siempre al cambio. `ctx` = { miCorreo, ahora, notas, visible (la ficha tal como se ve ahora), info: { clave, claveNotas }, enMarcha }. Lanza el mismo error que la regla de hoy. */
  function convertir(funcion, args, ctx) {
    if (CN.FUNCIONES[funcion]) return CN.convertir(funcion, args, ctx);
    var ar = args || [], ahora = ctx.ahora == null ? Date.now() : ctx.ahora, iso = new Date(ahora).toISOString(), quien = ctx.miCorreo, vis = ctx.visible || {};
    if (funcion === 'mesaGuardarMarca') {
      var marca = RF.marca(ar[1], ar[2], vis.marcas);
      return { doc: K.nuevo(funcion, quien, [{ tabla: T_MARCAS, op: 'poner', clave: String(ar[0]), valores: marca }], ahora), nota: null, pend: { funcion: funcion, args: ar } };
    }
    if (funcion === 'webCorreccionGuardar') {
      var curso = ar[0] || ctx.enMarcha, claveNotas = ar[1], nombre = ar[2], cursoAlumno = ar[3], motivo = String(ar[5] || '').trim();
      var limpios = RF.validar(curso, ctx.enMarcha, claveNotas, nombre, ar[4], RF.esBachillerato(cursoAlumno), !!(vis.neae && vis.neae.censo));
      var de = vis.correcciones || {}, plan = RF.plan(limpios, motivo, de), ops = [];
      function fila(dato, valor, mot) { return { tabla: T_CORR, op: 'poner', clave: claveNotas + '|' + dato, valores: { clave: claveNotas, alumno: nombre, curso: cursoAlumno, dato: dato, valor: valor, motivo: mot, quien: quien, cuando: iso } }; }
      plan.escribir.forEach(function (e) { ops.push(fila(e.dato, e.valor, e.motivo)); });
      plan.motivoA.forEach(function (d) { ops.push(fila(d, de[d].valor, motivo)); });
      plan.borrar.forEach(function (d) { ops.push({ tabla: T_CORR, op: 'quitar', clave: claveNotas + '|' + d }); });
      if (!ops.length) return { doc: null, nota: null, pend: null };
      return { doc: K.nuevo(funcion, quien, ops, ahora), nota: null, pend: { funcion: funcion, args: ar } };
    }
    throw new Error('Esta función no se guarda como cambio: ' + funcion + '.');
  }

  /* La ficha `base` con lo de la carpeta y lo que se está guardando encima (`pendientes`: [{ funcion, args }] de estas funciones). `info` = { clave, claveNotas, miCorreo }; `F` = FichaEscribir. Una copia; sin nada, la misma. */
  function superponer(base, lectura, info, pendientes, F) {
    var rc = filas(lectura, T_CORR).filter(function (f) { return (f.valores || {}).clave === info.claveNotas; }), qc = quitadas(lectura, T_CORR).filter(function (k) { return k.indexOf(info.claveNotas + '|') === 0; });
    var rm = filas(lectura, T_MARCAS).filter(function (f) { return f.clave === info.clave; });
    var pend = (pendientes || []).filter(function (p) { return p.funcion === 'webCorreccionGuardar' || p.funcion === 'mesaGuardarMarca'; });
    if (!rc.length && !qc.length && !rm.length && !pend.length) return base;
    var entradas = [];
    if (rc.length || qc.length) {
      var mapa = Object.assign({}, base.correcciones || {}), cambios = {};
      qc.forEach(function (k) { delete mapa[k.slice(info.claveNotas.length + 1)]; });
      rc.forEach(function (f) { var v = f.valores; mapa[v.dato] = { valor: v.valor, motivo: v.motivo || '', quien: v.quien || '', cuando: v.cuando || '' }; });
      ['pil', 'neae', 'medidas'].forEach(function (d) { if (mapa[d]) cambios[d] = mapa[d].valor; });
      entradas.push({ id: 'a-c', funcion: 'webCorreccionGuardar', args: [info.curso || '', info.claveNotas, '', '', cambios, ''], estado: 'hecha', aplicada: '9999', creada: '',
        resultado: { correcciones: mapa, motivoCorreccion: RF.motivo(mapa) } });
    }
    rm.forEach(function (f) {
      ['conflictivo', 'bilingue', 'exentoFrances'].forEach(function (c, i) { entradas.push({ id: 'a-m' + i, funcion: 'mesaGuardarMarca', args: [info.clave, c, !!(f.valores || {})[c]], estado: 'hecha', aplicada: '9999', creada: '', resultado: null }); });
    });
    pend.forEach(function (p, i) { entradas.push({ id: 'p-' + i, funcion: p.funcion, args: p.args, estado: 'pendiente', creada: new Date().toISOString(), resultado: null }); });
    return F.superponer(base, entradas, { clave: info.clave, claveNotas: info.claveNotas, miCorreo: info.miCorreo, hora: '' });
  }

  var api = { FUNCIONES: FUNCIONES, convertir: convertir, superponer: superponer };
  raiz.CambiosFicha = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
