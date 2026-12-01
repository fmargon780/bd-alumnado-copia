/* Generado de EscrituraFichaReglas.gs por web/construir-ficha.mjs: no se toca a mano. */
(function (G) {
/*** ================= LAS REGLAS DE LO QUE SE ESCRIBE EN LA FICHA (INSTRUCCIÓN 172, TRAMO 3) =================
 *
 * Como `NotasReglas.gs`, pero para las correcciones del alumno (`Correcciones.gs`) y las marcas de Jefatura (`MesaAlmacen.gs`): lo que decide qué se puede guardar y qué filas cambian, sin tocar ninguna
 * pestaña. El servidor las usa al escribir en `_correcciones` y `_mesa_marcas`; la web nueva las usa (`web/ficha-reglas.js`, generado de este fichero por `web/construir-ficha.mjs`; no se toca a mano) al dejar
 * el cambio en la carpeta. Funciones puras: nada de Apps Script aquí. Los mensajes son los de siempre.
 *
 * ======================================================== ***/

const FICHA_CORR_DATOS_ = ['repPrimaria', 'repetia', 'pil', 'neae', 'medidas'];
const FICHA_CORR_TRAYECTORIA_ = ['repPrimaria', 'repetia', 'pil'];
const FICHA_MARCAS_ = ['conflictivo', 'bilingue', 'exentoFrances'];
const FICHA_NIVELES_BAC_ = ['1º BACH', '2º BACH'];

function fichaNormalizar_(v) {
  return String(v === null || v === undefined ? '' : v)
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/\s*,\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .trim().toLowerCase();
}

function fichaEsBachillerato_(curso) {
  return FICHA_NIVELES_BAC_.indexOf(String(curso === null || curso === undefined ? '' : curso).trim()) !== -1;
}

/* La marca de Jefatura que queda al cambiar un campo (`actual` = la marca de ahora, o nada). */
function fichaReglaMarca_(campo, valor, actual) {
  if (FICHA_MARCAS_.indexOf(campo) === -1) throw new Error('Marca no reconocida.');
  const m = { conflictivo: !!(actual && actual.conflictivo), bilingue: !!(actual && actual.bilingue), exentoFrances: !!(actual && actual.exentoFrances) };
  m[campo] = !!valor;
  return m;
}

/* Lo que acepta cada dato de las correcciones (los mismos valores que admitía la columna). Devuelve el valor limpio ('' = quitar la corrección) o lanza un error. */
function fichaReglaValor_(dato, valor) {
  if (valor === '' || valor === null || valor === undefined || String(valor).trim() === '') return '';
  const t = String(valor).trim();
  if (dato === 'repPrimaria') {
    if (isNaN(Number(t)) || Number(t) < 0 || Number(t) > 9 || Math.floor(Number(t)) !== Number(t)) {
      throw new Error('Las repeticiones en Primaria tienen que ser un número entero, de 0 a 9.');
    }
    return Number(t);
  }
  if (dato === 'repetia' || dato === 'pil') {
    const n = fichaNormalizar_(t);
    if (n === 'si') return 'SÍ';
    if (n === 'no') return 'NO';
    throw new Error('Ese dato solo admite SÍ o NO.');
  }
  return t;
}

/* Lo primero que se comprueba al guardar correcciones de UN alumno: el curso, el alumno, cada dato y cada valor. `conCenso`: el censo de Séneca trae a este alumno (manda sobre NEAE y medidas).
   Devuelve { dato: valor limpio }. */
function fichaReglaCorreccionesValidar_(curso, enMarcha, claveNotas, nombre, cambios, bachillerato, conCenso) {
  if (curso !== enMarcha) throw new Error('Solo se corrige en el curso que está en marcha.');
  if (!claveNotas || !nombre) throw new Error('Falta el alumno.');
  cambios = cambios || {};
  const limpios = {};
  for (const dato in cambios) {
    if (FICHA_CORR_DATOS_.indexOf(dato) === -1) throw new Error('Dato desconocido: ' + dato + '.');
    limpios[dato] = fichaReglaValor_(dato, cambios[dato]);
    if (limpios[dato] === '') continue;
    if (dato === 'pil' && bachillerato) throw new Error('En Bachillerato no existe el PIL.');
    if ((dato === 'neae' || dato === 'medidas') && bachillerato) throw new Error('En Bachillerato el censo de Séneca manda siempre en el NEAE.');
    if ((dato === 'neae' || dato === 'medidas') && conCenso) throw new Error('El censo de Séneca trae este dato: no se corrige a mano.');
  }
  return limpios;
}

/* Qué filas cambian: `existentes` = las correcciones de ese alumno ahora, { dato: { valor, motivo } }. El motivo es obligatorio si queda alguna corrección de repeticiones o PIL.
   Devuelve { escribir: [{ dato, valor, motivo }], borrar: [dato], motivoA: [dato] } (`motivoA`: las demás correcciones de trayectoria, que se quedan con el motivo nuevo). */
function fichaReglaCorreccionesPlan_(limpios, motivo, existentes) {
  motivo = String(motivo || '').trim();
  const de = existentes || {};
  const quedaTrayectoria = FICHA_CORR_TRAYECTORIA_.some(function (d) { return d in limpios ? limpios[d] !== '' : !!de[d]; });
  const tocaTrayectoria = FICHA_CORR_TRAYECTORIA_.some(function (d) { return d in limpios; });
  if (tocaTrayectoria && quedaTrayectoria && !motivo) throw new Error('Escribe el motivo de la corrección.');
  const plan = { escribir: [], borrar: [], motivoA: [] };
  for (const dato in limpios) {
    const nuevo = limpios[dato], previo = de[dato];
    const motivoDato = FICHA_CORR_TRAYECTORIA_.indexOf(dato) !== -1 ? motivo : '';
    if (nuevo === '') { if (previo) plan.borrar.push(dato); continue; }
    if (previo && String(previo.valor) === String(nuevo) && previo.motivo === motivoDato) continue;
    plan.escribir.push({ dato: dato, valor: nuevo, motivo: motivoDato });
  }
  if (tocaTrayectoria && quedaTrayectoria) {
    FICHA_CORR_TRAYECTORIA_.forEach(function (d) {
      const previo = de[d];
      if (!previo || (d in limpios) || previo.motivo === motivo) return;
      plan.motivoA.push(d);
    });
  }
  return plan;
}

/* El motivo que enseña la ficha: el de la corrección de trayectoria más reciente. `deAlumno` = { dato: { valor, motivo, cuando } }. */
function fichaReglaMotivo_(deAlumno) {
  let motivo = '', cuando = '';
  FICHA_CORR_TRAYECTORIA_.forEach(function (d) {
    const x = deAlumno[d];
    if (x && x.motivo && x.cuando >= cuando) { motivo = x.motivo; cuando = x.cuando; }
  });
  if (!motivo && deAlumno.motivo) motivo = deAlumno.motivo.valor;
  return motivo;
}

G.FichaReglas = { marca: fichaReglaMarca_, valor: fichaReglaValor_, validar: fichaReglaCorreccionesValidar_, plan: fichaReglaCorreccionesPlan_, motivo: fichaReglaMotivo_, esBachillerato: fichaEsBachillerato_, nivelesBac: FICHA_NIVELES_BAC_ };
if (typeof module !== 'undefined' && module.exports) module.exports = G.FichaReglas;
})(typeof window !== 'undefined' ? window : globalThis);
