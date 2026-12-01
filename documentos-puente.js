/* El puente de «Documentos» de la web nueva (instrucción 140, parte 1). La pantalla es la de la app de hoy, cargada tal cual (documentos-*.js, generados por construir-documentos.mjs); esta pieza pone las pocas cosas de la app
   de hoy que esa pantalla da por hechas, sin llamar a Apps Script: dónde está el curso, cómo se pide el estado de los documentos y el de la cola de generación (aquí, ficheros de la carpeta privada que deja la aplicación:
   `_documentos-indice.json` y `_documentos-<curso>.json`, DocumentosWeb.gs), qué hacen los botones que están dentro del HTML (esta página no admite código dentro del HTML: se atienden desde aquí) y qué pasa con los que escriben.
   Si la aplicación ha preparado las subcarpetas de peticiones (`activarEscritura`), «Generar lo que falta» (los PDF se hacen en este ordenador: documentos-informes.js), guardar un tutor, «Enviar a los tutores», el texto de las hojas y «Revisado, no es error» de los avisos de
   los informes se escriben aquí: `llamar` deja una petición (escritura.js), espera a que la aplicación la aplique, vuelve a leer los ficheros (que la aplicación ha rehecho antes de contestar) y contesta con lo que
   contestó la función de hoy; la pantalla de hoy sigue como siempre. Los PDF los hace la aplicación en este ordenador. Se carga ANTES que la pantalla. */
