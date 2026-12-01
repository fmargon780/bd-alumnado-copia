/* Arranque de la mesa de la web nueva (instrucción 138, parte 6): lee de la carpeta privada el índice y, al abrir un nivel, el fichero de ese nivel, y pone en marcha la pantalla de la app de hoy (cargada tal cual, mesa-*.js
   generados por construir-mesa.mjs) con sus niveles, modelos, grupos, tabla de equilibrio, bloques y «Comparar modelos». Lee y, desde la instrucción 139, también escribe por peticiones (mesa-puente.js). */
(function () {
  'use strict';
  var C = window.CarpetaWeb, E = window.EntrarWeb, P = window.MesaPuente, X = window.EscrituraWeb;
  var $ = function (id) { return document.getElementById(id); };
  var T0 = performance.now(), MEDIDO = false;
  var IND = null;

  $('version').textContent = window.VERSION_WEB + ' · ' + (window.COMMIT_WEB || 'sin-marca') + (E.DESDE_DISCO ? ' · copia sin internet' : '');

  /* Se mide cuánto tarda en salir el primer reparto en columnas. */
  var pintarColumnasOriginal = window.pintarColumnas;
  window.pintarColumnas = function () {
    pintarColumnasOriginal();
    if (!MEDIDO) { MEDIDO = true; window.MedidasWeb.mesa(performance.now() - T0); }
  };

  /* La ficha breve de un alumno solo enseña: los campos y el botón de guardar no se pueden tocar. */
  var abrirFichaOriginal = window.abrirFichaMesa;
  window.abrirFichaMesa = function (clave) {
    abrirFichaOriginal(clave);
    if (P.escribe()) return;   // con la escritura activada (instrucción 139, parte 4) la ficha breve guarda las preferencias
    Array.prototype.forEach.call($('fichaMesaFondo').querySelectorAll('input, select, textarea'), function (el) { el.disabled = true; });
  };

  /* Cada cambio del HTML de la pantalla: sus `onclick` pasan a atenderse desde aquí y lo que escribe se aparta. */
  new MutationObserver(function () { P.preparar($('tab-mesa')); }).observe($('tab-mesa'), { childList: true, subtree: true });
  P.atender($('tab-mesa'));

  function horaDe(curso) {
    var c = P.cursos()[curso], horas = c ? c.niveles.map(function (n) { return n.hora; }).filter(String).sort() : [];
    return horas[0] || IND.hora;
  }

  function ver(curso) {
    window.CURSO_VISTO = curso;
    $('datos').textContent = E.lineaHora(horaDe(curso));
    window.limpiarAviso();
    window.cargarMesa();
  }

  /* Instrucción 172, tramo 3c: si existe la subcarpeta `cambios` y hay carpeta CENTRO DE DATOS, lo que se escribe en la mesa (modelos, operaciones, bloques, grupos, preferencias y marcas) se guarda como un fichero por cambio y cada nivel se calcula
     aquí con la función real de Google (web/cambios-ejecutar.js). Si algo falla o no hay carpeta, queda como estaba (peticiones o el enlace a la app de hoy). */
  /* docs/217, parte 2: ¿existe ya la subcarpeta `cambios`? Entonces esta pantalla guarda solo por cambios, y para eso hace falta la carpeta CENTRO DE DATOS elegida en este navegador. */
  async function hayCambios() {
    var K = window.CambiosCarpeta;
    try { return !!(window.CambiosEntradas && window.CambiosEjecutar && window.NavegadorCuentas && K && K.hay && await K.hay()); } catch (e) { return false; }
  }

  async function viaNavegador(curso) {
    var NC = window.NavegadorCuentas, K = window.CambiosCarpeta;
    if (!(window.CambiosEntradas && window.CambiosEjecutar && NC && K && K.hay && await K.hay() && NC.debeArrancar(location.search))) return false;
    var res = await NC.arrancar({ privada: C, curso: curso, cursoLibre: true, sinResumen: true, quiere: [], lineaHora: E.lineaHora });
    return activar(res);
  }
  async function activar(res) {
    var K = window.CambiosCarpeta;
    if (!res || !res.entradas) return false;
    var funciones = {};
    ['mesaBorrarModelo', 'mesaCrearModelo', 'mesaGuardarBloques', 'mesaGuardarGrupos', 'mesaGuardarMarca', 'mesaGuardarOperaciones', 'mesaGuardarPreferencia', 'mesaMarcarDefinitivo', 'mesaRenombrarModelo'].forEach(function (f) { funciones[f] = 1; });
    var correo = IND.miCorreo || '', ent = res.entradas;
    var control = window.CambiosEntradas.crear(K, { alCambiar: function () {}, alMedir: function (ms) { window.MedidasWeb.escribir(ms); }, miCorreo: correo,
      alEstado: function (texto, error) { var l = $('escritura'); l.textContent = texto || ''; l.className = 'estado-escritura' + (error ? ' estado-error' : ''); l.hidden = !texto; } },
      [window.CambiosEjecutar.adaptador(funciones, function () { return { entradas: ent, conTabla: true }; })]);
    await control.cargar();
    P.usarEjecutor(function (ce, estadoCurso, nivel) {
      return window.CambiosEjecutar.calcular({ entradas: ent, lectura: control.lectura(), conTabla: true }, function (leer) {
        var r = leer('mesaWebCalcularNivel_')(ce, estadoCurso, nivel);
        return r ? JSON.parse(JSON.stringify(r)) : null;
      });
    });
    P.activarEscritura(control);
    window.ESTADO.miPapel = { rol: 'admin' };
    $('paraCambiar').textContent = 'Para cambiar lo que no se puede aquí:';
    return true;
  }

  async function cargar() {
    try { IND = await C.leerJson(P.INDICE); } catch (e) { throw new Error('La mesa todavía no está preparada: la aplicación la deja hecha en su vuelta de cada hora.'); }
    P.poner(IND);
    /* Instrucción 139, parte 4: se escribe aquí solo si la aplicación ha preparado las subcarpetas de peticiones; si no, queda el enlace a la app de hoy. */
    var ctrl = (await X.preparar()) ? X.controlador({ alCambiar: function () {}, alMedir: function (ms) { window.MedidasWeb.escribir(ms); },
      alEstado: function (texto, error) { var l = $('escritura'); l.textContent = texto || ''; l.className = 'estado-escritura' + (error ? ' estado-error' : ''); l.hidden = !texto; } }) : null;
    var HAY = await hayCambios();
    /* docs/217, parte 2: con `cambios` y sin la carpeta CENTRO DE DATOS, se ve pero no se guarda (los botones no hacen nada y salen el aviso y el botón de elegirla). */
    if (HAY) ctrl = window.NavegadorCuentas.bloquear(ctrl, null);
    if (ctrl) {
      P.activarEscritura(ctrl);
      window.ESTADO.miPapel = { rol: 'admin' };
      $('paraCambiar').textContent = 'Para cambiar lo que no se puede aquí:';
    }
    var cursos = (IND.cursos || []).map(function (c) { return c.curso; });
    if (!cursos.length) throw new Error('La mesa todavía no está preparada.');
    var elegido = cursos.indexOf(IND.enMarcha) !== -1 ? IND.enMarcha : cursos[0];
    if (!HAY) try { await viaNavegador(elegido); } catch (e) { /* se queda como estaba */ }
    if (IND.urlApp) $('enlaceApp').href = IND.urlApp;
    var sel = $('selCurso');
    sel.textContent = '';
    cursos.forEach(function (c) { var o = document.createElement('option'); o.value = c; o.textContent = 'Curso ' + c; sel.appendChild(o); });
    sel.value = elegido; sel.hidden = cursos.length < 2;
    sel.addEventListener('change', function () { ver(sel.value); });
    $('pruebas').hidden = true;
    $('mesa').hidden = false;
    ver(elegido);
    if (HAY) window.NavegadorCuentas.guardar({ arranque: { privada: C, curso: elegido, cursoLibre: true, sinResumen: true, quiere: [], lineaHora: E.lineaHora },
      alListo: async function (res) { if (await activar(res)) ver(window.CURSO_VISTO || elegido); } }).catch(function () { /* se queda sin guardar y el aviso lo dice */ });
  }

  window.WebNueva = { resumenMedidas: function () { return window.MedidasWeb.resumen(); } };
  E.empezar(cargar, 'No he podido leer la mesa. Puede que la aplicación todavía no la haya preparado.');
})();
