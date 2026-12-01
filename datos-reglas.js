/* Generado de EscrituraDatosReglas.gs por web/construir-datos-reglas.mjs: no se toca a mano. */
(function (G) {
/*** EscrituraDatosReglas.gs ***/
/*** ================= LAS REGLAS DE «DATOS Y CONFIGURACIÓN»: FECHAS DEL CURSO Y DATOS DEL CENTRO (INSTRUCCIÓN 172, TRAMO 3) =================
 *
 * Como `NotasReglas.gs`, para las fechas del curso (`Calendario.gs`) y los datos del centro (`Centro.gs`): lo que decide qué se puede guardar y lo que devuelve, sin tocar ninguna pestaña. Lo movido aquí desde esos
 * ficheros (los valores de partida del calendario, la comprobación de las fechas, `centroValidar_` y sus listas) no ha cambiado ni una línea. El servidor las usa al escribir; la web nueva las usa (`web/datos-reglas.js`,
 * generado por `web/construir-datos-reglas.mjs`; no se toca a mano). Funciones puras: lo de fuera (si el curso existe o está cerrado, lo guardado, lo que manda el Centro de datos) entra como argumento.
 * Quién entra (equipo) y abrir, cerrar o pasar curso NO están aquí: mandan correos, dan permisos o crean cuadernos, y eso solo lo puede hacer Google.
 *
 * ======================================================== ***/

const CALENDARIO_TAREAS_ = ['admision', 'transito', 'matricula', 'agrupamiento', 'espera', 'inicio'];
const CALENDARIO_HITOS_ = ['certificacionJulio', 'certificacionSeptiembre'];

/* El año en que empieza un curso escolar: '26-27' → 2026. */
function calendarioAnioInicio_(curso) {
  const m = /^(\d{2})-(\d{2})$/.exec(String(curso || ''));
  return m ? 2000 + parseInt(m[1], 10) : new Date().getFullYear();
}

/* Los valores de partida (RUMBO-DE-LA-APP.md, punto 2). Los hitos no llevan fecha de partida. */
function calendarioPorDefecto_(curso) {
  const a = calendarioAnioInicio_(curso), b = a + 1;
  const t = function (clave, n, desde, hasta) { return { clave: clave, n: n, desde: desde, hasta: hasta }; };
  return [
    t('admision', 1, a + '-05-01', a + '-05-31'),
    t('transito', 1, a + '-05-01', a + '-05-31'),
    t('matricula', 1, a + '-07-01', a + '-07-10'),
    t('matricula', 2, a + '-09-01', a + '-09-10'),
    t('agrupamiento', 1, a + '-07-01', a + '-09-30'),
    t('espera', 1, a + '-07-15', b + '-01-31'),
    t('inicio', 1, a + '-09-01', a + '-10-31'),
    t('certificacionJulio', 1, '', ''),
    t('certificacionSeptiembre', 1, '', '')
  ];
}

/* ¿Es una fecha `aaaa-mm-dd` que existe de verdad? (2027-02-30 no.) */
function objetivoFechaValida_(t) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(t));
  if (!m) return false;
  const a = +m[1], mes = +m[2], d = +m[3];
  if (a < 2000 || a > 2100) return false;
  const f = new Date(Date.UTC(a, mes - 1, d));
  return f.getUTCFullYear() === a && f.getUTCMonth() === mes - 1 && f.getUTCDate() === d;
}

const CENTRO_CLAVES_ = ['nombre', 'nombreBusqueda', 'codigo', 'localidad', 'provincia', 'ensenanzas', 'carpetaId', 'idInformes', 'idNotas', 'firma', 'usaExcelJefatura', 'subeMedidas', 'centroDatosId'];
const CENTRO_ENSENANZAS_ = ['ESO', 'BACH'];
const CENTRO_DATOS_ETIQUETAS_ = { nombre: 'El nombre del centro', codigo: 'El código del centro', localidad: 'La localidad', provincia: 'La provincia', firma: 'La firma de los correos' };