(function () {
  'use strict';
  var C = window.CarpetaWeb;
  var INDICE = '_documentos-indice.json';
  var PDF = null;   // fila 226: web/documentos-informes.js, los informes de la ESO que se hacen en este ordenador (no pasan por Google)
  var IND = null, CONTROL = null, CAMBIOS = null;   // CAMBIOS (instrucción 172, tramo 3d): { control, funciones, tutores(curso), plantilla(curso) } cuando el texto de las hojas y los tutores se guardan como cambios en la carpeta
  /* Lo que se puede escribir desde aquí (nombre de la función de hoy -> cuántos argumentos lleva; el servidor lo vuelve a comprobar). */
  var ESCRIBE = { webDocumentosGenerarLoQueFalta: 2, webDocumentosVolverAGenerar: 2, webDocumentosTutorGuardar: 5, webDocumentosEnviarPreguntar: 1, webDocumentosEnviar: 2, webPlantillaGuardar: 2, webRevisionMarcar: 4, webRevisionDeshacer: 3 };
  /* Las funciones de la pantalla que guardan algo por `llamar` (con la escritura activada están vivas) y las que solo mueven la pantalla. */
  var UI_ESCRIBE = { guardarTextoHojas_: 1, documentosGuardarTutor: 1, documentosVolverAGenerar: 1, avisoInformeMarcar_: 1, avisoInformeDeshacer_: 1 };
  var LEER = { abrirTextoHojas_: 1, cerrarTextoHojas_: 1, cambiaTextoHojas_: 1, irAPaso_: 1 };
  var CAMPOS = '[id^="docNombre_"], [id^="docCorreo_"], [id^="docTrato_"]';   // los campos que se pueden guardar

  window.CURSO_VISTO = '';
  window.PESTANA_ACTUAL = 'documentos';
  window.MEMORIA_ = {};
  window.MI_CORREO = '';
  window.PASO_DOCUMENTOS_WEB = 'documentos';
  window.TAREA_ACTUAL = { clave: 'inicio' };
  window.pasoActual_ = function () { return { clave: window.PASO_DOCUMENTOS_WEB }; };
  window.escapaHtml = function (t) { return String(t === null || t === undefined ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
  window.escapaAtributo_ = function (t) { return String(t === null || t === undefined ? '' : t).replace(/\\/g, '\\\\').replace(/'/g, "\\'"); };
  window.mensajeDeError = function (e) { return (e && e.message) ? e.message : String(e); };
  window.fraseDatos_ = function (t, minuscula) { var f = 'Se rellenará solo cuando lleguen los datos.'; return minuscula ? f.charAt(0).toLowerCase() + f.slice(1) : f; };   // no hay botón «Actualizar los datos»: los datos llegan solos (instrucción 171)
  window.datoHoy_ = function (fn, curso) { return window.MEMORIA_[fn + JSON.stringify([curso])]; };
  window.olvidarLecturas_ = function (prefijos) {
    if (prefijos === '*' || prefijos === undefined) { window.MEMORIA_ = {}; return; }
    Object.keys(window.MEMORIA_).forEach(function (k) { if (prefijos.some(function (p) { return k.indexOf(p) === 0; })) delete window.MEMORIA_[k]; });
  };
  window.pintarCabeceraTarea_ = function () {};   // la sustituye documentos.js

  /* Esta página no admite estilos dentro del HTML (`style="…"`): la pantalla de hoy los trae en el HTML que pinta, así que antes de ponerlo se guardan en `data-estilo` y `preparar` los aplica por el estilo del propio elemento. */
  var INNER = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
  Object.defineProperty(Element.prototype, 'innerHTML', {
    configurable: true, enumerable: INNER.enumerable, get: INNER.get,
    set: function (h) { INNER.set.call(this, typeof h === 'string' ? h.replace(/(\s)style=(["'])/g, '$1data-estilo=$2').replace(/(\s)on(click|change|input|keydown|toggle)=/g, '$1data-pre-on$2=') : h); }
  });

  window.avisar = function (texto, clase) {
    var m = document.getElementById('mensajes');
    if (!m) return;
    m.textContent = '';
    var d = document.createElement('div');
    d.className = clase || 'aviso';
    d.textContent = texto;
    m.appendChild(d);
  };
  window.limpiarAviso = function () { var m = document.getElementById('mensajes'); if (m) m.textContent = ''; };

  /* Lo que escribe y no está activado se cambia en la app de hoy: se dice y se da el enlace. */
  function soloEnLaApp() {
    var m = document.getElementById('mensajes');
    if (!m) return;
    m.textContent = '';
    var d = document.createElement('div');
    d.className = 'aviso';
    d.appendChild(document.createTextNode('Esto se cambia en la app de hoy. '));
    if (IND && IND.urlApp) {
      var a = document.createElement('a');
      a.href = IND.urlApp; a.target = '_blank'; a.rel = 'noopener'; a.className = 'cambiar-app';
      a.textContent = 'Cambiar en la app de hoy';
      d.appendChild(a);
    }
    m.appendChild(d);
  }

  function noPreparado(que) { return new Error('Todavía no está preparado ' + que + ': la aplicación lo deja hecho en su vuelta de cada hora.'); }
  var clon = function (x) { return JSON.parse(JSON.stringify(x === undefined ? null : x)); };

  /* La generación tal como está ahora: la de los PDF que se hacen en este ordenador (documentos-informes.js). Ya no hay cola de Google (fila 231): sin tanda en marcha, no hay nada en curso, y nunca se queda «parada». */
  function generacionAhora() {
    var gb = PDF && PDF.generacion();
    if (gb) return gb;
    return { enCurso: false, parada: false, ahora: Date.now(), sinAvanzarMs: 0 };
  }

  /* Vuelve a leer el índice (la cola de generación y qué ficheros hay). */
  async function leerIndice() {
    try { IND = await C.leerJson(INDICE); } catch (e) { throw noPreparado('«Documentos»'); }
    return IND;
  }

  /* El estado de un curso, como lo da `webDocumentosEstado` de hoy: el fichero del curso más la cola de generación del índice. */
  async function estadoDe(curso) {
    await leerIndice();
    var f = puente.ficheroDe(curso);
    if (!f) throw noPreparado('el curso ' + curso);
    var x;
    try { x = await C.leerJson(f.fichero); } catch (e) { throw noPreparado('el curso ' + curso); }
    if (!x.estado) throw noPreparado('los documentos del curso ' + curso);
    var e = clon(x.estado);
    e.generacion = generacionAhora();
    window.MEMORIA_['webDocumentosEstado' + JSON.stringify([curso])] = e;
    puente.ultimaHora = x.hora || '';
    puente.plantilla = x.plantilla || null;
    if (CAMBIOS) {   // lo guardado como cambio (tutores y texto de las hojas) manda sobre lo que dejó la aplicación en el fichero
      try {
        var tut = CAMBIOS.tutores(curso);
        if (tut) {
          var porUnidad = {};
          (e.tutores || []).forEach(function (t) { porUnidad[t.unidad] = t; });
          e.tutores = tut.map(function (t) { var o = porUnidad[t.unidad] || { enviadoEl: null, pendienteDeReenvio: false, informesAlDia: true }; return Object.assign({}, o, { unidad: t.unidad, nombre: t.nombre, correo: t.correo, trato: t.trato || '' }); });
          window.MEMORIA_['webDocumentosEstado' + JSON.stringify([curso])] = e;
        }
        var pl = CAMBIOS.plantilla(curso);
        if (pl) puente.plantilla = pl;
      } catch (err) { /* se queda lo del fichero */ }
    }
    if (PDF) PDF.aplicar(e, curso);   // fila 226: los informes de la ESO, según lo que se ha hecho en este ordenador
    return e;
  }

  /* Fila 226: «Generar lo que falta» y «Volver a generar» de los informes de la ESO los hace esta página, sin Google; lo demás del paso sigue por Google. Devuelve una promesa, o null si no es cosa de esta página. */
  function pdfEnNavegador(fn, args) {
    var curso = String(args[0] || window.CURSO_VISTO);
    if (!PDF) return null;
    /* Fila 231: Google ya no hace ningún PDF de Documentos. Sin los datos de Séneca de este ordenador (carpeta CENTRO DE DATOS) no hay con qué hacerlos: se dice qué falta, sin pedirle nada a Google. */
    if (!PDF.maneja(curso)) {
      var esPaso = fn === 'webDocumentosGenerarLoQueFalta' && ['documentos', 'informes', 'pendientes', 'listados'].indexOf(args[1]) !== -1;
      var esDoc = fn === 'webDocumentosVolverAGenerar' && PDF.DOCS.indexOf(args[1]) !== -1;
      return esPaso || esDoc ? Promise.reject(new Error('Para hacer los PDF hace falta la carpeta CENTRO DE DATOS elegida en este ordenador (el botón de arriba) y, la primera vez, la carpeta «GESTIÓN DE ALUMNADO».')) : null;
    }
    if (fn === 'webDocumentosGenerarLoQueFalta' && ['documentos', 'informes', 'pendientes', 'listados'].indexOf(args[1]) !== -1) {
      var r = PDF.generar({ paso: args[1] });   // el selector de carpeta, si hace falta, se abre aquí mismo (dentro del clic)
      return r.then(function (h) {
        var resto = (CONTROL || (CAMBIOS && CAMBIOS.funciones[fn])) ? (CAMBIOS && CAMBIOS.funciones[fn] ? CAMBIOS.control : CONTROL).pedir(fn, [args[0], args[1]]).then(function (e) { return e.estado === 'hecha' ? clon(e.resultado) : { nada: true }; }, function () { return { nada: true }; }) : Promise.resolve({ nada: true });
        return resto.then(function (g) { return { ok: true, nada: !!(h.nada && g && g.nada) }; });
      });
    }
    if (fn === 'webDocumentosVolverAGenerar' && PDF.DOCS.indexOf(args[1]) !== -1 && PDF.maneja(curso, args[1])) {
      return (PDF.recalcular ? PDF.recalcular() : Promise.resolve()).then(function () { return PDF.generar({ todo: true, clave: args[1] }); }).then(function () { return { ok: true }; });
    }
    return null;
  }

  /* Lo que la pantalla pide con `llamar`: leer es leer los ficheros; escribir deja una petición. */
  function responder(fn, args) {
    var cu = String(args[0] || window.CURSO_VISTO);
    var enNavegador = (fn === 'webDocumentosGenerarLoQueFalta' || fn === 'webDocumentosVolverAGenerar') ? pdfEnNavegador(fn, args) : null;
    if (enNavegador) return enNavegador;
    if (Object.prototype.hasOwnProperty.call(ESCRIBE, fn)) {
      var porCambios = !!(CAMBIOS && CAMBIOS.funciones[fn]);
      if (!CONTROL && !porCambios) { soloEnLaApp(); return Promise.reject(new Error('Esto se cambia en la app de hoy.')); }
      var n = ESCRIBE[fn], enviados = args.slice(0, n);
      while (enviados.length < n) enviados.push(null);
      return (porCambios ? CAMBIOS.control : CONTROL).pedir(fn, enviados).then(function (e) {
        if (e.estado !== 'hecha') throw new Error(e.error || 'No se ha podido guardar.');
        var resultado = clon(e.resultado);
        return leerIndice().then(function () { return resultado; }, function () { return resultado; });
      });
    }
    switch (fn) {
      case 'webDocumentosEstado': return estadoDe(cu);
      case 'webDocumentosEstadoGeneracion': return leerIndice().then(generacionAhora);
      case 'webPlantillaLeer': return estadoDe(cu).then(function () { return puente.plantilla ? clon(puente.plantilla) : Promise.reject(noPreparado('el texto de las hojas')); });
    }
    soloEnLaApp();
    return Promise.reject(new Error('Esto se cambia en la app de hoy.'));
  }
  window.llamar = function (fn) { return responder(fn, [].slice.call(arguments, 1)); };
  window.llamarAlServidor_ = function (fn, args) { return responder(fn, args || []); };

  /* ---- Los botones que están dentro del HTML de la pantalla de hoy (`onclick="…"`) ---- */
  function vivo(n) { return !!(LEER[n] || ((CONTROL || CAMBIOS || (PDF && PDF.activoPara(window.CURSO_VISTO))) && UI_ESCRIBE[n])); }   // con escritura activada, también las que guardan por `llamar`

  /* Parte un texto por un separador que no esté entre comillas simples. */
  function partir(texto, sep) {
    var salida = [], actual = '', dentro = false;
    for (var i = 0; i < texto.length; i++) {
      var c = texto.charAt(i);
      if (dentro && c === '\\') { actual += c + texto.charAt(++i); continue; }
      if (c === "'") dentro = !dentro;
      if (c === sep && !dentro) { salida.push(actual); actual = ''; } else actual += c;
    }
    salida.push(actual);
    return salida;
  }

  function valor(token, el, ev) {
    token = token.trim();
    if (token === 'this') return el;
    if (token === 'this.value') return el.value;
    if (token === 'this.checked') return el.checked;
    if (token === 'event') return ev;
    if (token === 'true') return true;
    if (token === 'false') return false;
    if (token === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(token)) return Number(token);
    if (token.charAt(0) === "'" && token.charAt(token.length - 1) === "'") return token.slice(1, -1).replace(/\\(.)/g, '$1');
    throw new Error('no entiendo ' + token);
  }

  /* Ejecuta el texto de un `onclick` o `oninput` de la pantalla de hoy: llamadas a funciones de la pantalla con argumentos sencillos, `return false` y `event.stopPropagation()`. */
  function ejecutar(texto, el, ev) {
    var parar = false;
    partir(texto, ';').forEach(function (frase) {
      frase = frase.trim();
      if (!frase) return;
      if (frase === 'return false') { ev.preventDefault(); return; }
      if (frase === 'event.stopPropagation()') { parar = true; return; }
      var m = /^([A-Za-z_$][\w$]*)\((.*)\)$/.exec(frase);
      if (!m || !vivo(m[1]) || typeof window[m[1]] !== 'function') { soloEnLaApp(); return; }
      var args;
      try { args = m[2].trim() === '' ? [] : partir(m[2], ',').map(function (t) { return valor(t, el, ev); }); } catch (e) { soloEnLaApp(); return; }
      window[m[1]].apply(null, args);
    });
    return parar;
  }

  var EVENTOS = ['click', 'change', 'input'];
  function atiende(raiz) {
    EVENTOS.forEach(function (tipo) {
      raiz.addEventListener(tipo, function (ev) {
        /* Los enlaces que eran `javascript:void(0)` no navegan. */
        if (tipo === 'click' && ev.target.closest && ev.target.closest('a[data-sinir]')) ev.preventDefault();
        /* Como el navegador con un `onclick` de verdad: del elemento pulsado hacia arriba, hasta que alguno pare la subida. */
        for (var el = ev.target; el && el !== raiz.parentNode; el = el.parentNode) {
          var t = el.getAttribute ? el.getAttribute('data-on' + tipo) : null;
          if (t !== null && ejecutar(t, el, ev)) break;
        }
      });
    });
    /* El desplegable «Abrir…» de un documento con varias unidades abre el PDF elegido en otra pestaña. */
    raiz.addEventListener('change', function (ev) {
      var s = ev.target;
      if (s && s.getAttribute && s.getAttribute('data-abrir') !== null && s.value) { window.open(s.value, '_blank', 'noopener'); s.value = ''; }
    });
    /* Los avisos de los informes recuerdan si estaban abiertos (`ontoggle` de la pantalla de hoy). `toggle` no sube: se escucha al bajar. */
    raiz.addEventListener('toggle', function (ev) {
      var d = ev.target;
      if (d && d.closest && d.closest('#avisosInformesDoc')) window.AVISOS_INFORMES_ABIERTO_ = !!d.open;
    }, true);
  }

  function soloMira(t) {
    return partir(t, ';').every(function (frase) {
      frase = frase.trim();
      var m = /^([A-Za-z_$][\w$]*)\(/.exec(frase);
      return !frase || frase === 'return false' || frase === 'event.stopPropagation()' || !!(m && vivo(m[1]));
    });
  }

  /* Pasa `onclick="…"` a `data-onclick="…"` (la página no admite código dentro del HTML), aplica los estilos apartados y deja quietos los controles que escriben: los botones se esconden, los campos se apagan (el
     estado que enseñan se sigue viendo). Con la escritura activada quedan vivos los campos de los tutores y los botones que guardan. */
  function preparar(raiz) {
    Array.prototype.forEach.call(raiz.querySelectorAll('[data-estilo]'), function (el) { el.style.cssText = el.getAttribute('data-estilo'); el.removeAttribute('data-estilo'); });
    Array.prototype.forEach.call(raiz.querySelectorAll('a[href^="javascript:"]'), function (a) { a.setAttribute('href', '#'); a.setAttribute('data-sinir', '1'); });
    Array.prototype.forEach.call(raiz.querySelectorAll('[ontoggle],[data-pre-ontoggle]'), function (el) { el.removeAttribute('ontoggle'); el.removeAttribute('data-pre-ontoggle'); });
    Array.prototype.forEach.call(raiz.querySelectorAll('select[onchange],select[data-pre-onchange]'), function (s) {
      if (/window\.open\(this\.value/.test(s.getAttribute('data-pre-onchange') || s.getAttribute('onchange'))) { s.removeAttribute('onchange'); s.removeAttribute('data-pre-onchange'); s.setAttribute('data-abrir', '1'); }
    });
    Array.prototype.forEach.call(raiz.querySelectorAll('[onclick],[onchange],[oninput],[onkeydown],[data-pre-onclick],[data-pre-onchange],[data-pre-oninput],[data-pre-onkeydown]'), function (el) {
      var escribe = false;
      el.removeAttribute('onkeydown'); el.removeAttribute('data-pre-onkeydown');
      EVENTOS.forEach(function (tipo) {
        var t = el.getAttribute('data-pre-on' + tipo);
        if (t === null) t = el.getAttribute('on' + tipo);
        if (t === null) return;
        el.removeAttribute('on' + tipo); el.removeAttribute('data-pre-on' + tipo);
        el.setAttribute('data-on' + tipo, t);
        if (!soloMira(t)) escribe = true;
      });
      if (escribe) el.setAttribute('data-escribe', '1');
    });
    Array.prototype.forEach.call(raiz.querySelectorAll('input, select, textarea'), function (el) {
      var activo = el.hasAttribute('data-abrir') || (['data-onclick', 'data-onchange', 'data-oninput'].some(function (a) { return el.hasAttribute(a); }) && !el.hasAttribute('data-escribe')) || !!((CONTROL || CAMBIOS) && el.matches(CAMPOS));
      if (!activo) el.disabled = true;
    });
  }

  var puente = window.DocumentosPuente = {
    INDICE: INDICE, ultimaHora: '', plantilla: null,
    /* Activa la escritura con el control de escritura.js (la aplicación ha preparado las subcarpetas de peticiones). */
    activarEscritura: function (control) { CONTROL = control; },
    /* Instrucción 172, tramo 3d: `{ control, funciones: { nombre: 1 }, tutores(curso), plantilla(curso) }`; `tutores` da las filas { unidad, nombre, correo, trato } y `plantilla` lo que da `webPlantillaLeer`, los dos con lo guardado en `cambios` encima. */
    usarCambios: function (c) { CAMBIOS = c; },
    escribe: function () { return !!CONTROL || !!(PDF && PDF.activoPara(window.CURSO_VISTO)); },
    /* Fila 226: pone la pieza que hace los informes de la ESO en el ordenador (web/documentos-informes.js). */
    usarPdf: function (p) { PDF = p; },
    pedir: function (fn, args) { return CONTROL.pedir(fn, args); },
    poner: function (indice) {
      IND = indice;
      window.MI_CORREO = indice.miCorreo || '';
    },
    leerIndice: leerIndice,
    indice: function () { return IND; },
    cursos: function () { return (IND && IND.ficheros || []).map(function (f) { return f.curso; }); },
    ficheroDe: function (curso) { return ((IND && IND.ficheros) || []).filter(function (f) { return f.curso === curso; })[0] || null; },
    horaDe: function (curso) { var f = puente.ficheroDe(curso); return (f && f.hora) || (IND && IND.hora) || ''; },
    atender: atiende, preparar: preparar, ejecutar: ejecutar, soloEnLaApp: soloEnLaApp
  };
})();
