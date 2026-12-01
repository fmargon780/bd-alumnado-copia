/* Los adaptadores de cambios en la carpeta (cambios-entradas.js) de «Revisión» e «Inicio» (instrucción 172, tramo 3): «Revisado, no es error» y «Deshacer» (`webRevisionMarcar`, `webRevisionDeshacer`), la
   oferta de materias (`webOfertaGuardar`) y las respuestas de «Por mirar» (`webPorMirarResponder`). Las reglas son las de siempre (`RevisionReglas`, generadas de los .gs: mismos mensajes).
     revisado   → poner `_revisados` / <curso>|<tipo>|<clave> / { curso, tipo, clave, quien, cuando, nota }      deshacer → quitar esa fila
     oferta     → sustituir `OFERTA` / <0000, 0001…> / { fila: [las ocho columnas] }                             (la tabla entera, solo si todas las filas valen)
     por mirar  → poner `_por_mirar` / <id de la línea> / { id, respuesta, quien, cuando, version }              (una línea ya contestada no se vuelve a escribir) */
(function (raiz) {
  'use strict';
  var RR = raiz.RevisionReglas || (typeof require !== 'undefined' ? require('./revision-reglas.js') : null);
  var K = raiz.CambiosCarpeta || (typeof require !== 'undefined' ? require('./cambios-carpeta.js') : null);
  var T_REV = '_revisados', T_OFERTA = 'OFERTA', T_MIRAR = '_por_mirar';

  function filas(lectura, tabla) { return lectura && lectura.hay && lectura.tablas && lectura.tablas[tabla] ? lectura.tablas[tabla].filas : []; }
  function quitadas(lectura, tabla) { return (lectura && lectura.quitadas && lectura.quitadas[tabla]) || []; }
  function iso(ahora) { return new Date(ahora == null ? Date.now() : ahora).toISOString(); }

  var revision = {
    funciones: { webRevisionMarcar: 1, webRevisionDeshacer: 1, webOfertaGuardar: 1 },
    convertir: function (funcion, args, ctx) {
      var ar = args || [], quien = ctx.miCorreo;
      if (funcion === 'webOfertaGuardar') {
        var reg = RR.guardarOferta(ar[0], ctx.enMarcha, ar[1], ctx.columnas || []);
        if (reg.errores.length) return { doc: null, resultado: { ok: false, errores: reg.errores } };
        var ops = [{ tabla: T_OFERTA, op: 'sustituir', filas: reg.limpias.map(function (f, i) { return { clave: ('0000' + i).slice(-4), valores: { fila: f } }; }) }];
        return { doc: K.nuevo(funcion, quien, ops, ctx.ahora), resultado: { ok: true, guardadas: reg.limpias.length, quien: quien || '' } };
      }
      var curso = ar[0], tipo = ar[1], clave = ar[2], cerrado = !!ctx.abiertos && ctx.abiertos.indexOf(curso) === -1;
      RR.abierto(curso, cerrado);
      var k = curso + '|' + tipo + '|' + clave;
      if (funcion === 'webRevisionDeshacer') return { doc: K.nuevo(funcion, quien, [{ tabla: T_REV, op: 'quitar', clave: k }], ctx.ahora), resultado: { ok: true } };
      var r = { quien: quien, cuando: iso(ctx.ahora), nota: String(ar[3] || '') };
      return { doc: K.nuevo(funcion, quien, [{ tabla: T_REV, op: 'poner', clave: k, valores: { curso: curso, tipo: tipo, clave: clave, quien: r.quien, cuando: r.cuando, nota: r.nota } }], ctx.ahora), resultado: r };
    },
    entradas: function (lectura, info) {
      var lista = [];
      filas(lectura, T_REV).forEach(function (f) {
        var v = f.valores || {};
        if (v.curso !== info.curso) return;
        lista.push({ id: 'a-' + f.clave, funcion: 'webRevisionMarcar', args: [v.curso, v.tipo, v.clave, v.nota || ''], estado: 'hecha', aplicada: '9999', creada: v.cuando || '', resultado: { quien: v.quien || '', cuando: v.cuando || '', nota: v.nota || '' }, error: '' });
      });
      quitadas(lectura, T_REV).forEach(function (k) {
        var i = k.indexOf('|'), j = k.indexOf('|', i + 1);
        if (k.slice(0, i) !== info.curso) return;
        lista.push({ id: 'a-' + k, funcion: 'webRevisionDeshacer', args: [info.curso, k.slice(i + 1, j), k.slice(j + 1)], estado: 'hecha', aplicada: '9999', creada: '', resultado: { ok: true }, error: '' });
      });
      return lista;
    }
  };
  /* La oferta guardada en la carpeta (las filas), o null si nadie la ha guardado por aquí. */
  function oferta(lectura) {
    var f = filas(lectura, T_OFERTA);
    return f.length || (lectura && lectura.hay && lectura.tablas && lectura.tablas[T_OFERTA]) ? f.map(function (x) { return x.valores.fila.slice(); }) : null;
  }

  var porMirar = {
    funciones: { webPorMirarResponder: 1 },
    convertir: function (funcion, args, ctx) {
      var ar = args || [], id = String(ar[0]), resp = ar[1], quien = String(ar[2] || ctx.miCorreo || '');
      RR.porMirar((ctx.lista || []).indexOf(id) !== -1, resp);
      if (respondidas(ctx.lectura)[id]) return { doc: null, resultado: { ok: true } };
      return { doc: K.nuevo(funcion, ctx.miCorreo, [{ tabla: T_MIRAR, op: 'poner', clave: id, valores: { id: id, respuesta: resp, quien: quien, cuando: iso(ctx.ahora), version: ctx.version || '' } }], ctx.ahora), resultado: { ok: true } };
    },
    entradas: function (lectura) {
      return filas(lectura, T_MIRAR).map(function (f) {
        var v = f.valores || {};
        return { id: 'a-' + f.clave, funcion: 'webPorMirarResponder', args: [v.id, v.respuesta, v.quien || ''], estado: 'hecha', aplicada: '9999', creada: v.cuando || '', resultado: { ok: true }, error: '' };
      });
    }
  };
  /* Las líneas de «Por mirar» ya contestadas en la carpeta: { id: respuesta }. */
  function respondidas(lectura) {
    var m = {};
    filas(lectura, T_MIRAR).forEach(function (f) { m[f.clave] = (f.valores || {}).respuesta || ''; });
    return m;
  }

  /* «Datos y configuración»: las fechas del curso y los datos del centro. El resto de la pantalla (quién entra, abrir y cerrar cursos, objetivos) sigue por peticiones. */
  var DR = raiz.DatosReglas || (typeof require !== 'undefined' ? require('./datos-reglas.js') : null);
  function tablaCalendario(curso) { return '_calendario_' + String(curso).replace(/[^A-Za-z0-9]/g, '_'); }
  var datos = {
    funciones: { webCalendarioGuardar: 1, webCentroGuardar: 1 },
    convertir: function (funcion, args, ctx) {
      var ar = args || [], quien = ctx.miCorreo, cuando = iso(ctx.ahora);
      if (funcion === 'webCalendarioGuardar') {
        var curso = ar[0] || ctx.cursoVisto;
        var limpias = DR.calendarioGuardar(curso, (ctx.cursos || []).indexOf(curso) !== -1 || (ctx.cerrados || []).indexOf(curso) !== -1, (ctx.cerrados || []).indexOf(curso) !== -1, ar[1]);
        var ops = [{ tabla: tablaCalendario(curso), op: 'sustituir', filas: limpias.map(function (f) { return { clave: f.clave + '|' + f.n, valores: { clave: f.clave, n: f.n, desde: f.desde, hasta: f.hasta, quien: quien, cuando: cuando } }; }) }];
        return { doc: K.nuevo(funcion, quien, ops, ctx.ahora), resultado: DR.calendarioLeer(curso, limpias) };
      }
      var v = DR.centroGuardar(ar[0], !!ctx.esNuevo, ctx.configActual, ctx.camposFijos);
      var filasC = DR.CLAVES.map(function (k) { return { clave: k, valores: { valor: v[k], quien: quien, cuando: cuando } }; });
      return { doc: K.nuevo(funcion, quien, [{ tabla: T_CENTRO, op: 'sustituir', filas: filasC }], ctx.ahora),
        resultado: { config: Object.assign({}, v), esNuevo: false, delCentroDeDatos: ctx.camposFijos || [], centroDatos: ctx.carpetaCentroDatos || null } };
    },
    entradas: function () { return []; }
  };
  var T_CENTRO = '_centro';
  /* Las fechas de un curso guardadas en la carpeta (como las devuelve el servidor), o null si nadie las ha guardado por aquí. */
  function calendarioDe(lectura, curso) {
    var t = lectura && lectura.hay && lectura.tablas && lectura.tablas[tablaCalendario(curso)];
    if (!t) return null;
    return DR.calendarioLeer(curso, t.filas.map(function (f) { return { clave: f.valores.clave, n: f.valores.n, desde: f.valores.desde, hasta: f.valores.hasta }; }));
  }
  /* Los datos del centro guardados en la carpeta ({ clave: valor }), o null. */
  function centroDe(lectura) {
    var t = lectura && lectura.hay && lectura.tablas && lectura.tablas[T_CENTRO];
    if (!t || !t.filas.length) return null;
    var c = {};
    t.filas.forEach(function (f) { c[f.clave] = String((f.valores || {}).valor == null ? '' : f.valores.valor); });
    return c;
  }

  var api = { revision: revision, porMirar: porMirar, datos: datos, oferta: oferta, respondidas: respondidas, calendarioDe: calendarioDe, centroDe: centroDe };
  raiz.CambiosPaginas = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
