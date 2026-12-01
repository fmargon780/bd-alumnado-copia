/* «Documentos»: lo que se hace aquí, en el ordenador: los informes por unidad de la ESO (fila 226, docs/226-PDF-2-INFORMES-ESO.md) y de Bachillerato (fila 227), y las relaciones de pendientes de la ESO y de Bachillerato (fila 228, docs/228-PDF-4-PENDIENTES.md) y las hojas de «enterado» y de seguimiento mensual (fila 229, docs/229-PDF-5-ENTERADO-Y-SEGUIMIENTO.md): y los listados por grupo de la mesa (fila 230): `informesEso`, `informesBac`, `pendientes`, `pendientesBac`, `enterado`, `seguimiento`, `mesa`. Cada documento es una lista de piezas (una por unidad, o una sola); la tanda, el estado de la carpeta y la huella son los mismos. Junta tres cosas que ya existen: los datos de cada unidad que calculan las cuentas del navegador (`informes` de
   cuentas-web.js, de InformesWeb.gs), el dibujo del PDF (pdf-informes.js) y la carpeta «GESTIÓN DE ALUMNADO» con su fichero de estado (pdf-carpeta.js). Lo que hace:
   · dice, pieza a pieza, si el informe está «Al día», «Falta», «Ha cambiado» o ha fallado, comparando la huella de lo que lleva el alumnado de ahora con la huella con la que se hizo (la apunta el estado de la carpeta);
   · «Generar lo que falta» y «Volver a generar» hacen los PDF de una en una: antes de empezar apuntan todas como pendientes, y cada una que sale se guarda y se apunta; si se cierra la página, al volver sigue sola por donde iba (`reanudar`);
   · el borrador (sin membrete, con interrogantes y BORRADOR) se hace con `generar({ tipo: 'borrador' })` (de los dos documentos, o de uno con `clave`) y va a «4. Borradores (no compartir)».
   La generación no pasa por Google. El estado que ve la pantalla (`aplicar`) sustituye lo que dejó Google solo en las unidades que esta página conoce; en las demás queda lo de siempre. No guarda nada de alumnos en el ordenador: la carpeta
   lleva solo la clave de pieza, el estado, la hora, un hash y cuántos alumnos. Si algo falla, la pieza queda «fallo» con el motivo, y las demás siguen. */
