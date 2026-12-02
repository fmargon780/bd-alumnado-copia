/* Las cuentas hechas en este ordenador para una pantalla (instrucción 171: el listado, «Revisión», «Estadísticas» y la ficha). Sale primero lo de siempre (el fichero que deja Google); después la página, con la carpeta «CENTRO DE DATOS»
   (que se elige una vez y se recuerda), hace las cuentas con los ficheros de Séneca y cambia lo que se ve por lo calculado aquí, con la hora de Séneca arriba. Si algo falla (instrucción 200), se queda lo de siempre y el recuadro de arriba dice la causa; si no hay carpeta o el navegador no puede, se queda lo de siempre
   y no molesta. No guarda nada de alumnos en el ordenador. Interruptor de una línea (`ACTIVADO`): con `true` se hacen las cuentas aquí para todos y `?navegador=0` las apaga en esa visita; con `false` solo se hacen con `?navegador=1`.
   Instrucción 171, parte «quitar el parámetro»: el cambio está preparado y probado en los dos modos; está puesto en `true` (activado el 19-nov-2026 a petición de Francisco, sin la medida del Chromebook: la línea del pie dice los ms). */
(function () {
  'use strict';
  var G = window, $ = function (id) { return document.getElementById(id); };
  var ACTIVADO = true;   // ← el interruptor: `true` = para todos, sin parámetro (ver arriba); `false` = solo con ?navegador=1
  var PROGRAMA = ['centro-datos-web.js', 'cuentas-mundo.js', 'cuentas-programa.js', 'cuentas-web.js', 'cuentas-carga.js'];
  var CLAVE_AHORA_NO = 'bdAlumnado_cuentasAhoraNo';   // en la sesión de esta pestaña: «Ahora no» no vuelve a preguntar hasta cerrarla

  /* ¿Hay que hacer las cuentas aquí? Con `?navegador=0` nunca; con `?navegador=1` siempre que se pueda; sin parámetro, según el interruptor ACTIVADO. `busqueda` es la dirección tal como estaba al cargar el programa de la página (el menú la cambia después).
     Si el navegador no sabe abrir carpetas, no. */
  function debeArrancar(busqueda) {
    if (/[?&]navegador=0(&|$)/.test(busqueda || '')) return false;
    if (!ACTIVADO && !/[?&]navegador=1(&|$)/.test(busqueda || '')) return false;
    if (typeof G.showDirectoryPicker !== 'function') return false;
    try { if (G.sessionStorage.getItem(CLAVE_AHORA_NO)) return false; } catch (e) { /* sin sessionStorage, se pregunta */ }
    return true;
  }

  function cargarScript(src) {
    return new Promise(function (ok, mal) {
      var s = document.createElement('script'); s.src = src;
      s.onload = function () { ok(); }; s.onerror = function () { mal(new Error('No he podido cargar ' + src + '.')); };
      document.head.appendChild(s);
    });
  }
  var programaCargado = null;   // se carga una sola vez: volver a ejecutar los ficheros haría olvidar la carpeta CENTRO DE DATOS ya elegida
  function cargarPrograma() {
    if (!programaCargado) programaCargado = (async function () { for (var i = 0; i < PROGRAMA.length; i++) await cargarScript(PROGRAMA[i]); })().catch(function (e) { programaCargado = null; throw e; });
    return programaCargado;
  }
  /* El recuadro solo se ve cuando hay algo que decir o que pulsar; si no, las cuentas se hacen sin ruido. El texto se pone siempre. */
  function estado(texto, error, ver, tecnico) {
    var e = $('estadoCuentas'); e.textContent = texto || ''; e.className = 'suave' + (error ? ' estado-error' : ''); e.hidden = !texto; $('cuentasNavegador').hidden = !ver;
    var d = $('detalleCuentas');   // el texto técnico del error, en letra pequeña debajo; se crea la primera vez que hace falta
    if (!d && tecnico) { d = document.createElement('p'); d.id = 'detalleCuentas'; d.className = 'suave'; d.style.fontSize = '11px'; e.parentNode.insertBefore(d, e.nextSibling); }
    if (d) { d.textContent = tecnico || ''; d.hidden = !tecnico; }
  }
  /* Instrucción 200: cuando las cuentas no terminan, la página lo dice siempre, con la causa en una frase llana y el texto técnico debajo. */
  function causaLlana(e) {
    var m = String((e && e.message) || e || ''), n = (e && e.name) || '';
    if (/^No he podido cargar /.test(m)) return 'Falta un fichero del programa de las cuentas (no se ha podido cargar).';
    if (/Este curso no se calcula aquí/.test(m)) return 'Este curso no se calcula aquí: se ven los datos de la última puesta al día.';
    if (n === 'NotAllowedError' || n === 'SecurityError') return 'El navegador no deja leer la carpeta CENTRO DE DATOS (falta el permiso).';
    if (n === 'NotFoundError' || /no está|no se encuentra|not found/i.test(m)) return 'Falta un fichero en la carpeta CENTRO DE DATOS.';
    if (/carpeta/i.test(m)) return 'No se ha podido usar la carpeta CENTRO DE DATOS.';
    return 'Fallo del programa de las cuentas.';
  }
  function fallo(e) {
    var tec = ((e && e.name && e.name !== 'Error') ? e.name + ': ' : '') + String((e && e.message) || e || 'sin detalle');
    estado('Las cuentas no se han podido hacer aquí, y se ven los datos de la última puesta al día. Causa: ' + causaLlana(e), true, true, tec);
  }

  /* `o`: { privada (CarpetaWeb), curso, quiere: ['listado'] | ['revision'] | ['estadisticas'] | ['ficha'], clave (para la ficha), usar(resultado, línea de arriba) (cambia la pantalla, o lanza un error), lineaHora(iso) }. */
  async function arrancar(o) { try { return await hacer(o); } catch (e) { fallo(e); } }   // lo que se escape de `hacer` también se dice
  async function hacer(o) {
    estado('', false, false);
    var tPrograma = performance.now();
    try { await cargarPrograma(); } catch (e) { fallo(e); return; }   // sin el programa, se queda lo de siempre, y se dice por qué
    tPrograma = performance.now() - tPrograma;   // bajar y preparar el programa de las cuentas
    var C = G.CentroDatosWeb;
    var r = await C.recordada();
    if (r.estado !== 'abierta' && !o.conectada) {   // `conectada`: la carpeta se acaba de elegir (guardar, abajo) y se usa tal cual
      estado('Para ver los datos de Séneca al momento, elige una vez la carpeta CENTRO DE DATOS. Está en Google Drive. Solo se pide una vez en este ordenador. Mientras tanto ves los de la última puesta al día.', false, true);
      $('elegirCentro').hidden = false; $('ahoraNo').hidden = false;
      $('elegirCentro').textContent = r.estado === 'permiso' ? 'Dar permiso a la carpeta CENTRO DE DATOS' : 'Elegir la carpeta CENTRO DE DATOS';
      var sigue = await new Promise(function (listo) {
        $('ahoraNo').onclick = function () { try { G.sessionStorage.setItem(CLAVE_AHORA_NO, '1'); } catch (e) { /* se preguntará la próxima vez */ } listo(false); };
        $('elegirCentro').onclick = async function () {
          if (await C.conectar(r)) listo(true); else estado('Esa carpeta no es la del Centro de datos. Elige la carpeta CENTRO DE DATOS.', true, true);
        };
      });
      $('elegirCentro').hidden = true; $('ahoraNo').hidden = true;
      if (!sigue) { estado('', false, false); return; }
    }
    var T_TODO = performance.now();   // desde que hay carpeta: leer los ficheros y calcular. Con el programa, es lo que tarda (la meta es 3 segundos); no cuenta lo que se espera a que alguien pulse el botón
    estado('Calculando con los ficheros de Séneca…', false, false);
    try {
      var res = await G.CuentasCarga.cargar({ centro: C, privada: o.privada, datosCentro: { nombre: '', codigo: '' }, quiere: o.quiere, clave: o.clave });
      if (!res.ok || o.quiere.some(function (q) { return !res[q]; })) throw conEntradas(new Error('Las cuentas no han terminado bien.'), res);
      if (!o.cursoLibre && o.curso !== res.curso) throw conEntradas(new Error('Este curso no se calcula aquí: se ven los datos de la última puesta al día.'), res);
      if (o.usar) o.usar(res, o.lineaHora(res.hora).replace(/^Datos/, 'Datos de Séneca'));
      var ms = Math.round(tPrograma + performance.now() - T_TODO);
      var versionPie = $('version');
      if (versionPie) versionPie.textContent += ' · cuentas aquí ' + ms + ' ms';   // la medida, sin molestar
      /* Solo se ve el recuadro si hay algo que la persona deba saber. */
      var avisos = [];
      if (res.sinExpedientes) avisos.push('faltan los expedientes de Primaria y Secundaria');
      if (res.faltan.length) avisos.push('faltan datos que deja la aplicación (' + res.faltan.length + ')');
      if (ms > 3000) avisos.push('ha tardado más de 3 segundos (' + Math.round(ms / 100) / 10 + ' s)');
      estado(avisos.length ? 'Datos de Séneca al momento, pero ' + avisos.join(' y ') + ': puede que algo no coincida con lo de siempre.' : 'Datos de Séneca al momento (' + ms + ' ms).', false, avisos.length > 0);
      /* Solo cifras, para que Google compare (comprobación `navegador-cuentas-igual`). Si no se puede escribir, no pasa nada. */
      if (!o.sinResumen) try { await o.privada.escribirJson('_navegador-cuentas.json', { formato: 1, hora: new Date().toISOString(), version: res.version, curso: res.curso, horaSeneca: res.hora, sinExpedientes: res.sinExpedientes, faltan: res.faltan, ms: ms, resumen: res.resumen }); } catch (e) { /* sin él, la comprobación espera */ }
      return res;
    } catch (e) {   // se queda lo de siempre, y la página dice por qué
      fallo(e);
      /* docs/224: para guardar por cambios no hacen falta las cuentas: si ya había entradas, se devuelven (marcadas) y la página guarda igual. */
      if (o.paraGuardar && e && e.entradas) return { entradas: e.entradas, curso: e.curso || '', conFallo: true };
    }
  }
  function conEntradas(e, res) { if (res && res.entradas) { e.entradas = res.entradas; e.curso = res.curso; } return e; }

  /* docs/217, parte 2: cuando la web ya guarda en la carpeta de cambios (existe la subcarpeta `cambios`), «Quién viene», la mesa, «Estadísticas», «Documentos» y «Tránsito» se ven siempre, pero para guardar hace falta la carpeta CENTRO DE DATOS elegida en este
     navegador. Sin ella, los botones que guardan se ven y no hacen nada: al pulsar uno sale este aviso (no un error). Al elegir la carpeta, la pantalla se puede usar como siempre, sin recargar. Aquí no hay «Ahora no»: lo que se enseña es solo para mirar. */
  var TEXTO_GUARDAR = 'Para guardar aquí, elige una vez la carpeta CENTRO DE DATOS.';
  var TEXTO_SIN_NAVEGADOR = 'Para guardar aquí hace falta Chrome en un ordenador con acceso a la carpeta CENTRO DE DATOS. Mientras tanto solo se puede mirar.';
  var TEXTO_NO_LEIDA = 'La carpeta CENTRO DE DATOS ya está elegida, pero ahora no se ha podido leer. Vuelve a cargar la página; si sigue igual, mira la causa de arriba.';
  var guardando = false;   // una sola espera de carpeta a la vez
  var elegida = false;     // docs/224: la carpeta ya está elegida y abierta en este navegador: el aviso de elegirla no es verdad
  function avisarGuardar() {
    if (elegida) return TEXTO_NO_LEIDA;   // la línea de arriba ya dice por qué falló; no se pisa
    var ok = typeof G.showDirectoryPicker === 'function';
    estado(ok ? TEXTO_GUARDAR : TEXTO_SIN_NAVEGADOR, false, true);
    var b = $('elegirCentro'), n = $('ahoraNo');
    if (n) n.hidden = true;
    if (b) b.hidden = !ok || !guardando;
    return TEXTO_GUARDAR;
  }
  /* Un control que bloquea lo que se guardaría por cambios (`funciones`: { nombre: 1 }; null = todo) y deja pasar el resto a `otro` (el de peticiones, o null). Tiene la forma de los controles de escritura: entradas(), pedir(), cargar(). */
  function bloquear(otro, funciones) {
    return {
      entradas: function () { return otro ? otro.entradas() : []; },
      cargar: function (d) { return otro ? otro.cargar(d) : Promise.resolve(); },
      lectura: function () { return otro && otro.lectura ? otro.lectura() : { hay: false }; },
      pedir: function (fn, args) {
        if (otro && funciones && !funciones[fn]) return otro.pedir(fn, args);
        var texto = avisarGuardar();
        return Promise.resolve({ id: 'sin-carpeta', funcion: fn, args: args, estado: 'fallida', resultado: null, aplicada: '', error: texto });
      }
    };
  }
  /* `o`: { arranque (las opciones de `arrancar`), alListo(res) (cuando hay carpeta y las cuentas están hechas: activa el guardado) }. No espera a nadie: la pantalla ya está pintada. */
  async function guardar(o) {
    guardando = false; elegida = false;
    if (typeof G.showDirectoryPicker !== 'function') { avisarGuardar(); return; }
    try { await cargarPrograma(); } catch (e) { fallo(e); return; }
    var C = G.CentroDatosWeb, r = await C.recordada();
    async function seguir(conectada) { var res = await arrancar(Object.assign({}, o.arranque, { paraGuardar: true }, conectada ? { conectada: true } : {})); if (res && res.entradas) { if (!res.conFallo) estado('', false, false); await o.alListo(res); } }
    if (r.estado === 'abierta') { elegida = true; await seguir(); return; }
    guardando = true;
    avisarGuardar();
    $('elegirCentro').textContent = r.estado === 'permiso' ? 'Dar permiso a la carpeta CENTRO DE DATOS' : 'Elegir la carpeta CENTRO DE DATOS';
    $('elegirCentro').onclick = async function () {
      if (!(await C.conectar(r))) { estado('Esa carpeta no es la del Centro de datos. Elige la carpeta CENTRO DE DATOS.', true, true); $('elegirCentro').hidden = false; return; }
      $('elegirCentro').hidden = true; guardando = false; elegida = true;
      await seguir(true);
    };
  }

  G.NavegadorCuentas = { arrancar: arrancar, debeArrancar: debeArrancar, guardar: guardar, bloquear: bloquear, avisarGuardar: avisarGuardar, TEXTO_GUARDAR: TEXTO_GUARDAR, PROGRAMA: PROGRAMA, activado: function () { return ACTIVADO; } };
})();
