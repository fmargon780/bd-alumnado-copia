/* Los PDF en el navegador, tramo 1 (fila 225, docs/225-PDF-1-ESTADO-Y-DRIVE.md): dónde se guardan y cómo se apunta por dónde va la generación. Todavía no se genera ningún PDF aquí: esta pieza deja preparado
   (a) guardar un PDF en la carpeta de Drive de los informes y volver a guardarlo sobre el mismo fichero, y (b) un fichero de estado en la carpeta que se lee al abrir Documentos para seguir por donde iba.
   La carpeta es «GESTIÓN DE ALUMNADO» (respuesta de Francisco, 1-dic-2026): se elige una vez en el navegador y se recuerda (IndexedDB, solo la carpeta: ningún dato de alumnos, con otra clave que las
   demás carpetas). Dentro hay `3. Informes por unidad` (lo que ve el director) y `4. Borradores (no compartir)`, que las crea la aplicación de Google: esta página NUNCA las crea (para no duplicarlas);
   si no están, la carpeta elegida no vale. El estado vive en `4. Borradores (no compartir)/_pdf-estado.json` y solo lleva claves de pieza y su estado: nada de nombres ni de datos de alumnos.
   Si algo falla (sin permiso, sin carpeta), no pasa nada y Documentos sigue como siempre. Nada de lo escrito se guarda en el navegador. */