function centroValidar_(d) {
  const v = {};
  CENTRO_CLAVES_.forEach(function (k) { v[k] = String(d && d[k] != null ? d[k] : '').trim(); });
  if (!v.nombre) throw new Error('Escribe el nombre del centro.');
  if (v.nombre.length > 120) throw new Error('El nombre del centro es demasiado largo.');
  if (!v.provincia) throw new Error('Escribe la provincia del centro.');
  const ens = v.ensenanzas.split(',').map(function (x) { return x.trim(); }).filter(Boolean);
  if (!ens.length || ens.some(function (e) { return CENTRO_ENSENANZAS_.indexOf(e) === -1; })) throw new Error('Marca al menos una enseñanza (ESO o Bachillerato).');
  v.ensenanzas = ens.join(',');
  /* Instrucción 74: de la carpeta del Centro de datos se puede pegar el enlace entero. */
  v.centroDatosId = (/folders\/([A-Za-z0-9_-]+)/.exec(v.centroDatosId) || [0, v.centroDatosId])[1];
  ['carpetaId', 'idInformes', 'idNotas', 'centroDatosId'].forEach(function (k) {
    if (v[k] && !/^[A-Za-z0-9_-]{20,80}$/.test(v[k])) throw new Error('El identificador «' + v[k].slice(0, 20) + '…» no parece un identificador de Drive.');
  });
  ['usaExcelJefatura', 'subeMedidas'].forEach(function (k) { v[k] = v[k] === 'si' ? 'si' : 'no'; });
  if (!v.nombreBusqueda) v.nombreBusqueda = v.nombre.replace(/^\s*(I\.?E\.?S\.?|C\.?E\.?I\.?P\.?)\s+/i, '').trim();
  return v;
}

/* Guardar las fechas del curso: el curso tiene que existir y no estar cerrado; cada fila, una tarea conocida y fechas `aaaa-mm-dd` reales. Devuelve las filas limpias. */
function calendarioReglaGuardar_(curso, existe, cerrado, filas) {
  if (!existe) throw new Error('No existe el curso "' + curso + '".');
  if (cerrado) throw new Error('El curso ' + curso + ' está cerrado: no se puede cambiar.');
  const validas = CALENDARIO_TAREAS_.concat(CALENDARIO_HITOS_);
  const limpias = [];
  (Array.isArray(filas) ? filas : []).forEach(function (f) {
    const clave = String(f && f.clave || '');
    if (validas.indexOf(clave) === -1) throw new Error('No conozco la tarea «' + clave + '».');
    const n = parseInt(f.n, 10) || 1;
    const desde = String(f.desde || '').trim(), hasta = String(f.hasta || '').trim();
    if (desde && !objetivoFechaValida_(desde)) throw new Error('La fecha «' + desde + '» no es válida (aaaa-mm-dd).');
    if (hasta && !objetivoFechaValida_(hasta)) throw new Error('La fecha «' + hasta + '» no es válida (aaaa-mm-dd).');
    if (desde && hasta && desde > hasta) throw new Error('Una tarea no puede acabar antes de empezar (' + desde + ' – ' + hasta + ').');
    limpias.push({ clave: clave, n: n, desde: desde, hasta: hasta });
  });
  return limpias;
}

/* Las fechas del curso: lo guardado (`guardadas` = [{ clave, n, desde, hasta }]), completado con los valores de partida donde falte una fila. */
function calendarioReglaLeer_(curso, guardadas) {
  const mapa = {};
  (guardadas || []).forEach(function (g) { mapa[g.clave + '|' + g.n] = { clave: g.clave, n: g.n, desde: g.desde, hasta: g.hasta }; });
  const filas = calendarioPorDefecto_(curso).map(function (d) { return mapa[d.clave + '|' + d.n] || d; });
  return { curso: curso, guardado: Object.keys(mapa).length > 0, filas: filas };
}

/* Guardar los datos del centro: no se cambia un cuaderno sin poner en marcha, ni lo que manda el Centro de datos (`camposFijos`, con `actual` = la configuración de ahora). Devuelve la configuración validada. */
function centroReglaGuardar_(datos, esNuevo, actual, camposFijos) {
  if (esNuevo) throw new Error('Este cuaderno aún no está en marcha: usa el asistente de puesta en marcha.');
  (camposFijos || []).forEach(function (k) {
    if (String(datos && datos[k] != null ? datos[k] : '').trim() !== String((actual || {})[k] || '')) {
      throw new Error(CENTRO_DATOS_ETIQUETAS_[k] + ' se cambia en el Centro de datos, no aquí.');
    }
  });
  return centroValidar_(datos);
}

G.DatosReglas = { calendarioGuardar: calendarioReglaGuardar_, calendarioLeer: calendarioReglaLeer_, centroGuardar: centroReglaGuardar_, centroValidar: centroValidar_, porDefecto: calendarioPorDefecto_, CLAVES: CENTRO_CLAVES_ };
if (typeof module !== 'undefined' && module.exports) module.exports = G.DatosReglas;
})(typeof window !== 'undefined' ? window : globalThis);
