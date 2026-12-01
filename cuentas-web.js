/* Las cuentas en el navegador (instrucción 171, tramo 2): con los ficheros de Séneca (que da centro-datos-web.js) y el programa de las cuentas (cuentas-programa.js, salido de los .gs) monta la tabla del alumnado, los avisos,
   el cuadre de Séneca contra Jefatura, la comprobación de la matrícula, el censo NEAE y los expedientes, en la memoria de la página. Las reglas son las mismas líneas de los .gs: aquí no se reescribe ninguna.
   `calcular(entradas)`: entradas = { carpetas: { 'Datos de matrícula': [{ nombre, bytes, fecha }], 'Expedientes Primaria': [...], 'Expedientes Secundaria': [...] },
   notas: { 'EV 1º ESO': filas } (el cuaderno de notas), clave (la ficha de un alumno), hojas: { nombre: filas } (lo que el programa lee de pestañas: el reparto de la mesa, las correcciones…; hasta la fila 172 lo deja Google), centro: { nombre, codigo }, curso, preparar(mundo, programa) (solo para pruebas) }.
   Devuelve { hojas: { ALUMNADO, AVISOS, MATRÍCULA… : filas }, ms }. Hace dos vueltas, como la puesta al día de siempre: la primera deja la tabla con la que la segunda cruza el reparto de la mesa. */