(function (raiz) {
  'use strict';
  var FORMATO = 1, NOMBRE_ESTADO = '_pdf-estado.json', CLAVE_GUARDADA = 'gestion', MAX_PIEZAS = 3000, MAX_BYTES = 30 * 1024 * 1024;
  /* Cómo se llama cada carpeta hoy y cómo se llamó antes (las mismas que `CARPETAS` de Carpetas.gs). */
  var DESTINOS = { informes: ['3. Informes por unidad', 'Informes por unidad'], borradores: ['4. Borradores (no compartir)', 'Borradores (no compartir)', 'Borradores'] };
  var ESTADOS = { hecha: 1, pendiente: 1, fallo: 1 };
  var CAMPOS_PIEZA = ['estado', 'cuando', 'huella', 'n'];   // fila 226: `huella` y `n` solo en las piezas que hace el navegador
  var CLAVE_PIEZA = /^[^@,\/\\\u0000-\u001f]{1,80}$/;   // sin @, comas ni barras; acentos, eñes y paréntesis valen (nombres de unidad)
  var NOMBRE_PDF = /^[^\/\\:*?"<>|\u0000-\u001f]{1,150}\.pdf$/i;

  function esObjeto(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function esIso(s) { return typeof s === 'string' && s.length >= 10 && s.length <= 30 && !isNaN(Date.parse(s)); }

  /* ¿Puede esta clave de pieza guardarse? Es una etiqueta del documento y la unidad (por ejemplo `informesEso|3º ESO C|definitivo`): sin @, sin cifras largas (un número de alumno) y sin nada raro. */
  function claveBuena(c) { return typeof c === 'string' && CLAVE_PIEZA.test(c) && !/\d{5,}/.test(c); }

  /* ---------- El estado (puro: se prueba sin navegador) ---------- */

  function estadoNuevo(curso, iso) { return { formato: FORMATO, curso: String(curso || ''), actualizado: iso || '', piezas: {} }; }

  /* Dice por qué un estado no vale ('' si vale). 'mas-nuevo' es el de una versión futura: no se toca ni se pisa. */
  function motivoEstado(d) {
    if (!esObjeto(d)) return 'no es un estado';
    if (d.formato !== FORMATO) return typeof d.formato === 'number' && d.formato > FORMATO ? 'mas-nuevo' : 'formato desconocido';
    if (typeof d.curso !== 'string' || d.curso.length > 20) return 'curso raro';
    if (d.actualizado !== '' && !esIso(d.actualizado)) return 'fecha rara';
    if (!esObjeto(d.piezas)) return 'sin piezas';
    var claves = Object.keys(d.piezas);
    if (claves.length > MAX_PIEZAS) return 'demasiadas piezas';
    for (var i = 0; i < claves.length; i++) {
      var p = d.piezas[claves[i]];
      if (!claveBuena(claves[i])) return 'pieza rara';
      if (!esObjeto(p) || !ESTADOS[p.estado] || !esIso(p.cuando)) return 'pieza rara';
      var ks = Object.keys(p);
      for (var j = 0; j < ks.length; j++) if (CAMPOS_PIEZA.indexOf(ks[j]) === -1) return 'pieza rara';
      if (p.huella !== undefined && !(typeof p.huella === 'string' && /^[0-9a-f]{16}$/.test(p.huella))) return 'pieza rara';   // fila 226: la huella de lo que llevaba (un hash, nunca un dato)
      if (p.n !== undefined && !(typeof p.n === 'number' && p.n >= 0 && p.n <= 5000 && Math.floor(p.n) === p.n)) return 'pieza rara';   // y cuántos alumnos
    }
    return '';
  }

  /* Un estado nuevo con esa pieza apuntada (el de antes no se toca). Lanza si la clave o el estado no valen. */
  function marcar(estado, clave, estadoPieza, iso, extra) {
    if (!claveBuena(clave)) throw new Error('Una pieza con un nombre que no puede guardarse.');
    if (!ESTADOS[estadoPieza]) throw new Error('Un estado de pieza que no existe.');
    var nuevo = JSON.parse(JSON.stringify(estado));
    nuevo.piezas[clave] = { estado: estadoPieza, cuando: iso };
    if (extra && extra.huella !== undefined) nuevo.piezas[clave].huella = extra.huella;
    if (extra && extra.n !== undefined) nuevo.piezas[clave].n = extra.n;
    nuevo.actualizado = iso;
    var m = motivoEstado(nuevo);
    if (m) throw new Error('El estado no vale: ' + m + '.');
    return nuevo;
  }

  /* Las piezas que aún no están hechas, ordenadas: por donde hay que seguir. */
  function faltan(estado) {
    var p = (estado && estado.piezas) || {};
    return Object.keys(p).filter(function (k) { return p[k].estado !== 'hecha'; }).sort();
  }
  function resumen(estado) {
    var p = (estado && estado.piezas) || {}, r = { piezas: 0, hechas: 0, pendientes: 0, fallos: 0 };
    Object.keys(p).forEach(function (k) { r.piezas++; if (p[k].estado === 'hecha') r.hechas++; else if (p[k].estado === 'fallo') r.fallos++; else r.pendientes++; });
    return r;
  }

  /* El principio de un fichero PDF: `%PDF-`. */
  function esPdf(u8) { return !!u8 && u8.length > 8 && u8[0] === 0x25 && u8[1] === 0x50 && u8[2] === 0x44 && u8[3] === 0x46 && u8[4] === 0x2d; }
  function aBytes(x) {
    if (x instanceof Uint8Array) return x;
    if (typeof ArrayBuffer !== 'undefined' && x instanceof ArrayBuffer) return new Uint8Array(x);
    return null;
  }

  /* ---------- La carpeta (necesita las funciones del navegador; se prueba con carpetas falsas) ---------- */

  function crear(aj) {
    aj = aj || {};
    var REPETIR = aj.repetir || 3;
    var reloj = aj.reloj || function () { return (typeof performance !== 'undefined' ? performance.now() : 0); };
    var iso = aj.iso || function () { return new Date().toISOString(); };
    var medir = aj.medir || function (ms) { if (raiz.MedidasWeb && raiz.MedidasWeb.pdf) raiz.MedidasWeb.pdf(ms); };
    var RAIZ = null, DIR = null, RECUPERADO = null;

    function bd() {
      return new Promise(function (ok, mal) {
        var q = raiz.indexedDB.open('bd-web-pagina', 1);
        q.onupgradeneeded = function () { q.result.createObjectStore('carpeta'); };
        q.onsuccess = function () { ok(q.result); };
        q.onerror = function () { mal(q.error); };
      });
    }
    /* La carpeta recordada (sin argumento) o guardar una (con argumento). */
    function guardada(valor) {
      return bd().then(function (db) {
        return new Promise(function (ok, mal) {
          var t = db.transaction('carpeta', valor ? 'readwrite' : 'readonly'), s = t.objectStore('carpeta');
          var q = valor ? s.put(valor, CLAVE_GUARDADA) : s.get(CLAVE_GUARDADA);
          q.onsuccess = function () { ok(q.result); };
          q.onerror = function () { mal(q.error); };
        });
      });
    }

    async function sub(dir, nombres) {
      for (var i = 0; i < nombres.length; i++) { try { return await dir.getDirectoryHandle(nombres[i]); } catch (e) { /* se prueba el nombre de antes */ } }
      return null;
    }

    /* ¿Es la carpeta buena? Tiene las dos subcarpetas de siempre. Devuelve '' si sí (y queda como carpeta de trabajo) o por qué no. Nunca crea nada. */
    async function abrir(handle) {
      if (!handle || typeof handle.getDirectoryHandle !== 'function') return 'Eso no es una carpeta.';
      var inf = await sub(handle, DESTINOS.informes), bor = await sub(handle, DESTINOS.borradores);
      if (!inf || !bor) return 'La carpeta tiene que ser «GESTIÓN DE ALUMNADO»: dentro lleva «' + DESTINOS.informes[0] + '» y «' + DESTINOS.borradores[0] + '».';
      RAIZ = handle; DIR = { informes: inf, borradores: bor };
      return '';
    }

    /* Guarda un PDF en `informes` o `borradores`. Si ya hay uno con ese nombre, se escribe sobre el mismo fichero (nunca queda una copia). Comprueba que quedó escrito entero y repite si no.
       Devuelve { nombre, bytes, nuevo, ms }; si no se puede, lanza el motivo. */
    async function guardarPdf(destino, nombre, bytes) {
      if (!DIR) throw new Error('Falta elegir la carpeta GESTIÓN DE ALUMNADO.');
      if (!DIR[destino]) throw new Error('Ese sitio no existe (' + String(destino).slice(0, 20) + ').');
      if (typeof nombre !== 'string' || !NOMBRE_PDF.test(nombre) || nombre.charAt(0) === '.') throw new Error('Un nombre de PDF que no puede guardarse.');
      var b = aBytes(bytes);
      if (!esPdf(b)) throw new Error('Eso no es un PDF.');
      if (b.length > MAX_BYTES) throw new Error('El PDF es demasiado grande.');
      var t0 = reloj(), dir = DIR[destino], nuevo = true, ultimo = null;
      try { await dir.getFileHandle(nombre); nuevo = false; } catch (e) { nuevo = true; }
      for (var i = 0; i < REPETIR; i++) {
        try {
          var w = await (await dir.getFileHandle(nombre, { create: true })).createWritable();
          await w.write(new Blob([b], { type: 'application/pdf' }));
          await w.close();
          var f = await (await dir.getFileHandle(nombre)).getFile();
          if (f.size === b.length) { var ms = Math.max(0, Math.round(reloj() - t0)); medir(ms); return { nombre: nombre, bytes: b.length, nuevo: nuevo, ms: ms }; }
        } catch (e) { ultimo = e; }
      }
      throw new Error('No he podido guardar el PDF en la carpeta' + (ultimo && ultimo.message ? ' (' + ultimo.message + ')' : '') + '.');
    }

    /* El estado de la carpeta: { hay: false } si todavía no hay, { hay: true, estado } o { hay: true, motivo } si no se entiende. Nunca lanza. */
    async function leerEstado() {
      if (!DIR) return { hay: false, motivo: 'sin carpeta' };
      var texto;
      try { texto = await (await (await DIR.borradores.getFileHandle(NOMBRE_ESTADO)).getFile()).text(); } catch (e) { return { hay: false }; }
      var d; try { d = JSON.parse(texto); } catch (e) { return { hay: true, motivo: 'a medias' }; }
      var m = motivoEstado(d);
      return m ? { hay: true, motivo: m } : { hay: true, estado: d };
    }
    /* Apunta el estado (entero, de una vez). No pisa el de una versión más nueva ni guarda uno que no vale. */
    async function guardarEstado(estado) {
      if (!DIR) throw new Error('Falta elegir la carpeta GESTIÓN DE ALUMNADO.');
      var m = motivoEstado(estado);
      if (m) throw new Error('El estado no vale: ' + m + '.');
      var antes = await leerEstado();
      if (antes.motivo === 'mas-nuevo') throw new Error('El estado de la carpeta es de una versión más nueva: no se toca.');
      var w = await (await DIR.borradores.getFileHandle(NOMBRE_ESTADO, { create: true })).createWritable();
      await w.write(new Blob([JSON.stringify(estado)], { type: 'application/json' }));
      await w.close();
      var vuelta = await leerEstado();
      if (!vuelta.estado || JSON.stringify(vuelta.estado) !== JSON.stringify(estado)) throw new Error('No he podido dejar el estado en la carpeta.');
      return estado;
    }

    /* El membrete del centro: la imagen que se llama MEMBRETE (cualquier extensión) en «2. Ficheros del centro» o, si no, en la raíz de «GESTIÓN DE ALUMNADO» (como `blobMembrete_` de Google). Devuelve { bytes, mime } o null. Nunca lanza. */
    async function leerMembrete() {
      if (!RAIZ) return null;
      var sitios = [await sub(RAIZ, ['2. Ficheros del centro', 'Ficheros del centro']), RAIZ];
      for (var i = 0; i < sitios.length; i++) {
        var d = sitios[i]; if (!d || !d.values) continue;
        try {
          for await (var par of d.values()) {
            if (!par || par.kind !== 'file' || String(par.name).replace(/\.[^.]+$/, '').toLowerCase() !== 'membrete') continue;
            var f = await par.getFile(), mime = String(f.type || '');
            if (mime.indexOf('image/') !== 0) continue;
            return { bytes: new Uint8Array(await f.arrayBuffer()), mime: mime };
          }
        } catch (e) { /* se prueba el siguiente sitio */ }
      }
      return null;
    }

    /* Al abrir Documentos: vuelve a la carpeta recordada SIN preguntar nada (sin permiso ya dado, no hace nada) y lee el estado. Nunca lanza ni cambia lo que ve la usuaria. */
    async function restaurar() {
      var r = { abierta: false, estado: null };
      try {
        var h = await (aj.recordada || guardada)();
        if (!h || typeof h.queryPermission !== 'function' || (await h.queryPermission({ mode: 'readwrite' })) !== 'granted') return r;
        if (await abrir(h)) return r;
        var e = await leerEstado();
        r.abierta = true; r.estado = e.estado || null;
      } catch (e) { /* se queda como estaba */ }
      RECUPERADO = r.estado;
      return r;
    }
    /* Elegir la carpeta (hay que llamarla desde un botón). Devuelve '' si quedó elegida o por qué no. */
    async function elegir() {
      if (typeof raiz.showDirectoryPicker !== 'function') return 'Este navegador no deja elegir carpetas.';
      var h;
      try { h = await raiz.showDirectoryPicker({ mode: 'readwrite' }); } catch (e) { return 'No se ha elegido ninguna carpeta.'; }
      var m = await abrir(h);
      if (m) return m;
      try { await guardada(h); } catch (e) { /* sin recordarla: se pedirá cada vez */ }
      return '';
    }

    return { abrir: abrir, guardarPdf: guardarPdf, leerEstado: leerEstado, guardarEstado: guardarEstado, leerMembrete: leerMembrete, restaurar: restaurar, elegir: elegir,
      hayCarpeta: function () { return !!DIR; }, recuperado: function () { return RECUPERADO; } };
  }

  var api = { FORMATO: FORMATO, NOMBRE_ESTADO: NOMBRE_ESTADO, DESTINOS: DESTINOS, crear: crear, estadoNuevo: estadoNuevo, motivoEstado: motivoEstado, marcar: marcar, faltan: faltan, resumen: resumen, claveBuena: claveBuena, esPdf: esPdf };
  if (typeof window !== 'undefined') { var vivo = crear(); Object.keys(vivo).forEach(function (k) { api[k] = vivo[k]; }); }
  raiz.PdfCarpeta = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
