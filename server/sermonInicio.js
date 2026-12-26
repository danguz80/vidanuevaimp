// Detección automática del inicio del sermón a partir de los subtítulos (WebVTT) del culto.
//
// Idea: el sermón es el tramo más largo de habla continua (sin [Música]) y suele empezar
// con frases como "abramos nuestras Biblias", "el libro de…", "capítulo 3 versículo 16".
// Se buscan esas frases, se mide cuánto se habla en los minutos siguientes y se elige el
// mejor candidato; si hay historial de inicios corregidos a mano, se usa para desempatar.

const BIN = 10;           // segundos por bloque de análisis
const VENTANA_HABLA = 15 * 60; // minutos de habla que se miran después de cada candidato
const PALABRAS_POR_MINUTO_SERMON = 110;

const normalizar = (s) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();

const aSegundos = (t) => {
  const p = t.trim().split(":").map(Number);
  if (p.some(Number.isNaN)) return NaN;
  return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1];
};

// WebVTT → [{ t, fin, texto }]. Quita etiquetas y la línea repetida de los subtítulos "en rodillo".
export function parseVtt(vtt) {
  const cues = [];
  let recientes = [];
  for (const bloque of String(vtt).replace(/\r/g, "").split(/\n\n+/)) {
    const lineas = bloque.split("\n");
    const idx = lineas.findIndex((l) => l.includes("-->"));
    if (idx === -1) continue;
    const [ini, fin] = lineas[idx].split("-->").map((x) => x.trim().split(/\s+/)[0]);
    const t = aSegundos(ini), tf = aSegundos(fin);
    if (Number.isNaN(t)) continue;
    const textos = lineas.slice(idx + 1)
      .map((l) => l.replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").trim())
      .filter(Boolean);
    // En los subtítulos "en rodillo" cada bloque repite la línea anterior, y YouTube además
    // repite cada línea terminada en un subtítulo de 10 ms: solo cuentan las líneas nuevas
    const nuevas = textos.filter((l) => !recientes.includes(l));
    for (const l of nuevas) recientes = [...recientes, l].slice(-3);
    if (nuevas.length) cues.push({ t, fin: Number.isNaN(tf) ? t : tf, texto: nuevas.join(" ") });
  }
  return cues;
}

const LIBROS = "genesis|exodo|levitico|numeros|deuteronomio|josue|jueces|rut|samuel|reyes|cronicas|esdras|nehemias|ester|job|salmos?|proverbios|eclesiastes|cantares|isaias|jeremias|lamentaciones|ezequiel|daniel|oseas|joel|amos|abdias|jonas|miqueas|nahum|habacuc|sofonias|hageo|zacarias|malaquias|mateo|marcos|lucas|juan|hechos|romanos|corintios|galatas|efesios|filipenses|colosenses|tesalonicenses|timoteo|tito|filemon|hebreos|santiago|pedro|judas|apocalipsis";

const MARCADORES = [
  { re: /\b(abr(amos|an|ir|imos)|busqu(emos|en|emos)|tomemos|vamos a (abrir|leer|buscar))\b.{0,30}\b(biblias?|escrituras|palabra)\b/, puntos: 4, nombre: "invitación a abrir la Biblia" },
  { re: /\b(lectura (de la palabra|biblica|de hoy)|leamos (la palabra|juntos|en))\b/, puntos: 3, nombre: "lectura bíblica" },
  { re: /\b(el tema (de hoy|que|del)|titulo (del mensaje|de la predicacion)|(el|nuestro) mensaje de (hoy|esta)|la predicacion de hoy|vamos a predicar)\b/, puntos: 4, nombre: "anuncio del mensaje" },
  { re: /\bcapitulo \w+.{0,25}\bversiculos?\b/, puntos: 3, nombre: "cita bíblica" },
  { re: new RegExp(`\\b(libro de |evangelio (segun|de) |primera de |segunda de )?(${LIBROS}) (capitulo|\\d+)`), puntos: 2, nombre: "cita bíblica" },
  { re: /\b(dice la palabra|la palabra (de dios|del senor) dice|asi dice el senor)\b/, puntos: 2, nombre: "lectura bíblica" },
];

const esMusica = (texto) => /\[(musica|music|aplausos|applause)\]|♪/.test(texto);

/**
 * @param {Array<{t:number,fin:number,texto:string}>} cues
 * @param {{ esperado?: number|null }} opciones  esperado: inicio típico (segundos) según el historial
 * @returns {{ segundos:number, confianza:"alta"|"media"|"baja", motivo:string } | null}
 */
export function detectarInicio(cues, { esperado = null } = {}) {
  if (!cues.length) return null;
  const duracion = Math.max(...cues.map((c) => c.fin || c.t));
  const nBins = Math.ceil(duracion / BIN) + 1;
  const palabras = new Array(nBins).fill(0);
  const musica = new Array(nBins).fill(false);
  const lineas = Array.from({ length: nBins }, () => []);

  for (const c of cues) {
    const b = Math.floor(c.t / BIN);
    const norm = normalizar(c.texto);
    if (esMusica(norm)) musica[b] = true;
    const limpio = norm.replace(/\[[^\]]*\]/g, " ").replace(/[^a-z0-9ñ ]/g, " ");
    const ws = limpio.split(" ").filter((w) => w.length > 0);
    palabras[b] += ws.length;
    if (ws.length >= 3) lineas[b].push(ws.join(" "));
  }

  // Un coro (línea de 4+ palabras que se repite en los 3 minutos de alrededor) cuenta como música,
  // porque los subtítulos automáticos a veces transcriben la letra sin marcar [Música]
  const vistas = new Map(); // línea → bloques (distintos) donde aparece
  lineas.forEach((ls, i) => ls.forEach((l) => {
    if (l.split(" ").length < 4) return;
    if (!vistas.has(l)) vistas.set(l, new Set());
    vistas.get(l).add(i);
  }));
  for (const set of vistas.values()) {
    const bloques = [...set];
    if (bloques.length < 2) continue;
    for (const a of bloques) {
      // repetida al menos 20 s después o antes (no una misma frase partida en dos bloques seguidos)
      if (bloques.some((x) => Math.abs(x - a) >= 2 && Math.abs(x - a) <= 18)) musica[a] = true;
    }
  }

  // ¿Qué tan "sermón" es el tramo de `largo` bloques que empieza en b? (0 a 1)
  const binsVentana = Math.round(VENTANA_HABLA / BIN);
  const habla = (b, largo = binsVentana) => {
    let w = 0, m = 0, n = 0;
    for (let i = Math.max(0, b); i < Math.min(nBins, b + largo); i++, n++) { w += palabras[i]; if (musica[i]) m++; }
    if (!n) return 0;
    const ppm = w / ((n * BIN) / 60);
    return Math.min(1, ppm / PALABRAS_POR_MINUTO_SERMON) * (1 - m / n);
  };

  // Marcadores: se analiza el texto de cada subtítulo junto al siguiente (las frases se cortan)
  const candidatos = new Map(); // bin → { puntos, frase, nombre }
  for (let i = 0; i < cues.length; i++) {
    const propio = normalizar(cues[i].texto);
    const texto = normalizar(cues[i].texto + " " + (cues[i + 1]?.texto || ""));
    for (const mk of MARCADORES) {
      const m = texto.match(mk.re);
      // La frase cuenta para el subtítulo donde empieza (el siguiente la contará como propia)
      if (!m || m.index >= propio.length) continue;
      const b = Math.floor(cues[i].t / BIN);
      const prev = candidatos.get(b) || { puntos: 0, frase: null, nombre: null, mejor: 0 };
      if (prev.nombres?.has(mk.nombre)) continue; // misma clase de frase repetida en el bloque
      (prev.nombres ||= new Set()).add(mk.nombre);
      prev.puntos += mk.puntos;
      if (mk.puntos > prev.mejor) { prev.mejor = mk.puntos; prev.frase = cues[i].texto; prev.nombre = mk.nombre; }
      candidatos.set(b, prev);
    }
  }

  // Inicio de tramos largos de habla (por si no hay frases reconocibles)
  for (let b = 6; b < nBins; b++) {
    if (musica[b] || palabras[b] === 0 || candidatos.has(b)) continue;
    if (habla(b, 6) >= 0.6 && habla(b - 6, 6) < 0.3 && habla(b) >= 0.5) {
      candidatos.set(b, { puntos: 0, frase: null, nombre: "inicio de un tramo largo de habla", mejor: 0 });
    }
  }
  if (!candidatos.size) return null;

  // Puntaje: lo principal es que después venga una predicación larga (≥15 min de habla);
  // las frases típicas y el inicio habitual (historial) ayudan a elegir entre candidatos.
  const lista = [...candidatos.entries()].sort((a, b) => a[0] - b[0]);
  const conHabla = lista.filter(([b]) => habla(b) >= 0.5);
  const elegibles = conHabla.length ? conHabla : lista;
  let mejor = null;
  for (const [b, c] of elegibles) {
    let puntosZona = 0;
    for (const [b2, c2] of lista) if (b2 >= b && b2 - b <= 12) puntosZona += c2.puntos;
    const h = habla(b);
    let score = Math.min(puntosZona, 6) + 10 * h;
    if (esperado != null) score -= Math.min(4, Math.abs(b * BIN - esperado) / 600);
    if (!mejor || score > mejor.score || (score === mejor.score && b < mejor.b)) mejor = { b, c, h, puntosZona, score };
  }
  if (mejor.h < 0.25) return null; // nada se parece a una predicación

  // ¿El bloque i parece canto? (música o coro, o se dicen pocas palabras, como en la letra de una canción)
  const pareceCanto = (i) => {
    if (i < 0 || i >= nBins) return false;
    if (musica[i]) return true;
    return palabras[i] > 0 && palabras[i] < 6 && palabras[i - 1] < 6;
  };


  // Si el candidato cae todavía en el final de la alabanza, avanzar hasta que hable el predicador
  let b = mejor.b;
  while (b < mejor.b + 12 && (pareceCanto(b) || palabras[b] === 0)) b++;
  if (b >= mejor.b + 12) b = mejor.b;

  // Retroceder hasta el comienzo de su intervención (máx. 2 min): se corta en la música,
  // en el canto o en un silencio de 20 s
  let silencio = 0;
  for (let i = b - 1; i >= Math.max(0, b - 12); i--) {
    if (pareceCanto(i)) break;
    if (palabras[i] === 0) { if (++silencio >= 2) break; continue; }
    silencio = 0;
    b = i;
  }

  // Segundo exacto: el primer subtítulo hablado de ese bloque (1 s antes para no cortar la primera palabra)
  const primero = cues.find((c) => c.t >= b * BIN && c.t < (b + 1) * BIN && !esMusica(normalizar(c.texto)));
  const segundos = Math.max(0, Math.floor((primero ? primero.t : b * BIN) - 1));
  const confianza = mejor.puntosZona >= 4 && mejor.h >= 0.6 ? "alta" : mejor.puntosZona >= 2 || mejor.h >= 0.6 ? "media" : "baja";
  // La frase más característica en los 2 minutos siguientes explica la elección
  let pista = null;
  for (const [b2, c2] of lista) {
    if (b2 >= mejor.b && b2 - mejor.b <= 12 && c2.frase && (!pista || c2.mejor > pista.mejor)) pista = c2;
  }
  const motivo = pista
    ? `${pista.nombre}: «${pista.frase.slice(0, 90)}»`
    : "comienzo del tramo más largo de predicación";
  const comienzo = primero ? ` · comienza con «${primero.texto.slice(0, 70)}»` : "";
  return { segundos, confianza, motivo: motivo + comienzo };
}

export const mediana = (nums) => {
  const v = nums.filter((n) => Number.isFinite(n) && n > 0).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : Math.round((v[m - 1] + v[m]) / 2);
};
