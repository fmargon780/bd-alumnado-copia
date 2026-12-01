/* Los documentos de «Documentos» que no son un informe por unidad, dibujados en el navegador (filas 228 a 230 de la 173). Hoy Google los hace de HTML (PendientesHtml.gs, SeguimientoHtml.gs…); aquí se dibujan con jsPDF y su plugin de tablas
   (web/lib/) con la misma forma: A4 vertical, márgenes de 15 mm y 18 mm, membrete a todo el ancho del texto, título, subtítulo y tabla con cabecera azul claro. Lo que lleva cada hoja NO se decide aquí: llega ya compuesto
   (texto con sus marcas rellenas, filas, cabeceras, huella) de las mismas funciones de Google (PendientesWeb.gs…). Cada documento es una función pura: modelo y membrete (imagen) dentro, bytes del PDF fuera. No guarda nada y no mira ni la
   hora ni la carpeta. */
(function (raiz) {
  'use strict';
  var A4 = { ancho: 595.28, alto: 841.89 }, MX = 51, MY = 42.5, UTIL = A4.ancho - 2 * MX, AZUL = [217, 225, 242], GRIS = [153, 153, 153], MEMBRETE_ALTO_MAX = 90;

  function formato(mime) { return /png/i.test(mime) ? 'PNG' : /jpe?g/i.test(mime) ? 'JPEG' : /webp/i.test(mime) ? 'WEBP' : /gif/i.test(mime) ? 'GIF' : 'PNG'; }
  function nuevoDoc(o) {
    var J = o.jsPDF || (raiz.jspdf && raiz.jspdf.jsPDF);
    if (!J) throw new Error('No ha cargado la biblioteca de PDF.');
    var d = new J({ unit: 'pt', format: 'a4', orientation: 'portrait', compress: true });
    d.setTextColor(0); d.setDrawColor(0);
    return d;
  }
  /* El membrete a todo el ancho del texto. Devuelve lo que ocupa (alto + aire) y si se pudo poner. */
  function membrete(d, m, y) {
    if (!m || !m.bytes) return { alto: 0, puesto: false };
    try {
      var p = d.getImageProperties(m.bytes), w = UTIL, h = w * (p.height / p.width);
      if (h > MEMBRETE_ALTO_MAX) { w = w * MEMBRETE_ALTO_MAX / h; h = MEMBRETE_ALTO_MAX; }   // una imagen que no tiene la forma de un membrete no se come la hoja
      d.addImage(m.bytes, formato(m.mime), MX, y, w, h);
      return { alto: h + 10, puesto: true };
    } catch (e) { return { alto: 0, puesto: false }; }
  }
  /* Un texto en renglones que caben en `ancho`; devuelve el alto que ocupa (a `tam` puntos, interlineado 1.2). */
  function texto(d, t, x, y, ancho, tam, estilo, opc) {
    d.setFont('helvetica', estilo || 'normal'); d.setFontSize(tam);
    var lin = d.splitTextToSize(String(t), ancho), paso = tam * 1.2;
    for (var i = 0; i < lin.length; i++) d.text(lin[i], x, y + tam + i * paso, opc);
    return lin.length * paso;
  }
  function final(d, sinMembrete) {
    var hojas = d.internal.getNumberOfPages();
    return { bytes: new Uint8Array(d.output('arraybuffer')), paginas: hojas, sinMembrete: !!sinMembrete };
  }

  /* La relación de pendientes de una etapa. `rel`: una Relación de pendientesWebModelo_ (PendientesWeb.gs). Una página por cada página del modelo (la paginación ya la hizo Google). */
  function relacion(rel, o) {
    var d = nuevoDoc(o), sinMembrete = false;
    rel.paginas.forEach(function (pg, i) {
      if (i) d.addPage();
      var y = MY, m = membrete(d, o.membrete, y);
      if (!m.puesto) sinMembrete = true;
      y += m.alto;
      y += texto(d, pg.titulo, MX, y + 6, UTIL, 13, 'bold') + 10;
      y += texto(d, pg.subtitulo, MX, y, UTIL, 10.5, 'normal') + 10;
      if (pg.sinPendientes) y += texto(d, pg.sinPendientes, MX, y, UTIL, 10.5, 'italic') + 10;
      else {
        d.autoTable({
          startY: y, margin: { left: MX, right: MX, top: MY, bottom: MY }, theme: 'grid', head: [pg.cab], body: pg.filas.map(function (f) { return [f[0], f[1], f[2].join('\n')]; }),
          styles: { font: 'helvetica', fontSize: 9.5, cellPadding: { top: 3, bottom: 3, left: 5, right: 5 }, lineColor: GRIS, lineWidth: 0.75, textColor: 0, valign: 'top', halign: 'left' },
          headStyles: { fillColor: AZUL, textColor: 0, fontStyle: 'bold' }, columnStyles: { 0: { cellWidth: UTIL * 0.45 }, 1: { cellWidth: UTIL * 0.06, halign: 'center' } }
        });
        y = (d.lastAutoTable && d.lastAutoTable.finalY || y) + 8;
      }
      if (pg.pie) {
        d.setPage(d.internal.getNumberOfPages());
        d.setTextColor(85); texto(d, pg.pie, A4.ancho - MX, y, UTIL, 8.5, 'normal', { align: 'right' }); d.setTextColor(0);   // el pie, bajo la tabla y a la derecha, en gris
      }
    });
    return final(d, sinMembrete);
  }

  /* Un párrafo justificado a todo el ancho, con el nombre del alumno en negrita (como `p.just` y `<b>` del HTML de hoy). Devuelve lo que ocupa, con el aire de debajo. */
  function parrafo(d, t, negrita, y, tam) {
    var palabras = [], i, pos = 0, rangos = [], k;
    if (negrita) { while ((k = t.indexOf(negrita, pos)) !== -1) { rangos.push([k, k + negrita.length]); pos = k + negrita.length; } }
    var re = /\S+/g, m;
    while ((m = re.exec(t))) palabras.push({ w: m[0], b: rangos.some(function (r) { return m.index >= r[0] && m.index < r[1]; }) });
    var ancho = function (p) { d.setFont('helvetica', p.b ? 'bold' : 'normal'); d.setFontSize(tam); return d.getTextWidth(p.w); };
    d.setFont('helvetica', 'normal'); d.setFontSize(tam);
    var esp = d.getTextWidth(' '), lineas = [], actual = [], usado = 0;
    palabras.forEach(function (p) {
      var w = ancho(p), nuevo = actual.length ? usado + esp + w : w;
      if (actual.length && nuevo > UTIL) { lineas.push({ p: actual, usado: usado }); actual = []; nuevo = w; }
      p.ancho = w; actual.push(p); usado = nuevo;
    });
    if (actual.length) lineas.push({ p: actual, usado: usado, ultima: true });
    var paso = tam * 1.2;
    lineas.forEach(function (l, n) {
      var x = MX, sobra = UTIL - l.p.reduce(function (a, p) { return a + p.ancho; }, 0), hueco = l.ultima || l.p.length < 2 ? esp : sobra / (l.p.length - 1);
      l.p.forEach(function (p) { d.setFont('helvetica', p.b ? 'bold' : 'normal'); d.setFontSize(tam); d.text(p.w, x, y + tam + n * paso); x += p.ancho + hueco; });
    });
    return lineas.length * paso + 10;
  }

  /* La tabla Materia | Curso de un alumno (sin color de cabecera, ancho a lo que ocupa). */
  function materias(d, mt, y) {
    d.autoTable({ startY: y, margin: { left: MX, right: MX }, tableWidth: 'wrap', theme: 'grid', head: [mt.cab], body: mt.filas,
      styles: { font: 'helvetica', fontSize: 10, cellPadding: { top: 3, bottom: 3, left: 8, right: 8 }, lineColor: GRIS, lineWidth: 0.75, textColor: 0 }, headStyles: { fillColor: false, textColor: 0, fontStyle: 'bold' } });
    return (d.lastAutoTable && d.lastAutoTable.finalY || y) + 12;
  }

  /* Las tres firmas de «enterado»: título, hueco de 60 puntos y línea con «Fdo.: …». */
  function firmas(d, fs, y) {
    var w = UTIL / 3, tit = fs.map(function (f) { d.setFont('helvetica', 'normal'); d.setFontSize(9.5); return d.splitTextToSize(f.titulo, w - 12); });
    var alto = Math.max.apply(null, tit.map(function (l) { return l.length * 9.5 * 1.2; })), yl = y + alto + 60;
    fs.forEach(function (f, i) {
      var x = MX + i * w + 6;
      d.setFont('helvetica', 'normal'); d.setFontSize(9.5);
      tit[i].forEach(function (l, n) { d.text(l, x, y + 9.5 + n * 9.5 * 1.2); });
      d.setDrawColor(0); d.setLineWidth(0.75); d.line(x, yl, x + w - 12, yl);
      d.splitTextToSize('Fdo.: ' + f.fdo, w - 12).forEach(function (l, n) { d.text(l, x, yl + 3 + 9.5 + n * 9.5 * 1.2); });
    });
    return yl + 40;
  }

  /* La rejilla de meses de la hoja de seguimiento: tres recuadros por fila (mes, fecha, hueco y «Fdo.: …»). */
  function rejilla(d, g, y) {
    var w = UTIL / 3, hCab = 18, hFecha = 22, hFdo = 22, i, j;
    d.setLineWidth(0.75);
    for (i = 0; i < g.meses.length; i += 3) {
      for (j = 0; j < 3 && i + j < g.meses.length; j++) {
        var x = MX + j * w, alto = hFecha + g.hueco + hFdo;
        d.setDrawColor.apply(d, GRIS); d.setFillColor.apply(d, AZUL); d.rect(x, y, w, hCab, 'FD');
        d.setFont('helvetica', 'bold'); d.setFontSize(9.5); d.setTextColor(0); d.text(g.meses[i + j], x + 6, y + 12.5);
        d.rect(x, y + hCab, w, alto, 'S');
        d.setFont('helvetica', 'normal'); d.text(g.fecha, x + 6, y + hCab + 14);
        d.setDrawColor(0); d.line(x + 6, y + hCab + hFecha + g.hueco + 2, x + w - 6, y + hCab + hFecha + g.hueco + 2);
        d.setFontSize(8.5); d.text('Fdo.: ' + g.nombre, x + 6, y + hCab + hFecha + g.hueco + 13);
      }
      y += hCab + hFecha + g.hueco + hFdo + 8;
    }
    return y;
  }

  /* Las hojas de una unidad (`h`: un elemento de `enterado` o `seguimiento` de pendientesWebModelo_): una página por alumno. */
  function hoja(h, o) {
    var d = nuevoDoc(o), sinMembrete = false;
    h.paginas.forEach(function (pg, i) {
      if (i) d.addPage();
      var y = MY, m = membrete(d, o.membrete, y);
      if (!m.puesto) sinMembrete = true;
      y += m.alto;
      y += texto(d, pg.titulo, MX + UTIL / 2, y + 6, UTIL, 13, 'bold', { align: 'center' }) + 10;
      if (pg.subtitulo) y += texto(d, pg.subtitulo, MX + UTIL / 2, y, UTIL, 10.5, 'normal', { align: 'center' }) + 10;
      pg.bloques.forEach(function (b) { y += b.materias ? materias(d, b.materias, y) - y : parrafo(d, b.texto, b.negrita, y, 10.5); });
      if (pg.firmas) y = firmas(d, pg.firmas, y + 18);
      if (pg.meses) y = rejilla(d, pg.meses, y + 8);
    });
    return final(d, sinMembrete);
  }

  /* El listado de un grado de la mesa: una página por grupo (márgenes de 36 y 40 puntos, como el documento de hoy), con su título, el curso escolar y la tabla Alumno/a | REL/AE | Optativa(s) | Etiquetas. */
  function listado(l, o) {
    var d = nuevoDoc(o), sinMembrete = false, ML = 40, UT = A4.ancho - 2 * ML;
    l.paginas.forEach(function (pg, i) {
      if (i) d.addPage();
      var y = 36;
      if (o.membrete && o.membrete.bytes) {
        try { var p = d.getImageProperties(o.membrete.bytes), w = UT, h = w * (p.height / p.width); if (h > MEMBRETE_ALTO_MAX) { w = w * MEMBRETE_ALTO_MAX / h; h = MEMBRETE_ALTO_MAX; } d.addImage(o.membrete.bytes, formato(o.membrete.mime), ML, y, w, h); y += h + 10; } catch (e) { sinMembrete = true; }
      } else sinMembrete = true;
      y += texto(d, pg.titulo, ML, y, UT, 14, 'bold') + 8;
      y += texto(d, pg.subtitulo, ML, y, UT, 11, 'normal') + 10;
      if (pg.sinAlumnado) { texto(d, '(Sin alumnado en este grupo.)', ML, y, UT, 11, 'italic'); return; }
      d.autoTable({ startY: y, margin: { left: ML, right: ML, top: 36, bottom: 36 }, theme: 'grid', head: [pg.cab], body: pg.filas,
        styles: { font: 'helvetica', fontSize: 9, cellPadding: 4, lineColor: GRIS, lineWidth: 0.75, textColor: 0, valign: 'top' }, headStyles: { fillColor: AZUL, textColor: 0, fontStyle: 'bold' }, columnStyles: { 0: { cellWidth: 200 } } });
      if (pg.pie) texto(d, pg.pie, ML, (d.lastAutoTable && d.lastAutoTable.finalY || y) + 8, UT, 9, 'italic');
    });
    return final(d, sinMembrete);
  }

  var api = { relacion: relacion, hoja: hoja, listado: listado, A4: A4 };
  raiz.PdfDocumentos = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
