/* De la carpeta a la tabla (instrucción 171, tramo 4): junta lo que hay en la carpeta «CENTRO DE DATOS» (centro-datos-web.js) y lo que deja Google en la carpeta privada de la web nueva (`_cuentas-entradas.json`, CuentasEntradas.gs)
   y hace las cuentas (cuentas-web.js). Todo en la memoria de la página: nada de alumnos se guarda en el ordenador.
   `cargar({ centro, privada })`: `centro` = CentroDatosWeb (ya abierta) y `privada` = CarpetaWeb (la carpeta privada, ya abierta). Devuelve { ok, hojas, cuadre, faltan, hora, ficheros, sinExpedientes, ms } o lanza un error con un texto para la persona. */
(function () {
  'use strict';
  var G = typeof window !== 'undefined' ? window : globalThis;
  var FICHERO_ENTRADAS = '_cuentas-entradas.json';
  var CLAVES = { alumnado: true, matricula: true, 'censo-neae': true };   // lo que el programa lee de Séneca para la tabla (los expedientes, aparte)
  var CARPETA_DATOS = 'Datos de matrícula';

  /* Las fechas viajan como { "$f": milisegundos }: se devuelven a fechas. */
  function revivir(x) {
    if (Array.isArray(x)) return x.map(revivir);
    if (x && typeof x === 'object') {
      if (Object.keys(x).length === 1 && typeof x['$f'] === 'number') return new Date(x['$f']);
      var o = {}; Object.keys(x).forEach(function (k) { o[k] = revivir(x[k]); }); return o;
    }
    return x;
  }

  /* Las entradas del índice que se llevan a las cuentas: de Séneca, de un fichero, y del curso en marcha las de matrícula. Las de un periodo o de un alumno, no. */
  function entradasQueSeUsan(indice) {
    var C = G.CentroDatosWeb;
    return C.ficherosDeSeneca(indice).filter(function (e) {
      if (!CLAVES[String(e.clave || '')]) return false;
      if (String(e.alumno || '').trim() || String(e.periodo || '').trim()) return false;
      if (e.clave === 'matricula' && indice.cursoActual && String(e.cursoEscolar || '') && String(e.cursoEscolar) !== String(indice.cursoActual)) return false;
      return true;
    });
  }

  /* Fila 233: el Centro de datos nombra la matrícula de la ESO y la de Bachillerato sin el curso (`MatOMCMatr1ºESO.csv`) y el programa de las cuentas solo reconoce un fichero de matrícula si su nombre lo lleva.
     Cuando el índice dice de qué curso es y el nombre no lo lleva, se le pone («MatOMCMatr1ºESO-26-27.csv»). Solo cambia el nombre que ve el programa de las cuentas: el fichero de la carpeta no se toca. */
  function nombreParaLasCuentas(e) {
    var n = String(e.fichero), curso = String(e.cursoEscolar || '');
    if (e.clave !== 'matricula' || !curso || !/\.csv$/i.test(n) || n.indexOf(curso) !== -1) return n;
    return n.replace(/\.csv$/i, '-' + curso + '.csv');
  }

  async function cargar(o) {
    var C = o.centro, privada = o.privada;
    var t0 = Date.now();
    var indice = await C.leerIndice();
    var est = C.estado(indice);
    if (!est.ok) throw new Error(est.motivo);
    var usadas = entradasQueSeUsan(indice);
    if (!usadas.some(function (e) { return e.clave === 'alumnado'; })) throw new Error('En el Centro de datos no está el listado del alumnado.');
    var ficheros = [];
    for (var i = 0; i < usadas.length; i++) {
      var e = usadas[i];
      ficheros.push({ nombre: nombreParaLasCuentas(e), bytes: new Uint8Array(await C.leerBytes(e)), fecha: Date.parse(String(e.subido || '')) || 0 });
    }
    /* Los expedientes de Primaria y Secundaria: ficheros de un solo alumno. Su lista es `indice-alumnos.json` y están en `alumnos/<clave>/` (contrato del Centro de datos, «Los ficheros de un solo alumno»). */
    var expedientes = { 'Expedientes Primaria': [], 'Expedientes Secundaria': [] }, hayExpedientes = false;
    try {
      var ia = await C.leerJsonRaiz('indice-alumnos.json');
      var lista = (ia.listados || []).filter(function (e) { return e && e.fichero && (e.clave === 'expediente-primaria' || e.clave === 'expediente-secundaria'); });
      hayExpedientes = true;
      for (var k = 0; k < lista.length; k += 25) {
        await Promise.all(lista.slice(k, k + 25).map(async function (e) {
          var f = { nombre: String(e.fichero), bytes: new Uint8Array(await C.leerBytes({ fichero: e.fichero, ruta: e.ruta || ('alumnos/' + e.clave + '/' + e.fichero) })), fecha: Date.parse(String(e.subido || '')) || 0 };
          expedientes[e.clave === 'expediente-secundaria' ? 'Expedientes Secundaria' : 'Expedientes Primaria'].push(f);
        }));
      }
    } catch (err) { hayExpedientes = false; }   // sin esa lista no se sabe qué expedientes hay: se calcula sin ellos y se dice
    var entradas = { hojas: {}, hojasEscritura: {}, notas: {} };
    try { var j = revivir(await privada.leerJson(FICHERO_ENTRADAS)); entradas = { hojas: j.hojas || {}, hojasEscritura: j.hojasEscritura || {}, notas: j.notas || {}, hora: j.hora || '' }; } catch (err) { /* sin el fichero de Google se calcula sin él y se dice (`faltan`) */ }
    var carpetas = {}; carpetas[CARPETA_DATOS] = ficheros;
    if (hayExpedientes) { carpetas['Expedientes Primaria'] = expedientes['Expedientes Primaria']; carpetas['Expedientes Secundaria'] = expedientes['Expedientes Secundaria']; }
    /* Lo que necesita web/cambios-ejecutar.js para correr funciones de Google en esta página: los ficheros de Séneca ya leídos y las pestañas (las de las cuentas y las de las funciones que escriben). Solo en la memoria de la página. */
    var paraGuardar = { carpetas: carpetas, centro: o.datosCentro, hojas: Object.assign({}, entradas.hojas, entradas.hojasEscritura), notas: entradas.notas };
    var r;
    /* docs/224: guardar por cambios solo necesita estas entradas, no las cuentas: si las cuentas fallan, el error las lleva (`entradas`, `curso`) para que la página pueda guardar igual. */
    try { r = G.CuentasWeb.calcular({ carpetas: carpetas, hojas: entradas.hojas, hojasEscritura: entradas.hojasEscritura, notas: entradas.notas, centro: o.datosCentro, quiere: o.quiere, clave: o.clave, curso: indice.cursoActual || undefined }); }
    catch (err) { try { err.entradas = paraGuardar; err.curso = indice.cursoActual || '26-27'; } catch (e2) { /* un error que no se deja tocar sigue su camino */ } throw err; }
    r.curso = indice.cursoActual || '26-27';
    r.hora = C.horaDeLosDatos(indice, usadas);
    r.entradas = paraGuardar;
    r.hojasEscritura = entradas.hojasEscritura;   // las pestañas de las funciones que escriben (web/cambios-ejecutar.js): no entran en las cuentas
    r.ficheros = ficheros.length;
    r.sinExpedientes = !hayExpedientes;
    r.expedientes = { primaria: expedientes['Expedientes Primaria'].length, secundaria: expedientes['Expedientes Secundaria'].length };
    r.ms = Date.now() - t0;
    return r;
  }

  G.CuentasCarga = { cargar: cargar, revivir: revivir, entradasQueSeUsan: entradasQueSeUsan, nombreParaLasCuentas: nombreParaLasCuentas, FICHERO_ENTRADAS: FICHERO_ENTRADAS };
})();
