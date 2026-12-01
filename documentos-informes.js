/* «Documentos»: los informes por unidad de la ESO se hacen aquí, en el ordenador (fila 226, docs/226-PDF-2-INFORMES-ESO.md). Junta tres cosas que ya existen: los datos de cada unidad que calculan las cuentas del navegador (`informes` de
   cuentas-web.js, de InformesWeb.gs), el dibujo del PDF (pdf-informes.js) y la carpeta «GESTIÓN DE ALUMNADO» con su fichero de estado (pdf-carpeta.js). Lo que hace:
   · dice, pieza a pieza, si el informe está «Al día», «Falta», «Ha cambiado» o ha fallado, comparando la huella de lo que lleva el alumnado de ahora con la huella con la que se hizo (la apunta el estado de la carpeta);
   · «Generar lo que falta» y «Volver a generar» hacen los PDF de una en una: antes de empezar apuntan todas como pendientes, y cada una que sale se guarda y se apunta; si se cierra la página, al volver sigue sola por donde iba (`reanudar`);
   · el borrador (sin membrete, con interrogantes y BORRADOR) se hace con `generar({ tipo: 'borrador' })` y va a «4. Borradores (no compartir)».
   La generación no pasa por Google. El estado que ve la pantalla (`aplicar`) sustituye lo que dejó Google solo en las unidades que esta página conoce; en las demás queda lo de siempre. No guarda nada de alumnos en el ordenador: la carpeta
   lleva solo la clave de pieza, el estado, la hora, un hash y cuántos alumnos. Si algo falla, la pieza queda «fallo» con el motivo, y las demás siguen. */
