/* Comparación de textos para los buscadores: por palabras sueltas, en cualquier orden,
   sin tildes, sin importar plural o género, y con corrección de errores al escribir. */
(function (raiz_) {
  "use strict";
  const normal = (s) => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const palabras = (s) => normal(s).split(/[^a-z0-9]+/).filter(Boolean);
  // Palabras que no ayudan a encontrar nada
  const VACIAS = new Set(("a al de del la las el los lo y e o en un una por para con que quien quienes es son era esta estan hay como cual cuales " +
    "donde cuando cuanto cuanta cuantos cuantas mi mis su sus se me tiene tienen buscar ver sobre").split(" "));
  // Formas de decir lo mismo que aparecen en los datos con otra palabra
  const IGUALES = { alcaldesa: "alcalde", alcaldesas: "alcalde", alcaldia: "alcalde", gana: "sueldo", ganan: "sueldo", cobra: "sueldo", cobran: "sueldo", salario: "sueldo", salarios: "sueldo",
    remuneracion: "sueldo", profesor: "docente", profesora: "docente", profesores: "docente", maestro: "docente", maestra: "docente", leyes: "ley", muni: "municipalidad", municipio: "municipalidad",
    parlamentario: "congresista", parlamentaria: "congresista", gobernadora: "gobernador", asesora: "asesor", senadora: "senador", directora: "director" };

  // Quita la terminación de plural y género de las palabras largas: "pensiones" -> "pension", "ministra" -> "ministr".
  // Lo que queda siempre es el comienzo de la palabra, así que nunca pierde coincidencias.
  function raiz(p) {
    if (/\d/.test(p) || p.length < 6) return p;
    if (/es$/.test(p) && p.length >= 8) p = p.slice(0, -2);
    else if (/s$/.test(p)) p = p.slice(0, -1);
    return /[aeo]$/.test(p) && p.length >= 7 ? p.slice(0, -1) : p;
  }
  // Lo que escribió la persona -> palabras útiles ya reducidas
  function terminos(q) {
    const todas = palabras(q), utiles = todas.filter((p) => !VACIAS.has(p));
    return [...new Set((utiles.length ? utiles : todas).map((p) => raiz(Object.hasOwn(IGUALES, p) ? IGUALES[p] : p)))];
  }
  const calza = (palabra, t) => (/^\d+$/.test(t) ? palabra.includes(t) : palabra.startsWith(t) || (t.length > 3 && t.endsWith("s") && palabra === t.slice(0, -1))); // "obras" también encuentra "obra"

  // Para los filtros de cada sección: la frase tal cual, o todas sus palabras en cualquier orden
  let ultQ = null, ultT = [];
  function contiene(texto, q) {
    const n = normal(texto);
    if (n.includes(q)) return true;
    if (q !== ultQ) { ultQ = q; ultT = terminos(q); }
    return ultT.length > 0 && ultT.every((t) => n.includes(t));
  }

  // Escribe igual lo que suena igual: "fugimori" = "fujimori", "bentanilla" = "ventanilla"
  const sonido = (p) => p.replace(/g(?=[ei])/g, "j").replace(/qu(?=[ei])|k/g, "c").replace(/ll/g, "y").replace(/c(?=[ei])|z/g, "s").replace(/ph/g, "f").replace(/h/g, "").replace(/v/g, "b").replace(/(.)\1/g, "$1");
  // Cuántas letras hay que cambiar, poner, quitar o intercambiar para pasar de una palabra a otra
  function distancia(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let ant2 = [], ant = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const act = [i];
      for (let j = 1; j <= b.length; j++) {
        act[j] = Math.min(ant[j] + 1, act[j - 1] + 1, ant[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) act[j] = Math.min(act[j], ant2[j - 2] + 1);
      }
      if (Math.min(...act) > max) return max + 1;
      ant2 = ant; ant = act;
    }
    return ant[b.length];
  }

  // items: [{ grupo, nombre, contexto, base, ...lo que sea }]. "nombre" pesa más que "contexto".
  function crearIndice(items) {
    const veces = new Map();
    items.forEach((it) => {
      it._n = palabras(it.nombre); it._c = palabras(it.contexto || ""); it._f = it._n.join(" ");
      new Set([...it._n, ...it._c]).forEach((p) => { if (p.length > 3 && !/\d/.test(p)) veces.set(p, (veces.get(p) || 0) + (it.propio ? 5 : 1)); });
    });
    const vocab = [...veces.keys()], porSonido = vocab.map(sonido);
    const existe = (t) => /\d/.test(t) || items.some((it) => it._n.some((p) => calza(p, t)) || it._c.some((p) => calza(p, t)));
    function corregir(p) {
      const s = sonido(p), max = p.length >= 8 ? 2 : 1;
      let mejor = null, nota = Infinity;
      vocab.forEach((v, i) => {
        const d = distancia(s, porSonido[i], max);
        if (d > max) return;
        const n = d * 10 + distancia(p, v, 4) + (v[0] === p[0] ? 0 : 2) - Math.min(veces.get(v), 50) / 100;
        if (n < nota) { nota = n; mejor = v; }
      });
      return mejor;
    }
    function puntuar(it, ts, frase, minimo) {
      let enNombre = 0, total = 0;
      for (const t of ts) {
        if (it._n.some((p) => calza(p, t))) { enNombre++; total++; } else if (it._c.some((p) => calza(p, t))) total++;
      }
      if (total < minimo) return 0;
      return total * 100 + enNombre * 10 + (it._f === frase ? 60 : it._f.startsWith(frase) ? 15 : 0) + (it.base || 0);
    }
    // -> { items ordenados, corregido: "texto corregido" | null, parcial: true si no hubo nada con todas las palabras }
    return function buscar(q) {
      let texto = q, corregido = null, ts = terminos(q);
      if (!ts.length) return { items: [], corregido, parcial: false };
      const mal = palabras(q).filter((p) => p.length >= 4 && !VACIAS.has(p) && !Object.hasOwn(IGUALES, p) && !existe(raiz(p)));
      if (mal.length) {
        texto = palabras(q).map((p) => (mal.includes(p) && corregir(p)) || p).join(" ");
        if (texto !== palabras(q).join(" ")) { corregido = texto; ts = terminos(texto); } else texto = q;
      }
      const frase = palabras(texto).join(" ");
      const con = (min) => items.map((it) => [puntuar(it, ts, frase, min), it]).filter(([s]) => s > 0).sort((a, b) => b[0] - a[0]);
      let r = con(ts.length), parcial = false;
      for (let m = ts.length - 1; !r.length && m >= Math.max(1, Math.ceil(ts.length / 2)); m--) { r = con(m); parcial = true; }
      return { items: r.map(([s, it]) => Object.assign(it, { nota: s })), corregido, parcial: parcial && r.length > 0 };
    };
  }
  const API = { normal, terminos, contiene, distancia, crearIndice };
  if (typeof module !== "undefined") module.exports = API; else raiz_.BUSCAR = API;
})(typeof window !== "undefined" ? window : globalThis);