(function (raiz) {
  'use strict';
  var DOC = 'informesEso', DOCS = ['informesEso', 'informesBac', 'pendientes', 'pendientesBac', 'enterado', 'seguimiento', 'mesa'];   // los documentos que se hacen aquí (DOC es el primero, para quien no dice cuál)
  var INFORMES = { informesEso: 1, informesBac: 1 };   // los que se dibujan con pdf-informes.js (con borrador); los demás, con pdf-documentos.js (solo definitivo): las relaciones son una sola pieza con `unidad` vacía y las hojas, una por unidad
  var PASOS = { documentos: ['informesEso', 'informesBac', 'pendientes', 'pendientesBac', 'enterado', 'seguimiento'], informes: ['informesEso', 'informesBac'], pendientes: ['pendientes', 'pendientesBac', 'enterado', 'seguimiento'], listados: ['mesa'] };   // qué documentos enseña cada paso (DOCUMENTOS_PASOS_ de Google)
  var HOJAS = { enterado: 1, seguimiento: 1 }, LISTADOS = { mesa: 1 };   // `mesa` (fila 230): un listado por grado, de los grupos de la mesa
  var clavePieza = function (unidad, tipo, clave) { return (clave || DOC) + '|' + unidad + '|' + (tipo || 'definitivo'); };

  function crear(aj) {
    var PC = aj.carpeta, PI = aj.informes, PD = aj.documentos, ahora = aj.ahora || function () { return new Date(); }, ceder = aj.ceder || function () { return new Promise(function (ok) { setTimeout(ok, 0); }); };
    var urlDe = aj.urlDe || function (bytes) { try { return raiz.URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' })); } catch (e) { return ''; } };
    var DATOS = null, ESTADO = null, MARCHA = null, ULTIMO = null, LOCALES = {}, GOOGLE = {}, MEMBRETE, AVISO = '', alCambiar = function () {}, PUNTO = null;

    var nuevoEstado = function () { return PC.estadoNuevo(DATOS ? DATOS.curso : '', ahora().toISOString()); };
    var unidad = function (u, clave) { return DATOS && DATOS.docs[clave || DOC] && DATOS.docs[clave || DOC].porNombre[u]; };
    var hayDatos = function () { return !!DATOS && DOCS.some(function (k) { return !!DATOS.docs[k]; }); };

    /* Los datos de las unidades de un documento que dan las cuentas (`informes` / `informesBac` de cuentas-web.js) y el curso al que pertenecen. Con `informes` vacío, ese documento deja de hacerse aquí. */
    function poner(informes, curso, clave) {
      clave = clave || DOC;
      if (!DATOS || DATOS.curso !== String(curso || '')) DATOS = { curso: String(curso || ''), docs: {} };
      if (!informes || !informes.unidades || !informes.unidades.length) {
        delete DATOS.docs[clave];
        if (clave === DOC) AVISO = informes && informes.error ? 'No he podido preparar los informes con los datos de ahora (' + informes.error + ').' : '';
        if (!hayDatos()) DATOS = null;
        return;
      }
      if (clave === DOC) AVISO = '';
      var por = {}; informes.unidades.forEach(function (u) { por[u.unidad] = u; });
      DATOS.docs[clave] = { unidades: informes.unidades, porNombre: por };
      alCambiar();   // con datos, la pantalla ya puede ofrecer los botones (aunque aún no esté elegida la carpeta de los PDF)
      listo();
    }
    function maneja(curso, clave) { return hayDatos() && String(curso) === DATOS.curso && (!clave || !!DATOS.docs[clave]); }

    /* Lee el estado de la carpeta (una vez al abrirla y después de cada pieza no hace falta: se guarda entero). */
    async function leer() {
      var r = await PC.leerEstado();
      ESTADO = r.estado || (r.motivo === 'mas-nuevo' ? null : nuevoEstado());   // un fichero a medias se rehace; el de una versión más nueva no se toca
      return ESTADO;
    }
    /* Al abrir la carpeta (restaurar o elegir) y al llegar los datos: si hay piezas pendientes de una vez anterior, sigue sola. */
    async function listo() {
      if (!hayDatos() || !PC.hayCarpeta() || MARCHA) return;
      try { await leer(); } catch (e) { return; }
      if (MARCHA) return;   // `poner` y `restaurar` pueden llegar a la vez: solo una tanda
      alCambiar();
      if (!ESTADO) return;
      var pend = Object.keys(ESTADO.piezas).filter(function (k) { var p = k.split('|'); return ESTADO.piezas[k].estado === 'pendiente' && DOCS.indexOf(p[0]) !== -1 && unidad(p[1], p[0]); });
      if (pend.length) empezar(pend.map(function (k) { var p = k.split('|'); return { clave: p[0], unidad: p[1], tipo: p[2] || 'definitivo' }; }));
    }

    function estadoDe(u, clave) {   // 'alDia' | 'falta' | 'cambiado' | 'fallo' | 'generando' | 'espera' | '' (sin nada que decir: queda lo de Google)
      clave = clave || DOC;
      var e = ESTADO && ESTADO.piezas[clavePieza(u.unidad, 'definitivo', clave)];
      var es = function (x) { return x.clave === clave && x.unidad === u.unidad && x.tipo === 'definitivo'; };
      if (MARCHA && MARCHA.lista.some(es)) return MARCHA.actual && es(MARCHA.actual) ? 'generando' : 'espera';
      if (!e) return '';
      if (e.estado === 'pendiente') return 'falta';
      if (e.estado === 'fallo') return 'fallo';
      return e.huella && e.huella === u.huella ? 'alDia' : 'cambiado';
    }
    function razon(u, e) {
      if (!e || e.n === undefined || e.n === u.n) return 'han cambiado datos del alumnado';
      var d = u.n - e.n;
      return d === 1 ? 'un alumno nuevo' : d > 1 ? d + ' alumnos nuevos' : d === -1 ? 'un alumno menos' : (-d) + ' alumnos menos';
    }

    /* Cambia en el estado que lee la pantalla (el de `webDocumentosEstado`) la fila de cada documento que se hace aquí. Lo que Google dejó de una unidad se conserva si esta página no sabe nada de ella. */
    function aplicar(e, curso) {
      if (!e || !maneja(curso)) return e;
      DOCS.forEach(function (clave) {
        var D = DATOS.docs[clave], fila = (e.filas || []).filter(function (f) { return f.clave === clave; })[0];
        if (!D || !fila) return;
        var deGoogle = {}; (fila.piezas || []).forEach(function (p) { deGoogle[p.unidad] = p; });
        fila.piezas = D.unidades.map(function (u) {
          var st = estadoDe(u, clave), g = deGoogle[u.unidad] || { unidad: u.unidad, estado: 'falta', motivo: '', razon: '', ultima: null, url: '', inconsistente: false };
          GOOGLE[clave + '|' + u.unidad] = g.estado;   // lo que decía Google de una unidad que esta página aún no ha hecho: «Generar lo que falta» no la rehace si estaba al día
          if (!st) return g;
          var pe = ESTADO && ESTADO.piezas[clavePieza(u.unidad, 'definitivo', clave)];
          return { unidad: u.unidad, estado: st, motivo: st === 'fallo' ? ((MARCHA && MARCHA.motivos[u.unidad]) || MOTIVOS[u.unidad] || 'No se ha podido generar.') : '', razon: st === 'cambiado' ? razon(u, pe) : '',
                   ultima: pe && pe.estado === 'hecha' ? pe.cuando : g.ultima, url: LOCALES[clave + '|' + u.unidad] || g.url || '', inconsistente: false };
        });
        var r = { total: fila.piezas.length, alDia: 0, falta: 0, cambiado: 0, fallo: 0, generando: 0, espera: 0 }, masAntigua = null;
        fila.piezas.forEach(function (p) { r[p.estado] = (r[p.estado] || 0) + 1; if (p.ultima && (!masAntigua || p.ultima < masAntigua)) masAntigua = p.ultima; });
        fila.resumen = r; fila.ultima = masAntigua; fila.tomandoDatos = false; fila.volverFallo = null;
      });
      (e.tutores || []).forEach(function (t) {   // un informe que no está al día frena el envío de esa unidad
        DOCS.forEach(function (clave) { var u = unidad(t.unidad, clave), st = u && estadoDe(u, clave); if (st && st !== 'alDia') t.informesAlDia = false; });
      });
      return e;
    }

    function generacion() {
      if (!MARCHA) return null;
      return { enCurso: true, parada: false, ahora: ahora().getTime(), sinAvanzarMs: 0, fase: 'Generando…', paso: 'documentos', curso: DATOS ? DATOS.curso : '', total: MARCHA.lista.length, hechas: MARCHA.hechas, fallos: MARCHA.fallos,
               actual: MARCHA.actual ? { clave: MARCHA.actual.clave, unidad: MARCHA.actual.unidad } : null, donde: MARCHA.actual ? { clave: MARCHA.actual.clave, unidad: MARCHA.actual.unidad } : null, inicio: MARCHA.inicio, plan: {}, ultimoResultado: ULTIMO ? ULTIMO.texto : '',
               ultimoCuando: ULTIMO ? ULTIMO.cuando : 0, contadores: { empujes: 0, seguir: 0, cerrojo: 0 }, enNavegador: true };
    }

    async function membrete() {
      if (MEMBRETE !== undefined) return MEMBRETE;
      try { MEMBRETE = (PC.leerMembrete ? await PC.leerMembrete() : null) || null; } catch (e) { MEMBRETE = null; }
      return MEMBRETE;
    }

    /* Hace una pieza: dibuja, guarda en su carpeta y la apunta. Devuelve '' o el motivo si falló. */
    async function hacerUna(it) {
      var u = unidad(it.unidad, it.clave), borrador = it.tipo === 'borrador';
      try {
        if (!u) throw new Error('Esa unidad ya no está en el alumnado.');
        var esInforme = !!INFORMES[it.clave];
        var out = esInforme ? PI.hacer({ datos: u, tipo: it.tipo, fecha: PI.fechaCorta(ahora()), membrete: borrador ? null : await membrete() }) : PD[HOJAS[it.clave] ? 'hoja' : LISTADOS[it.clave] ? 'listado' : 'relacion'](u.modelo, { membrete: await membrete() });
        await PC.guardarPdf(esInforme ? PI.destino(it.tipo) : 'informes', esInforme ? PI.nombre(u.unidad, it.tipo) : u.nombre, out.bytes);
        if (!borrador) { LOCALES[it.clave + '|' + u.unidad] = urlDe(out.bytes); }
        if (out.sinMembrete) MARCHA.sinMembrete = true;
        ESTADO = PC.marcar(ESTADO, clavePieza(u.unidad, it.tipo, it.clave), 'hecha', ahora().toISOString(), { huella: u.huella, n: u.n });
        return '';
      } catch (err) {
        var m = String((err && err.message) || err || 'No se ha podido generar.').slice(0, 140);
        try { ESTADO = PC.marcar(ESTADO, clavePieza(it.unidad, it.tipo, it.clave), 'fallo', ahora().toISOString()); } catch (e2) { /* el motivo se queda en la memoria de la página */ }
        return m;
      }
    }

    /* La tanda: apunta todas como pendientes (por si se cierra la página), y las hace de una en una cediendo el turno a la pantalla entre una y otra. */
    function empezar(lista) {
      MARCHA = { lista: lista, hechas: 0, fallos: 0, actual: null, inicio: ahora().getTime(), motivos: {}, sinMembrete: false };
      MARCHA.promesa = (async function () {
        try {
          lista.forEach(function (it) { ESTADO = PC.marcar(ESTADO, clavePieza(it.unidad, it.tipo, it.clave), 'pendiente', ahora().toISOString()); });
          await PC.guardarEstado(ESTADO);
          for (var i = 0; i < lista.length; i++) {
            MARCHA.actual = lista[i];
            await ceder();
            var m = await hacerUna(lista[i]);
            if (m) { MARCHA.fallos++; MARCHA.motivos[lista[i].unidad] = m; } else MARCHA.hechas++;
            try { await PC.guardarEstado(ESTADO); } catch (e) { MARCHA.motivos._estado = 'No he podido apuntar el estado en la carpeta.'; }
          }
        } catch (err) { MARCHA.motivos._general = String((err && err.message) || err).slice(0, 140); }
        var M = MARCHA; ULTIMO = { cuando: ahora().getTime(), texto: M.hechas + ' informes' + (M.fallos ? ', ' + M.fallos + ' con fallo' : '') + (M.sinMembrete ? ' (sin membrete: falta la imagen MEMBRETE)' : '') };
        MARCHA = null; MOTIVOS = M.motivos; alCambiar();
        return { hechas: M.hechas, fallos: M.fallos, motivos: M.motivos, sinMembrete: M.sinMembrete };
      })();
      return MARCHA.promesa;
    }
    var MOTIVOS = {};

    /* `o`: { todo: true (volver a generar todo), tipo: 'definitivo' | 'borrador', clave: un documento (por defecto, todos los que se hacen aquí) }. Sin carpeta pide elegirla: hay que llamarla desde un botón.
       Devuelve { nada: true } o { empezada: true, promesa }. Lanza el motivo si no puede. */
    async function generar(o) {
      o = o || {};
      if (!hayDatos()) throw new Error(AVISO || 'Todavía no hay datos de los informes en esta página (hace falta la carpeta CENTRO DE DATOS).');
      if (MARCHA) return { empezada: true, ya: true, promesa: MARCHA.promesa };
      if (!PC.hayCarpeta()) { var m = await PC.elegir(); if (m) throw new Error(m); }
      await leer();
      if (MARCHA) return { empezada: true, ya: true, promesa: MARCHA.promesa };
      if (!ESTADO) throw new Error('El estado de la carpeta es de una versión más nueva o no se entiende: no se toca.');
      var tipo = o.tipo === 'borrador' ? 'borrador' : 'definitivo', lista = [];
      DOCS.filter(function (k) { return DATOS.docs[k] && (!o.clave || o.clave === k) && (!o.paso || (PASOS[o.paso] || []).indexOf(k) !== -1) && (tipo !== 'borrador' || INFORMES[k]); }).forEach(function (clave) {   // los borradores solo existen de los informes
        DATOS.docs[clave].unidades.forEach(function (u) {
          var quiere = o.todo || tipo === 'borrador';
          if (!quiere) { var st = estadoDe(u, clave) || (GOOGLE[clave + '|' + u.unidad] === 'alDia' ? 'alDia' : 'falta'); quiere = st === 'falta' || st === 'cambiado' || st === 'fallo'; }
          if (quiere) lista.push({ clave: clave, unidad: u.unidad, tipo: tipo });
        });
      });
      if (!lista.length) return { nada: true };
      return { empezada: true, promesa: empezar(lista) };
    }

    return { poner: poner, maneja: maneja, aplicar: aplicar, generacion: generacion, generar: generar, listo: listo, leer: leer,
      alCambiar: function (f) { alCambiar = f || function () {}; }, activoPara: function (curso, clave) { return maneja(curso, clave); },
      enMarcha: function () { return !!MARCHA; }, espera: function () { return MARCHA ? MARCHA.promesa : Promise.resolve(); }, aviso: function () { return AVISO; },
      motivos: function () { return MOTIVOS; }, ultimo: function () { return ULTIMO; }, estado: function () { return ESTADO; }, clavePieza: clavePieza };
  }

  var api = { crear: crear, DOC: DOC, DOCS: DOCS, clavePieza: clavePieza };
  if (typeof window !== 'undefined' && raiz.PdfCarpeta && raiz.PdfInformes) { var vivo = crear({ carpeta: raiz.PdfCarpeta, informes: raiz.PdfInformes, documentos: raiz.PdfDocumentos }); Object.keys(vivo).forEach(function (k) { api[k] = vivo[k]; }); }
  raiz.DocumentosInformes = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
