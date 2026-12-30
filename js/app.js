(function () {
  "use strict";
  const D = window.DATOS;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  // ---------- Formato ----------
  const nf0 = new Intl.NumberFormat("es-PE", { maximumFractionDigits: 0 });
  const nf1 = new Intl.NumberFormat("es-PE", { maximumFractionDigits: 1 });
  const soles = (n) => "S/ " + nf0.format(Math.round(n));
  // Montos en millones de soles -> texto legible. Nunca "S/ 0 M": los montos chicos se muestran en soles.
  const millones = (n) => (n >= 1000 ? "S/ " + nf1.format(n / 1000) + " mil millones"
    : n >= 10 ? "S/ " + nf0.format(n) + " millones" : n >= 1 ? "S/ " + nf1.format(n) + " millones"
    : n * 1e6 >= 1000 ? "S/ " + nf0.format(n * 1000) + " mil" : "S/ " + nf0.format(Math.round(n * 1e6)));
  const corto = millones;
  // "1 contrato" / "2 contratos"
  const pl = (n, uno, varios) => `${nf0.format(n)} ${n === 1 ? uno : (varios || uno + "s")}`;
  // Escala humana: traduce un monto en soles a algo que se entiende sin hacer cuentas.
  // Más de S/ 10 mil millones -> "S/ X por cada peruano"; millones -> "lo que ganan N personas con
  // sueldo mínimo en un año"; miles -> "N meses de sueldo mínimo". Usa D.poblacion y D.rmv.
  function escala(monto) {
    const m = +monto || 0;
    if (m <= 0) return "";
    if (m >= 1e10) return `S/ ${nf0.format(m / D.poblacion)} por cada peruano`;
    if (m >= 2e6) return `lo que ganan ${nf0.format(m / (D.rmv * 12))} personas con sueldo mínimo en todo un año`;
    const meses = m / D.rmv;
    if (meses >= 24) return `${nf0.format(meses / 12)} años de sueldo mínimo`;
    if (meses >= 1.5) return `${nf0.format(meses)} meses de sueldo mínimo`;
    return "";
  }
  const escalaHTML = (monto, antes = "") => { const t = escala(monto); return t ? `<span class="escala" title="Sueldo mínimo: S/ ${nf0.format(D.rmv)} al mes · Población: ${nf0.format(D.poblacion)}">≈ ${antes}${t}</span>` : ""; };
  // Respeta "reducir movimiento" también en los desplazamientos hechos desde JS
  const SUAVE = () => (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");
  const pct = (a, b) => (b ? nf1.format((a / b) * 100) + "%" : "—");
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clave = (s) => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z]/g, "");
  const { contiene, crearIndice } = window.BUSCAR;
  const normal = (s) => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const sello = (estado) =>
    estado === "oficial" ? '<span class="sello sello--oficial">Oficial</span>' : '<span class="sello sello--estimado">Estimado</span>';
  const enlace = (f) => (f ? `<a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.nombre)}</a>` : "");
  const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic"];
  const fechaCorta = (iso) => { const [y, m, d] = iso.split("-"); return `${+d} ${MESES[+m - 1]}`; };
  const fechaLarga = (iso) => { const [y, m, d] = iso.split("-"); return `${+d} ${MESES[+m - 1]} ${y}`; };
  const fechaHumana = (s) => (/^\d{4}-\d{2}-\d{2}/.test(s || "") ? fechaLarga(s.slice(0, 10)) : s || "");

  // Tildes para nombres del MEF (vienen en mayúsculas sin tildes)
  const TILDES = { educacion: "educación", gestion: "gestión", publica: "pública", publico: "público", prevision: "previsión", proteccion: "protección",
    energia: "energía", mineria: "minería", basica: "básica", tecnica: "técnica", atencion: "atención", credito: "crédito", economico: "económico",
    economica: "económica", tecnologia: "tecnología", innovacion: "innovación", investigacion: "investigación", poblacion: "población",
    administracion: "administración", planificacion: "planificación", informacion: "información", recreacion: "recreación", aereo: "aéreo",
    acuatico: "acuático", maritimo: "marítimo", electrica: "eléctrica", hidrocarburos: "hidrocarburos", asistencia: "asistencia",
    nutricion: "nutrición", ganaderia: "ganadería", agricola: "agrícola", pesqueria: "pesquería", promocion: "promoción", regulacion: "regulación",
    comunicacion: "comunicación", telecomunicaciones: "telecomunicaciones", vivienda: "vivienda", juridica: "jurídica", accion: "acción",
    legislacion: "legislación", diplomatica: "diplomática", cientifica: "científica", farmaceutica: "farmacéutica", basico: "básico",
    reduccion: "reducción", prevencion: "prevención", regimen: "régimen", transito: "tránsito", termica: "térmica", intervencion: "intervención" };
  const bonito = (s) => {
    const t = String(s).toLowerCase().replace(/[a-záéíóúñ]+/g, (w) => (Object.hasOwn(TILDES, w) ? TILDES[w] : w));
    return t.charAt(0).toUpperCase() + t.slice(1);
  };

  // Info para mostrar por función (clave = nombre MEF normalizado)
  const INFO = {
    educacion: ["", "Colegios, sueldos de docentes, universidades públicas, becas, infraestructura educativa."],
    salud: ["", "Hospitales, postas, médicos y enfermeras, SIS, vacunas, medicinas."],
    deudapublica: ["", "Pago de intereses y capital de préstamos y bonos que el Estado tomó antes."],
    transporte: ["", "Carreteras, puentes, Metro de Lima, aeropuertos regionales, caminos vecinales."],
    planeamientogestionyreservadecontingencia: ["", "Administración del Estado, sistemas, reserva de contingencia para emergencias."],
    previsionsocial: ["", "Pensiones de la ONP, cédula viva y jubilados del Estado."],
    ordenpublicoyseguridad: ["", "Policía Nacional, patrullaje, serenazgo, prevención del delito."],
    proteccionsocial: ["", "Programas como Juntos, Pensión 65, alimentación escolar, Cuna Más."],
    defensayseguridadnacional: ["", "Fuerzas Armadas: Ejército, Marina y Fuerza Aérea."],
    agropecuaria: ["", "Riego, apoyo a agricultores, sanidad agraria."],
    saneamiento: ["", "Agua potable, alcantarillado y tratamiento de aguas."],
    justicia: ["", "Poder Judicial, Ministerio Público, cárceles (INPE)."],
    culturaydeporte: ["", "Museos, patrimonio, deporte, Juegos y polideportivos."],
    ambiente: ["", "Áreas naturales, residuos sólidos, cambio climático."],
    viviendaydesarrollourbano: ["", "Techo Propio, Mivivienda, pistas y veredas, ordenamiento urbano."],
    energia: ["", "Electrificación rural, gas natural, hidrocarburos."],
    legislativa: ["", "Funcionamiento del Congreso: Senado y Cámara de Diputados."],
    trabajo: ["", "Empleo, inspección laboral, capacitación."],
    comunicaciones: ["", "Internet, telecomunicaciones, servicio postal."],
    relacionesexteriores: ["", "Cancillería, embajadas y consulados."],
    turismo: ["", "Promoción turística del Perú."],
    industria: ["", "Apoyo a la industria y a las mypes."],
    comercio: ["", "Comercio exterior e interior."],
    mineria: ["", "Supervisión y promoción minera."],
    pesca: ["", "Pesca artesanal e industrial, acuicultura."]
  };

  async function cargar(nombre) {
    try {
      const r = await fetch("data/" + nombre, { cache: "no-cache" });
      if (!r.ok) throw new Error(r.status);
      return await r.json();
    } catch (e) {
      return null; // sin servidor o sin datos: se usan los de datos.js
    }
  }

  // ---------- Modelo de presupuesto (MEF si existe, si no datos.js) ----------
  function modeloPresupuesto(mef) {
    if (mef && mef.total && mef.total.pia > 0) {
      const M = 1e6;
      return {
        anio: mef.anio, oficial: true, parcial: mef.parcial,
        pia: mef.total.pia / M, pim: mef.total.pim / M, dev: mef.total.dev / M,
        corte: mef.corteMEF ? new Date(mef.corteMEF) : null, nEntidades: mef.entidades || 0,
        fuente: { nombre: "MEF — Datos Abiertos, Presupuesto y Ejecución de Gasto " + mef.anio, url: mef.fuente },
        niveles: mef.niveles.map((n) => ({
          nombre: { "GOBIERNO NACIONAL": "Gobierno Nacional (ministerios, Congreso, Poder Judicial…)", "GOBIERNOS REGIONALES": "Gobiernos Regionales", "GOBIERNOS LOCALES": "Municipalidades" }[n.nombre] || bonito(n.nombre),
          monto: n.pim / M, pia: n.pia / M, dev: n.dev / M
        })),
        funciones: mef.funciones.map((f) => {
          const info = INFO[clave(f.nombre)] || ["", ""];
          return {
            nombre: bonito(f.nombre), icono: info[0], explica: info[1], estado: "oficial",
            monto: f.pim / M, pia: f.pia / M, dev: f.dev / M,
            archivo: f.archivo, raw: f.nombre, proyectos: f.proyectos,
            hijos: (f.divisiones || []).map((d) => ({ nombre: bonito(d.nombre), raw: d.nombre, monto: d.pim / M, pia: d.pia / M, dev: d.dev / M }))
          };
        }),
        genericas: mef.genericas.map((g) => ({ nombre: bonito(g.nombre), monto: g.pim / M, dev: g.dev / M }))
      };
    }
    const P = D.presupuesto;
    const funciones = P.funciones.map((f) => ({ ...f, pia: f.monto, hijos: null }));
    const suma = funciones.reduce((a, f) => a + f.monto, 0);
    if (P.total > suma) funciones.push({ nombre: "Otras funciones", icono: "", monto: P.total - suma, pia: P.total - suma, estado: "estimado", explica: "Energía, ambiente, cultura, Congreso y demás." });
    return {
      anio: P.anio, oficial: false, pia: P.total, pim: null, dev: null, fuente: P.totalFuente,
      niveles: P.niveles.map((n) => ({ nombre: n.nombre, monto: (P.total * n.pct) / 100 })),
      funciones: funciones.sort((a, b) => b.monto - a.monto)
    };
  }

  let PR, CONG, VIS, REC, SUE, PROY, ING;

  // ---------- Modelo de ingresos (BCRP/SUNAT si existe, si no datos.js) ----------
  const EXPLICA_ING = {
    igv: ["IGV (impuesto a las compras)", "El 18% que pagas al comprar casi cualquier producto o servicio (16% IGV + 2% municipal)."],
    renta: ["Impuesto a la Renta", "Lo que pagan empresas y personas por sus ganancias y sueldos."],
    otros: ["Otros (ITF, multas, fraccionamientos…)", "Impuesto a las transacciones financieras, multas, deudas fraccionadas, impuesto temporal a los activos, etc."],
    isc: ["ISC (selectivo al consumo)", "Impuesto extra a combustibles, cerveza, licores, cigarros, apuestas y otros."],
    importaciones: ["Aranceles (importaciones)", "Lo que se paga al traer productos del extranjero."]
  };
  function modeloIngresos(rec) {
    if (rec && rec.anios && rec.anios.length) {
      const completos = rec.anios.filter((a) => a.completo);
      const a = completos[completos.length - 1];
      const prev = completos[completos.length - 2];
      const rubros = Object.keys(EXPLICA_ING).map((k) => ({ clave: k, nombre: EXPLICA_ING[k][0], explica: EXPLICA_ING[k][1], monto: a[k], estado: "oficial" }));
      return {
        oficial: true, anio: a.anio, totalNeto: a.total, crecimiento: prev ? (100 * (a.total / prev.total - 1)) : null,
        rubros, devoluciones: Math.abs(a.devoluciones), sumaRubros: rubros.reduce((s, r) => s + r.monto, 0),
        fuente: { nombre: "BCRP — Ingresos tributarios del Gobierno Central (datos de SUNAT y MEF)", url: rec.fuente },
        acumulado: rec.acumulado, meses: rec.meses, ultimoMes: rec.ultimoMes, anios: rec.anios
      };
    }
    const sumaR = D.ingresos.rubros.reduce((a, r) => a + r.monto, 0);
    return { oficial: false, anio: D.ingresos.anio, totalNeto: D.ingresos.totalNeto, crecimiento: D.ingresos.crecimiento, rubros: D.ingresos.rubros,
      devoluciones: Math.max(0, sumaR - D.ingresos.totalNeto), sumaRubros: sumaR, fuente: D.ingresos.totalFuente };
  }
  const MESES_LARGO = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "setiembre", "octubre", "noviembre", "diciembre"];

  // ---------- Fila de barra reutilizable ----------
  function filaHTML({ nombre, valorTexto, pctTexto, ancho, ancho2, estado, detalle, gris }) {
    const clase = gris ? "pista__barra pista__barra--gris" : estado === "estimado" ? "pista__barra pista__barra--estimado" : "pista__barra";
    const capa2 = ancho2 != null ? `<div class="pista__gastado" style="width:${Math.max(0, ancho2).toFixed(2)}%"></div>` : "";
    return `
      <details class="fila">
        <summary>
          <div class="fila__top">
            <span class="fila__nombre">${nombre}</span>
            <span class="fila__valor">${valorTexto}${pctTexto ? `<span class="fila__pct">${pctTexto}</span>` : ""}</span>
          </div>
          <div class="pista" aria-hidden="true"><div class="${clase}" style="width:${Math.max(0.6, ancho).toFixed(2)}%">${capa2}</div></div>
        </summary>
        <div class="fila__detalle">${detalle}</div>
      </details>`;
  }
  const filaSimple = (nombre, valor, max, texto) =>
    `<div class="fila fila--simple"><div class="fila__top"><span class="fila__nombre">${esc(nombre)}</span><span class="fila__valor">${texto}</span></div>
     <div class="pista" aria-hidden="true"><div class="pista__barra" style="width:${((valor / max) * 100).toFixed(1)}%"></div></div></div>`;
  const valorKpi = (v) => String(v).replace(/^(S\/ [\d.,]+) (mil millones|millones|mil)$/, '$1 <span class="kpi__unidad">$2</span>');
  const kpiHTML = ([l, v, e, href]) => href
    ? `<a class="kpi" href="${href}"><p class="kpi__label">${l}</p><p class="kpi__valor">${valorKpi(v)}</p><p class="kpi__extra">${e}</p></a>`
    : `<div class="kpi"><p class="kpi__label">${l}</p><p class="kpi__valor">${valorKpi(v)}</p><p class="kpi__extra">${e}</p></div>`;
  // Listas largas: se muestran las primeras n y un botón "Ver todos"
  const corta = (items, n = 8, que = "todos") => items.length <= n + 2 ? items.join("")
    : items.slice(0, n).join("") + `<div class="mas-items" hidden>${items.slice(n).join("")}</div><button type="button" class="ver-todos" aria-expanded="false" data-total="${items.length}">Ver ${que} (${nf0.format(items.length)})</button>`;
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest(".ver-todos");
    if (!b) return;
    const caja = b.previousElementSibling, abrir = caja.hidden;
    caja.hidden = !abrir;
    b.setAttribute("aria-expanded", String(abrir));
    b.textContent = abrir ? "Ver menos" : b.textContent.replace("Ver menos", `Ver todos (${nf0.format(+b.dataset.total)})`);
    if (!abrir) b.textContent = `Ver todos (${nf0.format(+b.dataset.total)})`;
  });

  // Sueldo del Presidente: de la planilla oficial si está, si no de datos.js
  function sueldoPresidente() {
    const dp = SUE && SUE.entidades.find((e) => e.id === 10031);
    const fila = dp && dp.top.find((t) => /^PRESIDENTE DE LA REP/i.test(t[1]));
    if (fila) return { monto: fila[2], fuente: "planilla " + dp.periodo };
    return { monto: D.sueldos.find((s) => /Presidente/.test(s.cargo)).monto, fuente: "D.S. 136-2025-EF" };
  }

  // ---------- INICIO ----------
  function pintarInicio() {
    const ac = ING.acumulado;
    if (!PR || !ING) return;
    const R = RES || {};
    // Un dato vivo en cada puerta
    const puerta = {
      zona: R.obras ? `${nf0.format(R.obras.total)} obras paralizadas en todo el país` : "1,890 distritos",
      plata: `Presupuesto ${PR.anio}: ${millones(PR.pim || PR.pia)}${PR.dev ? ` · ya se gastó el ${pct(PR.dev, PR.pim)}` : ""}`,
      autoridades: R.sueldos ? `${nf0.format(R.sueldos.personas)} personas en planillas públicas` : "Sueldos, viajes y Congreso"
    };
    $$("[data-puerta]").forEach((s) => (s.textContent = puerta[s.dataset.puerta] || ""));

    // Un dato corto al lado de cada tema
    const dato = {
      ingresos: ac ? `${millones(ac.total)} en ${ac.anio}` : millones(ING.totalNeto),
      gastos: PR.oficial ? pl(PR.funciones.reduce((a, f) => a + (f.proyectos || 0), 0), "proyecto") : millones(PR.pia),
      entidades: PR.nEntidades ? pl(PR.nEntidades, "entidad", "entidades") : "",
      contratos: R.contratos ? pl(R.contratos.total, "contrato") : "",
      obras: R.obras ? pl(R.obras.total, "obra") : "",
      sueldos: R.sueldos ? pl(R.sueldos.personas, "persona") : "",
      congreso: R.congreso && R.congreso.senado != null ? `asistencia: Senado ${nf0.format(R.congreso.senado)}% · Diputados ${nf0.format(R.congreso.diputados)}%` : "",
      leyes: R.leyes ? pl(R.leyes.total, "proyecto") : "",
      visitas: R.visitas ? pl(R.visitas.total, "reunión", "reuniones") : "",
      programas: R.programas ? `${nf0.format(R.programas.juntos)} hogares en Juntos` : "",
      deuda: R.deuda ? millones(R.deuda.total) : "",
      control: "informes de control",
      viajes: "pasajes y viáticos",
      partidas: "pasajes, publicidad, combustible…",
      alertas: "patrones para revisar",
      votos: "a favor, en contra o abstención",
      bancadas: R.congreso ? "asientos por partido" : ""
    };
    $$("#grupos-inicio [data-dato]").forEach((s) => (s.textContent = dato[s.dataset.dato] || ""));
    pintarImportante(R.destacados || []);
  }

  // ---------- CÓMO VAMOS (tablero) ----------
  const mesLargo = (iso) => { const [y, m] = iso.split("-"); return `${MESES_LARGO[+m - 1]} de ${y}`; };
  const cuando = (iso) => (iso.length > 7 ? fechaLarga(iso) : `${MESES[+iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}`);
  const tiempo = (iso) => Date.parse(iso.length > 7 ? iso : iso + "-15");
  const nf2 = new Intl.NumberFormat("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  // mejor: hacia dónde es mejor (1 = que suba, -1 = que baje, 0 = no se juzga)
  function veredicto(base, ultimo, mejor, margen) {
    const d = ultimo - base;
    if (Math.abs(d) < margen) return ["igual", "Casi igual"];
    if (!mejor) return ["neutro", d > 0 ? "▲ Subió" : "▼ Bajó"];
    return Math.sign(d) === mejor ? ["mejor", "✓ Mejoró"] : ["peor", "! Empeoró"];
  }
  function tarjetasVamos() {
    const I = TAB.indicadores, t = [];
    const comparado = (x, f) => `Al empezar el gobierno: <strong>${f(x.base[1])}</strong> (${cuando(x.base[0])}).${x.haceUnAnio ? ` Hace un año: ${f(x.haceUnAnio[1])}.` : ""}`;
    const porc = (n) => nf1.format(n) + "%", sol = (n) => "S/ " + nf2.format(n);
    if (I.precios && I.precios.base) t.push({ id: "precios", grupo: "casa", corto: "Precios", pregunta: "¿Suben los precios?", x: I.precios, f: porc, v: veredicto(I.precios.base[1], I.precios.ultimo[1], -1, 0.15),
      que: `más caro que hace un año, en promedio (${cuando(I.precios.ultimo[0])})`, texto: comparado(I.precios, porc) + " La meta del Banco Central es entre 1% y 3%.", serie: "Alza de precios en 12 meses", quien: "BCRP, con datos del INEI" });
    if (I.pbi && I.pbi.base) t.push({ id: "pbi", grupo: "casa", corto: "Economía", pregunta: "¿Crece la economía?", x: I.pbi, f: porc, v: veredicto(I.pbi.base[1], I.pbi.ultimo[1], 1, 0.15),
      que: `de crecimiento frente al mismo mes del año anterior (${cuando(I.pbi.ultimo[0])})`, texto: comparado(I.pbi, porc) + " Varía bastante de un mes a otro.", serie: "Crecimiento del PBI", quien: "BCRP, con datos del INEI" });
    if (I.empleo && I.empleo.base) t.push({ id: "empleo", grupo: "casa", corto: "Desempleo", pregunta: "¿Hay trabajo?", x: I.empleo, f: porc, v: veredicto(I.empleo.base[1], I.empleo.ultimo[1], -1, 0.15),
      que: `de quienes buscan trabajar no encuentran empleo (${cuando(I.empleo.ultimo[0])})`, texto: comparado(I.empleo, porc) + " No dice si el trabajo es formal o bien pagado.", serie: "Desempleo en Lima", quien: "BCRP, con datos del INEI" });
    if (I.dolar && I.dolar.base) t.push({ id: "dolar", grupo: "casa", corto: "Dólar", pregunta: "¿A cuánto está el dólar?", x: I.dolar, f: sol, v: veredicto(I.dolar.base[1], I.dolar.ultimo[1], 0, 0.02),
      que: `por dólar entre bancos (${cuando(I.dolar.ultimo[0])})`, texto: comparado(I.dolar, sol) + " En la calle el precio es un poco distinto.", serie: "Soles por dólar", quien: "BCRP" });
    if (I.impuestos) { const x = I.impuestos, un = x.desde === x.hasta; t.push({ id: "impuestos", grupo: "estado", corto: "Impuestos", pregunta: "¿Entra más dinero en impuestos?", x, f: millones, v: veredicto(0, x.variacion, 0, 0.5),
      cifra: (x.variacion > 0 ? "+" : "") + porc(x.variacion), que: `frente a los mismos meses del año anterior (${un ? cuando(x.hasta) : `${cuando(x.desde)} a ${cuando(x.hasta)}`})`,
      texto: `Se recaudaron <strong>${millones(x.total)}</strong>; un año antes, ${millones(x.anterior)}. Una parte del aumento se debe a que los precios también subieron.`, serie: "Impuestos recaudados al mes", quien: "BCRP, con datos de SUNAT", mas: ["#ingresos", "Ver de qué impuestos viene"] }); }
    if (I.presupuesto) { const x = I.presupuesto; t.push({ id: "presupuesto", grupo: "estado", corto: "Presupuesto", pregunta: "¿Se usa el presupuesto?", x, f: porc, cifra: porc(x.avance),
      que: `del presupuesto de ${x.anio} ya se gastó (${cuando(x.corte)})`, texto: "El presupuesto es anual: se cierra el 31 de diciembre.",
      barras: [["Todo el Estado", x.avance], ...(x.inversion != null ? [["Obras y equipos", x.inversion]] : []), ...x.niveles.map(([n, v]) => [({ "GOBIERNO NACIONAL": "Gobierno nacional", "GOBIERNOS REGIONALES": "Regiones", "GOBIERNOS LOCALES": "Municipalidades" })[n] || bonito(n), v])],
      quien: "MEF", mas: ["#gastos", "Ver en qué se gasta"] }); }
    if (I.deuda) { const x = I.deuda; t.push({ id: "deuda", grupo: "estado", corto: "Deuda", pregunta: "¿Cuánto debe el Estado?", x, f: millones, v: veredicto(x.base[1], x.ultimo[1], 0, x.base[1] * 0.002), cifra: millones(x.ultimo[1]),
      que: `a ${mesLargo(x.ultimo[0])}: ${soles((x.ultimo[1] * 1e6) / D.poblacion)} por cada peruano`, texto: `Antes de empezar el gobierno: <strong>${millones(x.base[1])}</strong> (${cuando(x.base[0])}). La diferencia es de ${millones(Math.abs(x.ultimo[1] - x.base[1]))}.`,
      serie: "Deuda pública total", quien: "BCRP", mas: ["#deuda", "Ver a quién se le debe"] }); }
    if (I.leyes) { const x = I.leyes; t.push({ id: "leyes", grupo: "estado", corto: "Leyes", pregunta: "¿Cuántas leyes salen?", x, cifra: nf0.format(x.leyes),
      que: `${x.leyes === 1 ? "ley publicada" : "leyes publicadas"} desde que empezó este Congreso (${cuando(x.corte)})`, texto: `Se han presentado <strong>${nf0.format(x.propuestas)} propuestas</strong>. Además se publicaron ${nf0.format(x.resoluciones)} resoluciones, como permisos de viaje o reglamentos, que no son leyes.`,
      lista: x.lista, quien: "Congreso", mas: ["#leyes", "Ver los proyectos de ley"] }); }
    return t;
  }
  // Línea de tendencia: gris antes del 28 de julio y roja después. Al pasar el dedo o el mouse
  // (o con las flechas del teclado) se lee cada dato.
  function lineaVamos(k) {
    const s = k.x.serie, W = 300, H = 84, ini = tiempo(TAB.inicio);
    const t0 = tiempo(s[0][0]), t1 = tiempo(s[s.length - 1][0]), vs = s.map((p) => p[1]);
    const min = Math.min(...vs), max = Math.max(...vs), rango = max - min || 1;
    const X = (iso) => ((typeof iso === "number" ? iso : tiempo(iso)) - t0) / (t1 - t0) * W, Y = (v) => 8 + (1 - (v - min) / rango) * (H - 16);
    const pt = (p) => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`;
    const corte = s.reduce((a, p, i) => (tiempo(p[0]) <= ini ? i : a), 0);
    const u = s[s.length - 1], xi = X(ini);
    return `<div class="linea" data-linea="${k.id}" tabindex="0" role="group" aria-label="${esc(k.serie)}, de ${cuando(s[0][0])} a ${cuando(u[0])}. Usa las flechas para leer cada dato.">
      <p class="linea__lee"><span>${esc(k.serie)}</span> <output class="linea__dato"></output></p>
      <div class="linea__caja"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
        <line class="linea__base" x1="0" x2="${W}" y1="${H - 1}" y2="${H - 1}"/><line class="linea__inicio" x1="${xi}" x2="${xi}" y1="0" y2="${H}"/>
        <polyline class="linea__antes" points="${s.slice(0, corte + 1).map(pt).join(" ")}"/><polyline class="linea__ahora" points="${s.slice(corte).map(pt).join(" ")}"/></svg>
        <i class="linea__punto" style="left:${(X(u[0]) / W) * 100}%;top:${(Y(u[1]) / H) * 100}%"></i></div>
      <p class="linea__eje" aria-hidden="true"><span>${cuando(s[0][0].slice(0, 7))}</span><span class="linea__marca${xi / W > 0.92 ? " linea__marca--fin" : ""}" style="left:${(xi / W) * 100}%">28 jul</span>${xi / W < 0.7 ? `<span>${cuando(u[0].slice(0, 7))}</span>` : ""}</p></div>
      <details class="linea__tabla"><summary>Ver las cifras</summary><table><thead><tr><th scope="col">Fecha</th><th scope="col">${esc(k.serie)}</th></tr></thead><tbody>${s.slice().reverse().map((p) => `<tr><td>${cuando(p[0])}</td><td>${k.f(p[1])}</td></tr>`).join("")}</tbody></table></details>`;
  }
  function activarLinea(caja, k) {
    const s = k.x.serie, plano = $(".linea__caja", caja), punto = $(".linea__punto", caja), dato = $(".linea__dato", caja);
    const t0 = tiempo(s[0][0]), t1 = tiempo(s[s.length - 1][0]), vs = s.map((p) => p[1]), min = Math.min(...vs), rango = Math.max(...vs) - min || 1;
    let i = s.length - 1;
    const pon = (n) => {
      i = Math.max(0, Math.min(s.length - 1, n));
      punto.style.left = ((tiempo(s[i][0]) - t0) / (t1 - t0)) * 100 + "%";
      punto.style.top = ((8 + (1 - (s[i][1] - min) / rango) * 68) / 84) * 100 + "%";
      dato.textContent = `${cuando(s[i][0])}: ${k.f(s[i][1])}`;
    };
    pon(i);
    const cerca = (ev) => {
      const r = plano.getBoundingClientRect(), t = t0 + ((ev.clientX - r.left) / r.width) * (t1 - t0);
      pon(s.reduce((a, p, n) => (Math.abs(tiempo(p[0]) - t) < Math.abs(tiempo(s[a][0]) - t) ? n : a), 0));
    };
    plano.addEventListener("pointermove", cerca);
    plano.addEventListener("pointerdown", cerca);
    plano.addEventListener("pointerleave", () => pon(s.length - 1));
    caja.addEventListener("keydown", (ev) => {
      const n = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: s.length - 1 }[ev.key];
      if (n !== undefined) { ev.preventDefault(); pon(n); }
    });
  }
  function pintarVamos() {
    if (!TAB) { $("#vamos-intro").textContent = "No se pudieron cargar los indicadores. Vuelve a intentarlo en un momento."; return; }
    const todas = tarjetasVamos();
    const sel = (v) => (v ? `<span class="juicio juicio--${v[0]}">${v[1]}</span>` : "");
    const cifra = (k) => k.cifra || k.f(k.x.ultimo[1]);
    // Una frase por indicador que cambió; los que siguen casi igual no se nombran
    const FRASE = { precios: { mejor: "los precios suben más lento", peor: "los precios suben más rápido" },
      pbi: { mejor: "la economía crece más", peor: "la economía crece menos" }, empleo: { mejor: "hay menos desempleo", peor: "hay más desempleo" } };
    const frases = todas.filter((k) => FRASE[k.id] && FRASE[k.id][k.v[0]]).map((k) => `<strong>${FRASE[k.id][k.v[0]]}</strong>`);
    const junta = frases.length > 1 ? frases.slice(0, -1).join(", ") + " y " + frases[frases.length - 1] : frases[0];
    $("#vamos-intro").innerHTML = `Desde que empezó este gobierno, el 28 de julio de 2026, ${junta || "los precios, la economía y el empleo siguen casi igual"}.`;
    for (const g of ["casa", "estado"]) $("#vamos-" + g).innerHTML = todas.filter((k) => k.grupo === g).map((k) => `<article class="indicador" id="vamos-${k.id}">
      <div class="indicador__cab"><h3>${k.pregunta}</h3>${sel(k.v)}</div>
      <p class="indicador__cifra">${cifra(k)}</p><p class="indicador__que">${k.que}</p><p class="indicador__texto">${k.texto}</p>
      ${k.serie ? lineaVamos(k) : ""}
      ${k.barras ? `<ul class="avances">${k.barras.map(([n, v]) => `<li><span>${esc(n)}</span><b>${nf1.format(v)}%</b><i><i style="width:${Math.min(100, v)}%"></i></i></li>`).join("")}</ul>` : ""}
      ${k.lista && k.lista.length ? `<details class="linea__tabla" open><summary>Las leyes publicadas</summary><ul class="indicador__leyes">${k.lista.slice(0, 8).map(([n, num]) => `<li><a href="#leyes?q=${encodeURIComponent(num)}">${esc(fraseL(n.replace(/^PROYECTO DE /i, "")).replace(/\(cpap\)/i, "(CPAP)").replace(/ perú\b/g, " Perú"))}</a></li>`).join("")}</ul></details>` : ""}
      <p class="indicador__pie">${k.mas ? `<a href="${k.mas[0]}">${k.mas[1]} →</a>` : ""}<span>Fuente: <a href="${esc(k.x.fuente)}" target="_blank" rel="noopener">${k.quien} ↗</a></span></p></article>`).join("");
    todas.filter((k) => k.serie).forEach((k) => activarLinea($(`[data-linea="${k.id}"]`), k));
    // Avance en la portada
    const enInicio = ["precios", "pbi", "empleo", "presupuesto"].map((id) => todas.find((k) => k.id === id)).filter(Boolean);
    $("#vamos-inicio-fila").innerHTML = enInicio.map((k) => `<div><dt>${k.corto}</dt><dd><b>${cifra(k)}</b>${k.x.base ? `<small>${k.f(k.x.base[1])} al empezar</small>` : `<small>gastado en ${k.x.anio}</small>`}${sel(k.v)}</dd></div>`).join("");
    $("#vamos-inicio").hidden = !enInicio.length;
  }

  // ---------- Promesas del gobierno (data/promesas.json se revisa a mano) ----------
  let PROM = null;
  const PRO = { estado: "", tema: "" };
  const ESTADO_PROMESA = {
    cumplida: ["Cumplida", "Lo prometido ya se hizo."],
    marcha: ["En marcha", "Hay una norma, un pago, una obra o una compra en curso, pero falta para llegar a la meta."],
    sinavance: ["Sin avance visible", "Hay una cifra y no se acerca a la meta."],
    vencida: ["Plazo vencido", "Pasó la fecha prometida y no encontramos prueba pública de que se hiciera."],
    medir: ["Aún no se puede medir", "La cifra todavía no se publica o la fecha no llega."]
  };
  function pintarPromesas() {
    if (!PROM) { $("#promesas-intro").textContent = "No se pudieron cargar las promesas. Vuelve a intentarlo en un momento."; return; }
    const todas = PROM.promesas, n = (e) => todas.filter((x) => x.estado === e).length;
    $("#promesas-intro").innerHTML = `${todas.length} promesas de campaña y del primer mensaje de la presidenta, con lo que se sabe hoy de cada una. <strong>Última revisión: ${fechaLarga(PROM.revisado)}.</strong>`;
    $("#promesas-estados").innerHTML = `<button type="button" class="chip" data-estado="">Todas <small>${todas.length}</small></button>` +
      Object.keys(ESTADO_PROMESA).filter(n).map((e) => `<button type="button" class="chip" data-estado="${e}">${ESTADO_PROMESA[e][0]} <small>${n(e)}</small></button>`).join("");
    $("#promesas-tema").innerHTML = `<option value="">Todos los temas</option>` + Object.entries(PROM.temas).map(([k, t]) => `<option value="${k}">${esc(t)}</option>`).join("");
    $("#promesas-leyenda").innerHTML = Object.entries(ESTADO_PROMESA).map(([e, [t, d]]) => `<div><dt class="situacion situacion--${e}">${t}</dt><dd>${d}</dd></div>`).join("");
    $("#promesas-plan").href = PROM.documentos.plan;
    $("#promesas-mensaje").href = PROM.documentos.mensaje;
    pintarListaPromesas();
  }
  function pintarListaPromesas() {
    const ver = PROM.promesas.filter((x) => (!PRO.estado || x.estado === PRO.estado) && (!PRO.tema || x.tema === PRO.tema));
    $$("#promesas-estados .chip").forEach((b) => { const si = b.dataset.estado === PRO.estado; b.classList.toggle("chip--activo", si); b.setAttribute("aria-pressed", String(si)); });
    $("#promesas-tema").value = PRO.tema;
    $("#promesas-cuenta").textContent = pl(ver.length, "promesa", "promesas");
    const origen = (o) => `<a href="${esc(o.url)}" target="_blank" rel="noopener">${o.tipo === "plan" ? `Plan de gobierno, página ${o.pagina}` : "Mensaje a la nación, 28 de julio de 2026"} ↗</a>`;
    $("#promesas-lista").innerHTML = Object.entries(PROM.temas).map(([k, t]) => {
      const f = ver.filter((x) => x.tema === k);
      return !f.length ? "" : `<h2 class="vamos__grupo">${esc(t)}</h2>` + f.map((x) => `<details class="promesa" id="promesa-${x.id}">
        <summary><span class="promesa__t">${esc(x.titulo)}</span><span class="situacion situacion--${x.estado}">${ESTADO_PROMESA[x.estado][0]}</span><span class="promesa__hoy">${esc(x.ahora)}</span></summary>
        <div class="promesa__cuerpo">
          <blockquote><p>«${esc(x.frase)}»</p><footer>${origen(x.origen)}</footer></blockquote>
          <dl class="promesa__datos"><div><dt>Al empezar</dt><dd>${esc(x.empezo)}</dd></div><div><dt>Hoy</dt><dd>${esc(x.ahora)}</dd></div><div><dt>Meta</dt><dd>${esc(x.meta)}</dd></div>${x.plazo ? `<div><dt>Plazo</dt><dd>${esc(x.plazo)}</dd></div>` : ""}</dl>
          <p>${esc(x.texto)}</p>
          <p class="promesa__fuentes">Fuentes: ${x.fuentes.map((y) => `<a href="${esc(y.url)}" target="_blank" rel="noopener">${esc(y.nombre)} ↗</a>`).join(" · ")}</p>
        </div></details>`).join("");
    }).join("") || `<p class="promesas__vacio">Ninguna promesa coincide con ese tema y esa situación. <button type="button" class="enlace-btn" id="promesas-limpiar">Ver todas</button></p>`;
  }
  $("#promesas").addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-estado]");
    if (b) PRO.estado = b.dataset.estado;
    else if (ev.target.id === "promesas-limpiar") PRO.estado = PRO.tema = "";
    else return;
    pintarListaPromesas();
    if (!b) $("#promesas-estados .chip").focus();
  });
  $("#promesas-tema").addEventListener("change", (ev) => { PRO.tema = ev.target.value; pintarListaPromesas(); });

  // ---------- Glosario donde se lee ----------
  // Las palabras difíciles se subrayan con puntos y, al tocarlas, muestran su explicación ahí mismo.
  // Se marca solo la primera aparición en cada párrafo, para no llenar el texto de subrayados.
  const GLOSARIO = [
    [/\bdevengad[oa]s?\b/i, "Gasto devengado: el bien o servicio ya se recibió (o la obra avanzó) y el Estado reconoce que debe pagarlo. Es lo que aquí llamamos «gastado»."],
    [/\bPIM\b/, "Presupuesto Institucional Modificado: el presupuesto actual, después de los cambios hechos durante el año."],
    [/\bPIA\b/, "Presupuesto Institucional de Apertura: el presupuesto que aprobó el Congreso al inicio del año."],
    [/\bUIT\b/, "Unidad Impositiva Tributaria: un monto de referencia para impuestos y multas. En 2026 es S/ 5,500."],
    [/\bSEACE\b/, "Sistema Electrónico de Contrataciones del Estado: donde las entidades registran sus compras y contratos."],
    [/\bUGEL\b/, "Unidad de Gestión Educativa Local: la oficina que administra los colegios públicos de una zona."],
    [/\bCUI\b/, "Código Único de Inversiones: el número oficial con el que el MEF sigue cada obra o proyecto."],
    [/contrataci[oó]n directa/i, "Contratación directa: la entidad elige a la empresa sin concurso. La ley la permite en casos especiales (emergencias, proveedor único…), pero no hay competencia de precios."],
    [/[uú]nico postor/i, "Único postor: el concurso estaba abierto, pero solo se presentó una empresa, así que no hubo competencia real."],
    [/valor referencial/i, "Valor referencial: lo que la entidad calculó que debería costar antes de contratar. Pagar mucho más es una señal para revisar."],
    [/\bconsorcio\b/i, "Consorcio: varias empresas que se juntan para postular a un contrato."],
    [/responsabilidad (?:penal|civil|administrativa)/i, "La Contraloría señala responsabilidades presuntas: administrativa (sanción en el trabajo), civil (devolver dinero) o penal (posible delito, lo ve la Fiscalía). No es una condena."],
    [/\bbancada\b/i, "Bancada o grupo parlamentario: el grupo de congresistas que trabaja junto en el Congreso, casi siempre del mismo partido."],
    [/\bPleno\b/, "Pleno: la reunión de todos los integrantes de una cámara, donde se debate y vota."],
    [/\blicencia\b/i, "Licencia: permiso para faltar a una sesión (viaje oficial, salud, motivo personal). Una falta con licencia está justificada."],
    [/vi[aá]ticos/i, "Viáticos: dinero que recibe un funcionario para alojamiento, comida y movilidad cuando viaja por trabajo."],
    [/\bcanon\b/i, "Canon: parte de los impuestos que pagan las empresas mineras, petroleras o pesqueras que se reparte a la región donde operan."],
    [/\bFONCOMUN\b/, "Fondo de Compensación Municipal: dinero que el Estado reparte a las municipalidades, sobre todo a las más pobres."],
    [/\bmediana\b/i, "Mediana o sueldo del medio: la mitad gana más y la otra mitad gana menos. Representa mejor a la mayoría que el promedio."],
  ];
  const ZONAS_GLOSARIO = ".intro, .ayuda, .kpi__label, .kpi__extra, .dest__detalle, .importante__nota, .ley__meta, .fuente";
  function glosar(raiz) {
    if (!raiz) return;
    $$(ZONAS_GLOSARIO, raiz).forEach((el) => {
      if (el.dataset.glosado) return;
      el.dataset.glosado = "1";
      const usados = new Set();
      const andar = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
        acceptNode: (n) => (n.parentElement.closest("a, button, abbr, .termino, input, select, textarea") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT)
      });
      const nodos = [];
      while (andar.nextNode()) nodos.push(andar.currentNode);
      for (const n of nodos) {
        for (const [re, def] of GLOSARIO) {
          if (usados.has(def)) continue;
          const m = re.exec(n.nodeValue);
          if (!m) continue;
          usados.add(def);
          const despues = n.splitText(m.index);
          despues.nodeValue = despues.nodeValue.slice(m[0].length);
          const b = document.createElement("button");
          b.type = "button"; b.className = "termino"; b.textContent = m[0]; b.dataset.def = def; b.setAttribute("aria-expanded", "false");
          n.parentNode.insertBefore(b, despues);
          break; // un término por nodo de texto: lo que sigue ya es otro nodo
        }
      }
    });
  }
  // Burbuja con la explicación (una sola a la vez). También sirve para los <abbr title> que ya había.
  const burbuja = document.createElement("div");
  burbuja.className = "burbuja"; burbuja.setAttribute("role", "tooltip"); burbuja.id = "burbuja-glosario"; burbuja.hidden = true;
  document.body.appendChild(burbuja);
  let terminoAbierto = null;
  function cerrarBurbuja() { if (terminoAbierto) terminoAbierto.setAttribute("aria-expanded", "false"); terminoAbierto = null; burbuja.hidden = true; }
  document.addEventListener("click", (ev) => {
    const t = ev.target.closest(".termino, abbr[title]");
    if (!t) { if (!ev.target.closest(".burbuja")) cerrarBurbuja(); return; }
    ev.preventDefault();
    if (terminoAbierto === t) { cerrarBurbuja(); return; }
    cerrarBurbuja();
    burbuja.textContent = t.dataset.def || t.title;
    burbuja.hidden = false; terminoAbierto = t;
    t.setAttribute("aria-expanded", "true"); t.setAttribute("aria-describedby", burbuja.id);
    const r = t.getBoundingClientRect(), ancho = Math.min(320, innerWidth - 24);
    burbuja.style.width = ancho + "px";
    burbuja.style.left = Math.max(12, Math.min(innerWidth - ancho - 12, r.left + r.width / 2 - ancho / 2)) + scrollX + "px";
    const abajo = r.bottom + 8 + burbuja.offsetHeight < innerHeight;
    burbuja.style.top = (abajo ? r.bottom + 8 : r.top - 8 - burbuja.offsetHeight) + scrollY + "px";
  });
  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") cerrarBurbuja(); });
  window.addEventListener("scroll", () => { if (terminoAbierto) cerrarBurbuja(); }, { passive: true });
  // Cada vez que una sección pinta contenido nuevo, se marcan sus términos
  let glosarPendiente;
  new MutationObserver(() => { clearTimeout(glosarPendiente); glosarPendiente = setTimeout(() => glosar(document.getElementById("contenido")), 120); })
    .observe(document.getElementById("contenido"), { childList: true, subtree: true });

  // ---------- Compartir un titular (pensado para WhatsApp) ----------
  // Arma una imagen cuadrada con la cifra, el titular y la fuente, con la identidad del portal.
  // En el celular abre el menú de compartir del teléfono; si no se puede, descarga la imagen
  // y abre WhatsApp con el texto y el enlace.
  const SITIO = "https://quipu-peru.vercel.app/";
  function lineas(g, texto, ancho) {
    const out = []; let l = "";
    for (const p of texto.split(" ")) { const t = l ? l + " " + p : p; if (g.measureText(t).width > ancho && l) { out.push(l); l = p; } else l = t; }
    if (l) out.push(l);
    return out;
  }
  async function imagenTitular(d) {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    const S = 1080, c = document.createElement("canvas"); c.width = c.height = S;
    const g = c.getContext("2d");
    // Como una nota de diario: papel hueso, tinta negra, filete doble y la cifra en bermellón
    const fondo = "#f3efe6", texto = "#1b1a17", suave = "#45413a", rojo = "#a3241b";
    const serif = `Newsreader, Georgia, serif`, sans = getComputedStyle(document.body).fontFamily;
    g.fillStyle = fondo; g.fillRect(0, 0, S, S);
    g.fillStyle = texto;
    g.fillRect(72, 140, S - 144, 3); g.fillRect(72, 148, S - 144, 1);
    g.fillRect(72, S - 140, S - 144, 1);
    g.textBaseline = "alphabetic";
    g.font = `600 46px ${serif}`; g.fillText("Quipu", 72, 112);
    g.font = `600 24px ${sans}`; g.fillStyle = rojo;
    g.fillText((TEMA_IMPORTANTE[d.tema] || "").toUpperCase(), 72, 210);
    // Cifra grande
    let tam = 150; g.font = `500 ${tam}px ${serif}`;
    while (g.measureText(d.cifra).width > S - 144 && tam > 70) { tam -= 8; g.font = `500 ${tam}px ${serif}`; }
    g.fillText(d.cifra, 66, 210 + tam);
    g.font = `500 32px ${sans}`; g.fillStyle = suave; g.fillText(d.cifraTxt || "", 72, 210 + tam + 52);
    // Titular
    g.font = `500 52px ${serif}`; g.fillStyle = texto;
    let y = 210 + tam + 140;
    const ls = lineas(g, d.titular, S - 144).slice(0, 6);
    ls.forEach((l) => { g.fillText(l, 72, y); y += 64; });
    // Fuente y enlace
    g.font = `400 26px ${sans}`; g.fillStyle = suave;
    g.fillText(`Fuente: ${d.fuente.nombre}`.slice(0, 70), 72, S - 90);
    g.fillStyle = texto; g.font = `600 28px ${sans}`; g.fillText(SITIO.replace("https://", "").replace(/\/$/, ""), 72, S - 50);
    return new Promise((ok) => c.toBlob(ok, "image/png"));
  }
  async function compartirTitular(d, boton) {
    const url = SITIO + d.enlace, texto = `${d.titular} ${url}`;
    boton.disabled = true;
    try {
      const blob = await imagenTitular(d);
      const archivo = new File([blob], "quipu.png", { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
        await navigator.share({ files: [archivo], text: texto });
      } else {
        const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "quipu.png"; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        window.open("https://wa.me/?text=" + encodeURIComponent(texto), "_blank", "noopener");
      }
    } catch (e) {
      if (e && e.name !== "AbortError") window.open("https://wa.me/?text=" + encodeURIComponent(texto), "_blank", "noopener");
    } finally { boton.disabled = false; }
  }
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-compartir]");
    if (!b) return;
    const d = (RES && RES.destacados || [])[+b.dataset.compartir];
    if (d) compartirTitular(d, b);
  });

  // ---------- Lo importante esta semana (titulares de scripts/destacados.py) ----------
  const TEMA_IMPORTANTE = { control: "Auditorías", contratos: "Contratos", gasto: "Presupuesto", congreso: "Congreso", obras: "Obras paralizadas", viajes: "Viajes" };
  function pintarImportante(lista) {
    $("#importante-caja").hidden = !lista.length;
    if (!lista.length) return;
    const cuando = (f) => !f ? "" : f.length === 7 ? `${MESES_LARGO[+f.slice(5) - 1]} ${f.slice(0, 4)}` : fechaLarga(f);
    const VISIBLES = 3;
    $("#importante").innerHTML = lista.map((d, i) => `
      <article class="dest"${i >= VISIBLES ? " hidden" : ""}>
        <p class="dest__cifra"><span>${esc(d.cifra)}</span><small>${esc(d.cifraTxt || "")}</small></p>
        <div class="dest__cuerpo">
          <h3 class="dest__titular"><a href="${esc(d.enlace)}">${esc(d.titular)}</a></h3>
          <p class="dest__detalle">${esc(d.detalle || "")}${d.monto ? ` ${escalaHTML(d.monto, d.montoTxt ? d.montoTxt + ": " : "")}` : ""}</p>
          <p class="dest__meta"><span>${TEMA_IMPORTANTE[d.tema] || ""}</span>${d.fecha ? `<span>${cuando(d.fecha)}</span>` : ""}<a href="${esc(d.fuente.url)}" target="_blank" rel="noopener">${esc(d.fuente.nombre)} ↗</a><button type="button" class="compartir" data-compartir="${i}"><svg class="ico" aria-hidden="true"><use href="#i-compartir"/></svg>Compartir</button></p>
        </div>
      </article>`).join("");
    const mas = $("#importante-mas");
    mas.hidden = lista.length <= VISIBLES;
    mas.textContent = `Ver los ${lista.length} titulares`;
    mas.onclick = () => { $$("#importante .dest[hidden]").forEach((a) => (a.hidden = false)); mas.hidden = true; };
  }

  // ---------- INGRESOS ----------
  function pintarIngresos() {
    const ac = ING.acumulado;
    const anual = `En ${ING.anio} el Estado recaudó ${millones(ING.totalNeto)} en impuestos (ya restadas las devoluciones)${ING.crecimiento != null ? `, ${nf1.format(ING.crecimiento)}% más que el año anterior` : ""}.`;
    if (ac) respuesta("ingresos", `De enero a ${MESES_LARGO[ac.hastaMes - 1]} de ${ac.anio}, el Estado recaudó <strong>${millones(ac.total)}</strong> en impuestos: ${soles((ac.total * 1e6) / D.poblacion)} por cada peruano. ${sello(ING.oficial ? "oficial" : "estimado")}`, anual);
    else respuesta("ingresos", `En ${ING.anio} el Estado recaudó <strong>${millones(ING.totalNeto)}</strong> en impuestos. ${sello(ING.oficial ? "oficial" : "estimado")}`, anual);
    if (ac) {
      const ultimo = ING.meses[ING.meses.length - 1];
      $("#ingresos-kpis").innerHTML = [
        [`Recaudado en ${ac.anio} (ene–${MESES[ac.hastaMes - 1]})`, millones(ac.total), `${ac.variacion >= 0 ? "+" : ""}${nf1.format(ac.variacion)}% vs. mismo periodo de ${ac.anio - 1}`],
        [`Último mes: ${MESES_LARGO[+ultimo.mes.slice(5) - 1]} ${ultimo.mes.slice(0, 4)}`, millones(ultimo.total), `IGV ${corto(ultimo.igv)} · Renta ${corto(ultimo.renta)}`],
        [`Total ${ING.anio} (año completo)`, millones(ING.totalNeto), `${soles((ING.totalNeto * 1e6) / D.poblacion)} por peruano`]
      ].map(kpiHTML).join("");
    }
    $("#t-ingresos-barras").textContent = `¿De dónde viene? (${ING.anio})`;
    const max = Math.max(...ING.rubros.map((r) => r.monto));
    let html = [...ING.rubros].sort((a, b) => b.monto - a.monto).map((r) =>
      filaHTML({ nombre: esc(r.nombre), valorTexto: millones(r.monto), pctTexto: pct(r.monto, ING.sumaRubros), ancho: (r.monto / max) * 100, estado: r.estado,
        detalle: `<p>${esc(r.explica)}</p>` + (r.fuente ? `<p>${sello(r.estado)} Fuente: ${enlace(r.fuente)}</p>` : "") })).join("");
    if (ING.devoluciones > 0)
      html += filaHTML({ nombre: "Menos: devoluciones", valorTexto: "− " + millones(ING.devoluciones), ancho: (ING.devoluciones / max) * 100, gris: true,
        detalle: "<p>Dinero que SUNAT devuelve: a exportadores, saldos a favor del Impuesto a la Renta, etc.</p>" });
    $("#ingresos-barras").innerHTML = html;
    $("#ingresos-fuente").innerHTML = `Fuente: ${enlace(ING.fuente)}${ING.oficial ? " — se actualiza automáticamente tres veces por semana." : ""}`;

    if (ING.meses) {
      $("#ingresos-meses-card").hidden = false;
      const ms = ING.meses.slice(-24);
      const maxM = Math.max(...ms.map((m) => m.total));
      $("#ingresos-meses").setAttribute("aria-label", "Recaudación mensual: " + ms.map((m) => `${MESES_LARGO[+m.mes.slice(5) - 1]} ${m.mes.slice(0, 4)}: ${nf0.format(m.total)} millones`).join("; "));
      $("#ingresos-meses").innerHTML = ms.map((m) => {
        const mm = +m.mes.slice(5);
        const actual = m.mes.slice(0, 4) === String(ING.acumulado.anio);
        return `<div class="col" title="${MESES_LARGO[mm - 1]} ${m.mes.slice(0, 4)}: ${millones(m.total)} (IGV ${corto(m.igv)}, Renta ${corto(m.renta)})">
          <div class="col__barras"><span class="col__pres${actual ? "" : " col__pres--prev"}" style="height:${(m.total / maxM) * 100}%"></span></div>
          <span class="col__num">${nf1.format(m.total / 1000)}</span><span class="col__lbl">${MESES[mm - 1]}${mm === 1 ? " " + m.mes.slice(2, 4) : ""}</span></div>`;
      }).join("");
    }
    const porPersona = (ING.totalNeto * 1e6) / D.poblacion;
    const igv = ING.rubros.find((r) => /IGV/.test(r.nombre));
    $("#ingresos-equivalencias").innerHTML = [
      `Cada día entran en promedio <strong>${millones(ING.totalNeto / 365)}</strong> por impuestos.`,
      `Equivale a <strong>${soles(porPersona)}</strong> por cada peruano al año.`,
      igv ? `El <strong>IGV</strong> —el que pagamos todos al comprar— es más de la mitad de lo recaudado (${pct(igv.monto, ING.sumaRubros)} del bruto).` : "",
      ING.meses ? "En el gráfico mensual, los números encima de cada barra están en <strong>miles de millones</strong> de soles. Abril suele ser el mes más alto por la declaración anual de Renta." : "",
      `Los impuestos no alcanzan para todo el presupuesto: la diferencia (${millones(PR.pia - ING.totalNeto)}) se cubre con regalías, canon, tasas, préstamos y bonos.`
    ].filter(Boolean).map((t) => `<li>${t}</li>`).join("");
  }

  // ---------- GASTOS ----------
  let unidad = "total", vista = "barras", nodoArbol = null;
  const valorUnidad = (m) => (unidad === "total" ? millones(m) : soles((m * 1e6) / D.poblacion) + " /año");
  const cortoUnidad = (m) => (unidad === "total" ? corto(m) : soles((m * 1e6) / D.poblacion));

  function pintarGastos() {
    const corte = PR.corte ? ` Datos al ${PR.corte.toLocaleDateString("es-PE", { day: "numeric", month: "long", year: "numeric" })}.` : "";
    if (PR.pim) respuesta("gastos", `En ${PR.anio} el Estado tiene <strong>${millones(PR.pim)}</strong> para gastar y ya usó <strong>${pct(PR.dev, PR.pim)}</strong>. ${sello("oficial")}`,
      `El Congreso aprobó ${millones(PR.pia)} al inicio del año; durante el año el presupuesto se amplió a ${millones(PR.pim)} y ya se gastó ${millones(PR.dev)}.${corte} «Gastado» quiere decir devengado: el bien o la obra ya se recibió.`);
    else respuesta("gastos", `Para ${PR.anio} el Congreso aprobó un presupuesto de <strong>${millones(PR.pia)}</strong>. ${sello("oficial")}`);
    $("#gastos-fuente").innerHTML = `Fuente: ${enlace(PR.fuente)}${PR.oficial ? " — se actualiza automáticamente tres veces por semana." : ""}`;

    if (PR.pim) {
      $("#ejecucion").innerHTML = [
        ["Aprobado por el Congreso", millones(PR.pia), 'Ley de Presupuesto · <abbr title="Presupuesto Institucional de Apertura">PIA</abbr>'],
        ["Presupuesto actual", millones(PR.pim), `${PR.pim >= PR.pia ? "+" : ""}${pct(PR.pim - PR.pia, PR.pia)} vs. lo aprobado · <abbr title="Presupuesto Institucional Modificado">PIM</abbr>`],
        ["Ya gastado", millones(PR.dev), `${pct(PR.dev, PR.pim)} del presupuesto actual · <abbr title="Gasto devengado: el servicio o bien ya se recibió y se reconoce la deuda">devengado</abbr>`]
      ].map(([l, v, e]) => `<div class="kpi"><p class="kpi__label">${l}</p><p class="kpi__valor">${v}</p><p class="kpi__extra">${e}</p></div>`).join("");
    }

    const colores = ["var(--nivel-1)", "var(--nivel-2)", "var(--nivel-3)"];
    const totN = PR.niveles.reduce((a, n) => a + n.monto, 0);
    $("#niveles").innerHTML = PR.niveles.map((n, i) => `<span style="width:${(n.monto / totN) * 100}%;background:${colores[i]}" title="${esc(n.nombre)}"></span>`).join("");
    $("#niveles-leyenda").innerHTML = PR.niveles.map((n, i) =>
      `<li><i style="background:${colores[i]}"></i><span>${esc(n.nombre)}</span><b>${pct(n.monto, totN)} · ${corto(n.monto)}</b></li>`).join("");
    $("#niveles-fuente").innerHTML = PR.oficial ? `Presupuesto actual (PIM). Fuente: ${enlace(PR.fuente)}` : `Porcentajes aproximados. Fuente: ${enlace(D.presupuesto.nivelesFuente)}`;
    pintarFunciones();
  }

  function pintarFunciones() {
    const conDev = PR.dev != null;
    $("#gastos-ayuda").innerHTML = vista === "arbol"
      ? "El tamaño de cada bloque es proporcional a su presupuesto. Toca un bloque para ver en qué se divide."
      : conDev
        ? 'Toca cada fila para ver el detalle. <span class="mini-leyenda"><i class="ml-pim"></i>Presupuesto del año <i class="ml-dev"></i>Ya gastado</span>'
        : "Presupuesto por tema. Toca cada fila para ver qué incluye y la fuente.";
    $("#gastos-barras").hidden = vista !== "barras";
    $("#gastos-arbol-wrap").hidden = vista !== "arbol";
    if (vista === "arbol") return pintarArbol();

    const lista = PR.funciones;
    const max = Math.max(...lista.map((f) => f.monto));
    const total = lista.reduce((a, f) => a + f.monto, 0);
    $("#gastos-barras").innerHTML = lista.map((f) => {
      const perCap = (f.monto * 1e6) / D.poblacion;
      const fi = PR.funciones.indexOf(f);
      const explorable = !!f.archivo;
      const subs = f.hijos && f.hijos.length > 1
        ? `<ul class="subdiv">${f.hijos.slice(0, 10).map((h, hi) => explorable
            ? `<li><button type="button" class="subdiv__btn" data-exp="${fi}:${hi}"><span>${esc(h.nombre)} ›</span><b>${corto(h.monto)}</b></button></li>`
            : `<li><span>${esc(h.nombre)}</span><b>${corto(h.monto)}</b></li>`).join("")}</ul>` : "";
      const botonExp = explorable ? `<p><button type="button" class="boton boton--chico" data-exp="${fi}">Explorar a fondo: proyectos y en qué se gasta${f.proyectos ? ` (${nf0.format(f.proyectos)} proyectos)` : ""}</button></p>` : "";
      return filaHTML({
        nombre: esc(f.nombre),
        valorTexto: valorUnidad(f.monto), pctTexto: pct(f.monto, total),
        ancho: (f.monto / max) * 100, ancho2: conDev ? (f.dev / f.monto) * 100 : null, estado: f.estado,
        detalle: (f.explica ? `<p>${esc(f.explica)}</p>` : "") +
          (conDev ? `<p>Aprobado: <strong>${millones(f.pia)}</strong> · Actual: <strong>${millones(f.monto)}</strong> · Gastado: <strong>${millones(f.dev)}</strong> (${pct(f.dev, f.monto)})</p>` : "") +
          `<p>Por persona: <strong>${soles(perCap)}</strong> al año (${soles(perCap / 12)} al mes).</p>` + subs + botonExp +
          (PR.oficial ? "" : `<p>${sello(f.estado)} Fuente: ${enlace(f.fuente)}</p>`)
      });
    }).join("");
    $$("#gastos-barras [data-exp]").forEach((b) => b.addEventListener("click", () => {
      const [fi, di] = b.dataset.exp.split(":").map(Number);
      abrirExplorador(PR.funciones[fi], di != null && !isNaN(di) ? PR.funciones[fi].hijos[di] : null);
    }));
  }

  function pintarArbol() {
    const migas = $("#arbol-migas");
    const items = (nodoArbol ? nodoArbol.hijos : PR.funciones).map((f) => ({ nombre: f.nombre, valor: f.monto, icono: f.icono, hijos: f.hijos, ref: f }));
    migas.innerHTML = nodoArbol
      ? `<button type="button" class="migas__volver">← Todas las funciones</button> <span>/ ${esc(nodoArbol.nombre)} · ${valorUnidad(nodoArbol.monto)}</span>`
      : `<span>Todo el presupuesto · ${valorUnidad(PR.pim || PR.pia)}</span>`;
    const volver = $(".migas__volver", migas);
    if (volver) volver.addEventListener("click", () => { nodoArbol = null; pintarArbol(); });
    window.dibujarArbol($("#gastos-arbol"), items, {
      formato: cortoUnidad,
      alTocar: (it) => {
        if (!nodoArbol && it.hijos && it.hijos.length > 1) { nodoArbol = it.ref; pintarArbol(); }
        else if (nodoArbol && nodoArbol.archivo) abrirExplorador(nodoArbol, it.ref);  // tercer nivel: explorador
        else if (!nodoArbol && it.ref.archivo) abrirExplorador(it.ref, null);
      }
    });
  }

  function grupoBotones(attr, alCambiar) {
    $$(`[data-${attr}]`).forEach((b) => b.addEventListener("click", () => {
      $$(`[data-${attr}]`).forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      alCambiar(b.dataset[attr]);
    }));
  }
  grupoBotones("unidad", (v) => { unidad = v; pintarFunciones(); });
  grupoBotones("vista", (v) => { vista = v; pintarFunciones(); try { localStorage.setItem("vistaGastos", v); } catch (e) {} });
  let redimensionar;
  window.addEventListener("resize", () => { clearTimeout(redimensionar); redimensionar = setTimeout(() => { if (vista === "arbol" && !$("#gastos").hidden) pintarArbol(); }, 150); });

  // ---------- EXPLORADOR: función → división → grupo → proyectos ----------
  let OBRAS = null, OBRAS_CUI = new Map();
  const cacheGasto = {};
  const EXP = { fun: null, div: null, grp: null, detalle: null, q: "", dep: "", orden: "pim", n: 25 };
  const avance = (dev, pim) => (pim > 0 ? Math.min(100, (100 * dev) / pim) : 0);
  const SSI = (cui) => `https://ofi5.mef.gob.pe/ssi/Ssi/Index?codigo=${encodeURIComponent(cui)}&tipo=2`;

  async function abrirExplorador(fun, div) {
    EXP.fun = fun; EXP.div = div ? div.raw : null; EXP.grp = null; EXP.q = ""; EXP.dep = ""; EXP.orden = "pim"; EXP.n = 25;
    const card = $("#explorador");
    card.hidden = false;
    $("#exp-contenido").innerHTML = '<p class="vacio">Cargando el detalle del gasto…</p>';
    await asegurar("obras"); // para marcar los proyectos con obra paralizada
    card.scrollIntoView({ behavior: SUAVE(), block: "start" });
    if (!cacheGasto[fun.archivo]) cacheGasto[fun.archivo] = await cargar(`gasto/${fun.archivo}.json`);
    EXP.detalle = cacheGasto[fun.archivo];
    if (!EXP.detalle) { $("#exp-contenido").innerHTML = '<p class="vacio">No se pudo cargar el detalle de esta función.</p>'; return; }
    pintarExplorador();
  }

  function nodoActual() {
    const d = EXP.detalle;
    const div = EXP.div ? d.divisiones.find((x) => x.nombre === EXP.div) : null;
    const grp = div && EXP.grp ? div.grupos.find((x) => x.nombre === EXP.grp) : null;
    return { d, div, grp };
  }

  function enlaceExplorador() {
    const p = new URLSearchParams({ f: EXP.fun.archivo });
    if (EXP.div) p.set("d", EXP.div);
    if (EXP.grp) p.set("g", EXP.grp);
    return "#gastos?" + p.toString();
  }
  async function abrirDesdeEnlace() {
    const q = (location.hash.split("?")[1] || "");
    if (!location.hash.startsWith("#gastos?") || !q) return;
    const p = new URLSearchParams(q);
    const fun = PR.funciones.find((f) => f.archivo === p.get("f"));
    if (!fun) return;
    await abrirExplorador(fun, p.get("d") ? { raw: p.get("d") } : null);
    if (p.get("g")) { EXP.grp = p.get("g"); pintarExplorador(); }
  }

  function pintarExplorador() {
    const { d, div, grp } = nodoActual();
    try { history.replaceState(null, "", enlaceExplorador()); } catch (e) {}
    const M = 1e6;
    const migas = [[`${EXP.fun.nombre}`, "fun"]];
    if (div) migas.push([bonito(div.nombre), "div"]);
    if (grp) migas.push([bonito(grp.nombre), "grp"]);
    $("#exp-migas").innerHTML = migas.map(([t, nivel], i) => i < migas.length - 1
      ? `<button type="button" class="migas__volver" data-nivel="${nivel}">${esc(t)}</button><span aria-hidden="true">›</span>`
      : `<strong>${esc(t)}</strong>`).join(" ") + ` <button type="button" class="migas__compartir" id="exp-compartir" title="Copiar enlace a este nivel">Copiar enlace</button>`;
    $("#exp-compartir").addEventListener("click", async (ev) => {
      const url = location.origin + location.pathname + enlaceExplorador();
      try { await navigator.clipboard.writeText(url); ev.target.textContent = "Enlace copiado"; } catch (e) { prompt("Copia este enlace:", url); }
    });
    $$("#exp-migas [data-nivel]").forEach((b) => b.addEventListener("click", () => {
      if (b.dataset.nivel === "fun") { EXP.div = null; EXP.grp = null; } else EXP.grp = null;
      EXP.q = ""; EXP.dep = ""; EXP.n = 25; pintarExplorador();
    }));
    const nodo = grp || div || d;
    const resumen = `<div class="kpis kpis--3">${[
      ["Presupuesto actual", millones(nodo.pim / M), `Aprobado al inicio: ${millones(nodo.pia / M)}`],
      ["Ya gastado", millones(nodo.dev / M), `${nf1.format(avance(nodo.dev, nodo.pim))}% del presupuesto`],
      ["Falta gastar", millones(Math.max(0, nodo.pim - nodo.dev) / M), "en lo que queda del año"]
    ].map(kpiHTML).join("")}</div>`;

    if (!div || !grp) {
      // Nivel de lista: divisiones o grupos
      const hijos = div ? div.grupos : d.divisiones;
      const max = Math.max(1, ...hijos.map((h) => h.pim));
      const nProy = (h) => (h.grupos ? h.grupos.reduce((a, g) => a + g.proyectos.length, 0) : h.proyectos.length);
      $("#exp-contenido").innerHTML = resumen +
        `<h3 class="exp-sub">${div ? "Se divide en" : "Se divide en"}: <small>toca una para bajar de nivel</small></h3>
        <div class="barras">${hijos.map((h, i) => `
          <button type="button" class="fila-btn" data-hijo="${i}">
            <div class="fila__top"><span class="fila__nombre">${esc(bonito(h.nombre))} ›</span>
              <span class="fila__valor">${corto(h.pim / M)}<span class="fila__pct">${nf0.format(avance(h.dev, h.pim))}% gastado</span></span></div>
            <div class="pista" aria-hidden="true"><div class="pista__barra" style="width:${Math.max(0.6, (h.pim / max) * 100).toFixed(1)}%"><div class="pista__gastado" style="width:${avance(h.dev, h.pim).toFixed(1)}%"></div></div></div>
            <span class="fila-btn__meta">${nf0.format(nProy(h))} proyectos de inversión</span>
          </button>`).join("")}</div>`;
      $$("#exp-contenido [data-hijo]").forEach((b) => b.addEventListener("click", () => {
        const h = hijos[+b.dataset.hijo];
        if (div) EXP.grp = h.nombre; else EXP.div = h.nombre;
        EXP.n = 25; pintarExplorador();
        $("#explorador").scrollIntoView({ behavior: SUAVE(), block: "start" });
      }));
      return;
    }

    // Nivel más bajo: grupo funcional
    const maxG = Math.max(1, ...grp.genericas.map((g) => g[1]));
    const enQue = grp.genericas.filter((g) => g[1] > 0).map(([n, pim, dev]) =>
      filaSimple(bonito(n), pim, maxG, `${corto(pim / M)} · ${nf0.format(avance(dev, pim))}% gastado`)).join("");
    const maxD = Math.max(1, ...grp.departamentos.map((g) => g[1]));
    const porDep = grp.departamentos.filter((g) => g[1] > 0).slice(0, 12).map(([n, pim]) => filaSimple(bonito(n), pim, maxD, corto(pim / M))).join("");
    const acts = grp.actividades.length ? `<ul class="actividades">${grp.actividades.map(([n, pim, dev]) =>
      `<li><span>${esc(bonito(n))}</span><b>${corto(pim / M)}</b><small>${nf0.format(avance(dev, pim))}% gastado</small></li>`).join("")}</ul>` : '<p class="vacio">Sin actividades registradas.</p>';
    const deps = [...new Set(grp.proyectos.map((p) => p[3]))].filter(Boolean).sort();
    const paralizadas = grp.proyectos.filter((p) => OBRAS_CUI.has(p[0])).length;
    $("#exp-contenido").innerHTML = resumen + `
      <div class="dos-col dos-col--plano">
        <div><h3 class="exp-sub">¿En qué se gasta?</h3><div class="barras">${enQue}</div>
          <p class="ayuda">"Personal" son sueldos; "bienes y servicios", compras y contratos; "activos no financieros", obras y equipos.</p></div>
        <div><h3 class="exp-sub">¿Dónde se gasta?</h3><div class="barras">${porDep}</div></div>
      </div>
      ${grp.especificas && grp.especificas.length ? `<h3 class="exp-sub">¿Qué se compra exactamente? <small>(partidas específicas)</small></h3>
      <ul class="actividades">${grp.especificas.map(([n, pim, dev]) => `<li><span>${esc(bonito(n))}</span><b>${corto(pim / M)}</b><small>${nf0.format(avance(dev, pim))}% gastado</small></li>`).join("")}</ul>` : ""}
      <h3 class="exp-sub">Actividades permanentes <small>(lo que se paga todos los años: sueldos, mantenimiento, servicios)</small></h3>${acts}
      <h3 class="exp-sub" id="exp-proy-t">Proyectos de inversión (${nf0.format(grp.proyectos.length)})${paralizadas ? ` · <span class="etapa etapa--fin">${paralizadas} con obra paralizada</span>` : ""}</h3>
      <p class="ayuda">Obras y proyectos con presupuesto este año. La barra muestra cuánto de su presupuesto ya se gastó (avance financiero). Las obras marcadas como paralizadas vienen del último informe de la Contraloría.</p>
      <div class="filtros filtros--3">
        <label class="campo"><span>Buscar</span><input type="search" id="exp-q" placeholder="Nombre, distrito o código CUI…" value="${esc(EXP.q)}" autocomplete="off"></label>
        <label class="campo"><span>Departamento</span><select id="exp-dep" class="select-grande"><option value="">Todos</option>${deps.map((x) => `<option ${x === EXP.dep ? "selected" : ""}>${esc(x)}</option>`).join("")}</select></label>
        <label class="campo"><span>Ordenar</span><select id="exp-orden" class="select-grande">
          <option value="pim">Más presupuesto</option>
          <option value="lento">Menos avance (posibles atrasos)</option>
          <option value="paralizadas">Solo obras paralizadas</option>
          <option value="sinavance">Sin gasto este año</option>
        </select></label>
      </div>
      <div id="exp-proyectos" class="proyectos"></div>
      <button type="button" class="boton boton--secundario" id="exp-mas" hidden>Ver más</button>
      <p class="fuente">Fuente: MEF — Datos Abiertos (presupuesto y ejecución ${EXP.detalle.anio}); Contraloría — informe de obras paralizadas. Cada proyecto enlaza a su ficha en el Sistema de Seguimiento de Inversiones del MEF.</p>`;
    $("#exp-orden").value = EXP.orden;
    $("#exp-q").addEventListener("input", (e) => { EXP.q = e.target.value; EXP.n = 25; pintarProyectos(grp); });
    $("#exp-dep").addEventListener("change", (e) => { EXP.dep = e.target.value; EXP.n = 25; pintarProyectos(grp); });
    $("#exp-orden").addEventListener("change", (e) => { EXP.orden = e.target.value; EXP.n = 25; pintarProyectos(grp); });
    $("#exp-mas").addEventListener("click", () => { EXP.n += 25; pintarProyectos(grp); });
    pintarProyectos(grp);
  }

  function pintarProyectos(grp) {
    const q = normal(EXP.q.trim());
    let lista = grp.proyectos.filter((p) => (!EXP.dep || p[3] === EXP.dep) && (!q || contiene(p[0] + " " + p[1] + " " + p[2], q)));
    if (EXP.orden === "lento") lista = lista.filter((p) => p[5] >= 100000).sort((a, b) => avance(a[6], a[5]) - avance(b[6], b[5]) || b[5] - a[5]);
    else if (EXP.orden === "paralizadas") lista = lista.filter((p) => OBRAS_CUI.has(p[0]));
    else if (EXP.orden === "sinavance") lista = lista.filter((p) => p[5] > 0 && p[6] === 0).sort((a, b) => b[5] - a[5]);
    $("#exp-proyectos").innerHTML = lista.length ? lista.slice(0, EXP.n).map(([cui, nombre, ejec, dep, pia, pim, dev]) => {
      const av = avance(dev, pim);
      const obra = OBRAS_CUI.get(cui);
      const etiqueta = obra ? `<span class="etapa etapa--fin">Obra paralizada · ${nf0.format(obra.avance)}% de avance físico</span>`
        : pim > 0 && dev === 0 ? '<span class="etapa etapa--avanza">Sin gasto este año</span>'
        : av < 30 ? '<span class="etapa etapa--avanza">Avance bajo</span>' : av >= 95 ? '<span class="etapa etapa--ley">Casi todo gastado</span>' : "";
      return `<article class="proyecto">
        <div class="ley__cab"><span class="ley__num" title="Código Único de Inversiones (CUI): el número oficial de la obra">Código ${esc(cui)}</span>${etiqueta}</div>
        <p class="ley__titulo">${esc(fraseL(nombre))}</p>
        <p class="ley__meta">${esc(propio(ejec))} · ${esc(propio(dep))}</p>
        <div class="proyecto__montos"><span>Presupuesto ${soles(pim)}</span><span>Gastado ${soles(dev)} (${nf0.format(av)}%)</span></div>
        <div class="pista" aria-hidden="true"><div class="pista__barra pista__barra--suave" style="width:100%"><div class="pista__gastado" style="width:${av.toFixed(1)}%"></div></div></div>
        ${obra ? `<p class="proyecto__alerta">La Contraloría reporta esta obra como <strong>paralizada</strong>${obra.inicio ? ` (empezó en ${obra.inicio})` : ""}. Causa: ${esc(obra.causal || "no registrada")}. Lleva ${nf0.format(obra.avance)}% de avance físico y falta ejecutar ${soles(obra.saldo)}.</p>` : ""}
        <a class="ley__link" href="${SSI(cui)}" target="_blank" rel="noopener">Ver ficha oficial del proyecto (MEF) ↗</a>
      </article>`;
    }).join("") : '<p class="vacio">No hay proyectos que coincidan.</p>';
    $("#exp-mas").hidden = lista.length <= EXP.n;
    $("#exp-mas").textContent = `Ver más (${nf0.format(lista.length - EXP.n)} restantes)`;
  }
  $("#exp-cerrar").addEventListener("click", () => { $("#explorador").hidden = true; try { history.replaceState(null, "", "#gastos"); } catch (e) {} });

  // ---------- OBRAS PARALIZADAS ----------
  const OB = { q: "", dep: "", causal: "", n: 30 };
  function pintarObras() {
    if (!OBRAS) { $("#lista-obras").innerHTML = '<p class="vacio">Aún no hay datos de obras paralizadas.</p>'; return; }
    const M = 1e6;
    respuesta("obras", `<strong>${nf0.format(OBRAS.total)} obras públicas</strong> están paralizadas. Terminarlas cuesta <strong>${millones(OBRAS.saldoObras / 1e6)}</strong>, unos ${soles(OBRAS.saldoObras / D.poblacion)} por cada peruano.`,
      `Datos del <a href="${esc(OBRAS.fuente)}" target="_blank" rel="noopener">${esc(OBRAS.informe)}</a> de la Contraloría. Son obras que empezaron y se detuvieron: colegios, pistas, sistemas de agua, hospitales…`);
    const locales = (OBRAS.porNivel.find((x) => /LOCAL/.test(x[0])) || [0, 0])[1];
    $("#obras-kpis").innerHTML = [
      ["Obras paralizadas", nf0.format(OBRAS.total), `${pct(locales, OBRAS.total)} son de municipalidades`],
      ["Costo de esas obras", millones(OBRAS.costoObras / M), `inversiones por ${millones(OBRAS.costoInversiones / M)}`],
      ["Falta ejecutar", millones(OBRAS.saldoObras / M), "para terminar las obras"],
      ["Avanzadas más de la mitad", nf0.format(OBRAS.obras.filter((o) => o.avance > 50).length), "obras que se quedaron a medio camino o más"]
    ].map(kpiHTML).join("");
    const maxC = OBRAS.porCausal.length ? OBRAS.porCausal[0][1] : 1;
    // Las causas en palabras simples (el texto original queda al pasar el cursor)
    const CAUSA_SIMPLE = [[/recursos financieros|liquidez/i, "Falta de dinero"], [/incumplimiento de contrato/i, "La empresa no cumplió el contrato"],
      [/discrepancias|controversias|arbitraje/i, "Pleitos y arbitrajes"], [/expediente t[eé]cnico/i, "El expediente técnico tenía errores"],
      [/abandono/i, "La empresa abandonó la obra"], [/^otros$/i, "Otras causas"]];
    const simple = (c) => (CAUSA_SIMPLE.find(([re]) => re.test(c)) || [, c])[1];
    $("#obras-causas").innerHTML = OBRAS.porCausal.slice(0, 6).map(([c, n]) => filaSimple(simple(c), n, maxC, nf0.format(n))).join("");
    const maxD = OBRAS.porDepartamento.length ? OBRAS.porDepartamento[0][1] : 1;
    $("#obras-deps").innerHTML = corta(OBRAS.porDepartamento.slice(0, 12).map(([c, n]) => filaSimple(propio(c), n, maxD, nf0.format(n))), 8);
    $("#obras-dep").innerHTML = '<option value="">Todos</option>' + OBRAS.porDepartamento.map(([d, n]) => `<option value="${esc(d)}">${esc(propio(d))} (${n})</option>`).join("");
    $("#obras-causal").innerHTML = '<option value="">Todas</option>' + OBRAS.porCausal.map(([c, n]) => `<option value="${esc(c)}">${esc(c)} (${n})</option>`).join("");
    pintarListaObras();
  }
  function pintarListaObras() {
    const q = normal(OB.q.trim());
    const lista = OBRAS.obras.filter((o) => (!OB.dep || o.departamento === OB.dep) && (!OB.causal || o.causal === OB.causal) &&
      (!q || contiene(`${o.cui} ${o.nombre} ${o.entidad} ${o.distrito} ${o.provincia} ${o.departamento}`, q)));
    $("#obras-conteo").textContent = `${nf0.format(lista.length)} obras`;
    $("#lista-obras").innerHTML = lista.length ? lista.slice(0, OB.n).map((o) => `
      <article class="proyecto">
        <div class="ley__cab"><span class="ley__num" title="Código Único de Inversiones (CUI): el número oficial de la obra">Código ${esc(o.cui)}</span><span class="etapa etapa--fin">${esc(o.causal || "Paralizada")}</span></div>
        <p class="ley__titulo">${esc(fraseL(o.nombre))}</p>
        <p class="ley__meta">${esc(propio(o.entidad))} · ${esc(propio(o.distrito))}, ${esc(propio(o.departamento))}${o.inicio ? ` · empezó en ${o.inicio}` : ""}</p>
        <div class="proyecto__montos"><span>Costo de la obra ${soles(o.costo)}</span><span>Avance físico ${nf0.format(o.avance)}%</span></div>
        <div class="pista" aria-hidden="true"><div class="pista__barra pista__barra--suave" style="width:100%"><div class="pista__gastado pista__gastado--mal" style="width:${Math.min(100, o.avance).toFixed(1)}%"></div></div></div>
        <p class="ley__meta">Falta ejecutar ${soles(o.saldo)} ${escalaHTML(o.saldo)}${o.pim > 0 ? ` · tiene ${soles(o.pim)} en el presupuesto de este año` : " · no tiene presupuesto este año"}</p>
        <a class="ley__link" href="${SSI(o.cui)}" target="_blank" rel="noopener">Ver ficha oficial del proyecto (MEF) ↗</a>
      </article>`).join("") : '<p class="vacio">No hay obras que coincidan.</p>';
    $("#mas-obras").hidden = lista.length <= OB.n;
    $("#mas-obras").textContent = `Ver más (${nf0.format(lista.length - OB.n)} restantes)`;
  }
  $("#obras-q").addEventListener("input", (e) => { OB.q = e.target.value; OB.n = 30; OBRAS && pintarListaObras(); });
  $("#obras-dep").addEventListener("change", (e) => { OB.dep = e.target.value; OB.n = 30; OBRAS && pintarListaObras(); });
  $("#obras-causal").addEventListener("change", (e) => { OB.causal = e.target.value; OB.n = 30; OBRAS && pintarListaObras(); });
  $("#mas-obras").addEventListener("click", () => { OB.n += 30; pintarListaObras(); });

  // ---------- Tarjeta de proyecto reutilizable ----------
  function tarjetaProyecto(cui, nombre, sub, pim, dev) {
    const av = avance(dev, pim);
    const obra = OBRAS_CUI.get(cui);
    const etiqueta = obra ? `<span class="etapa etapa--fin">Obra paralizada · ${nf0.format(obra.avance)}% avance físico</span>`
      : pim > 0 && dev === 0 ? '<span class="etapa etapa--avanza">Sin gasto este año</span>'
      : av < 30 ? '<span class="etapa etapa--avanza">Avance bajo</span>' : av >= 95 ? '<span class="etapa etapa--ley">Casi todo gastado</span>' : "";
    return `<article class="proyecto">
      <div class="ley__cab"><span class="ley__num" title="Código Único de Inversiones (CUI): el número oficial de la obra">Código ${esc(cui)}</span>${etiqueta}</div>
      <p class="ley__titulo">${esc(fraseL(nombre))}</p>
      ${sub ? `<p class="ley__meta">${esc(sub)}</p>` : ""}
      <div class="proyecto__montos"><span>Presupuesto ${soles(pim)}</span><span>Gastado ${soles(dev)} (${nf0.format(av)}%)</span></div>
      <div class="pista" aria-hidden="true"><div class="pista__barra pista__barra--suave" style="width:100%"><div class="pista__gastado" style="width:${av.toFixed(1)}%"></div></div></div>
      ${obra ? `<p class="proyecto__alerta">La Contraloría reporta esta obra como <strong>paralizada</strong>. Causa: ${esc(obra.causal || "no registrada")}. Falta ejecutar ${soles(obra.saldo)}.</p>` : ""}
      <a class="ley__link" href="${SSI(cui)}" target="_blank" rel="noopener">Ver ficha oficial del proyecto (MEF) ↗</a>
    </article>`;
  }
  function ordenarProyectos(lista, orden, iPim, iDev) {
    if (orden === "lento") return lista.filter((p) => p[iPim] >= 100000).sort((a, b) => avance(a[iDev], a[iPim]) - avance(b[iDev], b[iPim]) || b[iPim] - a[iPim]);
    if (orden === "paralizadas") return lista.filter((p) => OBRAS_CUI.has(p[0]));
    if (orden === "sinavance") return lista.filter((p) => p[iPim] > 0 && p[iDev] === 0).sort((a, b) => b[iPim] - a[iPim]);
    return [...lista].sort((a, b) => b[iPim] - a[iPim]);
  }

  // ---------- ENTIDADES: quién gasta ----------
  let ENT = null, entActual = null;
  const cacheEnt = {};
  const EN = { q: "", dep: "", nivel: "", n: 30, pq: "", porden: "pim", pn: 20 };
  const NIVEL_TXT = { "GOBIERNO NACIONAL": "Gobierno nacional", "GOBIERNOS REGIONALES": "Gobierno regional", "GOBIERNOS LOCALES": "Municipalidad" };

  async function prepararEntidades() {
    if (ENT) return true;
    $("#ent-lista").innerHTML = '<p class="vacio">Cargando entidades…</p>';
    ENT = await cargarUna("entidades.json");
    if (!ENT) { $("#ent-lista").innerHTML = '<p class="vacio">Aún no hay datos de entidades.</p>'; return false; }
    $("#ent-n").textContent = nf0.format(ENT.entidades.length);
    const deps = [...new Set(ENT.entidades.map((e) => e[4]).filter(Boolean))].sort();
    $("#ent-dep").innerHTML = '<option value="">Todos</option>' + deps.map((d) => `<option value="${esc(d)}">${esc(propio(d))}</option>`).join("");
    pintarListaEntidades();
    return true;
  }
  function pintarListaEntidades() {
    const q = normal(EN.q.trim());
    const lista = ENT.entidades.filter((e) => (!EN.dep || e[4] === EN.dep) && (!EN.nivel || e[3] === EN.nivel) &&
      (!q || contiene(`${e[1]} ${e[2]} ${e[4]} ${e[5]} ${e[6]}`, q)));
    $("#ent-conteo").textContent = `${nf0.format(lista.length)} entidades · ordenadas por presupuesto`;
    const max = Math.max(1, ...lista.slice(0, EN.n).map((e) => e[7]));
    $("#ent-lista").innerHTML = lista.length ? lista.slice(0, EN.n).map((e) => `
      <button type="button" class="fila-btn" data-ent-id="${esc(e[0])}">
        <div class="fila__top"><span class="fila__nombre">${esc(propio(e[1]))} ›</span>
          <span class="fila__valor">${corto(e[7] / 1e6)}<span class="fila__pct">${nf0.format(avance(e[8], e[7]))}% gastado</span></span></div>
        <div class="pista" aria-hidden="true"><div class="pista__barra" style="width:${Math.max(0.6, (e[7] / max) * 100).toFixed(1)}%"><div class="pista__gastado" style="width:${avance(e[8], e[7]).toFixed(1)}%"></div></div></div>
        <span class="fila-btn__meta">${esc(NIVEL_TXT[e[3]] || e[3])} · ${esc(propio(e[6]))}, ${esc(propio(e[5]))}, ${esc(propio(e[4]))}${e[9] ? ` · ${nf0.format(e[9])} proyectos` : ""}</span>
      </button>`).join("") : '<p class="vacio">No encontramos esa entidad. Prueba con otra palabra o quita filtros.</p>';
    $("#ent-mas").hidden = lista.length <= EN.n;
    $("#ent-mas").textContent = `Ver más (${nf0.format(lista.length - EN.n)} restantes)`;
    $$("#ent-lista [data-ent-id]").forEach((b) => b.addEventListener("click", () => abrirEntidad(b.dataset.entId)));
  }
  async function abrirEntidad(id) {
    if (!(await prepararEntidades())) return;
    const fila = ENT.entidades.find((e) => e[0] === String(id));
    if (!fila) return;
    const box = $("#ent-detalle");
    box.hidden = false;
    box.innerHTML = '<p class="vacio">Cargando el detalle…</p>';
    box.scrollIntoView({ behavior: SUAVE(), block: "start" });
    const arch = fila[10];
    if (!cacheEnt[arch]) cacheEnt[arch] = await cargar(`entidades/${arch}.json`);
    const e = cacheEnt[arch] && cacheEnt[arch].entidades.find((x) => x.id === fila[0]);
    if (!e) { box.innerHTML = '<p class="vacio">No se pudo cargar el detalle.</p>'; return; }
    entActual = e; EN.pq = ""; EN.porden = "pim"; EN.pn = 20;
    try { history.replaceState(null, "", "#entidades?id=" + encodeURIComponent(e.id)); } catch (er) {}
    pintarEntidad();
  }
  function pintarEntidad() {
    const e = entActual, M = 1e6, box = $("#ent-detalle");
    // Emparejar con su planilla: mismo nombre (sin siglas entre paréntesis) y mismo departamento
    const base = (n) => clave(String(n).replace(/\s*\([^)]*\)\s*$/, "").split(" - ")[0]);
    const sueldo = SUE && (SUE.entidades.find((s) => base(s.nombre) === base(e.nombre) && (!s.departamento || s.departamento === e.departamento))
      || SUE.entidades.find((s) => clave(s.nombre).length > 25 && clave(e.nombre).startsWith(clave(s.nombre).slice(0, 12)) &&
        clave(e.nombre).includes(clave(s.nombre).replace(/^(gobiernoregionalde|municipalidadprovincialde)/, ""))));
    const maxG = Math.max(1, ...e.genericas.map((g) => g[1]));
    const maxF = Math.max(1, ...e.funciones.map((g) => g[1]));
    box.innerHTML = `
      <div class="tarjeta__cabeza">
        <div><h2>${esc(propio(e.nombre))}</h2>
          <p class="ayuda">${esc(NIVEL_TXT[e.nivel] || e.nivel)} · ${esc(propio(e.distrito))}, ${esc(propio(e.provincia))}, ${esc(propio(e.departamento))}${e.pliego ? ` · ${esc(propio(e.pliego))}` : ""}</p></div>
        <div class="controles">
          <button type="button" class="boton boton--secundario boton--chico" id="ent-copiar">Copiar enlace</button>
          <button type="button" class="boton boton--secundario boton--chico" id="ent-cerrar">Cerrar </button>
        </div>
      </div>
      <div class="kpis kpis--4">${[
        ["Presupuesto actual", millones(e.pim / M), `aprobado al inicio: ${millones(e.pia / M)}`],
        ["Ya gastado", millones(e.dev / M), `${nf1.format(avance(e.dev, e.pim))}% del presupuesto`],
        ["Falta gastar", millones(Math.max(0, e.pim - e.dev) / M), escala(e.pim - e.dev) ? `≈ ${escala(e.pim - e.dev)}` : "en lo que queda del año"],
        ["Proyectos de inversión", nf0.format(e.totalProyectos), e.totalProyectos > e.proyectos.length ? `se muestran los ${e.proyectos.length} más grandes` : "con presupuesto este año"]
      ].map(kpiHTML).join("")}</div>
      <div class="controles controles--enlaces">
        <a class="boton boton--secundario boton--chico" href="#contratos?q=${encodeURIComponent(e.nombre.split("-")[0].trim())}" id="ent-a-contratos">Ver sus contratos</a>
        ${sueldo ? `<a class="boton boton--secundario boton--chico" href="#sueldos?ent=${sueldo.id}" id="ent-a-sueldos">Ver sueldos de su personal</a>` : ""}
      </div>
      <div class="dos-col dos-col--plano">
        <div><h3 class="exp-sub">¿En qué gasta?</h3><div class="barras">${e.genericas.filter((g) => g[1] > 0).map(([n, p, d]) => filaSimple(bonito(n), p, maxG, `${corto(p / M)} · ${nf0.format(avance(d, p))}%`)).join("")}</div></div>
        <div><h3 class="exp-sub">¿Para qué?</h3><div class="barras">${e.funciones.filter((g) => g[1] > 0).slice(0, 10).map(([n, p]) => filaSimple(bonito(n), p, maxF, corto(p / M))).join("")}</div></div>
      </div>
      <div id="ent-control"></div>
      <h3 class="exp-sub">¿Qué compra exactamente? <small>(partidas específicas, de mayor a menor)</small></h3>
      <ul class="actividades">${e.especificas.map(([n, p, d]) => `<li><span>${esc(bonito(n))}</span><b>${soles(p)}</b><small>gastado ${soles(d)} (${nf0.format(avance(d, p))}%)</small></li>`).join("")}</ul>
      ${e.proyectos.length ? `
      <h3 class="exp-sub">Proyectos de inversión</h3>
      <div class="filtros">
        <label class="campo"><span>Buscar proyecto</span><input type="search" id="ent-pq" placeholder="Colegio, pista, agua, CUI…" autocomplete="off"></label>
        <label class="campo"><span>Ordenar</span><select id="ent-porden" class="select-grande">
          <option value="pim">Más presupuesto</option><option value="lento">Menos avance</option>
          <option value="sinavance">Sin gasto este año</option><option value="paralizadas">Solo obras paralizadas</option></select></label>
      </div>
      <div id="ent-proyectos" class="proyectos"></div>
      <button type="button" class="boton boton--secundario" id="ent-pmas" hidden>Ver más</button>` : ""}
      <p class="fuente">Fuente: MEF — Datos Abiertos, presupuesto y ejecución ${ENT.anio}. "Gastado" es el monto devengado (el bien o servicio ya se recibió).</p>`;
    prepararControl().then(() => {
      if (!CTRL) return;
      const k = clave(e.nombre.split(" - ")[0]);
      const infs = CTRL.informes.filter((r) => clave(r[1]).includes(k) || k.includes(clave(r[1])));
      const tot = Object.entries(CTRL.porEntidad || {}).filter(([n]) => clave(n).includes(k) || k.includes(clave(n))).reduce((a, [, v]) => [a[0] + v[0], a[1] + v[1]], [0, 0]);
      if (tot[0] || infs.length) $("#ent-control").innerHTML = `<h3 class="exp-sub">Contraloría: ${nf0.format(tot[0] || infs.length)} informes, ${nf0.format(tot[1])} con presuntos responsables</h3>` +
        (infs.length ? `<div class="proyectos">${infs.slice(0, 4).map(tarjetaInforme).join("")}</div>` : '<p class="ayuda">Sin auditorías (solo orientaciones o visitas de control).</p>') +
        (infs.length > 4 ? `<p><a href="#control?q=${encodeURIComponent(e.nombre.split(" - ")[0])}">Ver los ${nf0.format(infs.length)} informes →</a></p>` : "");
    });
    $("#ent-cerrar").addEventListener("click", () => { box.hidden = true; try { history.replaceState(null, "", "#entidades"); } catch (er) {} });
    $("#ent-copiar").addEventListener("click", async (ev) => {
      const url = location.origin + location.pathname + "#entidades?id=" + encodeURIComponent(e.id);
      try { await navigator.clipboard.writeText(url); ev.target.textContent = "Enlace copiado"; } catch (er) { prompt("Copia este enlace:", url); }
    });
    if (e.proyectos.length) {
      $("#ent-pq").addEventListener("input", (ev) => { EN.pq = ev.target.value; EN.pn = 20; pintarProyectosEntidad(); });
      $("#ent-porden").addEventListener("change", (ev) => { EN.porden = ev.target.value; EN.pn = 20; pintarProyectosEntidad(); });
      $("#ent-pmas").addEventListener("click", () => { EN.pn += 20; pintarProyectosEntidad(); });
      pintarProyectosEntidad();
    }
  }
  function pintarProyectosEntidad() {
    const q = normal(EN.pq.trim());
    const lista = ordenarProyectos(entActual.proyectos.filter((p) => !q || contiene(p[0] + " " + p[1], q)), EN.porden, 4, 5);
    $("#ent-proyectos").innerHTML = lista.length ? lista.slice(0, EN.pn).map((p) => tarjetaProyecto(p[0], p[1], bonito(p[2]), p[4], p[5])).join("") : '<p class="vacio">No hay proyectos que coincidan.</p>';
    $("#ent-pmas").hidden = lista.length <= EN.pn;
    $("#ent-pmas").textContent = `Ver más (${nf0.format(lista.length - EN.pn)} restantes)`;
  }
  $("#ent-q").addEventListener("input", (ev) => { EN.q = ev.target.value; EN.n = 30; ENT && pintarListaEntidades(); });
  $("#ent-dep").addEventListener("change", (ev) => { EN.dep = ev.target.value; EN.n = 30; ENT && pintarListaEntidades(); });
  $("#ent-nivel").addEventListener("change", (ev) => { EN.nivel = ev.target.value; EN.n = 30; ENT && pintarListaEntidades(); });
  $("#ent-mas").addEventListener("click", () => { EN.n += 30; pintarListaEntidades(); });

  // ---------- PARTIDAS: qué se compra ----------
  let PART = null;
  const PA = { q: "", gen: "", n: 25 };
  const CHIPS = ["Pasajes", "Publicidad", "Combustibles", "Celebraciones", "Consultorías", "Locación de servicios", "Viáticos", "Alimentos", "Vehículos", "Medicamentos", "Seguridad y vigilancia", "Limpieza"];
  function pintarPartidas() {
    if (!PART) { $("#partidas-card").hidden = true; return; }
    $("#partidas-total").textContent = `${nf0.format(PART.partidas.length)} partidas · ${PART.anio}`;
    $("#partidas-chips").innerHTML = CHIPS.map((c) => `<button type="button" class="chip" data-chip="${esc(c)}">${esc(c)}</button>`).join("");
    $$("#partidas-chips [data-chip]").forEach((b) => b.addEventListener("click", () => {
      const v = b.dataset.chip.replace(/s$/, "").replace("Celebracione", "celebracion").replace("Consultoría", "consultori");
      $("#partidas-q").value = v; PA.q = v; PA.n = 25; pintarListaPartidas();
    }));
    const gens = [...new Set(PART.partidas.map((p) => p[0]))];
    $("#partidas-gen").innerHTML = '<option value="">Todos</option>' + gens.map((g) => `<option value="${esc(g)}">${esc(bonito(g))}</option>`).join("");
    pintarListaPartidas();
  }
  function pintarListaPartidas() {
    const q = normal(PA.q.trim());
    const lista = PART.partidas.filter((p) => (!PA.gen || p[0] === PA.gen) && (!q || contiene(p[1] + " " + p[0], q)));
    const max = Math.max(1, ...lista.map((p) => p[3]));
    const NIV = { "GOBIERNO NACIONAL": "Gobierno nacional", "GOBIERNOS REGIONALES": "Regiones", "GOBIERNOS LOCALES": "Municipios" };
    $("#partidas-lista").innerHTML = lista.length ? lista.slice(0, PA.n).map(([g, e, pia, pim, dev, niv]) => filaHTML({
      nombre: esc(bonito(e)), valorTexto: millones(pim / 1e6), pctTexto: `${nf0.format(avance(dev, pim))}% gastado`,
      ancho: (pim / max) * 100, ancho2: avance(dev, pim),
      detalle: `<p>Tipo de gasto: <strong>${esc(bonito(g))}</strong>. Presupuesto actual ${soles(pim)}; ya gastado ${soles(dev)}.</p>` +
        `<ul class="subdiv">${Object.entries(niv).sort((a, b) => b[1][0] - a[1][0]).map(([n, [p, d]]) => `<li><span>${esc(NIV[n] || n)}</span><b>${corto(p / 1e6)} · gastado ${corto(d / 1e6)}</b></li>`).join("")}</ul>`
    })).join("") : '<p class="vacio">No hay partidas con ese nombre.</p>';
    $("#partidas-mas").hidden = lista.length <= PA.n;
    $("#partidas-mas").textContent = `Ver más (${nf0.format(lista.length - PA.n)} restantes)`;
  }
  $("#partidas-q").addEventListener("input", (ev) => { PA.q = ev.target.value; PA.n = 25; PART && pintarListaPartidas(); });
  $("#partidas-gen").addEventListener("change", (ev) => { PA.gen = ev.target.value; PA.n = 25; PART && pintarListaPartidas(); });
  $("#partidas-mas").addEventListener("click", () => { PA.n += 25; pintarListaPartidas(); });

  // ---------- CONTRATOS: a quién le paga el Estado ----------
  let CON = null, CON_LISTA = null, cargandoCon = null;
  const CO = { q: "", cat: "", orden: "monto", n: 20 };
  const esRUC = (r) => /^\d{11}$/.test(r || "");
  function tarjetaContrato([fecha, ent, prov, ruc, monto, objeto, metodo, cat, ocid, alertas]) {
    return `<article class="proyecto">
      <div class="ley__cab"><span class="ley__num">${fechaLarga(fecha)} · ${esc(cat)}</span><span class="etapa etapa--inicio">${esc(metodo)}</span></div>
      <p class="ley__titulo">${esc(cortado(fraseL(objeto)))}</p>
      <div class="proyecto__montos"><span><a href="${enlaceEmpresa(ruc, prov)}">${esc(propio(prov))}</a>${esRUC(ruc) ? ` <small>(RUC ${esc(ruc)})</small>` : ""}</span><span>${soles(monto)}</span></div>
      <p class="ley__meta">Contrató: ${esc(propio(ent))} ${escalaHTML(monto)}</p>
      ${alertas ? `<p class="alertas-linea">${chipsAlerta(alertas)}</p>` : ""}
      <a class="ley__link" href="${CON.urlProceso}${esc(ocid.replace(/^ocds-dgv273-/, ""))}" target="_blank" rel="noopener">Ver proceso oficial (OECE) ↗</a>
    </article>`;
  }
  function pintarContratos() {
    if (!CON) { $("#con-lista").innerHTML = '<p class="vacio">Aún no hay datos de contratos.</p>'; return; }
    respuesta("contratos", `En ${CON.anio} el Estado entregó <strong>${pl(CON.total, "contrato")}</strong> por <strong>${millones(CON.monto / 1e6)}</strong>.`,
      "Son los procesos registrados en el SEACE (licitaciones, concursos, adjudicaciones simplificadas…). No incluye compras pequeñas de menos de 8 UIT.");
    const cat = Object.fromEntries(CON.porCategoria);
    $("#con-kpis").innerHTML = [
      ["Monto total", millones(CON.monto / 1e6), pl(CON.total, "contrato")],
      ["En obras", millones((cat.Obras || 0) / 1e6), pct(cat.Obras || 0, CON.monto) + " del total"],
      ["Empresas que ganaron", nf0.format(CON.proveedoresDistintos), "proveedores distintos"],
      ["Entidades que compraron", nf0.format(CON.entidadesDistintas), "municipios, regiones, ministerios…"]
    ].map(kpiHTML).join("");
    const vacioCon = '<p class="vacio">Todavía no hay contratos registrados este año.</p>';
    const maxP = CON.topProveedores.length ? CON.topProveedores[0][2] : 1;
    $("#con-proveedores").innerHTML = !CON.topProveedores.length ? vacioCon : corta(CON.topProveedores.slice(0, 15).map(([ruc, n, m, c, e]) => filaHTML({
      nombre: esc(propio(n)), valorTexto: corto(m / 1e6), ancho: (m / maxP) * 100,
      detalle: `<p>${esRUC(ruc) ? `RUC ${esc(ruc)} · ` : ""}${nf0.format(c)} contrato${c === 1 ? "" : "s"} con ${nf0.format(e)} entidad${e === 1 ? "" : "es"} · total ${soles(m)}.</p><p><a class="boton boton--secundario boton--chico" href="${enlaceEmpresa(ruc, n)}">Ver ficha de la empresa</a> <button type="button" class="boton boton--secundario boton--chico" data-buscar="${esc(esRUC(ruc) ? ruc : n)}">Ver sus contratos</button></p>`
    })), 8);
    const maxE = CON.topEntidades.length ? CON.topEntidades[0][1] : 1;
    $("#con-entidades").innerHTML = !CON.topEntidades.length ? vacioCon : corta(CON.topEntidades.slice(0, 15).map(([n, m, c]) => filaHTML({
      nombre: esc(propio(n)), valorTexto: corto(m / 1e6), ancho: (m / maxE) * 100,
      detalle: `<p>${pl(c, "contrato")} · total ${soles(m)}.</p><p><button type="button" class="boton boton--secundario boton--chico" data-buscar="${esc(n)}">Ver sus contratos</button></p>`
    })), 8);
    $$("#contratos [data-buscar]").forEach((b) => b.addEventListener("click", () => { activarTab("contratos:buscar"); $("#con-q").value = b.dataset.buscar; CO.q = b.dataset.buscar; buscarContratos(); $("#con-q").scrollIntoView({ behavior: SUAVE(), block: "center" }); }));
    $("#con-fuente").innerHTML = `Fuente: <a href="${esc(CON.fuente)}" target="_blank" rel="noopener">OECE — Portal de Contrataciones Abiertas (estándar OCDS)</a>. Actualizado: ${new Date(CON.actualizado).toLocaleDateString("es-PE")}.`;
    $("#con-conteo").textContent = "Los 50 contratos más grandes del año:";
    $("#con-lista").innerHTML = CON.mayores.slice(0, 20).map(tarjetaContrato).join("");
    $("#con-mas").hidden = true;
  }
  async function cargarListaContratos() {
    if (CON_LISTA) return CON_LISTA;
    if (!cargandoCon) cargandoCon = (async () => {
      let hechos = 0;
      const partes = await Promise.all(CON.archivosMes.map(async (m) => {
        const d = await cargar(`contratos/${m}.json`);
        hechos++; $("#con-conteo").textContent = `Descargando contratos del año… (${hechos}/${CON.archivosMes.length} meses)`;
        return d ? d.contratos : [];
      }));
      CON_LISTA = partes.flat();
      return CON_LISTA;
    })();
    return cargandoCon;
  }
  async function buscarContratos() {
    if (!CON) return;
    const q = normal(CO.q.trim());
    if (!q && !CO.cat) { pintarContratos(); return; }
    const todos = await cargarListaContratos();
    let lista = todos.filter((r) => (!CO.cat || r[7] === CO.cat) && (!q || contiene(`${r[1]} ${r[2]} ${r[3]} ${r[5]}`, q)));
    lista = CO.orden === "fecha" ? lista.sort((a, b) => (b[0] > a[0] ? 1 : -1)) : lista.sort((a, b) => b[4] - a[4]);
    const suma = lista.reduce((a, r) => a + r[4], 0);
    $("#con-conteo").textContent = `${nf0.format(lista.length)} contratos · ${soles(suma)} en total`;
    $("#con-lista").innerHTML = lista.length ? lista.slice(0, CO.n).map(tarjetaContrato).join("") : '<p class="vacio">No hay contratos que coincidan.</p>';
    $("#con-mas").hidden = lista.length <= CO.n;
    $("#con-mas").textContent = `Ver más (${nf0.format(lista.length - CO.n)} restantes)`;
  }
  let tCon;
  $("#con-q").addEventListener("input", (ev) => { CO.q = ev.target.value; CO.n = 20; clearTimeout(tCon); tCon = setTimeout(buscarContratos, 250); });
  $("#con-cat").addEventListener("change", (ev) => { CO.cat = ev.target.value; CO.n = 20; buscarContratos(); });
  $("#con-orden").addEventListener("change", (ev) => { CO.orden = ev.target.value; CO.n = 20; buscarContratos(); });
  $("#con-mas").addEventListener("click", () => { CO.n += 20; buscarContratos(); });

  // ---------- SUELDOS ----------
  function pintarSueldos(filtro = "") {
    const q = normal(filtro.trim());
    const lista = D.sueldos.filter((s) => !q || contiene(`${s.cargo} ${s.entidad} ${s.grupo}`, q)).sort((a, b) => b.monto - a.monto);
    const max = Math.max(...D.sueldos.map((s) => s.monto));
    $("#lista-sueldos").innerHTML = lista.length
      ? lista.map((s) => {
          const comp = /mínima/i.test(s.cargo) ? "Referencia" : `= ${nf1.format(s.monto / D.rmv)} sueldos mínimos · ${soles(s.monto / 30)} por día`;
          return `<article class="sueldo">
            <div class="sueldo__cab"><div><p class="sueldo__cargo">${esc(s.cargo)}</p><p class="sueldo__entidad">${esc(s.entidad)}</p></div>
              <p class="sueldo__monto">${soles(s.monto)}<span class="fila__pct">/mes</span></p></div>
            <p class="sueldo__comp">${comp}</p>
            <div class="pista" aria-hidden="true"><div class="${s.estado === "estimado" ? "pista__barra pista__barra--estimado" : "pista__barra"}" style="width:${((s.monto / max) * 100).toFixed(1)}%"></div></div>
            <p class="sueldo__nota">${sello(s.estado)} ${esc(s.nota || "")} Fuente: ${enlace(s.fuente)}</p></article>`;
        }).join("")
      : `<p class="vacio">No encontramos ese cargo. Prueba en el <a href="https://www.transparencia.gob.pe/" target="_blank" rel="noopener">Portal de Transparencia Estándar</a>.</p>`;
  }
  $("#buscar-sueldo").addEventListener("input", (e) => pintarSueldos(e.target.value));
  const enlacesHTML = (arr) => arr.map((b) => `<li><a href="${esc(b.url)}" target="_blank" rel="noopener">${esc(b.nombre)} ↗</a><p>${esc(b.que)}</p></li>`).join("");

  // ---------- CONGRESO ----------
  let camara = "senado";
  function resumenCamara(c) {
    const utiles = c.sesiones.filter((s) => s.comprobable !== false); // con votaciones para cruzar la lista
    const ses = c.sesiones.length;
    const pres = utiles.reduce((a, s) => a + s.presentes, 0);
    const tot = utiles.reduce((a, s) => a + s.presentes + s.licencias + s.ausentes, 0);
    const aus = utiles.reduce((a, s) => a + s.ausentes, 0);
    return { ses, utiles: utiles.length, prom: tot ? (100 * pres) / tot : 0, aus, perfectos: c.miembros.filter((m) => m.presente === m.sesiones).length };
  }
  function pintarCongreso() {
    if (!CONG) {
      $("#congreso-kpis").innerHTML = "";
      $("#lista-congreso").innerHTML = '<p class="vacio">Aún no hay datos de asistencia. Ejecuta <code>python scripts/actualizar_congreso.py</code> o espera la próxima actualización automática.</p>';
      return;
    }
    const c = CONG.camaras[camara];
    const r = resumenCamara(c);
    $("#congreso-kpis").innerHTML = [
      ["Sesiones del Pleno analizadas", nf0.format(r.ses), c.sesiones.length ? `del ${fechaCorta(c.sesiones[0].fecha)} al ${fechaLarga(c.sesiones[c.sesiones.length - 1].fecha)}` : ""],
      ["Asistencia promedio", nf1.format(r.prom) + "%", r.utiles < r.ses ? `en las ${r.utiles} sesiones con votaciones en el acta` : "al pasar lista, votando o interviniendo"],
      ["Ausencias sin licencia", nf0.format(r.aus), `${r.perfectos} integrantes no faltaron a ninguna`]
    ].map(([l, v, e]) => `<div class="kpi"><p class="kpi__label">${l}</p><p class="kpi__valor">${v}</p><p class="kpi__extra">${e}</p></div>`).join("");
    pintarListaCongreso();
    $("#sesiones-congreso").innerHTML = `<table class="tabla"><thead><tr><th>Sesión</th><th>Fecha</th><th>Presentes</th><th>Licencia</th><th>Ausentes</th><th>Acta</th></tr></thead><tbody>` +
      [...c.sesiones].reverse().map((s) => `<tr><td>${s.numero}.ª</td><td>${fechaLarga(s.fecha)}</td><td>${s.presentes}${s.tarde ? ` <small>(${s.tarde} tras la lista)</small>` : ""}</td><td>${s.licencias}</td><td>${s.comprobable === false ? `<small>${s.ausentes} al pasar lista; sin votos para comprobar</small>` : s.ausentes}</td><td><a href="${esc(s.url)}" target="_blank" rel="noopener">PDF ↗</a></td></tr>`).join("") +
      "</tbody></table>";
    $("#congreso-fuente").innerHTML = `Fuente: actas oficiales del Pleno publicadas en <a href="${esc(c.fuente)}" target="_blank" rel="noopener">${esc(c.fuente.replace("https://", ""))}</a>. Solo se cuentan las actas ya publicadas; suele haber semanas de retraso. Actualizado: ${new Date(CONG.actualizado).toLocaleDateString("es-PE")}.`;
  }
  function pintarListaCongreso() {
    const c = CONG.camaras[camara];
    const q = clave($("#buscar-congreso").value);
    const orden = $("#orden-congreso").value;
    const lista = c.miembros.filter((m) => !q || clave(m.nombre).includes(q));
    if (orden === "faltas") lista.sort((a, b) => b.ausente - a.ausente || a.pct - b.pct);
    else if (orden === "asistencia") lista.sort((a, b) => b.pct - a.pct || a.ausente - b.ausente);
    else lista.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
    const quien = camara === "senado" ? "Senador(a)" : "Diputado(a)";
    const pocas = c.sesiones && resumenCamara(c).utiles < 15
      ? `<p class="aviso-linea">Con solo ${pl(resumenCamara(c).utiles, "sesión", "sesiones")} que se pueden comprobar, una o dos faltas cambian mucho el porcentaje. Léelo como un primer dato, no como un juicio.</p>` : "";
    const filas = lista.map((m) => {
      const w = (n) => ((n / m.sesiones) * 100).toFixed(1);
      return `<div class="asis">
        <div class="asis__top"><span class="asis__nombre"><a href="${enlaceCongresista(camara, m.nombre)}">${esc(m.nombre)}</a><small>${quien}${m.bancada ? " · " + esc(m.bancada) : ""}</small></span><span class="asis__pct">${nf0.format(m.pct)}%</span></div>
        <div class="asis__barra" aria-hidden="true"><span class="a-pre" style="width:${w(m.presente)}%"></span><span class="a-lic" style="width:${w(m.licencia + m.otro)}%"></span><span class="a-aus" style="width:${w(m.ausente)}%"></span></div>
        <p class="asis__txt">Asistió a ${m.presente} de ${m.sesiones}${m.tarde ? ` (en ${m.tarde} no estaba al pasar lista, pero participó)` : ""} · ${m.licencia ? `${m.licencia} con licencia · ` : ""}<strong class="${m.ausente ? "rojo" : ""}">${m.ausente} ausencia${m.ausente === 1 ? "" : "s"}</strong></p>
      </div>`;
    });
    $("#lista-congreso").innerHTML = lista.length ? pocas + (q ? filas.join("") : corta(filas, 12)) : '<p class="vacio">No encontramos ese apellido.</p>';
  }
  grupoBotones("camara", (v) => { camara = v; bancadaSel = null; pintarCongreso(); if (!$('[data-panel="congreso:votos"]').hidden) pintarVotos(); if (!$('[data-panel="congreso:bancadas"]').hidden) pintarBancadas(); });

  // ---------- Bancadas: cómo está conformada cada cámara ----------
  // Cada bancada tiene SIEMPRE el mismo color (en ambas cámaras); el orden fija su lugar en el hemiciclo.
  const ORDEN_BANCADAS = ["Fuerza Popular", "Juntos por el Perú", "Partido del Buen Gobierno", "Renovación Popular", "Partido Cívico Obras", "Ahora Nación"];
  const colorBancada = (b) => { const i = ORDEN_BANCADAS.indexOf(b); return i >= 0 ? `var(--bancada-${i + 1})` : "var(--bancada-otra)"; };
  let bancadaSel = null;
  function contarBancadas(c) {
    const n = {};
    c.integrantes.forEach((p) => (n[p.bancada] = (n[p.bancada] || 0) + 1));
    return Object.entries(n).sort((a, b) => {
      const ia = ORDEN_BANCADAS.indexOf(a[0]), ib = ORDEN_BANCADAS.indexOf(b[0]);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || b[1] - a[1];
    });
  }
  // Asientos en filas concéntricas; se reparten de izquierda a derecha por bancada.
  function hemicicloSVG(grupos, total) {
    const filas = total <= 70 ? 5 : 8, r0 = 0.42;
    const radios = Array.from({ length: filas }, (_, i) => r0 + ((1 - r0) * i) / (filas - 1));
    const sumaR = radios.reduce((a, r) => a + r, 0);
    let quedan = total;
    const porFila = radios.map((r, i) => { const k = i === filas - 1 ? quedan : Math.round((total * r) / sumaR); quedan -= k; return k; });
    const asientos = [];
    radios.forEach((r, i) => { const k = porFila[i]; for (let j = 0; j < k; j++) { const a = Math.PI * (1 - (k === 1 ? 0.5 : j / (k - 1))); asientos.push({ a, r }); } });
    asientos.sort((x, y) => y.a - x.a || x.r - y.r);
    const paso = (1 - r0) / (filas - 1), punto = Math.min(paso * 0.4, (Math.PI * r0) / (porFila[0] - 1) * 0.4);
    const W = 200, cx = 100, cy = 98, R = 92;
    let k = 0, circulos = "";
    grupos.forEach(([b, n]) => {
      for (let i = 0; i < n; i++, k++) {
        const s = asientos[k];
        circulos += `<circle cx="${(cx + R * s.r * Math.cos(s.a)).toFixed(2)}" cy="${(cy - R * s.r * Math.sin(s.a)).toFixed(2)}" r="${(R * punto).toFixed(2)}" fill="${colorBancada(b)}" data-b="${esc(b)}"><title>${esc(b)}: ${n} ${n === 1 ? "asiento" : "asientos"}</title></circle>`;
      }
    });
    return `<svg viewBox="0 0 ${W} ${(cy + R * punto + 1).toFixed(1)}" role="img" aria-label="Hemiciclo con ${total} asientos coloreados por bancada">${circulos}
      <text x="${cx}" y="${cy - 14}" text-anchor="middle" class="hemiciclo__n">${total}</text>
      <text x="${cx}" y="${cy - 3}" text-anchor="middle" class="hemiciclo__l">asientos</text></svg>`;
  }
  function pintarBancadas() {
    const c = CONG && CONG.camaras[camara];
    if (!c || !c.integrantes || !c.integrantes.length) {
      $("#hemiciclo").innerHTML = ""; $("#bancadas-leyenda").innerHTML = "";
      $("#bancada-lista").innerHTML = '<p class="vacio">Aún no hay datos de las bancadas. Ejecuta <code>python scripts/actualizar_congreso.py</code>.</p>';
      return;
    }
    const total = c.integrantes.length, mayoria = Math.floor(total / 2) + 1;
    const grupos = contarBancadas(c);
    const mayor = [...grupos].sort((a, b) => b[1] - a[1])[0];
    $("#bancadas-titulo").textContent = camara === "senado" ? "¿Cómo está conformado el Senado?" : "¿Cómo está conformada la Cámara de Diputados?";
    $("#bancadas-resumen").innerHTML = `${pl(total, "asiento")} repartidos entre ${pl(grupos.length, "bancada")}. Para aprobar algo por mayoría absoluta se necesitan <strong>${mayoria} votos</strong>. ` +
      (mayor[1] >= mayoria ? `<strong>${esc(mayor[0])}</strong> la tiene por sí sola.` : `Ninguna bancada la tiene sola: la más grande, <strong>${esc(mayor[0])}</strong>, tiene ${mayor[1]}, así que necesita aliarse con otras.`);
    $("#hemiciclo").innerHTML = hemicicloSVG(grupos, total);
    $("#bancadas-leyenda").innerHTML = grupos.map(([b, n]) => `<li><button type="button" data-bancada="${esc(b)}" aria-pressed="${b === bancadaSel}">
        <i style="background:${colorBancada(b)}"></i><span class="bancadas__n">${esc(b)}</span>
        <span class="bancadas__v"><strong>${n}</strong> <small>${nf0.format((100 * n) / total)}%</small></span>
        <span class="bancadas__barra" aria-hidden="true"><span style="width:${(100 * n) / mayor[1]}%;background:${colorBancada(b)}"></span></span></button></li>`).join("");
    $("#hemiciclo").classList.toggle("hemiciclo--filtro", !!bancadaSel);
    $$("#hemiciclo circle").forEach((ci) => ci.classList.toggle("on", ci.dataset.b === bancadaSel));
    pintarIntegrantes();
    $("#bancadas-fuente").innerHTML = `Fuente: fichas oficiales de cada integrante en <a href="${esc(c.fuente)}" target="_blank" rel="noopener">${esc(c.fuente.replace("https://", ""))}</a>. La <strong>bancada</strong> (grupo parlamentario) es el grupo con el que trabaja en el Congreso; el <strong>partido</strong> es por el que postuló, y casi siempre coinciden. Actualizado: ${new Date(CONG.actualizado).toLocaleDateString("es-PE")}.`;
  }
  function pintarIntegrantes() {
    const c = CONG.camaras[camara];
    const q = clave($("#bancada-q").value);
    const asis = {}; c.miembros.forEach((m) => (asis[clave(m.nombre)] = m));
    const lista = c.integrantes.filter((p) => (!bancadaSel || p.bancada === bancadaSel) &&
      (!q || clave(`${p.apellidos} ${p.nombres} ${p.distrito || ""}`).includes(q)));
    const quien = camara === "senado" ? "senadores" : "diputados";
    $("#bancada-lista-t").textContent = bancadaSel ? `${bancadaSel}: ${pl(lista.length, "integrante")}` : `Todos los ${quien}`;
    $("#bancada-todas").hidden = !bancadaSel;
    const porBancada = contarBancadas({ integrantes: lista });
    const fila = (p) => {
      const m = p.clave && asis[p.clave];
      const otroPartido = p.partido && p.partido !== p.bancada ? ` · postuló por ${esc(p.partido)}` : "";
      return `<div class="integrante"><i style="background:${colorBancada(p.bancada)}" aria-hidden="true"></i>
        <span class="integrante__n"><a href="${enlaceCongresista(camara, p.apellidos)}">${esc(p.apellidos)}, ${esc(p.nombres)}</a>
        <small>${bancadaSel ? "" : esc(p.bancada) + " · "}${esc(p.distrito || "")}${otroPartido}</small></span>
        ${m ? `<a class="integrante__a" href="#congreso?c=${camara}&q=${encodeURIComponent(m.nombre)}" title="Asistencia a los plenos">${nf0.format(m.pct)}% asist.</a>` : ""}</div>`;
    };
    $("#bancada-lista").innerHTML = !lista.length ? '<p class="vacio">No encontramos a nadie con esa búsqueda.</p>'
      : porBancada.map(([b]) => {
        const filas = lista.filter((p) => p.bancada === b).map(fila);
        return `${bancadaSel ? "" : `<h3 class="integrantes__b"><i style="background:${colorBancada(b)}"></i>${esc(b)} <small>${filas.length}</small></h3>`}<div class="integrantes__g">${q || bancadaSel ? filas.join("") : corta(filas, 6)}</div>`;
      }).join("");
  }
  $("#bancadas-leyenda").addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-bancada]");
    if (!b) return;
    bancadaSel = bancadaSel === b.dataset.bancada ? null : b.dataset.bancada;
    pintarBancadas();
  });
  $("#bancada-todas").addEventListener("click", () => { bancadaSel = null; pintarBancadas(); });
  $("#bancada-q").addEventListener("input", () => CONG && pintarIntegrantes());
  $("#buscar-congreso").addEventListener("input", () => CONG && pintarListaCongreso());
  $("#orden-congreso").addEventListener("change", () => CONG && pintarListaCongreso());

  // ---------- VISITAS ----------
  let modoVisitas = "presidencia", mostrarN = 30;
  const minutos = (hhmm) => { const m = /^(\d{1,2}):(\d{2})/.exec(hhmm || ""); return m ? +m[1] * 60 + +m[2] : null; };
  function duracion(a, b) {
    const x = minutos(a), y = minutos(b);
    if (x == null || y == null || y < x) return "";
    const d = y - x;
    return d >= 60 ? `${Math.floor(d / 60)} h ${String(d % 60).padStart(2, "0")} min` : `${d} min`;
  }
  function lunesISO(etiqueta) {
    const [y, w] = etiqueta.split("-S").map(Number);
    const ene4 = new Date(Date.UTC(y, 0, 4));
    const lunes = new Date(ene4.getTime() - ((ene4.getUTCDay() + 6) % 7) * 864e5 + (w - 1) * 7 * 864e5);
    return lunes.toISOString().slice(0, 10);
  }
  function pintarVisitas() {
    if (!VIS) {
      $("#lista-visitas").innerHTML = '<p class="vacio">Aún no hay datos de visitas. Ejecuta <code>python scripts/actualizar_visitas.py</code>.</p>';
      return;
    }
    const titular = VIS.titular ? VIS.titular.toLowerCase().replace(/\b\p{L}/gu, (c) => c.toUpperCase()) : "la Presidencia";
    respuesta("visitas", `Desde el ${fechaLarga(VIS.desde)}, Palacio registró <strong>${nf0.format(VIS.total)} visitas</strong>; <strong>${nf0.format(VIS.totalPresidencia)}</strong> fueron reuniones con la Presidencia.`,
      `Es el registro oficial de visitas al Despacho Presidencial: quién entra, a quién visita, para qué y cuánto tiempo se queda. Las reuniones con la Presidencia de la República figuran a nombre de <strong>${esc(titular)}</strong>.`);
    // Si la web oficial está caída, se dice desde cuándo y hasta qué día llegan los datos.
    let aviso = $("#visitas-aviso");
    if (VIS.caida) {
      if (!aviso) {
        aviso = document.createElement("p");
        aviso.id = "visitas-aviso";
        aviso.className = "aviso-fuente";
        aviso.setAttribute("role", "status");
        $("#visitas-intro").after(aviso);
      }
      const ult = VIS.caida.ultimoIntento ? fechaLarga(VIS.caida.ultimoIntento.slice(0, 10)) : "";
      aviso.innerHTML = `<strong>Desde el ${fechaLarga(VIS.caida.desde)}, la web de visitas de Presidencia solo acepta conexiones desde el Perú</strong>, y nuestra actualización automática corre en servidores del extranjero. Por eso mostramos lo registrado hasta el ${fechaLarga(VIS.hasta)}. Lo volvemos a intentar cada lunes, miércoles y viernes${ult ? ` (último intento: ${ult})` : ""}; en cuanto podamos leerla, se completan los días que faltan.`;
    } else if (aviso) aviso.remove();
    const ultSem = VIS.semanas[VIS.semanas.length - 1];
    const dias = (new Date(VIS.hasta) - new Date(VIS.desde)) / 864e5 + 1;
    $("#visitas-kpis").innerHTML = [
      ["Visitas a Palacio", nf0.format(VIS.total), `≈ ${nf0.format(VIS.total / dias)} por día`],
      ["Reuniones con la Presidencia", nf0.format(VIS.totalPresidencia), `≈ ${nf1.format((VIS.totalPresidencia / dias) * 7)} por semana`],
      ["Esta semana", nf0.format(ultSem ? ultSem.total : 0), `${ultSem ? ultSem.presidencia : 0} con la Presidencia · al ${fechaCorta(VIS.hasta)}`]
    ].map(([l, v, e]) => `<div class="kpi"><p class="kpi__label">${l}</p><p class="kpi__valor">${v}</p><p class="kpi__extra">${e}</p></div>`).join("");

    const maxS = Math.max(1, ...VIS.semanas.map((s) => s.presidencia));
    $("#visitas-semanas").setAttribute("aria-label", "Reuniones con la Presidencia por semana: " + VIS.semanas.map((s) => `semana del ${fechaCorta(lunesISO(s.semana))}: ${s.presidencia} (de ${s.total} visitas a Palacio)`).join("; "));
    $("#visitas-semanas").innerHTML = VIS.semanas.map((s) =>
      `<div class="col" title="Semana del ${fechaCorta(lunesISO(s.semana))}: ${s.presidencia} reuniones con la Presidencia, ${s.total} visitas a Palacio en total">
        <div class="col__barras"><span class="col__pres" style="height:${(s.presidencia / maxS) * 100}%"></span></div>
        <span class="col__num"><b>${s.presidencia}</b></span><span class="col__sub">${s.total}</span><span class="col__lbl">${fechaCorta(lunesISO(s.semana))}</span></div>`).join("");

    const maxE = Math.max(1, ...VIS.topEntidadesPresidencia.map((e) => e[1]));
    $("#top-entidades").innerHTML = VIS.topEntidadesPresidencia.map(([n, v]) => filaSimple(n === "PARTICULAR" ? "Particulares (sin entidad)" : n, v, maxE, `${v} reuniones`)).join("");
    const maxF = Math.max(1, ...VIS.topFuncionarios.map((e) => e[1]));
    $("#top-funcionarios").innerHTML = VIS.topFuncionarios.map(([[n, cargo], v]) => filaSimple(`${nombrePropio(n)} — ${frase(cargo)}`, v, maxF, `${v} visitas`)).join("");
    $("#visitas-fuente").innerHTML = `Fuente: <a href="${esc(VIS.fuente)}" target="_blank" rel="noopener">Registro de visitas del Despacho Presidencial</a> (Ley 28024 y Directiva 003-2026-PCM/SIP). Por privacidad no mostramos el DNI de los visitantes. Actualizado: ${new Date(VIS.actualizado).toLocaleDateString("es-PE")}.`;
    pintarListaVisitas();
  }
  // El registro publica todo en MAYÚSCULAS; se muestra con mayúscula inicial.
  const MINUS = new Set(["de", "del", "la", "las", "los", "y", "e", "el", "en", "a"]);
  const nombrePropio = (s) => (s && s === s.toUpperCase()
    ? s.toLowerCase().replace(/\p{L}+/gu, (w, i) => (i > 0 && MINUS.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    : s);
  const frase = (s) => (s && s === s.toUpperCase() ? s.charAt(0) + s.slice(1).toLowerCase() : s);
  function pintarListaVisitas() {
    const q = normal($("#buscar-visitas").value.trim());
    const base = modoVisitas === "presidencia" ? VIS.presidencia : VIS.recientes;
    const lista = base.filter((f) => !q || contiene(f.join(" "), q));
    $("#t-visitas-pres").textContent = modoVisitas === "presidencia" ? "Reuniones con la Presidencia de la República" : "Todas las visitas de los últimos 14 días";
    $("#lista-visitas").innerHTML = lista.length ? lista.slice(0, mostrarN).map((f) => {
      const [fecha, visitante, entidad, motivo, funcionario, cargo, ing, sal, obs] = f;
      const dur = duracion(ing, sal);
      return `<article class="visita">
        <div class="visita__fecha"><b>${fechaCorta(fecha)}</b><span>${esc(ing)}${sal ? "–" + esc(sal) : ""}</span>${dur ? `<small>${dur}</small>` : ""}</div>
        <div class="visita__cuerpo">
          <p class="visita__quien">${esc(nombrePropio(visitante))}</p>
          <p class="visita__entidad">${esc(entidad === "PARTICULAR" ? "Particular (sin entidad)" : nombrePropio(entidad) || "—")}</p>
          <p class="visita__motivo">${esc(frase(motivo))}${obs ? ` · <em>${esc(frase(obs))}</em>` : ""}</p>
          ${modoVisitas === "recientes" ? `<p class="visita__a">Visitó a: ${esc(nombrePropio(funcionario))} <small>(${esc(frase(cargo))})</small></p>` : ""}
        </div></article>`;
    }).join("") : '<p class="vacio">No hay visitas que coincidan con la búsqueda.</p>';
    $("#mas-visitas").hidden = lista.length <= mostrarN;
    $("#mas-visitas").textContent = `Ver más (${nf0.format(lista.length - mostrarN)} restantes)`;
  }
  grupoBotones("visitas", (v) => { modoVisitas = v; mostrarN = 30; VIS && pintarListaVisitas(); });
  $("#buscar-visitas").addEventListener("input", () => { mostrarN = 30; VIS && pintarListaVisitas(); });
  $("#mas-visitas").addEventListener("click", () => { mostrarN += 30; pintarListaVisitas(); });

  // ---------- PLANILLAS (sueldo por persona) ----------
  let planilla = null, mostrarP = 50;
  const cachePlanillas = {};
  const MINUS_P = new Set(["de", "del", "la", "las", "los", "y", "e", "el", "en", "a"]);
  // Siglas que deben ir en mayúsculas y palabras frecuentes sin tilde en las fuentes
  const SIGLAS = new Set(["sa", "sac", "saa", "srl", "eirl", "sas", "scrl", "ugel", "sis", "essalud", "mef", "mtc", "minsa", "minedu", "onp", "sunat",
    "sunarp", "reniec", "inpe", "pnp", "pcm", "oece", "osce", "midis", "mimp", "minam", "midagri", "mincetur", "mininter", "mindef", "sedapal",
    "pronabec", "pronied", "foncodes", "sencico", "indeci", "senamhi", "ingemmet", "osinergmin", "osiptel", "sunass", "sutran", "indecopi", "sbs",
    "bcrp", "jne", "onpe", "diresa", "dre", "ii", "iii", "iv", "vi", "vii", "viii", "ix", "xi", "xii", "xiii", "xiv", "xv"]);
  const ACENTOS = { ...TILDES, peru: "perú", compania: "compañía", "compañia": "compañía", ingenieria: "ingeniería", construccion: "construcción",
    construcciones: "construcciones", consultoria: "consultoría", asesoria: "asesoría", inversion: "inversión", region: "región", direccion: "dirección",
    estrategicos: "estratégicos", tecnicos: "técnicos", medicos: "médicos", farmaceuticos: "farmacéuticos", logistica: "logística", maquinaria: "maquinaria",
    huanuco: "huánuco", junin: "junín", apurimac: "apurímac", ancash: "áncash", "san martin": "san martín", martin: "martín", lima: "lima" };
  const propio = (s) => {
    if (!s) return "";
    s = String(s).replace(/\s+/g, " ").trim();
    const letras = s.replace(/[^\p{L}]/gu, "");
    const mayus = letras.length > 0 && letras.replace(/[^\p{Lu}]/gu, "").length / letras.length > 0.6;
    return s.replace(/\p{L}+/gu, (w, i) => {
      const l = w.toLowerCase();
      if (l.length > 1 && SIGLAS.has(l)) return l.toUpperCase();
      const acc = Object.hasOwn(ACENTOS, l) ? ACENTOS[l] : null;
      if (mayus) { const b = acc || l; return i > 0 && MINUS_P.has(l) ? b : b.charAt(0).toUpperCase() + b.slice(1); }
      if (acc && w.length > 1) return w[0] === w[0].toUpperCase() ? acc.charAt(0).toUpperCase() + acc.slice(1) : acc;
      return w;
    }).replace(/\b(?:\p{L}\.){1,4}\p{L}?\.?(?=\s|$)/gu, (x) => x.toUpperCase()); // siglas con puntos: S.A.C., E.I.R.L.
  };
  // Textos que el robot cortó a 200 caracteres: terminar en palabra completa con "…"
  const cortado = (s) => (s && s.length >= 200 && !s.endsWith("…") ? s.slice(0, 199).replace(/\s+\S*$/, "").replace(/[ ,;:-]+$/, "") + "…" : s || "");
  const periodoTexto = (p) => (p ? `${MESES_LARGO[+p.slice(5) - 1]} ${p.slice(0, 4)}` : "");

  // Grupos para filtrar (las entidades principales se agrupan como "Gobierno nacional y autónomos")
  const GRUPOS_P = [["", "Todas"], ["nacional", "Ministerios, poderes y autónomos"], ["Gobiernos regionales", "Gobiernos regionales"],
    ["Municipalidades provinciales", "Municipalidades provinciales"], ["Municipalidades distritales", "Municipalidades distritales"], ["UGEL", "UGEL"]];
  const grupoDe = (e) => (["Gobiernos regionales", "Municipalidades provinciales", "Municipalidades distritales", "UGEL"].includes(e.grupo) ? e.grupo
    : e.grupo === "Gobiernos locales" ? "Municipalidades provinciales" : "nacional");
  const PL = { grupo: "", dep: "", q: "", orden: "maximo", n: 25 };
  const entidadesFiltradas = () => SUE.entidades.filter((e) => (!PL.grupo || grupoDe(e) === PL.grupo) && (!PL.dep || e.departamento === PL.dep));

  function pintarPlanillas() {
    if (!SUE || !SUE.entidades.length) { $("#planillas-card").hidden = true; return; }
    $("#planilla-n-ent").textContent = `(${nf0.format(SUE.entidades.length)} disponibles)`;
    $("#planilla-grupos").innerHTML = GRUPOS_P.map(([v, t]) => {
      const n = v ? SUE.entidades.filter((e) => grupoDe(e) === v).length : SUE.entidades.length;
      return n ? `<button type="button" class="chip${v === PL.grupo ? " chip--activo" : ""}" data-pgrupo="${esc(v)}">${esc(t)} <small>${nf0.format(n)}</small></button>` : "";
    }).join("");
    $$("#planilla-grupos [data-pgrupo]").forEach((b) => b.addEventListener("click", () => { PL.grupo = b.dataset.pgrupo; PL.n = 25; pintarPlanillas(); }));
    const deps = [...new Set(SUE.entidades.map((e) => e.departamento).filter(Boolean))].sort();
    if ($("#planilla-dep").options.length <= 1) $("#planilla-dep").innerHTML = '<option value="">Todos</option>' + deps.map((d) => `<option value="${esc(d)}">${esc(propio(d))}</option>`).join("");
    $("#entidades-card").hidden = false;
    pintarTablaEntidades();
    if (!planilla) abrirPlanilla(SUE.entidades[0].id);
  }

  function pintarTablaEntidades() {
    const filas = entidadesFiltradas().sort((a, b) => b[PL.orden] - a[PL.orden]);
    $("#tabla-entidades").innerHTML = `<thead><tr><th>Entidad</th><th>Mes</th><th>Personas</th><th>Planilla del mes</th><th>Sueldo del medio</th><th>Sueldo más alto</th></tr></thead><tbody>` +
      filas.slice(0, PL.n).map((e) => `<tr><td><button type="button" class="enlace-btn" data-ent="${e.id}">${esc(propio(e.nombre))}</button>${e.departamento ? `<small class="tabla__sub">${esc(propio(e.departamento))}</small>` : ""}</td><td>${esc(periodoTexto(e.periodo))}</td>
        <td>${nf0.format(e.personas)}</td><td>${corto(e.planilla / 1e6)}</td><td>${soles(e.mediana)}</td><td>${soles(e.maximo)}</td></tr>`).join("") + "</tbody>";
    $$("#tabla-entidades [data-ent]").forEach((b) => b.addEventListener("click", () => {
      activarTab("sueldos:planilla");
      $("#buscar-planilla").value = ""; abrirPlanilla(+b.dataset.ent);
      $("#planillas-card").scrollIntoView({ behavior: SUAVE(), block: "start" });
    }));
    $("#tabla-mas").hidden = filas.length <= PL.n;
    $("#tabla-mas").textContent = `Ver más (${nf0.format(filas.length - PL.n)} restantes)`;
  }

  function pintarCombo() {
    const q = normal(PL.q.trim());
    const box = $("#combo-entidades");
    if (!q) { box.hidden = true; $("#buscar-entidad-planilla").setAttribute("aria-expanded", "false"); return; }
    const lista = entidadesFiltradas().filter((e) => contiene(e.nombre + " " + (e.departamento || ""), q)).slice(0, 12);
    box.innerHTML = lista.length ? lista.map((e) => `<button type="button" role="option" class="combo__op" data-cent="${e.id}">
        <span>${esc(propio(e.nombre))}</span><small>${esc(GRUPOS_P.find((g) => g[0] === grupoDe(e))[1])}${e.departamento ? " · " + esc(propio(e.departamento)) : ""} · ${nf0.format(e.personas)} personas</small></button>`).join("")
      : '<p class="vacio">No encontramos esa entidad con los filtros elegidos.</p>';
    box.hidden = false;
    $("#buscar-entidad-planilla").setAttribute("aria-expanded", "true");
    $$("#combo-entidades [data-cent]").forEach((b) => b.addEventListener("click", () => {
      box.hidden = true; $("#buscar-entidad-planilla").value = ""; PL.q = "";
      $("#buscar-planilla").value = ""; abrirPlanilla(+b.dataset.cent);
    }));
  }

  async function abrirPlanilla(id) {
    id = +id;
    $("#sel-entidad").value = String(id);
    const e = SUE.entidades.find((x) => x.id === id);
    if (!e) return;
    $("#planilla-elegida").innerHTML = `Viendo: <strong>${esc(propio(e.nombre))}</strong>${e.departamento ? ` · ${esc(propio(e.departamento))}` : ""}`;
    $("#lista-planilla").innerHTML = '<p class="vacio">Cargando planilla…</p>';
    if (!cachePlanillas[id]) cachePlanillas[id] = await cargar(`sueldos/${id}.json`);
    planilla = cachePlanillas[id];
    mostrarP = 50;
    if (!planilla) { $("#lista-planilla").innerHTML = '<p class="vacio">No se pudo cargar esta planilla.</p>'; return; }
    $("#planilla-periodo").textContent = "Planilla de " + periodoTexto(planilla.periodo);
    $("#planilla-kpis").innerHTML = [
      ["Personas en planilla", nf0.format(e.personas), "sin contar pensionistas"],
      ["Pago total del mes", millones(e.planilla / 1e6), `≈ ${millones((e.planilla * 14) / 1e6)} al año (con gratificaciones)`],
      ["Sueldo del medio", soles(e.mediana), `la mitad gana menos de esto · máx. ${soles(e.maximo)}`]
    ].map(kpiHTML).join("");
    pintarListaPlanilla(e);
  }

  function pintarListaPlanilla(e) {
    e = e || SUE.entidades.find((x) => x.id === planilla.id);
    const q = normal($("#buscar-planilla").value.trim());
    const lista = planilla.personas.filter((p) => !q || contiene(p[0] + " " + p[1] + " " + p[2], q));
    const max = planilla.personas.length ? planilla.personas[0][6] : 1;
    $("#lista-planilla").innerHTML = lista.length ? lista.slice(0, mostrarP).map(([nombre, cargo, dep, reg, rem, otros, total]) => `
      <div class="persona">
        <div class="persona__top">
          <div><p class="persona__nombre">${esc(propio(nombre))}</p><p class="persona__cargo">${esc(propio(cargo))}</p></div>
          <p class="persona__monto">${soles(total)}</p>
        </div>
        <div class="pista" aria-hidden="true"><div class="pista__barra" style="width:${((total / max) * 100).toFixed(1)}%"></div></div>
        <p class="persona__extra">${esc(propio(dep))} · ${esc(reg)}${otros > 0 ? ` · sueldo ${soles(rem)} + otros ${soles(otros)}` : ""}</p>
      </div>`).join("")
      : '<p class="vacio">No encontramos a nadie con ese nombre o cargo en esta entidad.</p>';
    $("#mas-planilla").hidden = lista.length <= mostrarP;
    $("#mas-planilla").textContent = `Ver más (${nf0.format(lista.length - mostrarP)} restantes)`;
    const fuente = e ? `<a href="${esc(e.fuente)}" target="_blank" rel="noopener">Portal de Transparencia Estándar — ${esc(e.nombre)}</a>` : "";
    $("#lista-planilla").insertAdjacentHTML("beforeend", `<p class="fuente">Fuente: ${fuente}. Montos brutos mensuales, antes de descuentos.</p>`);
  }
  $("#buscar-entidad-planilla").addEventListener("input", (ev) => { PL.q = ev.target.value; SUE && pintarCombo(); });
  $("#buscar-entidad-planilla").addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") { const b = $("#combo-entidades [data-cent]"); if (b) { ev.preventDefault(); b.click(); } }
    if (ev.key === "Escape") $("#combo-entidades").hidden = true;
  });
  document.addEventListener("click", (ev) => { if (!ev.target.closest(".combo")) $("#combo-entidades").hidden = true; });
  $("#planilla-dep").addEventListener("change", (ev) => { PL.dep = ev.target.value; PL.n = 25; SUE && (pintarTablaEntidades(), pintarCombo()); });
  $("#tabla-orden").addEventListener("change", (ev) => { PL.orden = ev.target.value; PL.n = 25; pintarTablaEntidades(); });
  $("#tabla-mas").addEventListener("click", () => { PL.n += 25; pintarTablaEntidades(); });
  $("#buscar-planilla").addEventListener("input", () => { if (planilla) { mostrarP = 50; pintarListaPlanilla(); } });
  $("#mas-planilla").addEventListener("click", () => { mostrarP += 50; pintarListaPlanilla(); });

  // ---------- PROYECTOS DE LEY ----------
  let pCamara = "", ranking = "autores", mostrarL = 30;
  const esLey = (est) => /publicad|promulgad|^ley/i.test(est);
  const contarLeyes = () => (PROY ? PROY.proyectos.filter((p) => esLey(p.estado)).length : 0);
  const fraseL = (s) => (s && s === s.toUpperCase() ? s.charAt(0) + s.slice(1).toLowerCase() : s || "");
  function claseEstado(est) {
    if (esLey(est)) return "etapa--ley";
    if (/archiv|retirad|improcedente|rechaz/i.test(est)) return "etapa--fin";
    if (/agenda|dictamen|aprobad|pleno|autógrafa|autografa|remitid/i.test(est)) return "etapa--avanza";
    return "etapa--inicio";
  }
  function pintarLeyes() {
    if (!PROY) { $("#lista-leyes").innerHTML = '<p class="vacio">Aún no hay datos de proyectos de ley.</p>'; return; }
    const ejecutivo = PROY.proyectos.filter((p) => /ejecutivo/i.test(p.proponente)).length;
    const ultimos7 = PROY.proyectos.filter((p) => (Date.now() - new Date(p.fecha)) / 864e5 <= 7).length;
    respuesta("leyes", `En el Congreso actual se presentaron <strong>${nf0.format(PROY.total)} proyectos de ley</strong>; solo <strong>${nf0.format(contarLeyes())}</strong> ya son ley.`,
      "Incluye todos los proyectos del Congreso bicameral (2026–2031): quién los propone, de qué tratan y en qué etapa están. Un proyecto empieza en comisión, luego puede ir al Pleno, y solo es ley cuando se publica en El Peruano.");
    $("#leyes-kpis").innerHTML = [
      ["Proyectos presentados", nf0.format(PROY.total), `${nf0.format(PROY.porCamara.D || 0)} en Diputados · ${nf0.format(PROY.porCamara.S || 0)} en el Senado`],
      ["Ya son ley", nf0.format(contarLeyes()), "publicados en El Peruano"],
      ["Enviados por el Ejecutivo", nf0.format(ejecutivo), `${pct(ejecutivo, PROY.total)} del total`],
      ["Últimos 7 días", nf0.format(ultimos7), "proyectos nuevos"]
    ].map(kpiHTML).join("");

    const maxE = PROY.porEstado[0][1];
    $("#leyes-estados").innerHTML = PROY.porEstado.slice(0, 10).map(([e, n]) => filaSimple(fraseL(e), n, maxE, `${nf0.format(n)}`)).join("");
    $("#sel-estado").innerHTML = '<option value="">Todas</option>' + PROY.porEstado.map(([e, n]) => `<option value="${esc(e)}">${esc(fraseL(e))} (${n})</option>`).join("");
    pintarRanking();
    pintarListaLeyes();
    $("#leyes-fuente").innerHTML = `Fuente: <a href="${esc(PROY.fuente)}" target="_blank" rel="noopener">Sistema de Proposiciones Legislativas del Congreso</a>. Actualizado: ${new Date(PROY.actualizado).toLocaleDateString("es-PE")}.`;
  }
  function pintarRanking() {
    const lista = ranking === "autores" ? PROY.autoresPrincipales.slice(0, 12) : PROY.porProponente.slice(0, 10);
    $("#leyes-ranking-ayuda").textContent = ranking === "autores"
      ? "Congresistas que más proyectos presentaron como autor principal. Presentar muchos proyectos no significa que sean buenos: revisa de qué tratan."
      : "Quién envía los proyectos: congresistas (por cámara), el Poder Ejecutivo u otras instituciones.";
    const max = lista.length ? lista[0][1] : 1;
    $("#leyes-ranking").innerHTML = lista.map(([n, v]) => filaSimple(n, v, max, `${v}`)).join("");
  }
  function pintarListaLeyes() {
    const q = normal($("#buscar-leyes").value.trim());
    const est = $("#sel-estado").value;
    const lista = PROY.proyectos.filter((p) => (!pCamara || p.camara === pCamara) && (!est || p.estado === est) &&
      (!q || contiene(`${p.numero} ${p.titulo} ${p.autores.join(" ")} ${p.proponente}`, q)));
    $("#leyes-conteo").textContent = `${nf0.format(lista.length)} proyecto${lista.length === 1 ? "" : "s"}`;
    $("#lista-leyes").innerHTML = lista.length ? lista.slice(0, mostrarL).map((p) => `
      <article class="ley">
        <div class="ley__cab">
          <span class="ley__num">${esc(p.numero)}</span>
          <span class="etapa ${claseEstado(p.estado)}">${esc(fraseL(p.estado))}</span>
        </div>
        <p class="ley__titulo">${esc(fraseL(p.titulo))}</p>
        <p class="ley__meta">${fechaLarga(p.fecha)} · ${p.camara === "S" ? "Senado" : "Diputados"} · ${esc(p.autores.length ? p.autores[0] + (p.autores.length > 1 ? ` y ${p.autores.length - 1} más` : "") : p.proponente)}</p>
        <a class="ley__link" href="${esc(p.url)}" target="_blank" rel="noopener">Ver expediente oficial ↗</a>
      </article>`).join("") : '<p class="vacio">No hay proyectos que coincidan con la búsqueda.</p>';
    $("#mas-leyes").hidden = lista.length <= mostrarL;
    $("#mas-leyes").textContent = `Ver más (${nf0.format(lista.length - mostrarL)} restantes)`;
  }
  $("#sel-pcamara").addEventListener("change", (ev) => { pCamara = ev.target.value; mostrarL = 30; PROY && pintarListaLeyes(); });
  grupoBotones("ranking", (v) => { ranking = v; PROY && pintarRanking(); });
  $("#buscar-leyes").addEventListener("input", () => { mostrarL = 30; PROY && pintarListaLeyes(); });
  $("#sel-estado").addEventListener("change", () => { mostrarL = 30; PROY && pintarListaLeyes(); });
  $("#mas-leyes").addEventListener("click", () => { mostrarL += 30; pintarListaLeyes(); });

  // ---------- CALCULADORA ----------
  function rentaQuinta(sueldoMensual) {
    let base = Math.max(0, sueldoMensual * 14 - 7 * D.uit); // 12 sueldos + 2 gratificaciones
    let imp = 0;
    for (const [uits, tasa] of [[5, 0.08], [15, 0.14], [15, 0.17], [10, 0.2], [Infinity, 0.3]]) {
      const parte = Math.min(base, uits * D.uit);
      imp += parte * tasa;
      base -= parte;
      if (base <= 0) break;
    }
    return imp;
  }
  function calcular() {
    const gasto = Math.max(0, parseFloat($("#in-gasto").value) || 0);
    const sueldo = Math.max(0, parseFloat($("#in-sueldo").value) || 0);
    const igvAnual = (gasto * 12 * 18) / 118;
    const renta = rentaQuinta(sueldo);
    const total = igvAnual + renta;
    $("#res-total").textContent = soles(total) + " al año";
    $("#res-detalle").innerHTML = `IGV en tus compras: <strong>${soles(igvAnual)}</strong><br>Impuesto a la Renta (5.ª cat.): <strong>${soles(renta)}</strong>` +
      (renta === 0 && sueldo > 0 ? " <small>(ganas menos de 7 UIT al año, no pagas)</small>" : "") + `<br>Equivale a <strong>${soles(total / 12)}</strong> al mes.`;
    const lista = PR.funciones;
    const suma = lista.reduce((a, f) => a + f.monto, 0);
    const max = Math.max(...lista.map((f) => f.monto));
    $("#res-reparto").innerHTML = lista.map((f) => filaHTML({
      nombre: esc(f.nombre), valorTexto: soles((total * f.monto) / suma),
      pctTexto: pct(f.monto, suma), ancho: (f.monto / max) * 100, estado: f.estado, detalle: `<p>${esc(f.explica || "")}</p>`
    })).join("");
  }
  ["#in-gasto", "#in-sueldo"].forEach((id) => $(id).addEventListener("input", calcular));

  // ---------- FUENTES ----------
  function pintarFuentes() {
    $("#fecha-act").textContent = PR.corte ? PR.corte.toLocaleDateString("es-PE", { day: "numeric", month: "long", year: "numeric" }) + " (presupuesto MEF)" : D.actualizado;
    const extra = [
      { nombre: "MEF — Datos Abiertos: Presupuesto y Ejecución de Gasto", url: "https://www.datosabiertos.gob.pe/dataset/presupuesto-y-ejecuci%C3%B3n-de-gasto", que: "CSV diario con cada sol del presupuesto. De aquí sale la sección de gastos (actualización semanal automática)." },
      { nombre: "Actas del Pleno del Senado", url: "https://senado.congreso.gob.pe/", que: "De aquí se lee la asistencia de los senadores." },
      { nombre: "Actas del Pleno de la Cámara de Diputados", url: "https://diputados.congreso.gob.pe/", que: "De aquí se lee la asistencia de los diputados." },
      { nombre: "Registro de visitas del Despacho Presidencial", url: "https://consulta-visitas.presidencia.gob.pe/", que: "Visitas a Palacio de Gobierno, día por día." },
      { nombre: "BCRP — Ingresos tributarios del Gobierno Central", url: "https://estadisticas.bcrp.gob.pe/estadisticas/series/mensuales/ingresos-tributarios-del-gobierno-central", que: "Recaudación mensual por impuesto, con datos de SUNAT y MEF. De aquí sale la sección de impuestos." },
      { nombre: "BCRP — Precios, PBI, empleo y tipo de cambio", url: "https://estadisticas.bcrp.gob.pe/estadisticas/series/", que: "Series del INEI y del Banco Central. De aquí sale el tablero «Cómo vamos»." },
      { nombre: "Portal de Transparencia Estándar — Personal", url: "https://www.transparencia.gob.pe/", que: "Planilla mensual de cada entidad. De aquí sale el buscador de sueldos por persona." },
      { nombre: "Sistema de Proposiciones Legislativas", url: "https://wb2server.congreso.gob.pe/spley-portal/", que: "Todos los proyectos de ley del Congreso y su estado." },
      { nombre: "SUNAT — Estadísticas y estudios", url: "https://www.sunat.gob.pe/estadisticasestudios/", que: "Notas tributarias y reportes de recaudación." },
      { nombre: "OECE — Contrataciones abiertas (OCDS)", url: "https://contratacionesabiertas.oece.gob.pe/", que: "Contratos, proveedores y señales de alerta." },
      { nombre: "Contraloría — Buscador de informes de control", url: "https://buscadorinformes.contraloria.gob.pe/BuscadorCGR/Informes/inicio.html", que: "Auditorías y presuntos responsables." },
      { nombre: "Contraloría — Informe de obras paralizadas", url: "https://www.gob.pe/institucion/contraloria/informes-publicaciones", que: "Base de obras paralizadas (trimestral)." },
      { nombre: "MIDIS — Juntos y Pensión 65 (Datos Abiertos)", url: "https://www.datosabiertos.gob.pe/", que: "Hogares y usuarios por distrito (solo contamos; no publicamos nombres)." },
      { nombre: "BCRP — Deuda pública", url: "https://estadisticas.bcrp.gob.pe/estadisticas/series/trimestrales/deuda-publica", que: "Saldo trimestral de la deuda por acreedor." },
      { nombre: "Portal de Transparencia — Pasajes y viáticos", url: "https://www.transparencia.gob.pe/", que: "Viajes de funcionarios de las entidades principales." },
      { nombre: "Mapas del Perú (peru-geojson, MPL-2.0)", url: "https://github.com/juaneladio/peru-geojson", que: "Límites de departamentos, provincias y distritos." }
    ];
    $("#fuentes-lista").innerHTML = enlacesHTML([...extra, ...D.buscadoresOficiales]);
    $("#no-disponible").innerHTML = enlacesHTML([
      { nombre: "Proveedores sancionados por el OECE", url: "https://www.rnp.gob.pe/consultasenlinea/inhabilitados/busqueda.asp", que: "La consulta oficial exige un captcha; no la automatizamos. Puedes revisarla tú." },
      { nombre: "Declaraciones juradas de bienes e intereses", url: "https://appdji.contraloria.gob.pe/djic/", que: "El sistema de la Contraloría exige un captcha para cada consulta." },
      { nombre: "Aportes a partidos y campañas (ONPE Claridad)", url: "https://claridad.onpe.gob.pe/", que: "El portal bloquea el acceso automático; consúltalo directamente." },
      { nombre: "Resultados en anemia y aprendizaje por región", url: "https://www.datosabiertos.gob.pe/", que: "Los datos abiertos de anemia solo cubren Apurímac y los de aprendizaje no están en formato descargable." },
      { nombre: "Registro de visitas de todas las entidades", url: "https://visitas.servicios.gob.pe/consultas/", que: "Exige captcha. Sí incluimos las visitas al Despacho Presidencial, que no lo exige." }
    ]);
  }

  // =====================================================================
  //  FASE 2: alertas, auditorías, programas, deuda, viajes, votos,
  //  años anteriores y tu distrito (mapa)
  // =====================================================================
  let CTRL = null, PROG = null, DEU = null, VIA = null, HIST = null;
  const cargaUnica = {};
  const cargarUna = (n) => (cargaUnica[n] = cargaUnica[n] || cargar(n));
  const ALERTA = {
    U: ["Un solo postor", "Solo una empresa se presentó en un proceso que debía ser competitivo."],
    D: ["Contratación directa", "Se contrató sin concurso (la ley lo permite en emergencias, proveedor único, etc.)."],
    S: ["Sobre el valor referencial", "Se adjudicó más de 10% por encima del precio que la entidad había estimado."],
    C: ["Misma empresa, muchas veces", "La misma empresa ganó 5 o más contratos de la misma entidad en el año."]
  };
  const chipsAlerta = (f) => (f || "").split("").filter((k) => ALERTA[k]).map((k) => `<span class="alerta alerta--${k}" title="${esc(ALERTA[k][1])}">${esc(ALERTA[k][0])}</span>`).join("");

  // ---------- Señales de alerta en contratos ----------
  const AL = { f: "", n: 20 };
  function pintarAlertas() {
    if (!CON || !CON.alertas) return;
    $("#alertas-tipos").innerHTML = Object.entries(ALERTA).map(([k, [t, d]]) => {
      const a = CON.alertas[k] || { contratos: 0, monto: 0 };
      return `<button type="button" class="alerta-tipo${AL.f === k ? " alerta-tipo--activo" : ""}" data-al="${k}"><span class="alerta alerta--${k}">${esc(t)}</span>
        <b>${nf0.format(a.contratos)} contratos · ${corto(a.monto / 1e6)}</b><small>${esc(d)}</small></button>`;
    }).join("");
    $$("#alertas-tipos [data-al]").forEach((b) => b.addEventListener("click", () => { AL.f = AL.f === b.dataset.al ? "" : b.dataset.al; AL.n = 20; pintarAlertas(); }));
    const maxE = Math.max(1, ...CON.entidadesAlerta.map((e) => e[2]));
    $("#alertas-entidades").innerHTML = CON.entidadesAlerta.slice(0, 15).map(([e, n, m]) => filaHTML({
      nombre: esc(propio(e)), valorTexto: corto(m / 1e6), ancho: (m / maxE) * 100,
      detalle: `<p>${nf0.format(n)} contratos con al menos una señal.</p><p><a class="boton boton--secundario boton--chico" href="#contratos?q=${encodeURIComponent(e)}">Ver sus contratos</a></p>`
    })).join("");
    $("#alertas-filtro").innerHTML = `<span class="ayuda">${AL.f ? "Filtrando por: " + esc(ALERTA[AL.f][0]) + " · " : ""}Toca un tipo de alerta arriba para filtrar.</span>`;
    const lista = CON.conAlertas.filter((r) => !AL.f || r[9].includes(AL.f));
    $("#alertas-lista").innerHTML = lista.slice(0, AL.n).map(tarjetaContrato).join("") || '<p class="vacio">No hay contratos con esa señal.</p>';
    $("#alertas-mas").hidden = lista.length <= AL.n;
    $("#alertas-mas").textContent = `Ver más (${nf0.format(lista.length - AL.n)} restantes)`;
  }
  $("#alertas-mas").addEventListener("click", () => { AL.n += 20; pintarAlertas(); });

  // ---------- Auditorías (Contraloría) ----------
  const CT = { q: "", dep: "", solo: "resp", n: 20 };
  const tarjetaInforme = ([fecha, ent, dep, prov, dist, titulo, modalidad, personas, resp, numero, pdf, resumen]) => `
    <article class="proyecto">
      <div class="ley__cab"><span class="ley__num">${esc(fechaHumana(fecha))} · Informe ${esc(numero)}</span>${personas ? `<span class="etapa etapa--fin">${nf0.format(personas)} presunto${personas === 1 ? "" : "s"} responsable${personas === 1 ? "" : "s"}</span>` : '<span class="etapa etapa--inicio">Sin responsables señalados</span>'}</div>
      <p class="ley__titulo">${esc(fraseL(titulo))}</p>
      <p class="ley__meta">${esc(propio(ent))} · ${esc(propio(dist))}, ${esc(propio(dep))} · ${esc(fraseL(modalidad))}</p>
      ${resp && resp.replace(/[\s,]/g, "") ? `<p class="ley__meta">Tipo de responsabilidad: <strong>${esc(fraseL(resp.split(",").map((x) => x.trim()).filter(Boolean).join(", ")))}</strong></p>` : ""}
      <p class="enlaces-linea">${pdf ? `<a href="${esc(pdf)}" target="_blank" rel="noopener">Informe completo (PDF) ↗</a>` : ""}${resumen ? ` <a href="${esc(resumen)}" target="_blank" rel="noopener">Resumen ↗</a>` : ""}</p>
    </article>`;
  async function prepararControl() {
    if (CTRL) return CTRL;
    const d = await cargarUna("control.json");
    if (d && d.informes) CTRL = d;
    return CTRL;
  }
  async function pintarControl() {
    if (!(await prepararControl())) { $("#control-lista").innerHTML = '<p class="vacio">Aún no hay datos de auditorías.</p>'; return; }
    const mods = Object.fromEntries(CTRL.porModalidad || []);
    respuesta("control", `La Contraloría publicó <strong>${nf0.format(CTRL.total)} informes</strong> desde ${esc(CTRL.anios.split(",")[0])}. En <strong>${nf0.format(CTRL.conResponsabilidad)}</strong> de ellos señaló a <strong>${nf0.format(CTRL.personas)} funcionarios</strong> con presunta responsabilidad.`,
      `La mayoría de informes son alertas durante la ejecución (${nf0.format((mods["ORIENTACIÓN DE OFICIO"] || 0) + (mods["CONTROL CONCURRENTE"] || 0) + (mods["VISITA DE CONTROL"] || 0))} orientaciones, controles concurrentes y visitas). «Presunta» quiere decir que aún debe confirmarse en un proceso: no es una condena.`);
    const tipos = Object.fromEntries(CTRL.tipos);
    $("#control-kpis").innerHTML = [
      ["Informes publicados", nf0.format(CTRL.total), esc(CTRL.anios.replace(",", " y "))],
      ["Con presuntos responsables", nf0.format(CTRL.conResponsabilidad), pct(CTRL.conResponsabilidad, CTRL.total) + " de los informes"],
      ["Personas señaladas", nf0.format(CTRL.personas), "funcionarios y servidores"],
      ["Con indicios penales", nf0.format(tipos.PENAL || 0), "informes que mencionan responsabilidad penal"]
    ].map(kpiHTML).join("");
    const maxE = Math.max(1, ...CTRL.topEntidades.map((e) => e[3]));
    $("#control-entidades").innerHTML = CTRL.topEntidades.slice(0, 15).map(([e, n, c, p]) => filaHTML({
      nombre: esc(propio(e)), valorTexto: `${nf0.format(p)} personas`, ancho: (p / maxE) * 100,
      detalle: `<p>${nf0.format(n)} informes, ${nf0.format(c)} con presuntos responsables.</p><p><a class="boton boton--secundario boton--chico" href="#control?q=${encodeURIComponent(e)}">Ver sus informes</a></p>`
    })).join("");
    const maxD = Math.max(1, ...CTRL.porDepartamento.map((x) => x[1]));
    $("#control-deps").innerHTML = corta(CTRL.porDepartamento.slice(0, 25).map(([d, n]) => filaSimple(propio(d), n, maxD, nf0.format(n))), 8);
    if ($("#control-dep").options.length <= 1) $("#control-dep").innerHTML = '<option value="">Todos</option>' + CTRL.porDepartamento.map(([d]) => `<option value="${esc(d)}">${esc(propio(d))}</option>`).join("");
    $("#control-fuente").innerHTML = `Fuente: <a href="${esc(CTRL.fuente)}" target="_blank" rel="noopener">Buscador de informes de la Contraloría</a>. Actualizado: ${new Date(CTRL.actualizado).toLocaleDateString("es-PE")}.`;
    pintarListaControl();
  }
  function pintarListaControl() {
    const q = normal(CT.q.trim());
    const lista = CTRL.informes.filter((r) => (!CT.solo || r[7] > 0) && (!CT.dep || r[2] === CT.dep) && (!q || contiene(`${r[1]} ${r[3]} ${r[4]} ${r[5]} ${r[9]}`, q)));
    $("#control-conteo").textContent = `${nf0.format(lista.length)} informes`;
    $("#control-lista").innerHTML = lista.slice(0, CT.n).map(tarjetaInforme).join("") || '<p class="vacio">No hay informes que coincidan.</p>';
    $("#control-mas").hidden = lista.length <= CT.n;
    $("#control-mas").textContent = `Ver más (${nf0.format(lista.length - CT.n)} restantes)`;
  }
  $("#control-q").addEventListener("input", (e) => { CT.q = e.target.value; CT.n = 20; CTRL && pintarListaControl(); });
  $("#control-dep").addEventListener("change", (e) => { CT.dep = e.target.value; CT.n = 20; CTRL && pintarListaControl(); });
  $("#control-solo").addEventListener("change", (e) => { CT.solo = e.target.value; CT.n = 20; CTRL && pintarListaControl(); });
  $("#control-mas").addEventListener("click", () => { CT.n += 20; pintarListaControl(); });

  // ---------- Programas sociales ----------
  const DEP_NOMBRE = { "01": "Amazonas", "02": "Áncash", "03": "Apurímac", "04": "Arequipa", "05": "Ayacucho", "06": "Cajamarca", "07": "Callao", "08": "Cusco",
    "09": "Huancavelica", "10": "Huánuco", "11": "Ica", "12": "Junín", "13": "La Libertad", "14": "Lambayeque", "15": "Lima", "16": "Loreto", "17": "Madre de Dios",
    "18": "Moquegua", "19": "Pasco", "20": "Piura", "21": "Puno", "22": "San Martín", "23": "Tacna", "24": "Tumbes", "25": "Ucayali" };
  let progVista = "juntos";
  function pintarProgramas() {
    if (!PROG) { $("#programas-deps").innerHTML = '<p class="vacio">Aún no hay datos de programas sociales.</p>'; return; }
    const T = PROG.totales;
    respuesta("programas", `<strong>Juntos</strong> apoya a <strong>${nf0.format(T.juntos_hogares)} hogares</strong> y <strong>Pensión 65</strong> a <strong>${nf0.format(T.pension65)} adultos mayores</strong> en pobreza.`,
      "Juntos entrega un apoyo a hogares en pobreza con niños o gestantes; Pensión 65, una subvención a adultos mayores en pobreza extrema. Datos oficiales del MIDIS por distrito (solo conteos: no publicamos nombres).");
    $("#programas-kpis").innerHTML = [
      ["Hogares en Juntos", nf0.format(T.juntos_hogares), `bimestre ${esc(PROG.juntosBimestre || "")}`],
      ["Transferido por Juntos", millones(T.juntos_monto / 1e6), "en lo que va del año"],
      ["Usuarios de Pensión 65", nf0.format(T.pension65), `padrón de ${esc(PROG.pension65Periodo || "")}`]
    ].map(kpiHTML).join("");
    const filas = Object.entries(PROG.departamentos).map(([c, v]) => [DEP_NOMBRE[c] || c, progVista === "juntos" ? v[0] : v[2], v[1]]).sort((a, b) => b[1] - a[1]);
    const max = Math.max(1, ...filas.map((f) => f[1]));
    $("#programas-deps").innerHTML = filas.map(([n, v, m]) => filaSimple(n, v, max, progVista === "juntos" ? `${nf0.format(v)} hogares · ${corto(m / 1e6)}` : `${nf0.format(v)} personas`)).join("");
    $("#programas-fuente").innerHTML = `Fuentes: <a href="${esc(PROG.fuentes.juntos)}" target="_blank" rel="noopener">Programa Juntos</a> y <a href="${esc(PROG.fuentes.pension65)}" target="_blank" rel="noopener">Pensión 65</a> (Plataforma Nacional de Datos Abiertos).`;
  }
  grupoBotones("prog", (v) => { progVista = v; pintarProgramas(); });

  // ---------- Deuda pública ----------
  function pintarDeuda() {
    if (!DEU) { $("#deuda-acreedores").innerHTML = '<p class="vacio">Aún no hay datos de deuda.</p>'; return; }
    const u = DEU.ultimo, tr = DEU.trimestres;
    const hace1 = tr[tr.length - 5];
    const porPersona = (u.PN03371FQ * 1e6) / D.poblacion;
    const deudaFn = PR.funciones && PR.funciones.find((f) => /deuda/i.test(f.nombre));
    $("#deuda-intro").innerHTML = `Al ${esc(u.periodo.replace("T", "trimestre ").replace(".", " del 20"))} el sector público debía <strong>${millones(u.PN03371FQ)}</strong>: ${soles(porPersona)} por cada peruano. ${deudaFn ? `Este año se presupuestaron <strong>${millones(deudaFn.monto)}</strong> para pagar intereses y cuotas.` : ""}`;
    $("#deuda-kpis").innerHTML = [
      ["Deuda total", millones(u.PN03371FQ), hace1 ? `${u.PN03371FQ >= hace1.PN03371FQ ? "+" : ""}${pct(u.PN03371FQ - hace1.PN03371FQ, hace1.PN03371FQ)} en un año` : ""],
      ["Deuda externa", millones(u.PN03372FQ), pct(u.PN03372FQ, u.PN03371FQ) + " del total"],
      ["Deuda interna", millones(u.PN03381FQ), pct(u.PN03381FQ, u.PN03371FQ) + " del total"],
      ["Por peruano", soles(porPersona), "deuda total ÷ población"]
    ].map(kpiHTML).join("");
    const ult = tr.slice(-24), max = Math.max(...ult.map((x) => x.PN03371FQ));
    $("#deuda-trimestres").innerHTML = ult.map((x) => `<div class="col" title="${esc(x.periodo)}: ${millones(x.PN03371FQ)}"><div class="col__barras"><span class="col__pres" style="height:${(x.PN03371FQ / max) * 100}%"></span></div>
      <span class="col__num">${nf0.format(x.PN03371FQ / 1000)}</span><span class="col__lbl">${esc(x.periodo.replace(".", " "))}</span></div>`).join("");
    const acre = Object.entries(DEU.nombres).filter(([k]) => !["PN03371FQ", "PN03372FQ"].includes(k)).map(([k, n]) => [n.replace("Externa: ", "Externa · "), u[k] || 0]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]);
    const maxA = Math.max(1, ...acre.map((a) => a[1]));
    $("#deuda-acreedores").innerHTML = acre.map(([n, v]) => filaSimple(n, v, maxA, `${corto(v)} · ${pct(v, u.PN03371FQ)}`)).join("");
    $("#deuda-fuente").innerHTML = `Fuente: <a href="${esc(DEU.fuente)}" target="_blank" rel="noopener">BCRP — Saldo de la deuda del sector público no financiero</a>.`;
  }

  // ---------- Viajes de funcionarios ----------
  const VJ = { q: "", tipo: "", orden: "monto", n: 20 };
  async function pintarViajes() {
    // Primero el resumen (pocos KB) y se pinta; la lista completa (~1 MB) llega después, para el buscador
    if (!VIA) VIA = await cargarUna("viajes.json");
    if (!VIA || !VIA.topEntidades) { $("#viajes-lista").innerHTML = '<p class="vacio">Aún no hay datos de viajes.</p>'; return; }
    respuesta("viajes", `En ${VIA.anio} se registraron <strong>${nf0.format(VIA.total)} viajes</strong> de funcionarios por <strong>${millones(VIA.monto / 1e6)}</strong> en pasajes y viáticos.`,
      `Son los viajes que ${nf0.format(VIA.topEntidades.length)} entidades del Estado publicaron en el Portal de Transparencia.${VIA.atipicos ? ` Hay ${nf0.format(VIA.atipicos)} viajes con montos inusuales (${soles(VIA.montoAtipico)}) que no sumamos: casi seguro son errores de registro.` : ""}`);
    $("#viajes-kpis").innerHTML = [
      ["Viajes", nf0.format(VIA.total), `${VIA.anio}, entidades principales`],
      ["Gasto total", millones(VIA.monto / 1e6), "pasajes + viáticos"],
      ["Viajes al extranjero", nf0.format(VIA.internacionales), corto(VIA.montoInternacional / 1e6)],
      ["Destino más frecuente", esc(VIA.topDestinos[0] ? VIA.topDestinos[0][0] : "—"), VIA.topDestinos[0] ? `${nf0.format(VIA.topDestinos[0][1])} viajes` : ""]
    ].map(kpiHTML).join("");
    const maxP = Math.max(1, ...VIA.topPersonas.map((p) => p[2]));
    $("#viajes-personas").innerHTML = VIA.topPersonas.slice(0, 15).map(([p, e, m, n, tipos]) => filaHTML({
      nombre: esc(propio(p)), valorTexto: soles(m), ancho: (m / maxP) * 100,
      detalle: `<p>${esc(e)} · ${nf0.format(n)} viajes (${esc(tipos.join(" y ").toLowerCase())}).</p><p><button type="button" class="boton boton--secundario boton--chico" data-vbus="${esc(p)}">Ver sus viajes</button></p>`
    })).join("");
    const maxE = Math.max(1, ...VIA.topEntidades.map((e) => e[1]));
    $("#viajes-entidades").innerHTML = VIA.topEntidades.slice(0, 15).map(([e, m, n, ni]) => filaSimple(e, m, maxE, `${corto(m / 1e6)} · ${nf0.format(n)} viajes`)).join("");
    $$("#viajes [data-vbus]").forEach((b) => b.addEventListener("click", () => { $("#viajes-q").value = b.dataset.vbus; VJ.q = b.dataset.vbus; VJ.n = 20; pintarListaViajes(); $("#viajes-q").scrollIntoView({ block: "center" }); }));
    $("#viajes-fuente").innerHTML = `Fuente: Portal de Transparencia Estándar, sección "Pasajes y viáticos" de cada entidad. Actualizado: ${new Date(VIA.actualizado).toLocaleDateString("es-PE")}.`;
    if (!VIA.viajes) {
      $("#viajes-lista").innerHTML = '<p class="vacio">Cargando la lista de viajes…</p>';
      const l = await cargarUna("viajes_lista.json");
      VIA.viajes = (l && l.viajes) || [];
    }
    pintarListaViajes();
  }
  function pintarListaViajes() {
    const q = normal(VJ.q.trim());
    let lista = VIA.viajes.filter((v) => (!VJ.tipo || v[10] === VJ.tipo) && (!q || contiene(`${v[1]} ${v[2]} ${v[3]} ${v[6]}`, q)));
    if (VJ.orden === "fecha") lista = [...lista].sort((a, b) => (b[4].split("/").reverse().join("") > a[4].split("/").reverse().join("") ? 1 : -1));
    $("#viajes-conteo").textContent = `${nf0.format(lista.length)} viajes · ${soles(lista.reduce((a, v) => a + v[9], 0))}`;
    $("#viajes-lista").innerHTML = lista.slice(0, VJ.n).map((v) => `<article class="proyecto">
      <div class="ley__cab"><span class="ley__num">${esc(v[4])} → ${esc(v[5])}</span><span class="etapa ${v[10] === "Internacional" ? "etapa--avanza" : "etapa--inicio"}">${esc(v[10])}</span></div>
      <p class="ley__titulo">${esc(propio(v[3]))}</p>
      <p class="ley__meta">${esc(v[1])} · ${esc(v[2])}</p>
      <p class="ley__meta">${esc(v[6])}</p>
      <div class="proyecto__montos"><span>Pasajes ${soles(v[7])} · viáticos ${soles(v[8])}</span><span>${soles(v[9])}</span></div>
      ${v[12] ? '<p class="proyecto__alerta">Monto inusual: probablemente un error de registro de la entidad. Verifícalo en la fuente; no se cuenta en los totales.</p>' : ""}
      <a class="ley__link" href="${esc(VIA.urlEntidad.replace("{id}", v[11]))}" target="_blank" rel="noopener">Ver en el Portal de Transparencia ↗</a>
    </article>`).join("") || '<p class="vacio">No hay viajes que coincidan.</p>';
    $("#viajes-mas").hidden = lista.length <= VJ.n;
    $("#viajes-mas").textContent = `Ver más (${nf0.format(lista.length - VJ.n)} restantes)`;
  }
  $("#viajes-q").addEventListener("input", (e) => { VJ.q = e.target.value; VJ.n = 20; VIA && VIA.viajes && pintarListaViajes(); });
  $("#viajes-tipo").addEventListener("change", (e) => { VJ.tipo = e.target.value; VJ.n = 20; VIA && VIA.viajes && pintarListaViajes(); });
  $("#viajes-orden").addEventListener("change", (e) => { VJ.orden = e.target.value; VJ.n = 20; VIA && VIA.viajes && pintarListaViajes(); });
  $("#viajes-mas").addEventListener("click", () => { VJ.n += 20; pintarListaViajes(); });

  // ---------- Votaciones del Congreso ----------
  function tituloVotacion(t) {
    const m = PROY && /PROPOSICI[OÓ]N(?:ES)? LEGISLATIVAS? ([\d, Y]+)|PROYECTOS? (?:DE [^\d]+)?([\d, Y]+)-20/i.exec(t);
    if (m) {
      const nums = (m[1] || m[2] || "").split(/[^\d]+/).filter(Boolean).map(Number);
      const p = nums.length && PROY.proyectos.find((x) => x.num === nums[0] && (x.camara === (camara === "senado" ? "S" : "D")));
      if (p) return `${fraseL(t)} — <em>${esc(fraseL(p.titulo).slice(0, 160))}</em>`;
    }
    return esc(fraseL(t));
  }
  function pintarVotos() {
    if (!CONG) return;
    const c = CONG.camaras[camara];
    const vs = c.votaciones || [];
    const q = clave($("#votos-q").value);
    const quien = q ? c.miembros.filter((m) => clave(m.nombre).includes(q)).slice(0, 1)[0] : null;
    if (quien) {
      const v = quien.votos || {};
      $("#votos-persona").innerHTML = `<div class="tarjeta tarjeta--acento"><h3 class="exp-sub" style="margin-top:0">${esc(quien.nombre)}${quien.bancada ? ` <small class="ayuda">· ${esc(quien.bancada)}</small>` : ""}</h3>
        <p>A favor: <strong>${nf0.format(v.favor || 0)}</strong> · En contra: <strong>${nf0.format(v.contra || 0)}</strong> · Abstenciones: <strong>${nf0.format(v.abstencion || 0)}</strong> · Sin voto registrado: <strong>${nf0.format(vs.length - (v.favor || 0) - (v.contra || 0) - (v.abstencion || 0))}</strong> de ${nf0.format(vs.length)} votaciones.</p></div>`;
    } else $("#votos-persona").innerHTML = q ? '<p class="vacio">No encontramos ese apellido en esta cámara.</p>' : "";
    const k = quien ? clave(quien.nombre) : null;
    $("#votos-lista").innerHTML = vs.length ? vs.map((x) => {
      const tot = x.favor.length + x.contra.length + x.abstencion.length || 1;
      let suVoto = "";
      if (k) {
        const en = (g) => x[g].some((n) => clave(n) === k);
        suVoto = en("favor") ? '<span class="voto voto--favor">Votó a favor</span>' : en("contra") ? '<span class="voto voto--contra">Votó en contra</span>' : en("abstencion") ? '<span class="voto voto--abst">Se abstuvo</span>' : '<span class="voto">No votó</span>';
      }
      return `<details class="votacion"><summary>
          <span class="votacion__fecha">${fechaLarga(x.fecha)} · sesión ${x.sesion}</span>
          <span class="votacion__t">${tituloVotacion(x.titulo)}</span>${suVoto}
          <span class="votacion__barra" aria-label="${x.favor.length} a favor, ${x.contra.length} en contra, ${x.abstencion.length} abstenciones">
            <i class="v-favor" style="width:${(x.favor.length / tot) * 100}%"></i><i class="v-contra" style="width:${(x.contra.length / tot) * 100}%"></i><i class="v-abst" style="width:${(x.abstencion.length / tot) * 100}%"></i></span>
          <span class="votacion__n">${x.favor.length} a favor · ${x.contra.length} en contra · ${x.abstencion.length} abst.</span></summary>
        <div class="votacion__det">${[["favor", "A favor"], ["contra", "En contra"], ["abstencion", "Abstención"]].map(([g, t]) => x[g].length ? `<p><strong>${t} (${x[g].length}):</strong> ${x[g].map(esc).join(", ")}</p>` : "").join("")}
        <p><a href="${esc(x.url)}" target="_blank" rel="noopener">Ver acta oficial (PDF) ↗</a></p></div></details>`;
    }).join("") : '<p class="vacio">Aún no hay votaciones leídas para esta cámara.</p>';
  }
  $("#votos-q").addEventListener("input", () => pintarVotos());

  // ---------- Años anteriores ----------
  async function pintarHistoria() {
    if (!HIST) HIST = await cargarUna("historico/indice.json");
    const anios = (HIST && HIST.anios ? [...HIST.anios] : []).sort((a, b) => a.anio - b.anio);
    if (PR.oficial && !anios.some((a) => a.anio === PR.anio)) anios.push({ anio: PR.anio, total: [PR.pia * 1e6, PR.pim * 1e6, PR.dev * 1e6], funciones: Object.fromEntries(PR.funciones.map((f) => [f.raw || f.nombre, [f.pia * 1e6, f.monto * 1e6, f.dev * 1e6]])), parcial: true });
    if (anios.length < 2) { $("#historia-anios").innerHTML = '<p class="vacio">Los años anteriores se están procesando. Vuelve en unos minutos.</p>'; return; }
    const max = Math.max(...anios.map((a) => a.total[1]));
    $("#historia-anios").innerHTML = anios.map((a) => `<div class="col col--doble" title="${a.anio}: presupuesto ${millones(a.total[1] / 1e6)}, gastado ${millones(a.total[2] / 1e6)} (${pct(a.total[2], a.total[1])})">
      <div class="col__barras"><span class="col__total" style="height:${(a.total[1] / max) * 100}%"></span><span class="col__pres" style="height:${(a.total[2] / max) * 100}%"></span></div>
      <span class="col__num">${nf0.format(a.total[2] / 1e9)}</span><span class="col__sub">${pct(a.total[2], a.total[1])}</span><span class="col__lbl">${a.anio}${a.parcial ? "*" : ""}</span></div>`).join("");
    const completos = anios.filter((a) => !a.parcial);
    const ult = completos[completos.length - 1], prev = completos[completos.length - 2], pri = completos[0];
    $("#historia-kpis").innerHTML = [
      [`Gastado en ${ult.anio}`, millones(ult.total[2] / 1e6), prev ? `${ult.total[2] >= prev.total[2] ? "+" : ""}${pct(ult.total[2] - prev.total[2], prev.total[2])} vs. ${prev.anio}` : ""],
      [`Sin gastar en ${ult.anio}`, millones((ult.total[1] - ult.total[2]) / 1e6), `${pct(ult.total[1] - ult.total[2], ult.total[1])} del presupuesto`],
      [`De ${pri.anio} a ${ult.anio}`, `${ult.total[2] >= pri.total[2] ? "+" : ""}${pct(ult.total[2] - pri.total[2], pri.total[2])}`, "crecimiento del gasto"]
    ].map(kpiHTML).join("");
    const funcs = Object.keys(ult.funciones).sort((a, b) => ult.funciones[b][2] - ult.funciones[a][2]).slice(0, 25);
    $("#historia-funciones").innerHTML = `<thead><tr><th>Función</th>${anios.map((a) => `<th>${a.anio}${a.parcial ? "*" : ""}</th>`).join("")}<th></th></tr></thead><tbody>` +
      funcs.map((f) => {
        const v = (a) => (a.funciones[f] ? a.funciones[f][2] : 0);
        const cambio = prev && v(prev) ? (v(ult) - v(prev)) / v(prev) : 0;
        return `<tr><td>${esc(bonito(f))}</td>${anios.map((a) => `<td>${v(a) ? nf1.format(v(a) / 1e9) : "—"}</td>`).join("")}<td class="${cambio >= 0 ? "sube" : "baja"}">${cambio >= 0 ? "▲" : "▼"} ${nf0.format(Math.abs(cambio * 100))}%</td></tr>`;
      }).join("") + "</tbody>";
    $("#historia-fuente").innerHTML = `Montos en miles de millones de soles, lo realmente gastado. * ${PR.anio}: año en curso. Fuente: MEF — Datos Abiertos, presupuesto y ejecución de cada año.`;
  }

  // ---------- Tu distrito: mapa y ficha ----------
  let MAPA = null, capaMapa = null, nivelMapa = { dep: null }, geo = {}, metricas = null;
  function cargarLeaflet() {
    if (window.L) return Promise.resolve();
    if (!document.querySelector("link[data-leaflet]")) {
      const l = document.createElement("link");
      l.rel = "stylesheet"; l.href = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css"; l.dataset.leaflet = "";
      document.head.appendChild(l);
    }
    return new Promise((ok, mal) => {
      const s = document.createElement("script");
      s.src = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js";
      s.onload = ok; s.onerror = mal; document.head.appendChild(s);
    });
  }
  function calcularMetricas() {
    if (metricas) return metricas;
    const m = { dep: {}, dist: {} };
    const add = (nivel, k, campo, v) => { const o = (m[nivel][k] = m[nivel][k] || {}); o[campo] = (o[campo] || 0) + v; };
    (ENT ? ENT.entidades : []).forEach((e) => {
      if (e[3] !== "GOBIERNOS LOCALES" || !e[11]) return;
      add("dist", e[11], "pim", e[7]); add("dist", e[11], "dev", e[8]);
      add("dep", e[11].slice(0, 2), "pim", e[7]); add("dep", e[11].slice(0, 2), "dev", e[8]);
    });
    const ubPorNombre = {};
    (ENT ? ENT.entidades : []).forEach((e) => { if (e[11]) ubPorNombre[clave(e[4] + e[5] + e[6])] = e[11]; });
    (OBRAS ? OBRAS.obras : []).forEach((o) => {
      const u = ubPorNombre[clave(o.departamento + o.provincia + o.distrito)];
      if (u) { add("dist", u, "obras", 1); add("dep", u.slice(0, 2), "obras", 1); }
    });
    (CTRL ? CTRL.informes : []).forEach((r) => {
      if (!r[7]) return;
      const u = ubPorNombre[clave(r[2] + r[3] + r[4])];
      if (u) { add("dist", u, "control", 1); add("dep", u.slice(0, 2), "control", 1); }
    });
    if (PROG) Object.entries(PROG.distritos).forEach(([u, v]) => { add("dist", u, "juntos", v[0]); add("dist", u, "p65", v[3]); add("dep", u.slice(0, 2), "juntos", v[0]); add("dep", u.slice(0, 2), "p65", v[3]); });
    Object.values(m.dep).concat(Object.values(m.dist)).forEach((o) => { if (o.pim) o.ejec = (100 * o.dev) / o.pim; });
    return (metricas = m);
  }
  const METRICA_TXT = { ejec: ["% gastado", (v) => nf0.format(v) + "%"], obras: ["obras paralizadas", nf0.format], control: ["informes con responsables", nf0.format],
    juntos: ["hogares en Juntos", nf0.format], p65: ["usuarios de Pensión 65", nf0.format] };
  function colorEscala(t) { // de claro a oscuro, añil
    const a = [231, 236, 246], b = [28, 52, 102];
    return `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * t)).join(",")})`;
  }
  async function pintarMapa() {
    const caja = $("#mapa");
    // Solo la primera vez: después el contenedor ya es el mapa y borrarlo lo rompería
    if (!MAPA) caja.innerHTML = '<p class="vacio">Cargando mapa…</p>';
    else caja.setAttribute("aria-busy", "true");
    try { await cargarLeaflet(); } catch (e) { caja.innerHTML = '<p class="vacio">No se pudo cargar el mapa. Usa el buscador de distritos.</p>'; return; }
    await prepararEntidades();
    await prepararControl();
    const nivel = nivelMapa.dep ? "distrital" : "departamental";
    if (!geo[nivel]) geo[nivel] = await cargar(`mapas/${nivel}.geojson`);
    caja.removeAttribute("aria-busy");
    if (!geo[nivel]) { if (MAPA) { MAPA.remove(); MAPA = null; capaMapa = null; } caja.innerHTML = '<p class="vacio">No se pudo cargar el mapa.</p>'; return; }
    const met = calcularMetricas(), clave_m = $("#mapa-metrica").value;
    const feats = nivelMapa.dep ? geo.distrital.features.filter((f) => f.properties.id.slice(0, 2) === nivelMapa.dep) : geo.departamental.features;
    const valor = (f) => { const o = (nivelMapa.dep ? met.dist : met.dep)[f.properties.id] || {}; return o[clave_m] || 0; };
    const vals = feats.map(valor), max = Math.max(1, ...vals), min = clave_m === "ejec" ? Math.min(...vals.filter((v) => v > 0)) : 0;
    if (!MAPA) {
      caja.innerHTML = "";
      MAPA = L.map(caja, { zoomControl: true, attributionControl: false, scrollWheelZoom: false });
    }
    if (capaMapa) capaMapa.remove();
    capaMapa = L.geoJSON({ type: "FeatureCollection", features: feats }, {
      style: (f) => { const v = valor(f); const t = max > min ? (v - min) / (max - min) : 0; return { weight: 1, color: "#ffffff", fillOpacity: 0.9, fillColor: v > 0 ? colorEscala(Math.max(0, t)) : "#e8e4dc" }; },
      onEachFeature: (f, capa) => {
        const p = f.properties, v = valor(f);
        capa.bindTooltip(`<strong>${esc(propio(p.n))}</strong><br>${esc(METRICA_TXT[clave_m][1](v))} ${esc(METRICA_TXT[clave_m][0])}`, { sticky: true });
        capa.on("click", () => { if (!nivelMapa.dep) { nivelMapa.dep = p.id; pintarMapa(); } else abrirDistrito(p.id); });
      }
    }).addTo(MAPA);
    MAPA.fitBounds(capaMapa.getBounds(), { padding: [10, 10] });
    setTimeout(() => MAPA.invalidateSize(), 50);
    $("#mapa-migas").innerHTML = nivelMapa.dep
      ? `<button type="button" class="migas__volver" id="mapa-volver">← Todo el Perú</button> <strong>${esc(DEP_NOMBRE[nivelMapa.dep] || nivelMapa.dep)}</strong> · toca un distrito para ver su ficha`
      : "<strong>Todo el Perú</strong> · toca un departamento para ver sus distritos";
    const v = $("#mapa-volver"); if (v) v.addEventListener("click", () => { nivelMapa.dep = null; pintarMapa(); });
    $("#mapa-leyenda").innerHTML = `<span>${esc(METRICA_TXT[clave_m][1](min))}</span><i style="background:linear-gradient(90deg, ${colorEscala(0)}, ${colorEscala(1)})"></i><span>${esc(METRICA_TXT[clave_m][1](max))}</span><small>${esc(METRICA_TXT[clave_m][0])}</small>`;
  }
  $("#mapa-metrica").addEventListener("change", () => pintarMapa());

  function distritosLista() {
    if (!ENT) return [];
    return ENT.entidades.filter((e) => e[3] === "GOBIERNOS LOCALES" && e[11] && /DISTRITAL|PROVINCIAL/.test(e[1]));
  }
  $("#dist-q").addEventListener("input", async (ev) => {
    await prepararEntidades();
    const q = normal(ev.target.value.trim()), box = $("#dist-combo");
    if (q.length < 2) { box.hidden = true; return; }
    const lista = distritosLista().filter((e) => contiene(`${e[6]} ${e[5]} ${e[4]}`, q)).sort((a, b) => (normal(a[6]).startsWith(q) ? -1 : 1) - (normal(b[6]).startsWith(q) ? -1 : 1) || b[7] - a[7]).slice(0, 10);
    box.innerHTML = lista.length ? lista.map((e) => `<button type="button" class="combo__op" data-dub="${e[11]}"><span>${esc(propio(e[6]))}</span><small>${esc(propio(e[5]))}, ${esc(propio(e[4]))} · ${esc(propio(e[1]))}</small></button>`).join("") : '<p class="vacio">No encontramos ese distrito.</p>';
    box.hidden = false;
    $$("#dist-combo [data-dub]").forEach((b) => b.addEventListener("click", () => { box.hidden = true; ev.target.value = ""; abrirDistrito(b.dataset.dub); }));
  });

  // ---------- FICHAS: todo lo que sabemos de un congresista o de una empresa, en una página ----------
  // #ficha?tipo=congresista&c=senado&k=<clave>   ·   #ficha?tipo=empresa&id=<RUC o nombre>
  const enlaceCongresista = (camara, nombre) => `#ficha?tipo=congresista&c=${camara}&k=${encodeURIComponent(clave(nombre))}`;
  const enlaceEmpresa = (ruc, nombre) => `#ficha?tipo=empresa&id=${encodeURIComponent(esRUC(ruc) ? ruc : nombre)}`;
  const cabeceraFicha = (titulo, sub, extra = "") => `<div class="ficha__cab"><p class="ficha__tipo">${sub}</p><h1 id="t-ficha">${titulo}</h1>${extra}</div>`;

  async function pintarFicha(p) {
    const caja = $("#ficha-cuerpo"), tipo = p.get("tipo");
    caja.innerHTML = '<p class="vacio">Armando la ficha…</p>';
    if (tipo === "congresista") return fichaCongresista(p.get("c"), p.get("k"));
    if (tipo === "empresa") return fichaEmpresa(p.get("id") || "");
    caja.innerHTML = '<p class="vacio">No encontramos esa ficha.</p>';
  }

  async function fichaCongresista(cam, k) {
    await asegurar("congreso", "proyectos", "visitas");
    const caja = $("#ficha-cuerpo"), c = CONG && CONG.camaras[cam];
    if (!c) { caja.innerHTML = '<p class="vacio">No hay datos del Congreso.</p>'; return; }
    const m = c.miembros.find((x) => clave(x.nombre) === k);
    const f = (c.integrantes || []).find((x) => x.clave === k || clave(x.apellidos) === k);
    if (!m && !f) { caja.innerHTML = '<p class="vacio">No encontramos a esa persona en esta cámara.</p>'; return; }
    const apellidos = f ? f.apellidos : m.nombre, nombreCompleto = f ? `${f.nombres} ${f.apellidos}` : m.nombre;
    const ka = clave(apellidos), cargo = cam === "senado" ? "Senado" : "Cámara de Diputados";
    // Votaciones donde figura
    const vs = (c.votaciones || []).map((v) => {
      const en = (g) => v[g].some((n) => clave(n) === k);
      return [v, en("favor") ? "favor" : en("contra") ? "contra" : en("abstencion") ? "abstencion" : null];
    });
    // Proyectos de ley: como autor principal (primer firmante) y como coautor
    const proys = (PROY && PROY.proyectos || []).filter((x) => (x.camara === (cam === "senado" ? "S" : "D")) && x.autores && x.autores.some((a) => clave(a.split(",")[0]) === ka));
    const principal = proys.filter((x) => clave(x.autores[0].split(",")[0]) === ka);
    // Visitas a Palacio (la persona como visitante)
    const visitas = (VIS && VIS.presidencia || []).filter((r) => clave(r[1]).startsWith(ka));
    const voto = { favor: ["voto voto--favor", "A favor"], contra: ["voto voto--contra", "En contra"], abstencion: ["voto voto--abst", "Se abstuvo"] };
    const v = m ? m.votos || {} : {};
    caja.innerHTML = `
      ${cabeceraFicha(esc(propio(nombreCompleto)), `${cargo}${f && f.distrito ? ` · ${esc(f.distrito)}` : ""}`,
        f ? `<p class="ficha__sub"><i class="punto" style="background:${colorBancada(f.bancada)}"></i>${esc(f.bancada)}${f.partido && f.partido !== f.bancada ? ` · postuló por ${esc(f.partido)}` : ""} · <a href="${esc(f.url)}" target="_blank" rel="noopener">Ficha oficial ↗</a></p>` : "")}
      <div class="kpis kpis--4">${[
        ["Asistencia al Pleno", m ? `${nf0.format(m.pct)}%` : "—", m ? `fue a ${m.presente} de ${m.sesiones} sesiones${m.tarde ? `; en ${m.tarde} no estaba al pasar lista` : ""}` : "sin actas leídas"],
        ["Ausencias sin licencia", m ? nf0.format(m.ausente) : "—", m && m.licencia ? `y ${pl(m.licencia, "sesión", "sesiones")} con licencia` : "ni al pasar lista ni votando"],
        ["Votaciones", nf0.format((v.favor || 0) + (v.contra || 0) + (v.abstencion || 0)), `${nf0.format(v.favor || 0)} a favor · ${nf0.format(v.contra || 0)} en contra · ${nf0.format(v.abstencion || 0)} abst.`],
        ["Proyectos de ley", nf0.format(principal.length), `como autor principal · firmó ${nf0.format(proys.length)} en total`]
      ].map(kpiHTML).join("")}</div>
      ${m && m.sesiones ? `<div class="asis__barra asis__barra--grande" aria-label="Asistencia: ${m.presente} presente, ${m.licencia + m.otro} con licencia, ${m.ausente} ausente"><span class="a-pre" style="width:${(m.presente / m.sesiones) * 100}%"></span><span class="a-lic" style="width:${((m.licencia + m.otro) / m.sesiones) * 100}%"></span><span class="a-aus" style="width:${(m.ausente / m.sesiones) * 100}%"></span></div>` : ""}
      <div class="dos-col dos-col--plano">
        <div><h2 class="exp-sub">Cómo votó en las últimas votaciones</h2>
          ${vs.length ? `<ul class="ficha__lista">${vs.slice(0, 8).map(([x, s]) => `<li><span class="${s ? voto[s][0] : "voto"}">${s ? voto[s][1] : "Sin voto registrado"}</span><span>${esc(fraseL(x.titulo).slice(0, 140))}</span><small>${fechaLarga(x.fecha)}</small></li>`).join("")}</ul>
          <p><a href="#congreso?t=votos&c=${cam}">Ver todas las votaciones →</a></p>` : '<p class="vacio">Aún no hay votaciones leídas.</p>'}</div>
        <div><h2 class="exp-sub">Proyectos de ley que presentó</h2>
          ${principal.length ? `<ul class="ficha__lista">${principal.slice(0, 6).map((x) => `<li><span class="etapa etapa--inicio">${esc(bonito(x.estado))}</span><span><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(fraseL(x.titulo).slice(0, 140))}</a></span><small>${fechaLarga(x.fecha)}</small></li>`).join("")}</ul>` : '<p class="vacio">No figura como autor principal de ningún proyecto todavía.</p>'}
          <h2 class="exp-sub">Visitas a Palacio de Gobierno</h2>
          ${visitas.length ? `<ul class="ficha__lista">${visitas.slice(0, 6).map((r) => `<li><span>${esc(bonito(r[3]))}</span><span>con ${esc(bonito(r[4]))}</span><small>${fechaLarga(r[0])}${r[6] ? ` · ${esc(r[6])}` : ""}</small></li>`).join("")}</ul>` : '<p class="vacio">No figura en el registro de visitas a la Presidencia.</p>'}
        </div>
      </div>
      <p class="limites"><strong>No incluye:</strong> trabajo en comisiones, declaraciones juradas ni hoja de vida. Las visitas se cruzan por apellidos y pueden incluir a otra persona con los mismos apellidos.</p>
      <p class="fuente">Fuentes: actas del Pleno y fichas oficiales ${cam === "senado" ? "del Senado" : "de la Cámara de Diputados"}, Sistema de Proposiciones Legislativas y registro de visitas de Palacio.</p>`;
  }

  async function fichaEmpresa(id) {
    await asegurar("contratos");
    const caja = $("#ficha-cuerpo");
    const todos = await cargarListaContratos();
    const porRuc = esRUC(id);
    const lista = todos.filter((r) => (porRuc ? r[3] === id : normal(r[2]) === normal(id))).sort((a, b) => b[4] - a[4]);
    if (!lista.length) { caja.innerHTML = `<p class="vacio">No encontramos contratos de esa empresa en ${CON ? CON.anio : "este año"}.</p>`; return; }
    const nombre = lista[0][2], total = lista.reduce((a, r) => a + r[4], 0);
    const ents = {}; lista.forEach((r) => { const e = ents[r[1]] || (ents[r[1]] = [0, 0]); e[0] += r[4]; e[1]++; });
    const topE = Object.entries(ents).sort((a, b) => b[1][0] - a[1][0]);
    const maxE = topE[0][1][0];
    const al = {}; lista.forEach((r) => (r[9] || "").split("").forEach((k) => (al[k] = (al[k] || 0) + 1)));
    const conAl = lista.filter((r) => r[9]).length;
    caja.innerHTML = `
      ${cabeceraFicha(esc(propio(nombre)), `Empresa proveedora del Estado${porRuc ? ` · RUC ${esc(id)}` : ""}`)}
      <div class="kpis kpis--4">${[
        [`Ganó en ${CON.anio}`, soles(total), escala(total) ? `≈ ${escala(total)}` : ""],
        ["Contratos", nf0.format(lista.length), `con ${pl(topE.length, "entidad", "entidades")}`],
        ["Con señales de alerta", nf0.format(conAl), conAl ? `${pct(conAl, lista.length)} de sus contratos` : "ninguna"],
        ["Su contrato más grande", soles(lista[0][4]), propio(lista[0][1]).slice(0, 60)]
      ].map(kpiHTML).join("")}</div>
      ${conAl ? `<p class="alertas-linea">${Object.entries(al).map(([k, n]) => ALERTA[k] ? `<span class="alerta alerta--${k}" title="${esc(ALERTA[k][1])}">${esc(ALERTA[k][0])} · ${n}</span>` : "").join("")}</p>
      <p class="ayuda">Una señal de alerta no prueba una irregularidad: indica qué conviene revisar.</p>` : ""}
      <div class="dos-col dos-col--plano">
        <div><h2 class="exp-sub">¿Qué entidades le pagan?</h2><div class="barras">${topE.slice(0, 10).map(([e, [m, n]]) => filaSimple(propio(e), m, maxE, `${corto(m / 1e6)} · ${pl(n, "contrato")}`)).join("")}</div></div>
        <div><h2 class="exp-sub">Sus contratos más grandes</h2><div class="proyectos">${lista.slice(0, 8).map(tarjetaContrato).join("")}</div>
          ${lista.length > 8 ? `<p><a href="#contratos?q=${encodeURIComponent(porRuc ? id : nombre)}">Ver sus ${nf0.format(lista.length)} contratos →</a></p>` : ""}</div>
      </div>
      <p class="limites"><strong>No incluye:</strong> compras menores a 8 UIT, contratos de años anteriores ni aportes a campañas o sanciones (aún no cruzamos esas fuentes).</p>
      <p class="fuente">Fuente: OECE, Portal de Contrataciones Abiertas (procesos registrados en el SEACE).</p>`;
  }

  // ---------- Semáforo: ¿la municipalidad hace su trabajo? ----------
  // Tres preguntas simples con estado bien / ojo / mal (color + ícono + palabra, nunca solo color).
  let medianaMuni = null;
  function medianaEjecucionMunicipal() {
    if (medianaMuni != null) return medianaMuni;
    const v = ENT.entidades.filter((e) => e[3] === "GOBIERNOS LOCALES" && e[7] > 0).map((e) => e[8] / e[7]).sort((a, b) => a - b);
    medianaMuni = v.length ? v[Math.floor(v.length / 2)] : 0;
    return medianaMuni;
  }
  function semaforoMuni(muni, obras, cuentaDist) {
    const hoy = new Date(), inicio = new Date(hoy.getFullYear(), 0, 1);
    const pasado = Math.min(1, (hoy - inicio) / (365 * 864e5));
    const ej = muni[7] ? muni[8] / muni[7] : 0, med = medianaEjecucionMunicipal();
    const saldo = obras.reduce((a, o) => a + o.saldo, 0);
    const filas = [];
    // 1. Gasto: comparado con lo que va del año y con la municipalidad típica
    const estGasto = ej >= med - 0.05 ? "bien" : ej >= med - 0.2 ? "ojo" : "mal";
    filas.push([estGasto, "¿Gasta su presupuesto?",
      `Lleva gastado el <strong>${nf0.format(ej * 100)}%</strong> cuando ya pasó el ${nf0.format(pasado * 100)}% del año. ` +
      `La municipalidad típica del país va en ${nf0.format(med * 100)}%.` +
      (estGasto !== "bien" ? ` Le quedan ${millones((muni[7] - muni[8]) / 1e6)} sin usar.` : "")]);
    // 2. Auditorías con presuntos responsables
    const resp = cuentaDist[1] || 0;
    filas.push([resp === 0 ? "bien" : resp <= 2 ? "ojo" : "mal", "¿La Contraloría encontró problemas?",
      resp ? `En ${pl(resp, "informe")} de control de 2025–2026 sobre la municipalidad hay funcionarios con presunta responsabilidad.`
        : cuentaDist[0] ? `Hay ${pl(cuentaDist[0], "informe")} de control sobre la municipalidad, ninguno con presuntos responsables.` : "No hay informes de control sobre la municipalidad en 2025–2026."]);
    // 3. Obras paralizadas, comparando lo que falta con el presupuesto del año
    const peso = muni[7] ? saldo / muni[7] : 0;
    filas.push([!obras.length ? "bien" : obras.length <= 2 && peso < 0.25 ? "ojo" : "mal", "¿Tiene obras paralizadas?",
      obras.length ? `${pl(obras.length, "obra paralizada", "obras paralizadas")} a su cargo; falta ${soles(saldo)} para ${obras.length === 1 ? "terminarla" : "terminarlas"}` +
        (peso >= 0.05 ? `, el ${nf0.format(peso * 100)}% de lo que la municipalidad tiene para todo el año.` : ".")
        : "No figura ninguna a su cargo en el último informe de la Contraloría."]);
    const ETQ = { bien: ["Bien", "✓"], ojo: ["Para revisar", "!"], mal: ["Preocupa", "×"] };
    return `<section class="semaforo" aria-labelledby="semaforo-t">
      <h3 class="exp-sub" id="semaforo-t">¿La municipalidad hace su trabajo?</h3>
      <ul class="semaforo__lista">${filas.map(([e, p, t]) => `<li class="semaforo__fila semaforo--${e}">
        <span class="semaforo__estado"><i aria-hidden="true">${ETQ[e][1]}</i>${ETQ[e][0]}</span>
        <div><p class="semaforo__p">${p}</p><p class="semaforo__t">${t}</p></div></li>`).join("")}</ul>
      <p class="ayuda">Es una lectura rápida de datos oficiales, no una calificación oficial. Abre cada parte para ver el detalle.</p>
    </section>`;
  }

  // En un distrito también hay hospitales, UGEL, obras del gobierno regional… que no son de la municipalidad.
  const tipoMuni = (n) => (/^MUNICIPALIDAD (DISTRITAL|PROVINCIAL|METROPOLITANA)/i.exec(n || "") || [])[1];
  function esDeLaMuni(entidad, muni) {
    const t = tipoMuni(entidad), distrital = (x) => /DISTRITAL/i.test(x || "");
    return !!t && !!muni && distrital(t) === distrital(tipoMuni(muni[1]));
  }

  async function abrirDistrito(ub) {
    const box = $("#dist-ficha");
    box.hidden = false; box.innerHTML = '<p class="vacio">Armando la ficha del distrito…</p>';
    box.scrollIntoView({ behavior: SUAVE(), block: "start" });
    await Promise.all([prepararEntidades(), prepararControl(), asegurar("obras", "programas", "sueldos")]);
    try { history.replaceState(null, "", "#distrito?u=" + ub); } catch (e) {}
    const ents = ENT.entidades.filter((e) => e[11] === ub);
    const muni = ents.find((e) => e[3] === "GOBIERNOS LOCALES" && /DISTRITAL|PROVINCIAL/.test(e[1])) || ents.find((e) => e[3] === "GOBIERNOS LOCALES");
    const ref = muni || ents[0];
    if (!ref) { box.innerHTML = '<p class="vacio">No encontramos entidades con presupuesto en este distrito.</p>'; return; }
    const [dep, prov, dist] = [ref[4], ref[5], ref[6]];
    let det = null;
    if (muni) { if (!cacheEnt[muni[10]]) cacheEnt[muni[10]] = await cargar(`entidades/${muni[10]}.json`); det = cacheEnt[muni[10]] && cacheEnt[muni[10]].entidades.find((x) => x.id === muni[0]); }
    const M = 1e6, kd = clave(dep + prov + dist);
    const obras = OBRAS ? OBRAS.obras.filter((o) => clave(o.departamento + o.provincia + o.distrito) === kd) : [];
    const infs = CTRL ? CTRL.informes.filter((r) => clave(r[2] + r[3] + r[4]) === kd) : [];
    const cuentaDist = CTRL && CTRL.porDistrito ? (Object.entries(CTRL.porDistrito).find(([k]) => clave(k.replace(/\|/g, "")) === kd) || [null, [0, 0]])[1] : [infs.length, 0];
    const obrasMuni = obras.filter((o) => esDeLaMuni(o.entidad, muni)), infsMuni = infs.filter((r) => esDeLaMuni(r[1], muni));
    const respMuni = infsMuni.filter((r) => r[7] > 0).length;
    const cuentaMuni = [cuentaDist[2] != null ? cuentaDist[2] : infsMuni.length, respMuni];
    const [otrosInf, otrasObras] = [Math.max(0, cuentaDist[0] - cuentaMuni[0]), obras.length - obrasMuni.length];
    const pg = PROG && PROG.distritos[ub];
    const sueldo = SUE && muni && SUE.entidades.find((s) => clave(String(s.nombre).replace(/\s*\([^)]*\)\s*$/, "")) === clave(muni[1]) && (!s.departamento || s.departamento === dep));
    const otras = ents.filter((e) => e !== muni);
    const rub = det && det.rubros ? det.rubros : [];
    const maxR = Math.max(1, ...rub.map((r) => r[1]));
    box.innerHTML = `
      <div class="tarjeta__cabeza">
        <div><h2>${esc(propio(dist))}</h2><p class="ayuda">Provincia de ${esc(propio(prov))}, ${esc(propio(dep))}</p></div>
        <div class="controles"><button type="button" class="boton boton--secundario boton--chico" id="dist-copiar">Copiar enlace</button>
          <button type="button" class="boton boton--secundario boton--chico" id="dist-cerrar">Cerrar </button></div>
      </div>
      ${muni ? `<div class="kpis kpis--4">${[
        ["Presupuesto de la municipalidad", millones(muni[7] / M), propio(muni[1])],
        ["Ya gastado", pct(muni[8], muni[7]), millones(muni[8] / M)],
        ["Sus obras paralizadas", nf0.format(obrasMuni.length), obrasMuni.length ? `falta ejecutar ${soles(obrasMuni.reduce((a, o) => a + o.saldo, 0))}` : "según la Contraloría"],
        ["Informes de Contraloría sobre ella", nf0.format(cuentaMuni[0]), `${nf0.format(cuentaMuni[1])} con presuntos responsables`]
      ].map(kpiHTML).join("")}</div>` : ""}
      ${muni ? semaforoMuni(muni, obrasMuni, cuentaMuni) : ""}
      <p class="dist-resumen">${muni ? `La municipalidad tiene <strong>${millones(muni[7] / M)}</strong> para este año y ya gastó el <strong>${pct(muni[8], muni[7])}</strong>. ` : ""}${muni
        ? (otrasObras || otrosInf ? `En el distrito hay además ${[otrasObras ? `<strong>${pl(otrasObras, "obra paralizada", "obras paralizadas")}</strong>` : "", otrosInf ? `<strong>${pl(otrosInf, "informe")} de control</strong>${cuentaDist[1] > respMuni ? ` (${nf0.format(cuentaDist[1] - respMuni)} con presuntos responsables)` : ""}` : ""].filter(Boolean).join(" y ")} de otras entidades, como hospitales, UGEL o el gobierno regional.` : "")
        : `${obras.length ? `Hay <strong>${pl(obras.length, "obra paralizada", "obras paralizadas")}</strong>` : "No hay obras paralizadas registradas"}${cuentaDist[0] ? ` y <strong>${pl(cuentaDist[0], "informe")} de control</strong>` : ""}.`}</p>
      <div class="controles controles--enlaces">
        ${muni ? `<a class="boton boton--secundario boton--chico" href="#entidades?id=${encodeURIComponent(muni[0])}">Gasto y proyectos de la municipalidad</a>
        <a class="boton boton--secundario boton--chico" href="#contratos?q=${encodeURIComponent(muni[1])}">Sus contratos</a>` : ""}
        ${sueldo ? `<a class="boton boton--secundario boton--chico" href="#sueldos?ent=${sueldo.id}">Sueldos de su personal</a>` : ""}
      </div>
      <details class="seccion-plegable"><summary>De dónde viene el dinero y programas sociales</summary>
      <div class="dos-col dos-col--plano">
        <div><h3 class="exp-sub">¿De dónde viene el dinero de la municipalidad?</h3>
          ${rub.length ? `<div class="barras">${rub.map(([n, p, d]) => filaSimple(bonito(n), p, maxR, `${corto(p / M)} · ${pct(p, rub.reduce((a, r) => a + r[1], 0))}`)).join("")}</div>
          <p class="ayuda">"Canon y sobrecanon" es parte de lo que pagan las mineras y petroleras; FONCOMUN es un fondo que reparte el Estado a todas las municipalidades.</p>` : '<p class="vacio">Sin datos de fuentes.</p>'}</div>
        <div><h3 class="exp-sub">Programas sociales en el distrito</h3>
          ${pg ? `<ul class="actividades actividades--1">
            <li><span>Hogares en Juntos</span><b>${nf0.format(pg[0])}</b><small>${soles(pg[2])} transferidos este año</small></li>
            <li><span>Adultos mayores en Pensión 65</span><b>${nf0.format(pg[3])}</b><small>padrón ${esc(PROG.pension65Periodo || "")}</small></li></ul>` : '<p class="vacio">Sin datos de programas sociales.</p>'}
          ${otras.length ? `<h3 class="exp-sub">Otras entidades con presupuesto aquí</h3><ul class="actividades actividades--1">${otras.slice(0, 8).map((e) => `<li><span><a href="#entidades?id=${encodeURIComponent(e[0])}">${esc(propio(e[1]))}</a></span><b>${corto(e[7] / M)}</b><small>${pct(e[8], e[7])} gastado</small></li>`).join("")}</ul>` : ""}
        </div>
      </div></details>
      ${obras.length ? `<details class="seccion-plegable"><summary>Obras paralizadas en el distrito <span>${nf0.format(obras.length)}</span></summary><div class="proyectos">${obras.slice(0, 6).map((o) => `<article class="proyecto"><div class="ley__cab"><span class="ley__num" title="Código Único de Inversiones (CUI): el número oficial de la obra">Código ${esc(o.cui)}</span><span class="etapa etapa--fin">${esc(o.causal || "Paralizada")}</span></div>
        <p class="ley__titulo">${esc(fraseL(o.nombre))}</p><p class="ley__meta">${esc(propio(o.entidad))} · avance físico ${nf0.format(o.avance)}% · falta ${soles(o.saldo)}</p></article>`).join("")}</div>${obras.length > 6 ? `<p><a href="#obras?q=${encodeURIComponent(dist)}">Ver las ${nf0.format(obras.length)} obras →</a></p>` : ""}</details>` : ""}
      ${infs.length ? `<details class="seccion-plegable"><summary>Auditorías en el distrito <span>${nf0.format(infs.length)}</span></summary><div class="proyectos">${infs.slice(0, 6).map(tarjetaInforme).join("")}</div>
        ${infs.length > 6 ? `<p><a href="#control?q=${encodeURIComponent(dist)}">Ver los ${nf0.format(infs.length)} informes →</a></p>` : ""}</details>` : ""}
      ${det && det.proyectos && det.proyectos.length ? `<details class="seccion-plegable"><summary>Principales proyectos de la municipalidad <span>${nf0.format(Math.min(6, det.proyectos.length))}</span></summary><div class="proyectos">${det.proyectos.slice(0, 6).map((p) => tarjetaProyecto(p[0], p[1], bonito(p[2]), p[4], p[5])).join("")}</div></details>` : ""}
      <p class="fuente">Fuentes: MEF (presupuesto ${PR.anio}), Contraloría (obras paralizadas e informes de control), MIDIS (Juntos y Pensión 65).</p>`;
    $("#dist-cerrar").addEventListener("click", () => { box.hidden = true; try { history.replaceState(null, "", "#distrito"); } catch (e) {} });
    $("#dist-copiar").addEventListener("click", async (ev) => { const url = location.origin + location.pathname + "#distrito?u=" + ub; try { await navigator.clipboard.writeText(url); ev.target.textContent = "Enlace copiado"; } catch (e) { prompt("Copia este enlace:", url); } });
  }

  // ---------- Menú: 4 temas, y dentro de cada tema una fila con TODO lo que contiene ----------
  // Cada entrada: [sección, nombre, pestaña opcional]. Las pestañas valiosas tienen su propia entrada.
  const GRUPOS = {
    "como-vamos": ["Cómo vamos", [["como-vamos", "Indicadores"], ["promesas", "Promesas del gobierno"]]],
    zona: ["Mi distrito", [["distrito", "Mapa y ficha de tu distrito"], ["entidades", "Hospitales, UGEL y otras entidades"], ["programas", "Programas sociales"]]],
    plata: ["El dinero del Estado", [["gastos", "En qué se gasta"], ["ingresos", "Impuestos"], ["contratos", "Contratos"], ["contratos", "Señales de alerta", "alertas"], ["obras", "Obras paralizadas"], ["control", "Auditorías"], ["gastos", "Qué compra el Estado", "partidas"], ["deuda", "Deuda"], ["gastos", "Años anteriores", "historia"], ["mi-impuesto", "Cuánto aportas tú"]]],
    autoridades: ["Las autoridades", [["sueldos", "Sueldos"], ["congreso", "Asistencia al Congreso"], ["congreso", "Cómo votan", "votos"], ["congreso", "Bancadas", "bancadas"], ["viajes", "Viajes"], ["leyes", "Proyectos de ley"], ["visitas", "Visitas a Palacio"]]]
  };
  const GRUPO_DE = { inicio: "inicio", fuentes: "fuentes" };
  Object.entries(GRUPOS).forEach(([g, [, secs]]) => secs.forEach(([s]) => (GRUPO_DE[s] = g)));
  function pintarSubnav(grupo) {
    const box = $("#subnav"), def = GRUPOS[grupo];
    box.hidden = !def;
    if (!def) return;
    $("#subnav-fila").innerHTML = def[1].map(([s, n, t]) =>
      `<a href="#${s}${t ? "?t=" + t : ""}" data-sec="${s}" data-t="${t || ""}">${n}</a>`).join("") +
      `<a href="#temas" class="subnav__todo">Todas las secciones</a>`;
    marcarSubnav();
  }
  // Marca la entrada actual: la de la pestaña abierta si tiene entrada propia; si no, la de la sección.
  function marcarSubnav() {
    const links = $$("#subnav-fila a[data-sec]");
    if (!links.length || !vistaActual) return;
    const tabAbierta = $(`[data-tab^="${vistaActual}:"][aria-selected="true"]`);
    const parte = tabAbierta ? tabAbierta.dataset.tab.split(":")[1] : "";
    const actual = links.find((a) => a.dataset.sec === vistaActual && a.dataset.t === parte) ||
      links.find((a) => a.dataset.sec === vistaActual && !a.dataset.t);
    links.forEach((a) => (a === actual ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
    // Si la fila no cabe (celular), se desliza solo la fila para que se vea la entrada actual;
    // sin mover la página ni cortar la primera entrada cuando ya está a la vista.
    const fila = $("#subnav-fila");
    if (actual && fila.scrollWidth > fila.clientWidth) {
      const izq = actual.offsetLeft - fila.offsetLeft, der = izq + actual.offsetWidth;
      if (izq < fila.scrollLeft || der > fila.scrollLeft + fila.clientWidth - 28) {
        fila.scrollTo({ left: Math.max(0, izq - 16), behavior: "smooth" });
      }
    }
  }
  const irABuscar = (ev) => {
    ev.preventDefault();
    if (location.hash && location.hash !== "#inicio") location.hash = "inicio";
    setTimeout(() => { const i = $("#busqueda-global"); i.scrollIntoView({ block: "center" }); i.focus(); }, 80);
  };
  $("#buscar-btn").addEventListener("click", irABuscar);

  // ---------- Molde de cada sección: ruta › pregunta › respuesta › pestañas ----------
  // Resumen: lo que se entiende de un vistazo. Buscar: la lista larga con sus filtros.
  // Cómo leer estos datos: fuente, límites y explicaciones.
  const LISTA_NOMBRE = { obras: "Buscar una obra", control: "Buscar un informe", viajes: "Buscar un viaje", leyes: "Buscar un proyecto", visitas: "Buscar una visita" };
  const CON_PESTANAS = ["ingresos", "gastos", "contratos", "obras", "control", "programas", "deuda", "viajes", "congreso", "leyes", "visitas", "sueldos"];
  function respuesta(sec, html, contexto) {
    const v = document.getElementById(sec), intro = v && $(":scope > .intro", v);
    if (intro) intro.innerHTML = html;
    const c = document.getElementById(sec + "-contexto");
    if (c) { c.innerHTML = contexto || ""; c.hidden = !contexto; }
  }
  function nodo(html) { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstChild; }
  function armarSeccion(sec) {
    const v = document.getElementById(sec);
    if (!v) return;
    const h1 = $(":scope > h1", v);
    // Ruta: tema › sección
    const g = GRUPO_DE[sec], def = GRUPOS[g];
    if (def && h1) {
      const ent = def[1].find(([s, , t]) => s === sec && !t) || def[1].find(([s]) => s === sec);
      v.insertBefore(nodo(`<p class="ruta"><a href="#${def[1][0][0]}">${def[0]}</a> <span aria-hidden="true">›</span> <span>${ent[1]}</span></p>`), h1);
    }
    if (!CON_PESTANAS.includes(sec)) return;
    const hijos = [...v.children];
    const leer = hijos.filter((e) => e.matches(".limites, .fuente, details.plegable"));
    const panelLeer = nodo(`<div data-panel="${sec}:leer" id="panel-${sec}-leer" role="tabpanel" aria-labelledby="tab-${sec}-leer" class="leer" hidden><div class="tarjeta"><h2>Cómo leer estos datos</h2><p class="leer__contexto" id="${sec}-contexto" hidden></p></div></div>`);
    leer.forEach((e) => $(".tarjeta", panelLeer).appendChild(e));
    const botonLeer = `<button type="button" role="tab" id="tab-${sec}-leer" aria-controls="panel-${sec}-leer" aria-selected="false" tabindex="-1" data-tab="${sec}:leer">Cómo leer estos datos</button>`;
    const tabs = $(":scope > .tabs", v);
    if (tabs) { // la sección ya tiene partes: se suma la pestaña de lectura y se muestran
      tabs.insertAdjacentHTML("beforeend", botonLeer);
      tabs.hidden = false;
      v.appendChild(panelLeer);
      return;
    }
    const intro = $(":scope > .intro", v);
    const despues = hijos.slice(hijos.indexOf(intro) + 1).filter((e) => !leer.includes(e));
    const lista = despues.filter((e) => e.matches(".tarjeta") && $('input[type="search"]', e));
    const resumen = despues.filter((e) => !lista.includes(e));
    const barra = nodo(`<div class="tabs" role="tablist" aria-label="Partes de esta sección">
      <button type="button" role="tab" id="tab-${sec}-resumen" aria-controls="panel-${sec}-resumen" aria-selected="true" data-tab="${sec}:resumen">Resumen</button>${lista.length ? `
      <button type="button" role="tab" id="tab-${sec}-lista" aria-controls="panel-${sec}-lista" aria-selected="false" tabindex="-1" data-tab="${sec}:lista">${LISTA_NOMBRE[sec] || "Ver la lista"}</button>` : ""}
      ${botonLeer}</div>`);
    const pResumen = nodo(`<div data-panel="${sec}:resumen" id="panel-${sec}-resumen" role="tabpanel" aria-labelledby="tab-${sec}-resumen"></div>`);
    resumen.forEach((e) => pResumen.appendChild(e));
    intro.after(barra);
    barra.after(pResumen);
    let ultimo = pResumen;
    if (lista.length) {
      const pLista = nodo(`<div data-panel="${sec}:lista" id="panel-${sec}-lista" role="tabpanel" aria-labelledby="tab-${sec}-lista" hidden></div>`);
      lista.forEach((e) => pLista.appendChild(e));
      pResumen.appendChild(nodo(`<p class="siguiente siguiente--lista"><button type="button" class="boton" data-ir-tab="${sec}:lista">${LISTA_NOMBRE[sec] || "Ver la lista"} →</button></p>`));
      pResumen.after(pLista);
      ultimo = pLista;
    }
    ultimo.after(panelLeer);
  }
  Object.keys(GRUPO_DE).concat(["mi-impuesto"]).filter((s, i, a) => a.indexOf(s) === i && s !== "inicio" && s !== "fuentes").forEach(armarSeccion);

  // ---------- Tema claro / oscuro (el script del <head> ya puso el inicial) ----------
  function aplicarTema(t, guardar) {
    document.documentElement.dataset.theme = t;
    const meta = $("#meta-tema"); if (meta) meta.content = t === "dark" ? "#151412" : "#f3efe6";
    const otro = t === "dark" ? "claro" : "oscuro", b = $("#tema-btn");
    b.setAttribute("aria-label", `Cambiar a tema ${otro}`); b.title = `Cambiar a tema ${otro}`;
    $("use", b).setAttribute("href", t === "dark" ? "#i-sol" : "#i-luna");
    if (guardar) { try { localStorage.setItem("tema", t); } catch (e) {} }
  }
  aplicarTema(document.documentElement.dataset.theme === "dark" ? "dark" : "light", false);
  $("#tema-btn").addEventListener("click", () => aplicarTema(document.documentElement.dataset.theme === "dark" ? "light" : "dark", true));
  // Si la persona nunca eligió, seguir al sistema cuando cambie
  if (window.matchMedia) matchMedia("(prefers-color-scheme: dark)").addEventListener("change", (ev) => {
    let elegido = null; try { elegido = localStorage.getItem("tema"); } catch (e) {}
    if (!elegido) aplicarTema(ev.matches ? "dark" : "light", false);
  });

  // ---------- Pestañas dentro de secciones ----------
  // La sección Congreso cambia de título según la pestaña
  const TEXTOS_CONGRESO = {
    asistencia: [$("#t-congreso").textContent, $("#congreso-intro").innerHTML],
    votos: ["Cómo vota cada congresista", "Votaciones nominales leídas de las actas oficiales del Pleno de cada cámara."],
    bancadas: ["Composición del Congreso", "Desde 2026 el Congreso tiene dos cámaras: el <strong>Senado</strong> (60) y la <strong>Cámara de Diputados</strong> (130). Aquí ves cuántos asientos tiene cada bancada y quiénes la integran."]
  };
  function activarTab(clave, enDireccion) {
    const [grupo, parte] = clave.split(":");
    $$(`[data-tab^="${grupo}:"]`).forEach((b) => { const si = b.dataset.tab === clave; b.setAttribute("aria-selected", String(si)); b.tabIndex = si ? 0 : -1; });
    if (enDireccion) { try { history.replaceState(null, "", `#${grupo}?t=${parte}`); } catch (e) {} }
    $$(`[data-panel^="${grupo}:"]`).forEach((p) => (p.hidden = p.dataset.panel !== clave));
    if (clave === "gastos:tema" && vista === "arbol") pintarArbol();
    if (clave === "gastos:historia") pintarHistoria();
    if (clave === "congreso:votos") pintarVotos();
    if (clave === "congreso:bancadas") pintarBancadas();
    if (grupo === "congreso") {
      const [t, intro] = TEXTOS_CONGRESO[parte] || TEXTOS_CONGRESO.asistencia;
      $("#t-congreso").textContent = t; $("#congreso-intro").innerHTML = intro;
    }
    if (clave === "contratos:alertas") pintarAlertas();
    marcarSubnav();
  }
  $$("[data-tab]").forEach((b) => {
    b.addEventListener("click", () => activarTab(b.dataset.tab, true));
    b.addEventListener("keydown", (ev) => {
      const hermanos = $$('[role="tab"]', b.parentElement), i = hermanos.indexOf(b);
      const j = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: hermanos.length - 1 }[ev.key];
      if (j == null) return;
      ev.preventDefault();
      const destino = hermanos[(j + hermanos.length) % hermanos.length];
      destino.focus(); activarTab(destino.dataset.tab, true);
    });
  });
  $$("[data-ir-tab]").forEach((b) => b.addEventListener("click", () => { activarTab(b.dataset.irTab); b.closest(".vista").scrollIntoView({ block: "start" }); }));

  // ---------- Navegación ----------
  const vistas = $$(".vista");
  function mostrar() {
    const [id, query] = (location.hash || "#inicio").slice(1).split("?");
    const p = new URLSearchParams(query || "");
    let v = vistas.find((x) => x.id === id);
    const ancla = !v && id ? document.getElementById(id) : null;
    if (ancla) v = ancla.closest(".vista");
    v = v || vistas[0];
    vistas.forEach((x) => (x.hidden = x !== v));
    vistaActual = v.id;
    const grupo = GRUPO_DE[v.id];
    $$("[data-grupo-link]").forEach((a) => {
      a.classList.toggle("nav__item--activo", a.dataset.grupoLink === grupo);
      a.dataset.grupoLink === grupo ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
    });
    pintarSubnav(grupo);
    // Si el destino está dentro de una pestaña, abrirla
    if (ancla && ancla.tagName === "DETAILS") ancla.open = true;
    const panel = ancla && ancla.closest("[data-panel]");
    if (panel) activarTab(panel.dataset.panel);
    if (ancla) setTimeout(() => ancla.scrollIntoView({ block: "start" }), 50); else window.scrollTo(0, 0);

    // Parámetros en la dirección: #seccion?q=... (después de descargar los datos de la sección)
    const necesita = NECESITA[v.id] || [];
    const listo = necesita.every((n) => cargado[n]);
    if (!listo) v.setAttribute("aria-busy", "true");
    asegurar(...necesita).then(() => { v.removeAttribute("aria-busy"); if (vistaActual === v.id) aplicarParametros(v, id, p, ancla); });
  }
  let vistaActual = null;

  // ---------- Reportar un error ----------
  // Web3Forms reenvía el mensaje al correo del proyecto sin mostrarlo en la página.
  // La clave se obtiene en web3forms.com (está pensada para ir en el código público).
  const WEB3FORMS_CLAVE = "a6b70fad-122e-4216-ba00-be81ba17e862";
  // Al ir al formulario se anota desde qué parte de la web venía la persona.
  $("#link-reportar").addEventListener("click", () => {
    const h = (location.hash || "#inicio").slice(1);
    const titulo = $(`#${(h.split("?")[0] || "inicio").replace(/[^\w-]/g, "")} h1`);
    if (!h.startsWith("reportar")) $("#reporte-pagina").value = `${titulo ? titulo.textContent.trim() + " — " : ""}${location.origin}/#${h}`;
    setTimeout(() => $("#reporte-mensaje").focus({ preventScroll: true }), 120);
  });
  $("#form-reporte").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const f = ev.target, estado = $("#reporte-estado"), boton = $("button[type=submit]", f);
    const pon = (txt, cls) => { estado.textContent = txt; estado.className = "reporte__estado " + (cls || ""); };
    if (!f.mensaje.value.trim()) { pon("Cuéntanos qué está mal antes de enviar.", "mal"); f.mensaje.focus(); return; }
    if (f.email.value && !f.email.checkValidity()) { pon("Ese correo no parece válido (o déjalo vacío).", "mal"); f.email.focus(); return; }
    if (!WEB3FORMS_CLAVE) { pon("El formulario todavía no está activo. Inténtalo más tarde.", "mal"); return; }
    boton.disabled = true; pon("Enviando…");
    try {
      const r = await fetch("https://api.web3forms.com/submit", {
        method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          access_key: WEB3FORMS_CLAVE, subject: "Quipu: reporte de error", from_name: "Quipu",
          pagina: f.pagina.value, mensaje: f.mensaje.value, email: f.email.value || undefined, botcheck: f.botcheck.checked
        })
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.success) throw new Error(d.message || r.status);
      f.reset(); pon("¡Gracias! Recibimos tu aviso y lo vamos a revisar.", "ok");
    } catch (e) {
      pon("No se pudo enviar. Revisa tu conexión e inténtalo de nuevo.", "mal");
    } finally { boton.disabled = false; }
  });
  function aplicarParametros(v, id, p, ancla) {
    const q = p.get("q");
    const t = p.get("t");
    if (t && $(`[data-tab="${v.id}:${t}"]`)) activarTab(`${v.id}:${t}`);
    else if (!t && !ancla) { // sin pestaña en la dirección: volver a la primera (p. ej. de "Señales de alerta" a "Contratos")
      const prim = $(`[data-tab^="${v.id}:"]`);
      if (prim && prim.getAttribute("aria-selected") !== "true") activarTab(prim.dataset.tab);
    }
    if (v.id === "entidades") {
      const pid = p.get("id");
      if (q) { EN.q = q; $("#ent-q").value = q; }
      prepararEntidades().then((ok) => { if (!ok) return; if (q) pintarListaEntidades(); if (pid && (!entActual || entActual.id !== pid)) abrirEntidad(pid); });
    }
    if (v.id === "gastos") {
      if (p.get("f")) activarTab("gastos:tema");
      if (id === "gastos-partidas" && q && PART) { PA.q = q; $("#partidas-q").value = q; pintarListaPartidas(); }
      if (vista === "arbol" && !$('[data-panel="gastos:tema"]').hidden) pintarArbol(); // el árbol necesita el ancho visible
    }
    if (v.id === "contratos" && q && CON) { activarTab("contratos:buscar"); CO.q = q; $("#con-q").value = q; buscarContratos(); }
    if (["obras", "leyes", "control", "viajes", "visitas"].includes(v.id) && q && $(`[data-tab="${v.id}:lista"]`)) activarTab(`${v.id}:lista`);
    if (v.id === "obras" && q && OBRAS) { OB.q = q; $("#obras-q").value = q; pintarListaObras(); }
    if (v.id === "leyes" && q && PROY) { $("#buscar-leyes").value = q; mostrarL = 30; pintarListaLeyes(); }
    if (v.id === "congreso" && CONG) {
      if (p.get("c") && p.get("c") !== camara) { const b = $(`[data-camara="${p.get("c")}"]`); if (b) b.click(); }
      if (q) { $("#buscar-congreso").value = q; pintarListaCongreso(); }
    }
    if (v.id === "sueldos" && SUE && p.get("ent")) { activarTab("sueldos:planilla"); $("#buscar-planilla").value = p.get("n") || ""; abrirPlanilla(+p.get("ent")); }
    if (v.id === "control") pintarControl().then(() => { if (q && CTRL) { CT.q = q; $("#control-q").value = q; pintarListaControl(); } });
    if (v.id === "ficha") pintarFicha(p);
    if (v.id === "promesas" && PROM && p.get("p")) {
      PRO.estado = PRO.tema = ""; pintarListaPromesas();
      const d = document.getElementById("promesa-" + p.get("p"));
      if (d) { d.open = true; setTimeout(() => d.scrollIntoView({ behavior: "instant", block: "start" }), 50); }
    }
    if (v.id === "viajes") pintarViajes().then(() => { if (q && VIA && VIA.viajes) { VJ.q = q; $("#viajes-q").value = q; pintarListaViajes(); } });
    if (v.id === "distrito") { if (!MAPA) pintarMapa(); else setTimeout(() => MAPA.invalidateSize(), 50); if (p.get("u")) abrirDistrito(p.get("u")); }
  }
  window.addEventListener("hashchange", mostrar);

  // ---------- Buscador general ----------
  const SECCIONES = [
    ["Promesas del gobierno: qué se cumplió", "#promesas", "promesas campaña plan de gobierno cumplio cumplidas incumplidas keiko fujimori fuerza popular ofrecio"],
    ["Cómo vamos: indicadores del gobierno", "#como-vamos", "tablero dashboard indicadores kpi gobierno inflacion precios pbi economia desempleo empleo trabajo dolar tipo de cambio"],
    ["Impuestos", "#ingresos", "impuestos recaudacion igv renta sunat"], ["Gastos del presupuesto", "#gastos", "gastos presupuesto educacion salud transporte"],
    ["¿Qué se compra?", "#gastos-partidas", "partidas compras pasajes publicidad combustible"], ["Mi impuesto (calculadora)", "#mi-impuesto", "calculadora mi impuesto cuanto pago"],
    ["Hospitales, UGEL y otras entidades", "#entidades", "municipio municipalidad region ugel hospital entidad ministerio"], ["Contratos", "#contratos", "contratos empresas proveedores licitacion"],
    ["Obras paralizadas", "#obras", "obras paralizadas contraloria"], ["Sueldos", "#sueldos", "sueldos planilla salario remuneracion"],
    ["Cómo está conformado el Congreso", "#congreso?t=bancadas", "bancadas partidos composicion congreso senado diputados fuerza popular"], ["Asistencia al Congreso", "#congreso", "congreso asistencia senado diputados faltas"], ["Cómo vota cada congresista", "#congreso?t=votos", "votos votacion congresista a favor en contra"], ["Proyectos de ley", "#leyes", "leyes proyectos de ley congreso"],
    ["Visitas a Palacio", "#visitas", "visitas palacio presidencia presidenta"], ["Fuentes y glosario", "#fuentes", "fuentes glosario metodologia"],
    ["Tu distrito", "#distrito", "distrito mapa ficha municipio municipalidad canon foncomun"], ["Auditorías de la Contraloría", "#control", "auditoria contraloria informe control responsabilidad penal"],
    ["Programas sociales", "#programas", "programas sociales juntos pension 65"], ["Deuda pública", "#deuda", "deuda publica prestamos bonos"],
    ["Viajes de funcionarios", "#viajes", "viajes viaticos pasajes funcionarios"], ["Señales de alerta en contratos", "#contratos?t=alertas", "alertas banderas rojas postor unico contratacion directa"]
  ];
  let tBus, buscarEn = null;
  // Orden de importancia de los cargos, para que "presidente" muestre primero a quien preside el país
  const rangoCargo = (c) => (/^president\w+ de la republica/.test(c) ? 9 : /^president\w+ del consejo de ministros/.test(c) ? 8 : /^ministr/.test(c) ? 7 : /^gobernador\w* regional/.test(c) ? 6 : /^alcalde/.test(c) ? 5 : 0);
  function armarIndice() {
    const it = [], pon = (grupo, nombre, contexto, titulo, sub, href, base) => it.push({ grupo, nombre, contexto, titulo, sub, href, base: base || 0, propio: ["personas", "distritos"].includes(grupo) });
    if (SUE) {
      const vistos = new Set();
      SUE.entidades.filter((e) => !/CONCEPTUALIZACION/.test(e.nombre)).forEach((e) => { // esa es una entidad de prueba del portal oficial
        (e.top || []).forEach(([nombre, cargo, monto]) => {
          if (vistos.has(nombre)) return;
          vistos.add(nombre);
          const c = normal(cargo), rango = rangoCargo(c);
          pon("personas", nombre, `${cargo} ${e.nombre} ${e.departamento || ""} sueldo${rango === 8 ? " premier primer ministro" : ""}`, propio(nombre),
            `${propio(cargo)} · ${propio(e.nombre)} · ${soles(monto)} en la planilla de ${periodoTexto(e.periodo)}`, `#sueldos?ent=${e.id}&n=${encodeURIComponent(nombre)}`, rango);
        });
        pon("planillas", e.nombre, `${e.departamento || ""} sueldo planilla trabajadores`, propio(e.nombre), `${nf0.format(e.personas)} personas · sueldo del medio ${soles(e.mediana)}`, `#sueldos?ent=${e.id}`);
      });
    }
    if (CONG) for (const c of ["senado", "diputados"]) {
      const cam = CONG.camaras[c], cargo = c === "senado" ? "senador" : "diputado";
      cam.miembros.forEach((m) => {
        const f = (cam.integrantes || []).find((x) => x.clave === clave(m.nombre));
        pon("personas", f ? `${f.nombres} ${f.apellidos}` : m.nombre, `${cargo} congresista congreso ${c} ${f ? `${f.bancada} ${f.distrito}` : m.bancada || ""}`, f ? `${f.nombres} ${f.apellidos}` : m.nombre,
          [c === "senado" ? "Senado" : "Cámara de Diputados", f && f.bancada, m.sesiones ? `asistió a ${m.presente} de ${m.sesiones} sesiones` : ""].filter(Boolean).join(" · "), enlaceCongresista(c, m.nombre), 2);
      });
    }
    if (ENT) {
      distritosLista().forEach((e) => pon("distritos", e[6], `${e[5]} ${e[4]} distrito municipalidad alcalde`, propio(e[6]), `${propio(e[5])}, ${propio(e[4])} · ficha del distrito y mapa`, `#distrito?u=${e[11]}`, 4));
      ENT.entidades.forEach((e) => pon("entidades", e[1], `${e[5]} ${e[6]} ${e[4]}`, propio(e[1]), `${propio(e[6])}, ${propio(e[4])} · ${corto(e[7] / 1e6)}`, `#entidades?id=${encodeURIComponent(e[0])}`, (e[3] === "GOBIERNOS LOCALES" ? 3 : 0) + Math.min(1, e[7] / 1e10)));
    }
    if (PROM) PROM.promesas.forEach((x) => pon("promesas", x.titulo, `${x.frase} ${PROM.temas[x.tema]} promesa plan de gobierno`, x.titulo, `${ESTADO_PROMESA[x.estado][0]} · ${x.ahora}`, `#promesas?p=${x.id}`));
    SECCIONES.forEach(([t, h, k]) => pon("secciones", t, k, t, "", h, 1));
    D.sueldos.forEach((s) => pon("cargos", s.cargo.replace(/\(\w+\)/g, "") + (/^Senador/.test(s.cargo) ? " congresista" : ""), `${s.entidad} ${s.grupo} sueldo`, s.cargo, `${soles(s.monto)} al mes${s.estado === "estimado" ? " (estimado)" : ""}`, "#sueldos", /2021/.test(s.cargo) ? 0 : 5));
    if (CON) CON.topProveedores.forEach((x) => pon("empresas", x[1], `${x[0]} empresa proveedor`, propio(x[1]), `${corto(x[2] / 1e6)} en ${nf0.format(x[3])} contratos`, `#contratos?q=${encodeURIComponent(x[1])}`));
    if (OBRAS) OBRAS.obras.forEach((o) => pon("obras", `${o.distrito} ${o.provincia} ${o.departamento}`, `${o.cui} ${o.nombre} ${o.entidad} obra paralizada`, fraseL(o.nombre).slice(0, 90), `${propio(o.distrito)}, ${propio(o.departamento)} · ${nf0.format(o.avance)}% de avance`, `#obras?q=${o.cui}`));
    if (PROY) PROY.proyectos.forEach((x) => pon("leyes", x.titulo, `${x.numero} ${x.autores.join(" ")} ley proyecto`, fraseL(x.titulo).slice(0, 90), `${x.numero} · ${fraseL(x.estado)}`, `#leyes?q=${x.numero}`));
    if (PART) PART.partidas.forEach((x) => pon("partidas", x[1], "", bonito(x[1]), `${corto(x[3] / 1e6)} en todo el Estado`, `#gastos-partidas?q=${encodeURIComponent(x[1])}`));
    return crearIndice(it);
  }
  // [clave, título, cuántos se muestran, sección donde está el resto y cómo filtra]
  const GRUPOS_RES = [
    ["personas", "Personas", 5], ["distritos", "Distritos", 3], ["cargos", "Sueldos por cargo", 3], ["secciones", "Secciones", 3], ["promesas", "Promesas del gobierno", 3], ["entidades", "Entidades: cuánto gastan", 5, "entidades"],
    ["planillas", "Sueldos: planillas", 4], ["empresas", "Contratos: empresas", 3, "contratos"], ["obras", "Obras paralizadas", 4, "obras"], ["leyes", "Proyectos de ley", 4, "leyes"], ["partidas", "¿Qué se compra?", 3]
  ];
  async function buscarTodo(texto) {
    const q = normal(texto.trim());
    const box = $("#busqueda-resultados");
    if (q.length < 3) { box.hidden = true; return; }
    if (!todoListo) { box.hidden = false; box.innerHTML = '<p class="vacio">Buscando en todos los datos…</p>'; }
    await Promise.all([ENT ? null : prepararEntidades(), asegurar(...Object.keys(FUENTES))]);
    todoListo = true;
    if (normal($("#busqueda-global").value.trim()) !== q) return; // el texto cambió mientras se cargaba
    buscarEn = buscarEn || armarIndice();
    const { items, corregido, parcial } = buscarEn(texto);
    // La sección de destino ya es "obras" o "leyes": esas palabras sobran en su filtro
    const enc = encodeURIComponent((corregido || texto.trim()).replace(/(^|\s)(obras?|paralizad[ao]s?|ley(es)?|proyectos?|empresas?|proveedor(es)?)(?=\s|$)/gi, " ").trim());
    // Si preguntan por un alcalde, primero la persona; y si no la tenemos, se dice
    const porAlcalde = /\balcald/.test(normal(corregido || texto));
    const hayAlcalde = porAlcalde && items.some((x) => x.grupo === "personas");
    const grupos = GRUPOS_RES.map(([k, titulo, n, sec], i) => {
      const suyos = items.filter((x) => x.grupo === k);
      return { titulo, i, nota: suyos.length ? suyos[0].nota : 0, items: suyos.slice(0, n), verTodo: sec && !parcial && (suyos.length > n || (sec === "contratos" && suyos.length)) ? `#${sec}?q=${enc}` : "" };
    }).filter((g) => g.items.length).sort((a, b) => (hayAlcalde ? (a.i === 0 ? -1 : b.i === 0 ? 1 : 0) : 0) || b.nota - a.nota || a.i - b.i);
    const aviso = corregido ? `Mostrando resultados de <strong>${esc(corregido)}</strong>.` : parcial ? "No hay nada con todas esas palabras. Esto es lo más parecido:"
      : porAlcalde && !hayAlcalde ? "El nombre del alcalde o alcaldesa no figura en los datos que tenemos. Esto es lo que hay de su municipalidad:" : "";
    box.hidden = false;
    box.innerHTML = grupos.length ? (aviso ? `<p class="res-aviso">${aviso}</p>` : "") + grupos.map((g) => `<div class="res-grupo"><p class="res-grupo__t">${esc(g.titulo)}</p>
      ${g.items.map((x) => `<a class="res" href="${x.href}"><span>${esc(x.titulo)}</span>${x.sub ? `<small>${esc(x.sub)}</small>` : ""}</a>`).join("")}
      ${g.verTodo ? `<a class="res res--todo" href="${g.verTodo}">Ver todos los resultados en esta sección →</a>` : ""}</div>`).join("")
      : `<p class="vacio">No encontramos "${esc(texto)}". Prueba con el nombre de tu distrito, de una autoridad o de una empresa.</p>`;
  }
  $("#busqueda-global").addEventListener("input", (ev) => { clearTimeout(tBus); tBus = setTimeout(() => buscarTodo(ev.target.value), 200); });
  $$("#busqueda-ejemplos [data-ej]").forEach((b) => b.addEventListener("click", () => { $("#busqueda-global").value = b.dataset.ej; buscarTodo(b.dataset.ej); }));

  // ---------- Arranque ----------
  // Datos que se descargan solo cuando hacen falta: [archivo, qué hacer al llegar]
  let RES = null, TAB = null, todoListo = false;
  const FUENTES = {
    promesas: ["promesas.json", (d) => { PROM = d && d.promesas ? d : null; pintarPromesas(); }],
    congreso: ["congreso.json", (d) => { CONG = d && d.camaras ? d : null; pintarCongreso(); if (!$('[data-panel="congreso:bancadas"]').hidden) pintarBancadas(); }],
    visitas: ["visitas.json", (d) => { VIS = d && d.semanas ? d : null; pintarVisitas(); }],
    sueldos: ["sueldos.json", (d) => { SUE = d && d.entidades ? d : null; pintarSueldos(); pintarPlanillas(); }],
    proyectos: ["proyectos.json", (d) => { PROY = d && d.proyectos ? d : null; pintarLeyes(); }],
    obras: ["obras.json", (d) => { OBRAS = d && d.obras ? d : null; if (OBRAS) OBRAS.obras.forEach((o) => { if (!OBRAS_CUI.has(o.cui)) OBRAS_CUI.set(o.cui, o); }); pintarObras(); }],
    partidas: ["partidas.json", (d) => { PART = d && d.partidas ? d : null; pintarPartidas(); }],
    contratos: ["contratos.json", (d) => { CON = d && d.topProveedores ? d : null; pintarContratos(); }],
    programas: ["programas.json", (d) => { PROG = d && d.distritos ? d : null; pintarProgramas(); }],
    deuda: ["deuda.json", (d) => { DEU = d && d.trimestres ? d : null; pintarDeuda(); }]
  };
  const NECESITA = {
    promesas: ["promesas"],
    gastos: ["partidas"], deuda: ["deuda"], distrito: ["obras", "programas", "sueldos"], entidades: ["contratos", "sueldos"],
    obras: ["obras"], programas: ["programas"], contratos: ["contratos"], sueldos: ["sueldos"], congreso: ["congreso", "proyectos"],
    leyes: ["proyectos"], visitas: ["visitas"]
  };
  const cargado = {}, pedido = {};
  function asegurar(...nombres) {
    return Promise.all(nombres.map((n) => pedido[n] || (pedido[n] = cargar(FUENTES[n][0]).then((d) => {
      try { FUENTES[n][1](d); } catch (e) { console.error("No se pudo mostrar " + n, e); }
      cargado[n] = true;
    }))));
  }

  (async function iniciar() {
    // Primero lo liviano: presupuesto, recaudación y el resumen de la portada (~40 KB en total)
    const [mef, rec, res, tab] = await Promise.all(["presupuesto.json", "recaudacion.json", "resumen.json", "tablero.json"].map(cargar));
    RES = res; TAB = tab && tab.indicadores ? tab : null;
    REC = rec; ING = modeloIngresos(rec);
    PR = modeloPresupuesto(mef);
    try { const v = localStorage.getItem("vistaGastos"); if (v === "arbol") { vista = "arbol"; $$("[data-vista]").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.vista === "arbol"))); } } catch (e) {}
    const fechas = [mef && mef.actualizado, rec && rec.actualizado, res && res.actualizado].filter(Boolean).sort();
    if (fechas.length) {
      const f = new Date(fechas[fechas.length - 1]);
      const chip = $("#chip-act");
      chip.textContent = "Actualizado el " + f.toLocaleDateString("es-PE", { day: "numeric", month: "short", year: "numeric" });
      chip.title = "Los datos se descargan solos de fuentes oficiales los lunes, miércoles y viernes";
      chip.hidden = false;
    }
    const hoy = new Date().toLocaleDateString("es-PE", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    $("#fecha-portada").textContent = hoy.charAt(0).toUpperCase() + hoy.slice(1) + " · Datos públicos del Estado peruano";
    pintarInicio();
    try { pintarVamos(); } catch (e) { console.error("No se pudo mostrar el tablero", e); }
    pintarIngresos();
    pintarGastos();
    $("#buscadores").innerHTML = enlacesHTML(D.buscadoresOficiales);
    calcular();
    pintarFuentes();
    mostrar();
    abrirDesdeEnlace();
  })();
})();
