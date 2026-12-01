/* Generado de AvisosRegla.gs, MatriculaReglas.gs, EscrituraFichaReglas.gs, EscrituraRevisionReglas.gs por web/construir-revision.mjs: no se toca a mano. */
(function (G) {
/*** AvisosRegla.gs ***/
/*** ================= REGLA COMÚN AL SERVIDOR Y AL NAVEGADOR: LOS AVISOS QUE DEPENDEN DE LO CORREGIDO EN LA FICHA (INSTRUCCIÓN 109) =================
 *
 * docs/NAVEGADOR-4-AVISOS-AL-MOMENTO.md y docs/NAVEGADOR-AVISOS.md (la clasificación de todos los avisos). Tres avisos dependen de lo que una persona corrige en la ficha («Rep. Primaria (corregido)» y «Repetía el año pasado
 * (corregido)»); son los tipos W. Aquí viven escritos UNA vez: `componerAlumnado` (la tabla) y la página (al corregir) llaman a estas mismas funciones, con el mismo texto letra por letra. Como `PilRegla.gs`, va en el programa del
 * servidor y dentro de la página (`manifiesto.json` → `reglas`): solo funciones puras. `pruebas/reglas-compartidas.mjs` lo comprueba.
 *
 * Cada función devuelve un aviso { curso, grupo, alumno, aviso, detalle } o null. `a`: { curso, unidad, nombre }.
 *
 * ======================================================== ***/

/* Las dos constantes de texto del tercer aviso (copias de Secundaria.gs y BaseHojas.gs: `pruebas/avisos-al-momento.mjs` vigila que sean iguales). */
const AVISOS_CARPETA_SECUNDARIA_ = 'Expedientes Secundaria';
const AVISOS_PREFIJO_EXP_SEC_ = 'RegDetExpEle SEC';

/* Los tipos W, en el orden en que los produce la tabla. */
const AVISOS_TIPOS_W_ = ['Va por detrás de su edad y no sabemos por qué', 'Puede ser PIL y no se puede saber aquí', 'Hace falta su expediente de Secundaria'];

function avisoVaPorDetras_(a, sinLocalizar, incorporacionNormal) {
  if (!(sinLocalizar !== '' && sinLocalizar > 0 && !incorporacionNormal)) return null;
  return { curso: a.curso, grupo: a.unidad, alumno: a.nombre,
    aviso: 'Va por detrás de su edad y no sabemos por qué',
    detalle: 'Le faltan ' + sinLocalizar + ' año(s) que ninguna de nuestras fuentes explica. ' +
      'Puede que repitiera en otro centro, o que se incorporara tarde al sistema educativo ' +
      'español. Mientras no se sepa, su PIL sale como "' + PIL_POR_EDAD + '". ' +
      'Si lo averiguas, escribe el número bueno en "Rep. Primaria (corregido)".' };
}

function avisoPuedeSerPil_(a, puedeSerPil, suspPasado, sinLocalizar) {
  if (!puedeSerPil) return null;
  return { curso: a.curso, grupo: a.unidad, alumno: a.nombre,
    aviso: 'Puede ser PIL y no se puede saber aquí',
    detalle: 'El año pasado suspendió ' + suspPasado + ' materias, y le falta ' +
      sinLocalizar + ' año que ninguna de nuestras fuentes explica. Si ese año lo ' +
      'perdió repitiendo el curso pasado en otro centro, no podía volver a repetirlo ' +
      'y es PIL. Míralo en Séneca: si el año pasado estaba repitiendo, escribe SÍ en ' +
      'la columna amarilla "Repetía el año pasado (corregido)"; si no, escribe NO.' };
}

/* `d`: { expSec (hay expediente de Secundaria), cursoPasadoSinDato, sinLocalizar, pil (el de la regla, antes de lo escrito a mano) }. */
function avisoHaceFaltaSecundaria_(a, d) {
  if (!(!d.expSec && a.curso !== '1º' &&
        ((d.sinLocalizar !== '' && d.sinLocalizar > 0) || d.cursoPasadoSinDato || d.pil === PIL_SIN_DATO_))) return null;
  return { curso: a.curso, grupo: a.unidad, alumno: a.nombre,
    aviso: 'Hace falta su expediente de Secundaria',
    detalle: 'Su trayectoria en la ESO no cuadra con lo que ve el histórico de este centro' +
      ((d.sinLocalizar !== '' && d.sinLocalizar > 0)
        ? ', y le falta ' + d.sinLocalizar + ' año que nada explica' : '') +
      '. Descarga de Séneca su expediente académico de Secundaria y déjalo en la ' +
      'subcarpeta "' + AVISOS_CARPETA_SECUNDARIA_ + '", con el nombre "' + AVISOS_PREFIJO_EXP_SEC_ + ' ' +
      a.nombre + '.csv". Ese fichero trae sus años en otros institutos y cierra el caso solo.' };
}

/* Los tres avisos W de un alumno con lo corregido en la ficha (`man`: { repPrimaria, repetia }), a partir de su base (`pilBaseDeFila_`, con los datos de los avisos). Devuelve la lista (puede estar vacía) o null si la
   base no trae lo que hace falta (tabla hecha con una versión anterior): entonces no se puede recalcular y se quedan los de la tabla. */
function avisosWDeAlumno_(a, b, man) {
  if (!b || b.expSec === undefined) return null;
  const d = pilEntradaDe_(b, man), t = pilTotalesDe_(b, man.repPrimaria), r = pilDeAlumno_(d);
  const sal = [];
  const v = avisoVaPorDetras_(a, t.sinLocalizar, b.incorporacionNormal);
  if (v) sal.push(v);
  const p = avisoPuedeSerPil_(a, r.puedeSerPil, b.suspPasado, t.sinLocalizar);
  if (p) sal.push(p);
  const h = avisoHaceFaltaSecundaria_(a, { expSec: b.expSec, cursoPasadoSinDato: b.cursoPasadoSinDato, sinLocalizar: t.sinLocalizar, pil: r.pil });
  if (h) sal.push(h);
  return sal;
}

/* La clave con la que se marca «Revisado, no es error» (misma cuenta que `claveRevisionAviso_` de Revision.gs, con la misma normalización que `normalizar`). */
function avisoNormalizar_(v) {
  const t = String(v === null || v === undefined ? '' : v);
  /* Instrucción 110: la cuenta de la matrícula normaliza los mismos nombres de materia una y otra vez; se recuerdan (con tope) y sale el mismo resultado. */
  let r = AVISO_NORM_MEMO_[t];
  if (r !== undefined) return r;
  r = t.normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/\s*,\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .trim().toLowerCase();
  if (AVISO_NORM_MEMO_N_ > 20000) { AVISO_NORM_MEMO_ = Object.create(null); AVISO_NORM_MEMO_N_ = 0; }
  AVISO_NORM_MEMO_[t] = r;
  AVISO_NORM_MEMO_N_++;
  return r;
}
var AVISO_NORM_MEMO_ = Object.create(null);
var AVISO_NORM_MEMO_N_ = 0;

function avisoClave_(a) {
  return avisoNormalizar_(a.curso) + '|' + avisoNormalizar_(a.alumno) + '|' + avisoNormalizar_(a.aviso) + '|' + avisoNormalizar_(a.detalle);
}

/*** MatriculaReglas.gs ***/
/*** ================= REGLA COMÚN AL SERVIDOR Y AL NAVEGADOR: LAS REGLAS DE LA OFERTA Y DE LA MATRÍCULA (INSTRUCCIÓN 110) =================
 *
 * docs/NAVEGADOR-5-MATRICULA-AL-MOMENTO.md. Partido de Matricula.gs SIN CAMBIAR NI UNA CONDICIÓN: lo que significa cada respuesta de «Quién la cursa», cómo se lee una fila de la pestaña OFERTA, qué columna de un CSV
 * de Séneca es cada materia, a quién le toca cada línea de la oferta, cuántas asignaturas tiene que tener y cómo se leen los códigos de Jefatura. Como `PilRegla.gs` y `AvisosRegla.gs`, va en el programa del servidor
 * y dentro de la página (`manifiesto.json` → `reglas`): solo funciones puras, sin SpreadsheetApp ni nada de fuera; lo que hacía falta de fuera (la oferta ya leída, los códigos del Excel, cómo se abrevia una
 * materia) entra como argumento. `pruebas/reglas-compartidas.mjs` lo comprueba.
 *
 * ======================================================== ***/

/* Los nombres de las pestañas de la oferta y de la base de la matrícula, y las cabeceras de la oferta (antes en Matricula.gs: las usan también las lecturas ligeras de la web). */
const HOJA_OFERTA    = 'OFERTA';
const HOJA_MATRICULA_BASE = '_matricula_base';
const TITULOS_OFERTA = ['Curso', 'Materia (como la escribe Séneca)', 'Quién la cursa',
  'Cuadro de elección', 'Abreviatura', 'Código de Jefatura', 'Columna en ALUMNADO', 'Notas'];

/* Lo que pone la columna MATRÍCULA cuando todo cuadra. */
const MATRICULA_OK   = 'OK';
/* Lo que pone la columna MATRÍCULA cuando la diversificación no cuadra con
   Jefatura: hasta que eso se resuelva, no tiene sentido listar materias. */
const MATRICULA_DIV_PENDIENTE = 'DIV pendiente';
/* Lo que pone la columna MATRÍCULA cuando el alumno no se ha podido emparejar
   con ninguna fila del fichero de Jefatura (y ese curso sí trae fichero): sus
   cuadros de elección solo se han comprobado contando, nunca materia a
   materia, así que puede tener la equivocada sin que se note. Nunca puede
   valer MATRICULA_OK, para que siempre genere fila en MATRÍCULA aunque la
   cuenta le salga bien (docs/EMPAREJAR-NOMBRES-JEFATURA.md). */
const MATRICULA_SIN_JEFATURA = 'Sin reparto definitivo';

/* Las respuestas posibles a "Quién la cursa". Son las del desplegable. */
const OBL_TODOS       = 'Todo el alumnado';
const OBL_ORDINARIO   = 'Todos menos diversificación';
const OBL_DIVER       = 'Solo diversificación';
const OBL_CIENCIAS    = 'Solo Ciencias y Tecnología';
const OBL_HUMANIDADES = 'Solo Humanidades y CC. Sociales';
const OBL_CONDICION   = 'Solo quienes cursan ';

/* Las dos modalidades de Bachillerato (antes en Bachillerato.gs). */
const MODALIDAD_CIENCIAS = 'Ciencias y Tecnología';
const MODALIDAD_HUMANIDADES = 'Humanidades y CC. Sociales';

/* ¿Es un curso de Bachillerato? (misma lista que NIVELES_BAC, BaseHojas.gs: `pruebas/matricula-al-momento.mjs` vigila que sean la misma). */
function matriculaEsBac_(curso) {
  const t = String(curso === null || curso === undefined ? '' : curso).trim();
  return t === '1º BACH' || t === '2º BACH';
}

/* Las filas de la pestaña OFERTA (arrays de 8 textos: curso, materia, quién, cuadro, abreviatura, código de Jefatura, columna, notas) convertidas en líneas: { curso: [línea] }. Cada línea:
   { curso, materia, quien, cuadro, cuantas, abrev, jef: [códigos], columna }. `abreviar`: cómo se abrevia una materia cuando la fila no trae abreviatura. */
function ofertaLineasDeFilas_(datos, abreviar) {
  const porCurso = {};
  const texto = function (v) { return String(v === null || v === undefined ? '' : v).trim(); };
  for (let f = 0; f < datos.length; f++) {
    const curso = texto(datos[f][0]), materia = texto(datos[f][1]);
    if (!curso || !materia) continue;
    const cuadro = texto(datos[f][3]);
    const abrev = texto(datos[f][4]);
    const linea = {
      curso: curso, materia: materia, quien: texto(datos[f][2]) || OBL_TODOS,
      cuadro: cuadro, cuantas: oblCuantasDelGrupo_(cuadro),
      abrev: abrev || abreviar(materia),
      jef: texto(datos[f][5]).split(/[,;·]/).map(function (x) { return x.trim(); })
             .filter(function (x) { return !!x; }),
      columna: texto(datos[f][6])
    };
    if (!porCurso[curso]) porCurso[curso] = [];
    porCurso[curso].push(linea);
  }
  return porCurso;
}

/*** ================= QUÉ ES CADA COLUMNA DE UN CSV ================= ***/

/* Empareja los títulos de un CSV de matrícula con las líneas de la oferta de
   su curso. Devuelve, por columna, la línea que le corresponde o null, y
   además las listas para el aviso "Nombres de materias que no cuadran".

   Primero se busca el nombre exacto. Si no aparece, se prueban dos parecidos,
   y solo se acepta el parecido cuando hay UNA sola candidata:
     - sin lo que va entre paréntesis: "Música (Proyecto Integrado)" y "Música";
     - que el título empiece o acabe por el nombre de la oferta, con el corte en
       un espacio: "Cultura Clásica" encuentra "Cultura Clásica II", pero
       "Matemáticas" NO encuentra "Matemáticas A" y "Matemáticas B" a la vez.
   Cada emparejamiento por parecido se avisa, con los dos nombres.

   Las columnas de materias pendientes de cursos anteriores llevan el curso
   entre paréntesis ("(2º de E.S.O.)", "(1º de Bachillerato") y no son
   materias de este curso: se marcan como PEND. */
function clasificarColumnasRegla_(cab, lineas, iNombre, iUnidad) {
  const cabN = cab.map(avisoNormalizar_);
  const sinPar = function (t) {
    return avisoNormalizar_(String(t === null || t === undefined ? '' : t).replace(/\([^)]*\)/g, ' '));
  };
  const clase = [], usada = {}, aprox = [];
  const porNombre = {};
  for (let i = 0; i < lineas.length; i++) {
    const n = avisoNormalizar_(lineas[i].materia);
    if (!porNombre[n]) porNombre[n] = [];
    porNombre[n].push(lineas[i]);
  }
  const esPend = function (t) {
    return /\(([1-4])º de E\.S\.O\.\)\s*$/.test(t) || t.indexOf('(1º de Bachillerato') > 0 ||
           t.indexOf('(2º de Bachillerato') > 0;
  };

  for (let c = 0; c < cab.length; c++) {
    if (c === iNombre || c === iUnidad || !cab[c]) { clase.push(null); continue; }
    if (esPend(cab[c])) { clase.push({ tipo: 'PEND', titulo: cab[c] }); continue; }
    let lista = porNombre[cabN[c]] || null;
    let porParecido = false;
    if (!lista) {
      /* Sin paréntesis. */
      const objetivo = sinPar(cab[c]);
      let cand = [];
      for (const n in porNombre) if (sinPar(porNombre[n][0].materia) === objetivo) cand.push(n);
      if (cand.length !== 1) {
        /* Empieza o acaba por el nombre de la oferta. */
        cand = [];
        for (const n in porNombre) {
          const t = cabN[c];
          const empieza = t.length > n.length + 1 && t.substring(0, n.length + 1) === n + ' ';
          const acaba = t.length > n.length + 1 && t.substring(t.length - n.length - 1) === ' ' + n;
          if (empieza || acaba) cand.push(n);
        }
      }
      if (cand.length === 1) { lista = porNombre[cand[0]]; porParecido = true; }
    }
    if (!lista) { clase.push({ tipo: 'MATERIA', titulo: cab[c], lineas: [] }); continue; }
    usada[avisoNormalizar_(lista[0].materia)] = true;
    if (porParecido) aprox.push(lista[0].materia + ' → ' + cab[c]);
    clase.push({ tipo: 'MATERIA', titulo: cab[c], lineas: lista });
  }

  /* Lo que la oferta nombra y el CSV no trae (solo importa en las obligatorias
     y en los cuadros que se quedan sin ninguna materia). */
  const sinColumna = [];
  for (const n in porNombre) if (!usada[n]) sinColumna.push(porNombre[n][0].materia);

  return { clase: clase, sinColumna: sinColumna, aprox: aprox, usada: usada };
}

/*** ================= "QUIÉN LA CURSA" Y LOS CUADROS ================= ***/

/* De "Modalidad (elegir 2)" saca el 2. Si no lo dice, es una. */
function oblCuantasDelGrupo_(texto) {
  const m = String(texto || '').match(/\(\s*elegir\s+(\d+)\s*\)/i);
  const n = m ? parseInt(m[1], 10) : 1;
  return isNaN(n) || n < 1 ? 1 : n;
}

/* Traduce lo escrito en "Quién la cursa". */
function oblQuien_(texto) {
  const n = avisoNormalizar_(texto);
  if (n.indexOf('solo diver') === 0) return 'diver';
  if (n.indexOf('todos menos') === 0) return 'ordinario';
  if (n.indexOf('solo quienes cursan') === 0) return 'condicion';
  if (n.indexOf('solo ciencias') === 0) return 'ciencias';
  if (n.indexOf('solo human') === 0) return 'humanidades';
  return 'todos';
}

/* De "Solo quienes cursan Latín" saca "Latín". */
function oblCondicion_(texto) {
  const t = String(texto === null || texto === undefined ? '' : texto).trim();
  if (avisoNormalizar_(t).indexOf('solo quienes cursan') !== 0) return '';
  return t.substring(OBL_CONDICION.length).trim();
}

/* El nombre de un cuadro sin su "(elegir N)". */
function nombreDeCuadro_(cuadro) {
  return String(cuadro || '').split('(')[0].trim().replace(/^Modalidad:\s*/i, '');
}

/*** ================= LO QUE LE TOCA A CADA ALUMNO ================= ***/

/* ¿Esta línea de la oferta le toca a este alumno? 'a' trae diver (ESO),
   modalidad (Bachillerato) y tiene (sus materias). */
function lineaAplica_(l, a) {
  const q = oblQuien_(l.quien);
  if (q === 'todos') return true;
  if (q === 'ordinario') return !a.diver;
  if (q === 'diver') return !!a.diver;
  if (q === 'ciencias') return a.modalidad === MODALIDAD_CIENCIAS;
  if (q === 'humanidades') return a.modalidad === MODALIDAD_HUMANIDADES;
  if (q === 'condicion') return !!a.tiene[avisoNormalizar_(oblCondicion_(l.quien))];
  return true;
}

/*** ========== CUÁNTAS ASIGNATURAS TIENE QUE TENER UN ALUMNO ==========
 *
 * Lo pidió Francisco el 11-sep-2026: "si es de 4º de diversificación tiene que
 * tener 7 asignaturas". El número no hay que escribirlo en ninguna parte: sale
 * de la pestaña OFERTA. Son las obligatorias que le tocan más, por cada cuadro
 * de elección, cuántas hay que elegir. Con la oferta de este curso da 11 en 1º,
 * 2º y 3º de la ESO (8 en diversificación de 3º), 10 en 4º (7 en
 * diversificación) y 10 en los dos cursos de Bachillerato.
 *
 * Se compara con lo que tiene en Séneca: las casillas con MATR, CONV o APRO.
 * El repetidor de 2º de Bachillerato NO rompe la regla: en Séneca su fila
 * conserva el curso entero, con APRO en lo que aprobó el año pasado y MATR en
 * lo que repite, así que suma igual.
 * ================================================================== ***/

/* La cuenta para un perfil concreto de alumno. */
function asignaturasDeUnPerfil_(lineas, a) {
  const vistas = {}, cuadros = {}, cuadroConColumna = {};
  let n = 0;
  for (let i = 0; i < lineas.length; i++) {
    const l = lineas[i];
    if (!lineaAplica_(l, a)) continue;
    const m = avisoNormalizar_(l.materia);
    if (l.cuadro) {
      if (cuadros[l.cuadro] === undefined) cuadros[l.cuadro] = l.cuantas;
      if (!a.existe || a.existe[m]) cuadroConColumna[l.cuadro] = true;
      continue;
    }
    if (vistas[m]) continue;
    vistas[m] = true;
    /* Una obligatoria que Séneca no trae como columna no se le puede exigir a
       nadie: es lo mismo que hace la cuenta de cada alumno. Si no, fallaría un
       curso entero a la vez por un nombre mal escrito en la OFERTA. */
    if (a.existe && !a.existe[m]) continue;
    n++;
  }
  for (const c in cuadros) if (cuadroConColumna[c]) n += cuadros[c];
  return n;
}

/* Cuántas asignaturas le tocan (con las líneas de la oferta de su curso). Devuelve '' cuando no se puede saber. `asignaturasQueLeTocan_(a)` de MatriculaEscribir.gs la llama con la oferta leída. */
function reglaAsignaturasQueLeTocan_(a, lineas) {
  if (!lineas.length) return '';
  /* En Bachillerato, si no se ha identificado la modalidad, se prueban las dos:
     si las dos dan el mismo número (que es lo que pasa ahora), vale igual. */
  if (matriculaEsBac_(a.curso) && !a.modalidad) {
    const c = asignaturasDeUnPerfil_(lineas, { curso: a.curso, tiene: a.tiene, existe: a.existe,
                                               modalidad: MODALIDAD_CIENCIAS });
    const h = asignaturasDeUnPerfil_(lineas, { curso: a.curso, tiene: a.tiene, existe: a.existe,
                                               modalidad: MODALIDAD_HUMANIDADES });
    return c === h ? c : '';
  }
  return asignaturasDeUnPerfil_(lineas, a);
}

/* Un código escrito por Jefatura, en mayúsculas y sin tildes. */
function codigoLimpio_(v) {
  return String(v === null || v === undefined ? '' : v)
    .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim().toUpperCase();
}

/* A qué línea de la oferta de un curso se refiere un código de Jefatura: por
   su código de Jefatura, por su abreviatura o por su nombre. null si a ninguna.
   `ctx.codigosExcel`: { 'grado|CÓDIGO': { materia, estado } } (la pestaña `_codigos_excel`, JefaturaCodigos.gs). */
function reglaLineaDeCodigoJef_(lineas, codigo, ctx) {
  /* Instrucción 49: lo que no sabe la pestaña OFERTA lo puede saber `_codigos_excel` (JefaturaCodigos.gs). Un solo camino. */
  return lineaDeCodigoOferta_(lineas, codigo) || reglaLineaDeCodigoExcel_(lineas, codigo, ctx);
}

/* Lo mismo que `lineaDeCodigoExcel_` (JefaturaCodigos.gs), con el mapa de códigos recibido. */
function reglaLineaDeCodigoExcel_(lineas, codigo, ctx) {
  if (!lineas || !lineas.length) return null;
  const e = ((ctx && ctx.codigosExcel) || {})[lineas[0].curso + '|' + codigoLimpio_(codigo)];
  if (!e || !e.materia) return null;
  const m = codigoLimpio_(e.materia);
  for (let i = 0; i < lineas.length; i++) if (codigoLimpio_(lineas[i].abrev) === m) return lineas[i];
  for (let i = 0; i < lineas.length; i++) if (codigoLimpio_(lineas[i].materia) === m) return lineas[i];
  return null;
}

/* Lo mismo, solo con la pestaña OFERTA (la que manda). */
function lineaDeCodigoOferta_(lineas, codigo) {
  const c = codigoLimpio_(codigo);
  if (!c) return null;
  for (let i = 0; i < lineas.length; i++) {
    const l = lineas[i];
    for (let j = 0; j < l.jef.length; j++) if (codigoLimpio_(l.jef[j]) === c) return l;
  }
  for (let i = 0; i < lineas.length; i++) if (codigoLimpio_(lineas[i].abrev) === c) return lineas[i];
  for (let i = 0; i < lineas.length; i++) if (codigoLimpio_(lineas[i].materia) === c) return lineas[i];
  /* Último recurso: el código es el principio del nombre de la materia, como
     "PSIC" para Psicología o "GEOG" para Geografía. Solo vale si hay UNA
     materia del curso que empiece así (con "MAT" en 2º BACH hay dos, y ahí no
     se adivina). Visto el 10-sep-2026: Jefatura escribe así en Bachillerato. */
  if (c.length >= 3) {
    const cn = avisoNormalizar_(c);
    let unica = null, cuantas = 0;
    for (let i = 0; i < lineas.length; i++) {
      if (avisoNormalizar_(lineas[i].materia).indexOf(cn) === 0) { cuantas++; unica = lineas[i]; }
    }
    if (cuantas === 1) return unica;
  }
  return null;
}

/* Los códigos que Jefatura ha escrito para un alumno, todos juntos: en la ESO
   la religión, la optativa (puede llevar dos, separadas por barra), las
   matemáticas, las cuatro opciones y el idioma; en Bachillerato las cuatro
   casillas MOD1, MOD2, OPT1, OPT2. */
function reglaCodigosDeJefatura_(j, ctx) {
  const salida = [];
  const mete = function (v) {
    String(v === null || v === undefined ? '' : v).split('/').forEach(function (x) {
      const t = x.trim();
      if (t) salida.push(t);
    });
  };
  if (!j) return salida;
  if (j.bac && j.bac.length) { j.bac.forEach(mete); }
  else ['rel', 'opt', 'mat', 'opc1', 'opc2', 'opc3', 'opc4', 'alct'].forEach(function (k) { mete(j[k]); });
  /* Instrucción 49: los códigos que una persona ha marcado «No comparar» no cuentan. */
  return salida.filter(function (c) {
    const e = ((ctx && ctx.codigosExcel) || {})[j.curso + '|' + codigoLimpio_(c)];
    return !(e && e.estado === 'No comparar');
  });
}

/*** ================= EL AVISO «NOMBRES DE MATERIAS QUE NO CUADRAN» (INSTRUCCIÓN 110) ================= ***/

/* El aviso de un curso sobre nombres de materias que no cuadran. Junta los dos
   lados del mismo problema: lo que la oferta nombra y Séneca no trae, y lo que
   Séneca trae, con alumnos dentro, y la oferta no nombra. Devuelve null si
   todo cuadra. `lineas`: la oferta del curso; `contar(c)`: cuánta gente tiene marcada la columna de posición c. Es la regla de `avisoNombresDeMaterias_` (MatriculaComprobar.gs), que también usa la página. */
function reglaAvisoNombresDeMaterias_(curso, apellido, C, lineas, contar) {
  const sobranCols = [];
  for (let c = 0; c < C.clase.length; c++) {
    const k = C.clase[c];
    if (!k || k.tipo !== 'MATERIA' || k.lineas.length) continue;
    const n = contar(c);
    if (n) sobranCols.push(k.titulo + ' (' + n + ')');
  }
  /* De las que la oferta nombra y el CSV no trae, solo importan las
     obligatorias: que una optativa no tenga columna solo quiere decir que este
     año no la coge nadie. Pero si un cuadro entero se queda sin columna, ese
     cuadro deja de comprobarse, y eso sí hay que decirlo. */
  const oblSinColumna = [], deCadaCuadro = {};
  for (let i = 0; i < lineas.length; i++) {
    const l = lineas[i];
    /* En Bachillerato, lo que es de la otra modalidad no es columna de este
       fichero, y es normal. */
    const q = oblQuien_(l.quien);
    if (apellido && ((q === 'ciencias' && apellido !== MODALIDAD_CIENCIAS) ||
                     (q === 'humanidades' && apellido !== MODALIDAD_HUMANIDADES))) continue;
    if (l.cuadro) {
      if (deCadaCuadro[l.cuadro] === undefined) deCadaCuadro[l.cuadro] = 0;
      if (C.usada[avisoNormalizar_(l.materia)]) deCadaCuadro[l.cuadro]++;
    } else if (!C.usada[avisoNormalizar_(l.materia)] && oblSinColumna.indexOf(l.materia) === -1) {
      oblSinColumna.push(l.materia);
    }
  }
  for (const g in deCadaCuadro) if (!deCadaCuadro[g]) oblSinColumna.push('ninguna del cuadro "' + g + '"');

  if (!oblSinColumna.length && !sobranCols.length && !C.aprox.length) return null;
  const partes = [];
  if (oblSinColumna.length) partes.push('LA OFERTA LAS PIDE Y SÉNECA NO LAS TRAE: ' + oblSinColumna.join(', ') + '.');
  if (sobranCols.length) {
    partes.push('SÉNECA LAS TRAE Y LA OFERTA NO LAS NOMBRA (entre paréntesis, cuánta gente las cursa): ' +
                sobranCols.join(', ') + '. A quien las tenga le salen como "sobra" en MATRÍCULA.');
  }
  if (C.aprox.length) partes.push('EMPAREJADAS POR PARECIDO: ' + C.aprox.join(', ') + '.');
  partes.push(sobranCols.length
    ? 'Si es la misma materia escrita de dos maneras, corrige el nombre en la pestaña OFERTA.'
    : 'Corrige el nombre en la pestaña OFERTA para que coincida con el de Séneca.');
  return { curso: curso, grupo: apellido || '', alumno: '',
           aviso: 'Nombres de materias que no cuadran en ' + curso + (apellido ? ' (' + apellido + ')' : ''),
           detalle: partes.join(' ') };
}


/*** EscrituraFichaReglas.gs ***/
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

/*** EscrituraRevisionReglas.gs ***/
/*** ================= LAS REGLAS DE LO QUE SE ESCRIBE EN «REVISIÓN» E «INICIO» (INSTRUCCIÓN 172, TRAMO 3) =================
 *
 * Como `NotasReglas.gs` y `EscrituraFichaReglas.gs`, para «Revisado, no es error» (`RevisionRevisados.gs`), la oferta de materias (`OfertaWeb.gs`) y las respuestas de «Por mirar» (`PorMirar.gs`): lo que decide
 * qué se puede guardar, sin tocar ninguna pestaña. El servidor las usa al escribir; la web nueva las usa (`web/revision-reglas.js`, generado por `web/construir-revision.mjs` con este fichero y los de reglas que
 * necesita; no se toca a mano). Funciones puras: lo de fuera (si el curso está cerrado, las columnas de ALUMNADO, qué líneas hay) entra como argumento. Los mensajes son los de siempre.
 *
 * ======================================================== ***/

const OFERTA_CURSOS_ = ['1º', '2º', '3º', '4º', '1º BACH', '2º BACH'];
const POR_MIRAR_RESPUESTAS_ = ['bien', 'avisado'];

/* «Revisado, no es error»: en un curso cerrado no se escribe. */
function revisionReglaAbierto_(curso, cerrado) {
  if (cerrado) throw new Error('El curso ' + curso + ' está cerrado: no se puede escribir.');
}

/* Las comprobaciones de la oferta: lo mismo que necesita leerOferta_ para entender una fila. `columnas` = las de ALUMNADO. Devuelve [{ fila, columna, texto }] (fila desde 0). */
function ofertaReglaErrores_(filas, columnas) {
  const errores = [];
  const quienes = [OBL_TODOS, OBL_ORDINARIO, OBL_DIVER, OBL_CIENCIAS, OBL_HUMANIDADES];
  filas.forEach(function (f, i) {
    const t = function (c) { return String(f[c] === null || f[c] === undefined ? '' : f[c]).trim(); };
    const mal = function (c, texto) { errores.push({ fila: i, columna: c, texto: texto }); };
    if (!t(0)) mal(0, 'Falta el curso: 1º, 2º, 3º, 4º, 1º BACH o 2º BACH.');
    else if (OFERTA_CURSOS_.indexOf(t(0)) === -1) mal(0, '«' + t(0) + '» no es un curso: usa 1º, 2º, 3º, 4º, 1º BACH o 2º BACH.');
    if (!t(1)) mal(1, 'Falta la materia, con el nombre exacto que le da Séneca.');
    const quien = t(2);
    if (quien && quienes.indexOf(quien) === -1) {
      if (fichaNormalizar_(quien).indexOf('solo quienes cursan') !== 0) {
        mal(2, 'No entiendo «' + quien + '»: elige una de la lista o escribe «' + OBL_CONDICION + '<materia>».');
      } else if (!oblCondicion_(quien)) {
        mal(2, 'Falta la materia: «' + OBL_CONDICION + '<materia>».');
      }
    }
    const cuadro = t(3);
    if (/elegir/i.test(cuadro)) {
      const m = cuadro.match(/\(\s*elegir\s+(\d+)\s*\)/i);
      if (!m || parseInt(m[1], 10) < 1) mal(3, 'Para elegir varias escribe «(elegir 2)» al final del cuadro, con un número de 1 en adelante.');
    }
    if (t(6) && columnas.indexOf(t(6)) === -1) mal(6, '«' + t(6) + '» no es una columna de ALUMNADO.');
  });
  return errores;
}

/* Guardar la oferta entera: el curso, la tabla y las filas limpias (las enteramente vacías se quitan). Lanza si el curso o la tabla no valen; si alguna fila no vale, `errores` trae el motivo y no hay que escribir nada. */
function ofertaReglaGuardar_(curso, enMarcha, filas, columnas) {
  if (curso !== enMarcha) throw new Error('Solo se edita la oferta del curso que está en marcha.');
  if (!Array.isArray(filas)) throw new Error('Falta la tabla.');
  const limpias = filas.map(function (f) {
    const g = [];
    for (let c = 0; c < TITULOS_OFERTA.length; c++) g.push(String(f && f[c] !== undefined && f[c] !== null ? f[c] : '').trim());
    return g;
  }).filter(function (f) { return f.some(function (v) { return v; }); });
  return { limpias: limpias, errores: ofertaReglaErrores_(limpias, columnas) };
}

/* «Por mirar»: la línea tiene que existir y la respuesta ser una de las dos. */
function porMirarReglaResponder_(existe, respuesta) {
  if (!existe) throw new Error('Esa línea ya no existe. Recarga la web.');
  if (POR_MIRAR_RESPUESTAS_.indexOf(respuesta) === -1) throw new Error('Esa respuesta no vale.');
}

G.RevisionReglas = { abierto: revisionReglaAbierto_, errores: ofertaReglaErrores_, guardarOferta: ofertaReglaGuardar_, porMirar: porMirarReglaResponder_, CURSOS: OFERTA_CURSOS_, RESPUESTAS: POR_MIRAR_RESPUESTAS_ };
if (typeof module !== 'undefined' && module.exports) module.exports = G.RevisionReglas;
})(typeof window !== 'undefined' ? window : globalThis);
