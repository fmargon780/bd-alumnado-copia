/* Generado de NotasReglas.gs por web/construir-notas.mjs: no se toca a mano. */
(function (G) {
/*** ================= LAS REGLAS DE LAS NOTAS (INSTRUCCIÓN 172, TRAMO 2) =================
 *
 * Lo que decide si una nota se puede añadir, corregir o borrar, sin tocar ninguna pestaña: `Notas.gs` las usa al escribir en `_notas` y la web nueva las usa (`web/notas-reglas.js`, generado de este fichero
 * por `web/construir-notas.mjs`; no se toca a mano) al dejar el cambio en la carpeta. Son funciones puras: nada de Apps Script aquí. Los mensajes son los de siempre.
 *
 * ======================================================== ***/

/* El texto de una nota nueva, limpio. Solo la llamada de «Quién viene» puede ir sin texto. */
function notaReglaNueva_(texto, tipo) {
  texto = String(texto || '').trim();
  tipo = String(tipo || '');
  if (!texto && tipo !== 'llamada') throw new Error('La nota no puede estar vacía.');
  return texto;
}

/* El texto nuevo de una nota corregida. `n` es la nota tal como está ahora (o nada si ya no existe). Solo quien la escribió puede corregirla (por correo). */
function notaReglaCorregir_(n, texto, correo) {
  texto = String(texto || '').trim();
  if (!texto) throw new Error('La nota no puede quedar vacía.');
  if (!n) throw new Error('Esa nota ya no existe.');
  if (n.tipo === 'excel') throw new Error('Esta nota viene del Excel de Jefatura y no se puede corregir.');
  if (n.autor !== correo) throw new Error('Solo quien escribió la nota puede corregirla.');
  return texto;
}

/* ¿Hay que borrar la nota? false si ya no existe (borrar lo que no está no es un error). */
function notaReglaBorrar_(n, correo) {
  if (!n) return false;
  if (n.tipo === 'excel') throw new Error('Esta nota viene del Excel de Jefatura y no se puede borrar.');
  if (n.autor !== correo) throw new Error('Solo quien escribió la nota puede borrarla.');
  return true;
}

G.NotasReglas = { nueva: notaReglaNueva_, corregir: notaReglaCorregir_, borrar: notaReglaBorrar_ };
if (typeof module !== 'undefined' && module.exports) module.exports = G.NotasReglas;
})(typeof window !== 'undefined' ? window : globalThis);
