/* Los informes por unidad, dibujados en el navegador (fila 226, docs/226-PDF-2-INFORMES-ESO.md). Con jsPDF y su plugin de tablas (web/lib/) pinta el PDF de una unidad con la forma de la pantalla de prueba aprobada (docs/pantallas/170.html):
   A4 vertical; arriba, el membrete del centro a la izquierda y, a su derecha, la leyenda (solo lo que explican las columnas de esa unidad y las siglas que salen en sus alumnos); después el título, la unidad y «N alumnos · fecha»; la tabla
   con toda la letra en negro y el número de página. Lo que lleva cada columna no se decide aquí: llega ya hecho de `informesWebUnidades_` (InformesWeb.gs), con las mismas reglas que usa Google.
   DEFINITIVO: con membrete, sin interrogantes («?» sale casilla en blanco) y sin la explicación de la interrogante en la leyenda; va a «3. Informes por unidad» como «<unidad>.pdf».
   BORRADOR: sin membrete, con el rótulo BORRADOR en su sitio, con interrogantes; va a «4. Borradores (no compartir)» como «<unidad> BORRADOR.pdf». Si el informe ocupa más de una hoja, la cabecera lo dice («· 2 hojas»), como en el de Google.
   Pura y sin red: no guarda nada y no mira ni la hora ni la carpeta (la hora y el membrete llegan de fuera). */
