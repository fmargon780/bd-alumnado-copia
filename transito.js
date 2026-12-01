/* Arranque de «Tránsito» de Jefatura de la web nueva (instrucción 149, parte 2): lee de la carpeta privada el índice y, al elegir curso, el fichero de ese curso, y pone en marcha la pantalla de la app de hoy (cargada tal cual,
   transito-pantalla.js, generado por construir-transito.mjs) con sus tres pasos: tutores de 6º y plazo, seguimiento de las fichas y revisar y aprobar. El paso lo dice la dirección (`?tarea=transito&paso=seguimiento`) y la fila
   de pasos la pinta el menú. Lee y escribe por peticiones (transito-puente.js). El tránsito solo tiene sentido en el curso en preparación: sin ninguno, esta página lleva a Inicio, como la app de hoy. */
(function () {
  'use strict';
  var C = window.CarpetaWeb, E = window.EntrarWeb, P = window.TransitoPuente, X = window.EscrituraWeb;
  var $ = function (id) { return document.getElementById(id); };
  var T0 = performance.now(), MEDIDO = false;
  var IND = null;
  var PASOS = ['tutores', 'seguimiento', 'bandeja'];
  var paso = new URLSearchParams(location.search).get('paso');

  $('version').textContent = window.VERSION_WEB + ' · ' + (window.COMMIT_WEB || 'sin-marca') + (E.DESDE_DISCO ? ' · copia sin internet' : '');
  window.VISTA_TRANSITO = PASOS.indexOf(paso) !== -1 ? paso : 'tutores';

  /* Cada cambio del HTML de la pantalla: sus `onclick` pasan a atenderse desde aquí y lo que escribe se aparta. */
  ['tab-transito', 'modalFicha', 'modalReenviarCorreo'].forEach(function (id) {
    new MutationObserver(function () { P.preparar($(id)); }).observe($(id), { childList: true, subtree: true });
    P.atender($(id));
  });
  /* Pulsar fuera de la ventana la cierra, como en la app de hoy. */
  $('modalFicha').addEventListener('click', function (ev) { if (ev.target === $('modalFicha')) window.cerrarFicha(); });
  $('modalReenviarCorreo').addEventListener('click', function (ev) { if (ev.target === $('modalReenviarCorreo')) window.cerrarReenviarCorreo_(); });

  /* Se mide cuánto tarda en salir la primera pantalla. */
  var pintarOriginal = { tutores: window.pintarTransitoTutores_, seguimiento: window.pintarTransitoSeguimiento_, bandeja: window.pintarTransitoBandeja_ };
  window.pintarTransitoTutores_ = function () { pintarOriginal.tutores(); medir(); };
  window.pintarTransitoSeguimiento_ = function () { pintarOriginal.seguimiento(); medir(); };
  window.pintarTransitoBandeja_ = function () { pintarOriginal.bandeja(); medir(); };
  function medir() { if (!MEDIDO) { MEDIDO = true; window.MedidasWeb.transito(performance.now() - T0); } }

  /* El menú (menu.js) deja pasar sin recargar los pasos de esta pantalla. */
  window.MenuPasoEnSitio = function (tarea, paso) {
    if (tarea !== 'transito' || PASOS.indexOf(paso) === -1 || !window.CURSO_VISTO) return false;
    window.VISTA_TRANSITO = paso;
    window.limpiarAviso();
    window.cargarTransitoJefatura();
    return true;
  };

  function ver(curso) {
    window.CURSO_VISTO = curso;
    $('datos').textContent = E.lineaHora(P.horaDe(curso));
    window.limpiarAviso();
    window.cargarTransitoJefatura();
  }

  /* Instrucción 172, tramo 3d: si existe la subcarpeta `cambios` y hay carpeta CENTRO DE DATOS, el plazo general, reabrir un plazo y aprobar una ficha se guardan como un fichero por cambio y las listas (colegios, tutores, seguimiento y
     bandeja) las calcula aquí el programa de Google con lo guardado encima (web/cambios-ejecutar.js). Dar de alta o de baja a un tutor, reenviar el correo y el recordatorio los hace Google: siguen por peticiones. Si algo falla o no hay carpeta, queda como estaba. */
  /* docs/217, parte 2: ¿existe ya la subcarpeta `cambios`? Entonces esta pantalla guarda solo por cambios, y para eso hace falta la carpeta CENTRO DE DATOS elegida en este navegador. */
  async function hayCambios() {
    var K = window.CambiosCarpeta;
    try { return !!(window.CambiosEntradas && window.CambiosEjecutar && window.NavegadorCuentas && K && K.hay && await K.hay()); } catch (e) { return false; }
  }

  async function viaNavegador(curso) {
    var NC = window.NavegadorCuentas, K = window.CambiosCarpeta;
    if (!curso || !(window.CambiosEntradas && window.CambiosEjecutar && NC && K && K.hay && await K.hay() && NC.debeArrancar(location.search))) return false;
    var res = await NC.arrancar({ privada: C, curso: curso, cursoLibre: true, sinResumen: true, quiere: [], lineaHora: E.lineaHora });
    return activar(res);
  }
  async function activar(res) {
    var K = window.CambiosCarpeta;
    if (!res || !res.entradas) return false;
    var funciones = { webTransitoPlazoGeneral: 1, webTransitoPlazoReabrir: 1, webTransitoAprobar: 1 }, correo = IND.miCorreo || '', ent = res.entradas;
    var control = window.CambiosEntradas.crear(K, { alCambiar: function () {}, alMedir: function (ms) { window.MedidasWeb.escribir(ms); }, miCorreo: correo,
      alEstado: function (texto, error) { var l = $('escritura'); l.textContent = texto || ''; l.className = 'estado-escritura' + (error ? ' estado-error' : ''); l.hidden = !texto; } },
      [window.CambiosEjecutar.adaptador(funciones, function () { return { entradas: ent, conTabla: true }; })]);
    await control.cargar();
    P.usarCambios({ control: control, funciones: funciones, leer: function (fn, cu) {
      return window.CambiosEjecutar.calcular({ entradas: ent, lectura: control.lectura(), conTabla: true }, function (leer) { return JSON.parse(JSON.stringify(leer(fn)(cu))); });
    } });
    return true;
  }

  async function cargar() {
    try { IND = await C.leerJson(P.INDICE); } catch (e) { throw new Error('«Tránsito» todavía no está preparado: la aplicación lo deja hecho en su vuelta de cada hora.'); }
    P.poner(IND);
    /* Se escribe aquí solo si la aplicación ha preparado las subcarpetas de peticiones; si no, queda el enlace a la app de hoy. */
    var ctrl = (await X.preparar()) ? X.controlador({ alCambiar: function () {}, alMedir: function (ms) { window.MedidasWeb.escribir(ms); },
      alEstado: function (texto, error) { var l = $('escritura'); l.textContent = texto || ''; l.className = 'estado-escritura' + (error ? ' estado-error' : ''); l.hidden = !texto; } }) : null;
    var HAY = await hayCambios();
    if (ctrl || HAY) {
      /* docs/217, parte 2: con `cambios` y sin la carpeta CENTRO DE DATOS, el plazo general, reabrir un plazo y aprobar una ficha se ven pero no se guardan; los tutores y los correos siguen por Google. */
      P.activarEscritura(HAY ? window.NavegadorCuentas.bloquear(ctrl, { webTransitoPlazoGeneral: 1, webTransitoPlazoReabrir: 1, webTransitoAprobar: 1 }) : ctrl);
      $('soloMirar').textContent = 'Los tutores, el plazo, los correos y las fichas se cambian aquí; no hace falta la app de hoy.';
    }
    var elegidoT = P.cursos().indexOf(IND.enMarcha) !== -1 ? IND.enMarcha : P.cursos()[0];
    if (!HAY) try { await viaNavegador(elegidoT); } catch (e) { /* se queda como estaba */ }
    var cursos = P.cursos();
    /* Sin curso en preparación no hay tránsito que seguir: como la app de hoy, se vuelve a Inicio. */
    if (!cursos.length) { location.replace('hoy.html'); return; }
    var elegido = cursos.indexOf(IND.enMarcha) !== -1 ? IND.enMarcha : cursos[0];
    if (IND.urlApp) $('enlaceApp').href = IND.urlApp;
    var sel = $('selCurso');
    cursos.forEach(function (c) { var o = document.createElement('option'); o.value = c; o.textContent = 'Curso ' + c; sel.appendChild(o); });
    sel.value = cursos.indexOf(elegido) !== -1 ? elegido : cursos[0]; sel.hidden = cursos.length < 2;
    sel.addEventListener('change', function () { ver(sel.value); });
    $('pruebas').hidden = true;
    $('transitoWeb').hidden = false;
    ver(sel.value);
    if (HAY && elegidoT) window.NavegadorCuentas.guardar({ arranque: { privada: C, curso: elegidoT, cursoLibre: true, sinResumen: true, quiere: [], lineaHora: E.lineaHora },
      alListo: async function (res) { if (await activar(res)) ver(sel.value); } }).catch(function () { /* se queda sin guardar y el aviso lo dice */ });
  }

  window.WebNueva = { resumenMedidas: function () { return window.MedidasWeb.resumen(); } };
  E.empezar(cargar, 'No he podido leer «Tránsito». Puede que la aplicación todavía no lo haya preparado.');
})();
