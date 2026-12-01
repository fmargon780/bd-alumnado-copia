/* Lo escrito en la web, un fichero por cambio (instrucción 172, tramo 1: el formato y la lectura; tramo 2: `dejar` y `hay`, que usan las notas de la ficha).

   Cada cambio es un fichero nuevo en la subcarpeta `cambios` de la carpeta privada, que no se reescribe nunca:
     `_cambio-<id>.json` = { formato: 1, id, creada, quien, funcion, ops: [ { tabla, op, clave, valores | filas } ] }
   - `id`: el de siempre (AAAAMMDDHHMMSSmmm-xxxxxx): ordena por la hora en que se pulsó y no se repite. Es también el nombre del fichero.
   - `quien`: el correo de quien lo hizo; `funcion`: la función de hoy (EscrituraWeb.gs) que el cambio sustituye (solo para saber de dónde viene).
   - `ops`: lo que el cambio hace, todo o nada, sobre las «tablas» (lo que hoy son pestañas ocultas: `_notas`, `_correcciones`, `_revisados`, `_mesa_marcas`...):
       poner     { tabla, op:'poner',     clave, valores }  la fila de esa clave pasa a valer `valores` (se crea si no estaba)
       quitar    { tabla, op:'quitar',    clave }           la fila de esa clave deja de estar
       sustituir { tabla, op:'sustituir', filas:[{clave, valores}] }  la tabla entera pasa a ser esas filas
   Juntar todos los cambios por orden de `id` da la tabla de cada pestaña; si dos personas tocan la misma clave, manda el último por hora (la mesa de agrupamiento lo necesita así).
   Lo que no se entiende (un `formato` de otra versión, un fichero a medias, un nombre raro) no se aplica ni rompe nada: se cuenta y se dice. Esta página nunca crea la subcarpeta: la crea Google
   (como las demás), y si no está, `leer` dice `hay: false` y la web sigue como hasta ahora. Nada de lo leído se guarda en el navegador. */
