/* Arranque de «Documentos» de la web nueva (instrucción 140, parte 1): lee de la carpeta privada el índice y, al elegir curso, el fichero de ese curso, y pone en marcha la pantalla de la app de hoy (cargada tal cual,
   documentos-*.js generados por construir-documentos.mjs) con sus tres pasos: Documentos (informes, relaciones de pendientes, hojas de «enterado» y de seguimiento, texto de las hojas y avisos de los informes), Listados
   por grupo y Enviar a los tutores. Los PDF los sigue haciendo la aplicación con la cola de siempre; esta página los pide por peticiones (documentos-puente.js) y los abre desde sus enlaces de Drive. */
(function () {
  'use strict';
  var C = window.CarpetaWeb, E = window.EntrarWeb, P = window.DocumentosPuente, X = window.EscrituraWeb, DI = window.DocumentosInformes;
  var $ = function (id) { return document.getElementById(id); };
  var T0 = performance.now(), MEDIDO = false;
  /* Instrucción 149: dentro de una tarea, el paso lo dice la dirección (`?tarea=inicio&paso=enviar`) y la fila de pasos la pinta el menú; sin tarea, quedan los tres pasos de siempre. */
  var ENTRADA_PASO = (function () {
    var q = new URLSearchParams(location.search), tarea = q.get('tarea'), paso = q.get('paso');
    var p = (tarea && window.HoyBase) ? window.HoyBase.pasosDeTarea({}, tarea).filter(function (x) { return x.clave === paso && x.tab === 'documentos'; })[0] : null;
    return p ? p.clave : '';
  })();
  var IND = null, PASO = ENTRADA_PASO || 'documentos';
  var PASOS = [['documentos', 'Documentos'], ['listados', 'Listados por grupo'], ['enviar', 'Enviar a los tutores']];

  $('version').textContent = window.VERSION_WEB + ' · ' + (window.COMMIT_WEB || 'sin-marca') + (E.DESDE_DISCO ? ' · copia sin internet' : '');

  /* Cada cambio del HTML de la pantalla: sus `onclick` pasan a atenderse desde aquí y lo que escribe se aparta. */
  new MutationObserver(function () { P.preparar($('tab-documentos')); }).observe($('tab-documentos'), { childList: true, subtree: true });
  P.atender($('tab-documentos'));

  /* Se mide cuánto tarda en salir la primera pantalla. */
  function medir() { if (!MEDIDO) { MEDIDO = true; window.MedidasWeb.documentos(performance.now() - T0); } }

  function etiquetaDe(paso) { return PASOS.filter(function (p) { return p[0] === paso; })[0][1]; }

  function pintarPasos() {
    var caja = $('pasos');
    caja.textContent = '';
    caja.hidden = !!ENTRADA_PASO;   // dentro de una tarea no se ven (los pasos los pinta el menú), pero se siguen poniendo al día
    PASOS.forEach(function (p) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = p[1]; b.setAttribute('data-paso', p[0]);
      b.className = p[0] === PASO ? 'actual' : '';
      b.addEventListener('click', function () { irA(p[0]); });
      caja.appendChild(b);
    });
  }

  /* El botón de arriba, como el de la cabecera de la tarea de hoy: «Generar lo que falta (3)», «Generando…», «Seguir», «Nada que generar» o «Enviar a los tutores». Sin escritura no hay botón. */
  function pintarCabecera() {
    $('tituloPaso').textContent = etiquetaDe(PASO);
    var b = $('botonPrincipalPaso'), d;
    if (!P.escribe()) d = { oculto: true };
    else if (PASO === 'enviar') {
      var D = window.docDatos_();
      d = { texto: 'Enviar a los tutores', oculto: !!(D && D.soloLectura) };
    } else d = window.documentosBotonPaso_(PASO);
    b.hidden = !!d.oculto;
    b.textContent = d.texto || '';
    b.disabled = !!d.apagado;
  }
  window.pintarCabeceraTarea_ = pintarCabecera;

  $('botonPrincipalPaso').addEventListener('click', function () {
    if (PASO === 'enviar') window.documentosEnviar(); else window.documentosPrincipal_(PASO);
  });

  /* Lo que `irAPaso_('inicio', 'documentos')` hace en la app de hoy: cambiar de paso. */
  function irA(paso) {
    PASO = paso;
    window.PASO_DOCUMENTOS_WEB = paso;
    pintarBorradores();
    window.limpiarAviso();
    pintarPasos();
    pintarCabecera();
    if (window.DOCUMENTOS_) window.pintarDocumentos_(); else window.cargarDocumentos();
    medir();
  }
  window.irAPaso_ = function (tarea, paso) {
    var d = window.HoyBase.direccionIrAPaso(tarea, paso);
    if (PASOS.some(function (p) { return p[0] === paso; }) && (tarea === 'inicio' || tarea === 'agrupamiento')) { irA(paso); if (window.MenuWeb) window.MenuWeb.irA(tarea, paso); }
    else if (d) location.href = d;
    else P.soloEnLaApp();
  };


  /* El menú (menu.js) deja pasar sin recargar los pasos que esta pantalla sabe enseñar. */
  window.MenuPasoEnSitio = function (tarea, paso) {
    if (!window.HoyBase.pasosDeTarea({}, tarea).some(function (x) { return x.clave === paso && x.tab === 'documentos'; })) return false;
    irA(paso);
    return true;
  };

  async function ver(curso) {
    window.CURSO_VISTO = curso;
    window.DOCUMENTOS_ = null;
    window.MEMORIA_ = {};
    $('datos').textContent = E.lineaHora(P.horaDe(curso));
    window.limpiarAviso();
    irA(PASO);
  }

  /* Instrucción 172, tramo 3d: si existe la subcarpeta `cambios` y hay carpeta CENTRO DE DATOS, el texto de las hojas y el tutor de cada unidad se guardan como un fichero por cambio y se leen con el programa de Google aquí mismo
     (web/cambios-ejecutar.js). Generar y enviar PDF siguen por peticiones (los hace Google). Si algo falla o no hay carpeta, queda como estaba. */
  /* docs/217, parte 2: ¿existe ya la subcarpeta `cambios`? Entonces esta pantalla guarda solo por cambios, y para eso hace falta la carpeta CENTRO DE DATOS elegida en este navegador. */
  async function hayCambios() {
    var K = window.CambiosCarpeta;
    try { return !!(window.CambiosEntradas && window.CambiosEjecutar && window.NavegadorCuentas && K && K.hay && await K.hay()); } catch (e) { return false; }
  }

  async function viaNavegador(curso) {
    var NC = window.NavegadorCuentas, K = window.CambiosCarpeta;
    if (!(window.CambiosEntradas && window.CambiosEjecutar && NC && K && K.hay && await K.hay() && NC.debeArrancar(location.search))) return false;
    var res = await NC.arrancar({ privada: C, curso: curso, cursoLibre: true, sinResumen: true, quiere: ['informes', 'pendientes', 'mesa'], lineaHora: E.lineaHora });
    recibir(res);
    return activar(res);
  }
  async function activar(res) {
    var K = window.CambiosCarpeta;
    if (!res || !res.entradas) return false;
    var funciones = { webPlantillaGuardar: 1, webDocumentosTutorGuardar: 1 }, correo = IND.miCorreo || '', ent = res.entradas;
    var control = window.CambiosEntradas.crear(K, { alCambiar: function () {}, alMedir: function (ms) { window.MedidasWeb.escribir(ms); }, miCorreo: correo,
      alEstado: function (texto, error) { var l = $('escritura'); l.textContent = texto || ''; l.className = 'estado-escritura' + (error ? ' estado-error' : ''); l.hidden = !texto; } },
      [window.CambiosEjecutar.adaptador(funciones, function () { return { entradas: ent, conTabla: true }; })]);
    await control.cargar();
    var calcular = function (cu, nombre) { return window.CambiosEjecutar.calcular({ entradas: ent, lectura: control.lectura(), conTabla: true }, function (leer) { return nombre === 'tutores' ? leer('tutoresFilas_')(leer('libroDelCurso_')(cu)) : leer('webPlantillaLeer')(cu); }); };
    P.usarCambios({ control: control, funciones: funciones,
      tutores: function (cu) { return JSON.parse(JSON.stringify(calcular(cu, 'tutores'))); },
      plantilla: function (cu) { return JSON.parse(JSON.stringify(calcular(cu, 'plantilla'))); } });
    return true;
  }

  /* Fila 226: los informes de la ESO se hacen aquí. Los datos de cada unidad los dan las cuentas del navegador (`informes`); la pantalla se repinta cuando llegan o cuando termina una tanda. */
  function recibir(res) { if (DI && DI.poner && res && res.informes) { DI.poner(res.informes, res.curso, 'informesEso'); if (res.informesBac) DI.poner(res.informesBac, res.curso, 'informesBac'); ponerPendientes(res); pintarBorradores(); } return res; }
  /* Fila 228: cada relación de pendientes es una sola pieza (`unidad` vacía) con su huella y sus páginas. */
  function ponerPendientes(res) {
    var m = res.pendientes && res.pendientes.relaciones;
    if (!m) return;
    [['ESO', 'pendientes'], ['BACH', 'pendientesBac']].forEach(function (x) {
      var r = m[x[0]];
      DI.poner(r ? { unidades: [{ unidad: '', nombre: r.nombre, huella: r.huella, n: r.n, modelo: r }] } : null, res.curso, x[1]);
    });
    var lm = res.mesa;   // fila 230: un listado por grado (`unidad` es el grado)
    if (lm) DI.poner(lm.listados && lm.listados.length ? { unidades: lm.listados.map(function (h) { return { unidad: h.unidad, nombre: h.nombre, huella: h.huella, n: h.n, modelo: h }; }) } : null, res.curso, 'mesa');
    ['enterado', 'seguimiento'].forEach(function (k) {   // fila 229: una pieza por unidad
      var l = res.pendientes[k];
      DI.poner(l && l.length ? { unidades: l.map(function (h) { return { unidad: h.unidad, nombre: h.nombre, huella: h.huella, n: h.n, modelo: h }; }) } : null, res.curso, k);
    });
  }
  function repintar() {
    pintarBorradores();
    if (window.CURSO_VISTO && typeof window.cargarDocumentos === 'function') { window.olvidarLecturas_(['webDocumentosEstado']); window.DOCUMENTOS_ = null; window.cargarDocumentos(); }
  }
  function paraInformes(curso, yaConectada) {   // sin la carpeta `cambios` las cuentas no se hacían aquí: se piden solo para los informes. `yaConectada`: la carpeta CENTRO DE DATOS ya está abierta en esta página (no se vuelve a preguntar)
    var NC = window.NavegadorCuentas;
    if (!DI || !NC || !NC.debeArrancar(location.search)) return Promise.resolve(null);
    return NC.arrancar({ privada: C, curso: curso, cursoLibre: true, sinResumen: true, quiere: ['informes', 'pendientes', 'mesa'], lineaHora: E.lineaHora, conectada: !!yaConectada }).then(recibir, function () { return null; });
  }
  function pintarBorradores() {
    var b = $('borradoresInformes');
    if (b) b.hidden = !(DI && DI.activoPara && DI.activoPara(window.CURSO_VISTO) && PASO === 'documentos');
  }
  if (DI && DI.crear) {
    DI.recalcular = function () {   // «Volver a generar» toma primero los datos de ahora; si no puede, se para y lo dice
      return paraInformes(window.CURSO_VISTO, true).then(function (res) { if (!res || !res.informes) throw new Error('No he podido tomar los datos nuevos del Centro de datos: no se ha rehecho nada.'); });
    };
    DI.alCambiar(repintar);
    P.usarPdf(DI);
    $('botonBorradores').addEventListener('click', function () {
      var t = $('textoBorradores'); t.textContent = 'Haciendo los borradores…'; $('botonBorradores').disabled = true;
      DI.generar({ tipo: 'borrador', todo: true }).then(function (h) { return h.promesa; }).then(function (r) {
        t.textContent = r ? (r.fallos ? 'Hechos ' + r.hechas + ' borradores; ' + r.fallos + ' con fallo.' : 'Borradores hechos en «Borradores (no compartir)».') : '';
      }, function (e) { t.textContent = 'No he podido: ' + ((e && e.message) || e); }).then(function () { $('botonBorradores').disabled = false; });
    });
  }

  async function cargar() {
    try { IND = await C.leerJson(P.INDICE); } catch (e) { throw new Error('«Documentos» todavía no está preparado: la aplicación lo deja hecho en su vuelta de cada hora.'); }
    P.poner(IND);
    /* Fila 225: si la carpeta GESTIÓN DE ALUMNADO ya estaba elegida y con permiso, se lee el estado de los PDF para seguir por donde iba. No cambia nada de lo que se ve. */
    if (window.PdfCarpeta) window.PdfCarpeta.restaurar().then(function () { if (DI && DI.listo) DI.listo(); }, function () { /* se queda como estaba */ });
    var cursos = P.cursos();
    if (!cursos.length) throw new Error('«Documentos» todavía no está preparado.');
    /* Instrucción 140: se escribe aquí solo si la aplicación ha preparado las subcarpetas de peticiones; si no, queda el enlace a la app de hoy. */
    var ctrl = (await X.preparar()) ? X.controlador({ alCambiar: function () {}, alMedir: function (ms) { window.MedidasWeb.escribir(ms); },
      alEstado: function (texto, error) { var l = $('escritura'); l.textContent = texto || ''; l.className = 'estado-escritura' + (error ? ' estado-error' : ''); l.hidden = !texto; } }) : null;
    var HAY = await hayCambios();
    if (ctrl || HAY) {
      /* docs/217, parte 2: con `cambios` y sin la carpeta CENTRO DE DATOS, el texto de las hojas y el tutor de cada unidad se ven pero no se guardan; generar y enviar los PDF siguen por Google. */
      P.activarEscritura(HAY ? window.NavegadorCuentas.bloquear(ctrl, { webPlantillaGuardar: 1, webDocumentosTutorGuardar: 1 }) : ctrl);
      $('soloMirar').textContent = 'Los PDF los hace la aplicación (tarda un poco): aquí se piden, se sigue cómo van y se abren.';
    }
    var elegido = cursos.indexOf(IND.enMarcha) !== -1 ? IND.enMarcha : cursos[0];
    if (!HAY) try { await viaNavegador(elegido); } catch (e) { /* se queda como estaba */ }
    if (IND.urlApp) $('enlaceApp').href = IND.urlApp;
    var sel = $('selCurso');
    cursos.forEach(function (c) { var o = document.createElement('option'); o.value = c; o.textContent = 'Curso ' + c; sel.appendChild(o); });
    sel.value = elegido; sel.hidden = cursos.length < 2;
    sel.addEventListener('change', function () { ver(sel.value); });
    $('pruebas').hidden = true;
    $('documentosWeb').hidden = false;
    ver(elegido);
    if (!HAY) paraInformes(elegido);   // fila 226
    if (HAY) window.NavegadorCuentas.guardar({ arranque: { privada: C, curso: elegido, cursoLibre: true, sinResumen: true, quiere: ['informes', 'pendientes', 'mesa'], lineaHora: E.lineaHora },
      alListo: async function (res) { recibir(res); if (await activar(res)) ver(window.CURSO_VISTO || elegido); } }).catch(function () { /* se queda sin guardar y el aviso lo dice */ });
  }

  window.WebNueva = { resumenMedidas: function () { return window.MedidasWeb.resumen(); } };
  E.empezar(cargar, 'No he podido leer «Documentos». Puede que la aplicación todavía no lo haya preparado.');
})();