(function (raiz) {
  'use strict';
  var A4 = { ancho: 595.28, alto: 841.89 }, MARGEN = 30, LEY_X = 332, LEY_ANCHO = 233, MEMBRETE_ANCHO = 280, MEMBRETE_ALTO_MAX = 56;
  var LETRA = 7, SIN_DATO = '?';

  function nombre(unidad, tipo) { return String(unidad) + (tipo === 'borrador' ? ' BORRADOR' : '') + '.pdf'; }
  function destino(tipo) { return tipo === 'borrador' ? 'borradores' : 'informes'; }

  /* Las columnas a su ancho de folio: lo que Google reparte en 707 puntos aquí se reparte en lo que cabe entre márgenes. */
  function anchosEscalados(d) {
    var total = (d.anchoNumeracion || 26), i;
    for (i = 0; i < d.anchos.length; i++) total += d.anchos[i];
    var util = A4.ancho - 2 * MARGEN, f = util / Math.max(1, total), cs = { 0: { cellWidth: (d.anchoNumeracion || 26) * f, halign: 'center' } };
    for (i = 0; i < d.anchos.length; i++) {
      cs[i + 1] = { cellWidth: d.anchos[i] * f };
      if (d.anchos[i] <= 46) cs[i + 1].halign = 'center';   // las columnas de marca (SÍ, REP, PIL…) van centradas
    }
    return cs;
  }

  function formato(mime) { return /png/i.test(mime) ? 'PNG' : /jpe?g/i.test(mime) ? 'JPEG' : /webp/i.test(mime) ? 'WEBP' : /gif/i.test(mime) ? 'GIF' : 'PNG'; }

  /* Dibuja un informe. `o`: { datos (una unidad de informesWebUnidades_), tipo: 'definitivo' | 'borrador', fecha: 'dd/mm/yyyy', membrete: { bytes, mime } | null, jsPDF (opcional, para las pruebas), hojas (interno) }.
     Devuelve { bytes: Uint8Array, paginas, sinMembrete: true si era definitivo y no había imagen }. Lanza si falta la biblioteca. */
  function hacer(o) {
    var J = o.jsPDF || (raiz.jspdf && raiz.jspdf.jsPDF);
    if (!J) throw new Error('No ha cargado la biblioteca de PDF.');
    var d = o.datos, borrador = o.tipo === 'borrador', doc = new J({ unit: 'pt', format: 'a4', orientation: 'portrait', compress: true }), y;
    var sinMembrete = false;
    doc.setTextColor(0); doc.setDrawColor(0);

    if (borrador) {   // en el sitio del membrete, la palabra BORRADOR en grande y en gris
      doc.setFont('helvetica', 'bold'); doc.setFontSize(26); doc.setTextColor(158); doc.text('BORRADOR', MARGEN, 58); doc.setTextColor(0);
    } else if (o.membrete && o.membrete.bytes) {
      try {
        var p = doc.getImageProperties(o.membrete.bytes), h = MEMBRETE_ANCHO * (p.height / p.width), w = MEMBRETE_ANCHO;
        if (h > MEMBRETE_ALTO_MAX) { w = w * MEMBRETE_ALTO_MAX / h; h = MEMBRETE_ALTO_MAX; }
        doc.addImage(o.membrete.bytes, formato(o.membrete.mime), MARGEN, 20, w, h);
      } catch (e) { sinMembrete = true; }
    } else sinMembrete = true;

    /* La leyenda, a la derecha del membrete. */
    var ley = d.leyenda || {}, partes = [borrador ? ley.borrador : ley.definitivo].concat(ley.siglas || []).filter(Boolean);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(5.4);
    var lineas = doc.splitTextToSize(partes.join('  '), LEY_ANCHO), i;
    for (i = 0; i < lineas.length; i++) doc.text(lineas[i], LEY_X, 26 + i * 6.8);
    y = Math.max(92, 26 + lineas.length * 6.8 + 12);

    /* El título, la unidad y cuántos alumnos. */
    var sufijo = o.hojas > 1 ? ' · ' + o.hojas + ' hojas' : '';
    doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.text('INFORME-RESUMEN DEL GRUPO:', MARGEN + 25, y);
    doc.setFontSize(15); doc.text(String(d.unidad), MARGEN + 325, y);
    doc.setFont('helvetica', 'italic'); doc.setFontSize(8); doc.text(d.n + ' alumnos · ' + o.fecha + sufijo, A4.ancho - MARGEN, y, { align: 'right' });

    /* La tabla: toda en letra negra; en el definitivo, ninguna interrogante. */
    var cuerpo = d.filas.map(function (f) {
      return f.map(function (v, k) { var t = String(v === null || v === undefined ? '' : v); return !borrador && k > 0 && t.trim() === SIN_DATO ? '' : t; });
    });
    cuerpo.push(d.filas.length ? d.filas[0].map(function () { return ''; }) : ['']);   // una fila en blanco al final, como en la pantalla de prueba
    doc.autoTable({
      startY: y + 6, margin: { left: MARGEN, right: MARGEN, bottom: 30 }, theme: 'grid', head: [[''].concat(d.rotulos)], body: cuerpo,
      styles: { font: 'helvetica', fontSize: LETRA, cellPadding: 2.5, lineColor: [120, 120, 120], lineWidth: 0.4, textColor: 0, valign: 'middle' },
      headStyles: { fillColor: false, textColor: 0, fontStyle: 'bold', halign: 'center' },
      bodyStyles: { textColor: 0 }, columnStyles: anchosEscalados(d)
    });
    var paginas = doc.internal.getNumberOfPages();
    if (paginas > 1 && !o.hojas) return hacer(Object.assign({}, o, { hojas: paginas }));   // la cabecera dice cuántas hojas son, como el informe de Google
    for (i = 1; i <= paginas; i++) {
      doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(0);
      doc.text(String(i), A4.ancho - MARGEN, A4.alto - 22, { align: 'right' });
    }
    return { bytes: new Uint8Array(doc.output('arraybuffer')), paginas: paginas, sinMembrete: sinMembrete && !borrador };
  }

  /* dd/mm/yyyy de una fecha ISO o de un Date, en la hora de Madrid (la fecha que sale en la cabecera). */
  function fechaCorta(x) {
    var d = x instanceof Date ? x : new Date(x);
    if (isNaN(d.getTime())) return '';
    var f = new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', day: '2-digit', month: '2-digit', year: 'numeric' }).format(d);
    return f;
  }

  var api = { hacer: hacer, nombre: nombre, destino: destino, fechaCorta: fechaCorta };
  raiz.PdfInformes = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