(function (raiz) {
  'use strict';
  var FORMATO = 1, SUBCARPETA = 'cambios', PREFIJO = '_cambio-';
  var OPS = { poner: 1, quitar: 1, sustituir: 1 };
  var NOMBRE = /^_cambio-([0-9a-z-]{8,64})\.json$/;

  /* Un número que ordena por la hora: AAAAMMDDHHMMSSmmm-xxxxxx. Con el mismo milisegundo, el sufijo decide siempre igual para todos. */
  function idNuevo(ahora) {
    var t = new Date(ahora == null ? Date.now() : ahora).toISOString().replace(/[-:T.Z]/g, '').slice(0, 17), r = '';
    while (r.length < 6) r += Math.floor(Math.random() * 36).toString(36);
    return t + '-' + r;
  }
  function nombreDe(id) { return PREFIJO + id + '.json'; }
  function idDe(nombre) { var m = NOMBRE.exec(String(nombre)); return m ? m[1] : ''; }

  function esObjeto(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function claveBuena(c) { return typeof c === 'string' && c.length > 0 && c.length <= 300; }
  function tablaBuena(t) { return typeof t === 'string' && /^[A-Za-z0-9_]{1,64}$/.test(t); }

  /* Dice por qué una operación no vale ('' si vale). */
  function motivoOp(o) {
    if (!esObjeto(o) || !tablaBuena(o.tabla)) return 'operación sin tabla';
    if (!OPS[o.op]) return 'operación desconocida (' + String(o.op).slice(0, 20) + ')';
    if (o.op === 'sustituir') {
      if (!Array.isArray(o.filas)) return 'sustituir sin filas';
      for (var i = 0; i < o.filas.length; i++) if (!esObjeto(o.filas[i]) || !claveBuena(o.filas[i].clave) || !esObjeto(o.filas[i].valores)) return 'fila mal escrita';
      return '';
    }
    if (!claveBuena(o.clave)) return 'operación sin clave';
    if (o.op === 'poner' && !esObjeto(o.valores)) return 'poner sin valores';
    return '';
  }

  /* El documento de un cambio nuevo (todavía no escrito). `ops` se comprueba: si alguna no vale, lanza el motivo. `id` solo si quien llama ya lo necesitaba antes (por ejemplo, para que sea también el de una nota nueva). */
  function nuevo(funcion, quien, ops, ahora, id) {
    if (!Array.isArray(ops) || !ops.length) throw new Error('Un cambio sin operaciones.');
    for (var i = 0; i < ops.length; i++) { var m = motivoOp(ops[i]); if (m) throw new Error('Cambio mal hecho: ' + m + '.'); }
    id = id || idNuevo(ahora);
    return { formato: FORMATO, id: id, creada: new Date(ahora == null ? Date.now() : ahora).toISOString(), quien: String(quien || ''), funcion: String(funcion || ''), ops: ops };
  }

  /* ¿Vale este documento leído del fichero `nombre`? Devuelve '' si sí, o el motivo. 'mas-nuevo' es un formato de una versión futura. */
  function motivoDoc(nombre, d) {
    var id = idDe(nombre);
    if (!id) return 'nombre raro';
    if (!esObjeto(d)) return 'no es un cambio';
    if (d.formato !== FORMATO) return typeof d.formato === 'number' && d.formato > FORMATO ? 'mas-nuevo' : 'formato desconocido';
    if (d.id !== id) return 'el número no es el del nombre';
    if (!Array.isArray(d.ops) || !d.ops.length) return 'sin operaciones';
    for (var i = 0; i < d.ops.length; i++) { var m = motivoOp(d.ops[i]); if (m) return m; }
    return '';
  }

  /* Junta los cambios (pares { nombre, doc }) por orden de número. Cada tabla: { filas: [{ clave, valores, id, creada, quien }] } en el orden en que cada clave apareció por primera vez.
     `quitadas`: por tabla, las claves cuya última operación fue quitar (para que quien lee otra fuente también las quite). `ignorados`: cuántos no valían y por qué (`masNuevos` aparte: si hay alguno, la web debería decirlo). Lo mismo con los mismos ficheros da siempre lo mismo. */
  function juntar(pares) {
    var buenos = {}, ignorados = [], masNuevos = 0;
    (pares || []).forEach(function (p) {
      var m = motivoDoc(p.nombre, p.doc);
      if (m === 'mas-nuevo') { masNuevos++; ignorados.push({ nombre: p.nombre, motivo: 'es de una versión más nueva' }); return; }
      if (m) { ignorados.push({ nombre: p.nombre, motivo: m }); return; }
      if (!buenos[p.doc.id]) buenos[p.doc.id] = p.doc;
    });
    var ids = Object.keys(buenos).sort();
    var tablas = {}, orden = {}, lapidas = {};
    function tabla(t) { if (!tablas[t]) { tablas[t] = { filas: [] }; orden[t] = {}; lapidas[t] = {}; } return tablas[t]; }
    function poner(t, clave, valores, d) {
      var T = tabla(t); delete lapidas[t][clave];
      var fila = { clave: clave, valores: JSON.parse(JSON.stringify(valores)), id: d.id, creada: d.creada || '', quien: d.quien || '' };
      if (orden[t][clave] === undefined) { orden[t][clave] = T.filas.length; T.filas.push(fila); } else T.filas[orden[t][clave]] = fila;
    }
    function quitar(t, clave) {
      var T = tabla(t);
      lapidas[t][clave] = true;
      if (orden[t][clave] === undefined) return;
      T.filas.splice(orden[t][clave], 1);
      orden[t] = {};
      T.filas.forEach(function (f, i) { orden[t][f.clave] = i; });
    }
    ids.forEach(function (id) {
      var d = buenos[id];
      d.ops.forEach(function (o) {
        if (o.op === 'poner') poner(o.tabla, o.clave, o.valores, d);
        else if (o.op === 'quitar') quitar(o.tabla, o.clave);
        else { tabla(o.tabla); tablas[o.tabla].filas = []; orden[o.tabla] = {}; lapidas[o.tabla] = {}; o.filas.forEach(function (f) { poner(o.tabla, f.clave, f.valores, d); }); }
      });
    });
    var quitadas = {};
    Object.keys(lapidas).forEach(function (t) { var l = Object.keys(lapidas[t]); if (l.length) quitadas[t] = l; });
    return { tablas: tablas, quitadas: quitadas, cambios: ids.length, ultimo: ids.length ? ids[ids.length - 1] : '', ignorados: ignorados, masNuevos: masNuevos };
  }

  /* La lectura desde la carpeta privada (`C` = CarpetaWeb: subcarpeta, nombresEn, leerJsonEn). Un cambio ya leído no se vuelve a leer (nunca se reescribe); uno que falla al leer (a medias) se reintenta
     la próxima vez. Devuelve { hay, aMedias, ...juntar }. `hay: false` = no existe la subcarpeta `cambios` (o el navegador no sabe abrirla): quien llama sigue como hasta ahora. */
  function crear(C) {
    var DIR = null, vistos = {};
    async function leer() {
      if (!DIR) DIR = await C.subcarpeta(SUBCARPETA);
      if (!DIR) return { hay: false, aMedias: 0, tablas: {}, quitadas: {}, cambios: 0, ultimo: '', ignorados: [], masNuevos: 0 };
      var nombres = [];
      try { nombres = await C.nombresEn(DIR); } catch (e) { nombres = []; }
      var aMedias = 0, trabajos = [];
      nombres.forEach(function (n) {
        if (!idDe(n) || vistos[n] !== undefined) return;
        trabajos.push(C.leerJsonEn(DIR, n).then(function (d) { vistos[n] = d; }, function () { aMedias++; }));
      });
      await Promise.all(trabajos);
      var pares = Object.keys(vistos).map(function (n) { return { nombre: n, doc: vistos[n] }; });
      var r = juntar(pares);
      r.hay = true; r.aMedias = aMedias;
      return r;
    }
    /* ¿Existe la subcarpeta `cambios`? Sin ella nada se escribe aquí. */
    async function hay() { if (!DIR) DIR = await C.subcarpeta(SUBCARPETA); return !!DIR; }
    /* Deja el cambio en la carpeta y comprueba que quedó escrito tal cual; hasta 3 intentos. Devuelve el documento o lanza el error. Un cambio dejado ya cuenta como leído. */
    async function dejar(doc) {
      if (!(await hay())) throw new Error('No está la carpeta de cambios.');
      var nombre = nombreDe(doc.id), texto = JSON.stringify(doc), ultimo = null;
      for (var i = 0; i < 3; i++) {
        try {
          await C.escribirJsonEn(DIR, nombre, doc);
          var vuelta = await C.leerJsonEn(DIR, nombre);
          if (JSON.stringify(vuelta) === texto) { vistos[nombre] = doc; return doc; }
        } catch (e) { ultimo = e; }
      }
      throw new Error('No he podido dejar el cambio en la carpeta' + (ultimo && ultimo.message ? ' (' + ultimo.message + ')' : '') + '.');
    }
    function olvidar() { vistos = {}; DIR = null; }
    return { leer: leer, hay: hay, dejar: dejar, olvidar: olvidar };
  }

  var api = { FORMATO: FORMATO, SUBCARPETA: SUBCARPETA, idNuevo: idNuevo, nombreDe: nombreDe, idDe: idDe, motivoOp: motivoOp, motivoDoc: motivoDoc, nuevo: nuevo, juntar: juntar, crear: crear };
  if (typeof window !== 'undefined' && window.CarpetaWeb) {
    var vivo = crear(window.CarpetaWeb);
    api.leer = vivo.leer; api.hay = vivo.hay; api.dejar = vivo.dejar; api.olvidar = vivo.olvidar;
  }
  raiz.CambiosCarpeta = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