(function () {
  'use strict';
  var G = typeof window !== 'undefined' ? window : globalThis;
  var SALIDAS = ['ALUMNADO', 'AVISOS', 'NEAE', 'PRIMARIA', 'SECUNDARIA', 'MATRÍCULA', 'HISTORIAL', 'CUADRE PERSONAS', 'CUADRE MATERIAS', 'CUADRE CONTROLES'];

  /* Las pestañas del cuaderno que el programa LEE y que no salen de los ficheros de Séneca: lo que escriben las personas y lo que sabe BD Alumnado (reparto de la mesa, correcciones, oferta, notas, revisado…). Hasta la fila 172 las deja
     Google; la web las pasa en `hojas`. Más el cuaderno de notas de la evaluación («EV 1º ESO»…), que es otro libro. Una prueba (pruebas/cuentas-navegador.mjs) avisa si el programa empieza a leer una pestaña que no está aquí. */
  var ENTRADAS = ['OFERTA', '_excel_jefatura', '_mesa_marcas', '_mesa_modelos', '_codigos_excel', '_notas', '_correcciones', '_revisados', '_transito', '_centro'];

  /* El programa montado sobre el mundo en memoria, con las pestañas y los ficheros que dé `entradas` (el mismo montaje de `calcular`, para quien tiene que ejecutar otra función del programa: web/cambios-ejecutar.js). Devuelve { mundo, P }. */
  function montar(entradas) {
    if (!G.CuentasMundo || !G.CuentasPrograma) throw new Error('Faltan cuentas-mundo.js o cuentas-programa.js.');
    var mundo = G.CuentasMundo.crear({ carpetas: entradas.carpetas, centro: entradas.centro, curso: entradas.curso });
    var hojas = entradas.hojas || {};
    /* `_centro` (el nombre y los datos del centro) ya existe con lo que se pasó en `centro`: lo de Google manda. Lo mismo con `_cursos` (qué curso está en marcha o en preparación), que solo pasa quien ejecuta funciones de escritura (web/cambios-ejecutar.js). */
    Object.keys(hojas).forEach(function (n) { if (!mundo.libro.hojas[n]) mundo.libro.insertSheet(n); if (!mundo.libro.hojas[n].filas.length || n === '_centro' || n === '_cursos') mundo.libro.hojas[n].filas = JSON.parse(JSON.stringify(hojas[n])); });
    var P = G.CuentasPrograma(mundo.A);
    P.poner('avisar_', function () {});
    /* El cuaderno de notas de la evaluación («EV 1º ESO»…) es otro libro: el programa lo pide por su identificador. */
    if (entradas.notas && Object.keys(entradas.notas).length) {
      var libroNotas = { getName: function () { return 'Cuaderno de notas'; }, getSheetByName: function (n) { var f = entradas.notas[n]; return f ? { getDataRange: function () { return { getValues: function () { return f; } }; } } : null; } };
      var abrir = mundo.A.SpreadsheetApp.openById;
      mundo.A.SpreadsheetApp.openById = function (id) { return id === 'NOTAS' ? libroNotas : abrir(id); };
      mundo.A.DriveApp.getFileById = function (id) { return { getId: function () { return id; }, getName: function () { return 'Cuaderno de notas'; }, getLastUpdated: function () { return new Date(entradas.notasFecha || 0); }, getMimeType: function () { return 'application/vnd.google-apps.spreadsheet'; } }; };
      P.poner('centroIdNotas_', function () { return 'NOTAS'; });
    }
    return { mundo: mundo, P: P };
  }

  function calcular(entradas) {
    var t0 = Date.now();
    var montado = montar(entradas), mundo = montado.mundo, P = montado.P, hojas = entradas.hojas || {};
    if (typeof entradas.preparar === 'function') entradas.preparar(mundo, P);
    P.leer('cargarHistorico')();
    var ok = P.leer('construirAlumnado')() && P.leer('construirAlumnado')();
    var cuadre = ok ? P.leer('escribirCuadre_')() : null;   // el cuadre va pegado a la tabla: su dato solo existe en la memoria de esa vuelta
    /* El listado de la web nueva (ListadoWeb.gs): las mismas filas [clave, nombre, unidad, máscara] que deja Google en `_listado-<curso>.json`, hechas con la tabla de ahora. */
    var quiere = entradas.quiere || ['listado'], curso = entradas.curso || '26-27';
    var listado = null, ligero = null;
    if (ok && (quiere.indexOf('listado') !== -1 || quiere.indexOf('ficha') !== -1)) { try { ligero = P.leer('alumnadoLigero_')(curso); } catch (e) { ligero = null; } }
    if (ligero && quiere.indexOf('listado') !== -1) { try { listado = P.leer('listadoWebFilas_')(ligero.alumnos); } catch (e) { listado = null; } }
    /* La ficha de UN alumno (FichaWeb.gs): el mismo registro que deja Google en `_ficha-<curso>-<unidad>.json`. */
    /* Filas 228 a 230: los PDF que se hacen en el navegador (PendientesWeb.gs, ListadosWeb.gs) leen también las pestañas que dejan las funciones que escriben (`_tutores`, «PLAN B PLANTILLA», el reparto de la mesa…): se ponen DESPUÉS de las cuentas para no tocarlas. */
    var escrituraPuesta = false;
    function ponerEscritura() {
      if (escrituraPuesta) return; escrituraPuesta = true;
      var esc = entradas.hojasEscritura || {};
      Object.keys(esc).forEach(function (n) { if (!mundo.libro.hojas[n]) mundo.libro.insertSheet(n); if (!mundo.libro.hojas[n].filas.length) mundo.libro.hojas[n].filas = JSON.parse(JSON.stringify(esc[n])); });
    }
    var informeAlumno = null;
    var ficha = null;
    if (ligero && quiere.indexOf('ficha') !== -1 && entradas.clave) {
      try {
        var alumno = ligero.alumnos.filter(function (x) { return x.clave === entradas.clave; })[0];
        if (alumno) ficha = { unidad: alumno.unidad || '', curso: alumno.curso || '', registro: P.leer('fichaWebRegistro_')(alumno, P.leer('webFichaExtra')(curso), P.leer('webHistoricoCursos')(curso), P.leer('fichaWebMaterias_')()) };
        /* Fila 230: si le corresponden hojas de pendientes, se dejan hechas las de este alumno (ListadosWeb.gs) para que «Preparar» las dibuje al momento, sin pedírselas a Google. */
        if (ficha && ficha.registro.informes && ficha.registro.informes.length) { try { ponerEscritura(); informeAlumno = P.leer('informeAlumnoWeb_')(alumno.nombre, alumno.unidad); } catch (e) { informeAlumno = { ok: false, motivo: String((e && e.message) || e).slice(0, 200) }; } }
      } catch (e) { ficha = null; }
    }
    /* «Revisión» de la web nueva (RevisionWeb.gs): la lectura `webRevision` (avisos, matrícula, cuadre, cambios para Séneca), las tres tablas del cuadre y la oferta, como los deja Google en `_revision-<curso>.json`. */
    var revision = null;
    if (ok && (quiere.indexOf('revision') !== -1 || quiere.indexOf('hoy') !== -1)) {
      try {
        try { P.leer('escribirCambiosSeneca_')(); } catch (e) { /* sin el mundo de la mesa, la lista de cambios queda vacía */ }
        revision = { rev: P.leer('revisionDatos_')(curso), cuadre: P.leer('revisionWebCuadre_')(curso), oferta: P.leer('revisionWebOferta_')(curso) };
      } catch (e) { revision = null; }
    }
    /* «Hoy» (HoyWeb.gs): de las lecturas que lee la portada, la que sale de la tabla es `rev` (los contadores de avisos, matrícula, cuadre y cambios); las demás (calendario, admisión, documentos, mesa, tránsito) siguen siendo de Google. */
    var hoy = null;
    if (revision && quiere.indexOf('hoy') !== -1) { try { hoy = { rev: P.leer('hoyWebRecorte_')('rev', revision.rev) }; } catch (e) { hoy = null; } }
    /* «Estadísticas» (EstadisticasWeb.gs): los datos del curso y las materias, como los deja Google en `_estadisticas-datos-<curso>.json` y `_estadisticas-materias-<curso>.json`. */
    var estadisticas = null;
    if (ok && quiere.indexOf('estadisticas') !== -1) {
      try { estadisticas = { datos: P.leer('webEstadisticasCurso')(curso), materias: P.leer('webEstadisticasMaterias')(curso) }; } catch (e) { estadisticas = null; }
    }
    /* Fila 226: los informes por unidad de la ESO (InformesWeb.gs), con las columnas, las filas, la leyenda y la huella de cada unidad: lo que dibuja web/pdf-informes.js. Si falla, `error` dice por qué (no se pierde en silencio). */
    var pendientes = null, listadosMesa = null;
    if (ok && quiere.indexOf('pendientes') !== -1) {   // fila 228: las relaciones de pendientes y las hojas de «enterado» y de seguimiento
      try { ponerEscritura(); pendientes = P.leer('pendientesWebModelo_')(); } catch (e) { pendientes = { error: String((e && e.message) || e).slice(0, 200), relaciones: { ESO: null, BACH: null } }; }
    }
    if (ok && quiere.indexOf('mesa') !== -1) {   // fila 230: los listados por grupo de la mesa
      try { ponerEscritura(); listadosMesa = P.leer('listadosMesaWebModelo_')(); } catch (e) { listadosMesa = { error: String((e && e.message) || e).slice(0, 200), listados: [] }; }
    }
    var informes = null, informesBac = null;   // fila 227: los de Bachillerato, con las mismas reglas
    if (ok && quiere.indexOf('informes') !== -1) {
      try { informes = P.leer('informesWebUnidades_')('ESO'); } catch (e) { informes = { etapa: 'ESO', unidades: [], error: String((e && e.message) || e).slice(0, 200) }; }
      try { informesBac = P.leer('informesWebUnidades_')('BACH'); } catch (e) { informesBac = { etapa: 'BACH', unidades: [], error: String((e && e.message) || e).slice(0, 200) }; }
    }
    var resumen = ok ? P.leer('cuentasResumen_')(mundo.libro, cuadre) : null;   // solo cifras: lo que la web deja en `_navegador-cuentas.json` para que Google lo compare con el suyo
    var salida = {};
    SALIDAS.forEach(function (n) { salida[n] = mundo.libro.hojas[n] ? mundo.libro.hojas[n].filas : []; });
    var faltan = ENTRADAS.filter(function (n) { return !hojas[n]; });   // las que no se han pasado: la tabla sale como si estuvieran vacías, y la página lo tiene que decir
    return { ok: ok === true, faltan: faltan, listado: listado, revision: revision, hoy: hoy, estadisticas: estadisticas, informes: informes, informesBac: informesBac, pendientes: pendientes, mesa: listadosMesa, informeAlumno: informeAlumno, ficha: ficha, resumen: resumen, version: P.leer('VERSION_BD'), hojas: salida, cuadre: cuadre ? { sinExplicar: cuadre.sinExplicar, personas: cuadre.personas, materias: cuadre.materias, controles: cuadre.controles } : null, ms: Date.now() - t0 };
  }

  G.CuentasWeb = { SALIDAS: SALIDAS, ENTRADAS: ENTRADAS, montar: montar, calcular: calcular };
})();