(function (raiz) {
  'use strict';
  var DOC = 'informesEso';
  var clavePieza = function (unidad, tipo) { return DOC + '|' + unidad + '|' + (tipo || 'definitivo'); };

  function crear(aj) {
    var PC = aj.carpeta, PI = aj.informes, ahora = aj.ahora || function () { return new Date(); }, ceder = aj.ceder || function () { return new Promise(function (ok) { setTimeout(ok, 0); }); };
    var urlDe = aj.urlDe || function (bytes) { try { return raiz.URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' })); } catch (e) { return ''; } };
    var DATOS = null, ESTADO = null, MARCHA = null, ULTIMO = null, LOCALES = {}, GOOGLE = {}, MEMBRETE, AVISO = '', alCambiar = function () {}, PUNTO = null;

    var nuevoEstado = function () { return PC.estadoNuevo(DATOS ? DATOS.curso : '', ahora().toISOString()); };
    var unidad = function (u) { return DATOS && DATOS.porNombre[u]; };

    /* Los datos de las unidades que dan las cuentas (`informes` de cuentas-web.js) y el curso al que pertenecen. */
    function poner(informes, curso) {
      if (!informes || !informes.unidades || !informes.unidades.length) { DATOS = null; AVISO = informes && informes.error ? 'No he podido preparar los informes con los datos de ahora (' + informes.error + ').' : ''; return; }
      AVISO = '';
      var por = {}; informes.unidades.forEach(function (u) { por[u.unidad] = u; });
      DATOS = { curso: String(curso || ''), unidades: informes.unidades, porNombre: por };
      alCambiar();   // con datos, la pantalla ya puede ofrecer los botones (aunque aún no esté elegida la carpeta de los PDF)
      listo();
    }
    function maneja(curso) { return !!DATOS && String(curso) === DATOS.curso; }

    /* Lee el estado de la carpeta (una vez al abrirla y después de cada pieza no hace falta: se guarda entero). */
    async function leer() {
      var r = await PC.leerEstado();
      ESTADO = r.estado || (r.motivo === 'mas-nuevo' ? null : nuevoEstado());   // un fichero a medias se rehace; el de una versión más nueva no se toca
      return ESTADO;
    }
    /* Al abrir la carpeta (restaurar o elegir) y al llegar los datos: si hay piezas pendientes de una vez anterior, sigue sola. */
    async function listo() {
      if (!DATOS || !PC.hayCarpeta() || MARCHA) return;
      try { await leer(); } catch (e) { return; }
      if (MARCHA) return;   // `poner` y `restaurar` pueden llegar a la vez: solo una tanda
      alCambiar();
      if (!ESTADO) return;
      var pend = Object.keys(ESTADO.piezas).filter(function (k) { return ESTADO.piezas[k].estado === 'pendiente' && k.indexOf(DOC + '|') === 0 && unidad(k.split('|')[1]); });
      if (pend.length) empezar(pend.map(function (k) { var p = k.split('|'); return { unidad: p[1], tipo: p[2] || 'definitivo' }; }));
    }

    function estadoDe(u) {   // 'alDia' | 'falta' | 'cambiado' | 'fallo' | 'generando' | 'espera' | '' (sin nada que decir: queda lo de Google)
      var e = ESTADO && ESTADO.piezas[clavePieza(u.unidad)];
      if (MARCHA && MARCHA.lista.some(function (x) { return x.unidad === u.unidad && x.tipo === 'definitivo'; })) return MARCHA.actual && MARCHA.actual.unidad === u.unidad && MARCHA.actual.tipo === 'definitivo' ? 'generando' : 'espera';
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

    /* Cambia en el estado que lee la pantalla (el de `webDocumentosEstado`) la fila de los informes de la ESO. Lo que Google dejó de una unidad se conserva si esta página no sabe nada de ella. */
    function aplicar(e, curso) {
      if (!e || !maneja(curso)) return e;
      var fila = (e.filas || []).filter(function (f) { return f.clave === DOC; })[0];
      if (!fila) return e;
      var deGoogle = {}; (fila.piezas || []).forEach(function (p) { deGoogle[p.unidad] = p; });
      fila.piezas = DATOS.unidades.map(function (u) {
        var st = estadoDe(u), g = deGoogle[u.unidad] || { unidad: u.unidad, estado: 'falta', motivo: '', razon: '', ultima: null, url: '', inconsistente: false };
        GOOGLE[u.unidad] = g.estado;   // lo que decía Google de una unidad que esta página aún no ha hecho: «Generar lo que falta» no la rehace si estaba al día
        if (!st) return g;
        var pe = ESTADO && ESTADO.piezas[clavePieza(u.unidad)];
        return { unidad: u.unidad, estado: st, motivo: st === 'fallo' ? ((MARCHA && MARCHA.motivos[u.unidad]) || MOTIVOS[u.unidad] || 'No se ha podido generar.') : '', razon: st === 'cambiado' ? razon(u, pe) : '',
                 ultima: pe && pe.estado === 'hecha' ? pe.cuando : g.ultima, url: LOCALES[u.unidad] || g.url || '', inconsistente: false };
      });
      var r = { total: fila.piezas.length, alDia: 0, falta: 0, cambiado: 0, fallo: 0, generando: 0, espera: 0 }, masAntigua = null;
      fila.piezas.forEach(function (p) { r[p.estado] = (r[p.estado] || 0) + 1; if (p.ultima && (!masAntigua || p.ultima < masAntigua)) masAntigua = p.ultima; });
      fila.resumen = r; fila.ultima = masAntigua; fila.tomandoDatos = false; fila.volverFallo = null;
      (e.tutores || []).forEach(function (t) { var u = unidad(t.unidad); if (u && estadoDe(u) && estadoDe(u) !== 'alDia') t.informesAlDia = false; });   // un informe que no está al día frena el envío de esa unidad
      return e;
    }

    function generacion() {
      if (!MARCHA) return null;
      return { enCurso: true, parada: false, ahora: ahora().getTime(), sinAvanzarMs: 0, fase: 'Generando…', paso: 'documentos', curso: DATOS ? DATOS.curso : '', total: MARCHA.lista.length, hechas: MARCHA.hechas, fallos: MARCHA.fallos,
               actual: MARCHA.actual ? { clave: DOC, unidad: MARCHA.actual.unidad } : null, donde: MARCHA.actual ? { clave: DOC, unidad: MARCHA.actual.unidad } : null, inicio: MARCHA.inicio, plan: {}, ultimoResultado: ULTIMO ? ULTIMO.texto : '',
               ultimoCuando: ULTIMO ? ULTIMO.cuando : 0, contadores: { empujes: 0, seguir: 0, cerrojo: 0 }, enNavegador: true };
    }

    async function membrete() {
      if (MEMBRETE !== undefined) return MEMBRETE;
      try { MEMBRETE = (PC.leerMembrete ? await PC.leerMembrete() : null) || null; } catch (e) { MEMBRETE = null; }
      return MEMBRETE;
    }

    /* Hace una pieza: dibuja, guarda en su carpeta y la apunta. Devuelve '' o el motivo si falló. */
    async function hacerUna(it) {
      var u = unidad(it.unidad), borrador = it.tipo === 'borrador';
      try {
        if (!u) throw new Error('Esa unidad ya no está en el alumnado.');
        var out = PI.hacer({ datos: u, tipo: it.tipo, fecha: PI.fechaCorta(ahora()), membrete: borrador ? null : await membrete() });
        await PC.guardarPdf(PI.destino(it.tipo), PI.nombre(u.unidad, it.tipo), out.bytes);
        if (!borrador) { LOCALES[u.unidad] = urlDe(out.bytes); }
        if (out.sinMembrete) MARCHA.sinMembrete = true;
        ESTADO = PC.marcar(ESTADO, clavePieza(u.unidad, it.tipo), 'hecha', ahora().toISOString(), { huella: u.huella, n: u.n });
        return '';
      } catch (err) {
        var m = String((err && err.message) || err || 'No se ha podido generar.').slice(0, 140);
        try { ESTADO = PC.marcar(ESTADO, clavePieza(it.unidad, it.tipo), 'fallo', ahora().toISOString()); } catch (e2) { /* el motivo se queda en la memoria de la página */ }
        return m;
      }
    }

    /* La tanda: apunta todas como pendientes (por si se cierra la página), y las hace de una en una cediendo el turno a la pantalla entre una y otra. */
    function empezar(lista) {
      MARCHA = { lista: lista, hechas: 0, fallos: 0, actual: null, inicio: ahora().getTime(), motivos: {}, sinMembrete: false };
      MARCHA.promesa = (async function () {
        try {
          lista.forEach(function (it) { ESTADO = PC.marcar(ESTADO, clavePieza(it.unidad, it.tipo), 'pendiente', ahora().toISOString()); });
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

    /* `o`: { todo: true (volver a generar todo), tipo: 'definitivo' | 'borrador' }. Sin carpeta pide elegirla: hay que llamarla desde un botón. Devuelve { nada: true } o { empezada: true, promesa }. Lanza el motivo si no puede. */
    async function generar(o) {
      o = o || {};
      if (!DATOS) throw new Error(AVISO || 'Todavía no hay datos de los informes en esta página (hace falta la carpeta CENTRO DE DATOS).');
      if (MARCHA) return { empezada: true, ya: true, promesa: MARCHA.promesa };
      if (!PC.hayCarpeta()) { var m = await PC.elegir(); if (m) throw new Error(m); }
      await leer();
      if (MARCHA) return { empezada: true, ya: true, promesa: MARCHA.promesa };
      if (!ESTADO) throw new Error('El estado de la carpeta es de una versión más nueva o no se entiende: no se toca.');
      var tipo = o.tipo === 'borrador' ? 'borrador' : 'definitivo';
      var lista = DATOS.unidades.filter(function (u) {
        if (o.todo || tipo === 'borrador') return true;
        var st = estadoDe(u) || (GOOGLE[u.unidad] === 'alDia' ? 'alDia' : 'falta'); return st === 'falta' || st === 'cambiado' || st === 'fallo';
      }).map(function (u) { return { unidad: u.unidad, tipo: tipo }; });
      if (!lista.length) return { nada: true };
      return { empezada: true, promesa: empezar(lista) };
    }

    return { poner: poner, maneja: maneja, aplicar: aplicar, generacion: generacion, generar: generar, listo: listo, leer: leer,
      alCambiar: function (f) { alCambiar = f || function () {}; }, activoPara: function (curso) { return maneja(curso); },
      enMarcha: function () { return !!MARCHA; }, espera: function () { return MARCHA ? MARCHA.promesa : Promise.resolve(); }, aviso: function () { return AVISO; },
      motivos: function () { return MOTIVOS; }, ultimo: function () { return ULTIMO; }, estado: function () { return ESTADO; }, clavePieza: clavePieza };
  }

  var api = { crear: crear, DOC: DOC, clavePieza: clavePieza };
  if (typeof window !== 'undefined' && raiz.PdfCarpeta && raiz.PdfInformes) { var vivo = crear({ carpeta: raiz.PdfCarpeta, informes: raiz.PdfInformes }); Object.keys(vivo).forEach(function (k) { api[k] = vivo[k]; }); }
  raiz.DocumentosInformes = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
