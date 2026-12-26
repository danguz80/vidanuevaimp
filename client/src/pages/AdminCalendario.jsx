import React, { useState, useEffect, useRef } from "react";
import { useAuth } from "../context/AuthContext";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import CumpleaniosModal from "../components/CumpleaniosModal";
import { ChevronLeft, ChevronRight, Plus, FileDown, Trash2, DoorOpen, X } from "lucide-react";

const API = import.meta.env.VITE_BACKEND_URL;

// ---------------------------------------------------------------------------
// Helpers de fecha sin conversión de zona horaria
// La BD devuelve fechas con sufijo UTC (Z), pero los eventos se almacenan con
// la hora local ingresada. Estos helpers evitan que el navegador convierta.
// ---------------------------------------------------------------------------

// Parsea un string de fecha de la API como hora local (sin conversión tz)
function parseLocalDate(str) {
  if (!str) return null;
  return new Date(str.slice(0, 16)); // "2026-03-19T11:30" → hora local
}

// Devuelve "YYYY-MM-DD" usando la hora local del Date (no UTC)
function toLocalDateStr(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// Devuelve "YYYY-MM-DDTHH:mm" usando la hora local (no UTC)
function toLocalISOString(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  const h = String(date.getHours()).padStart(2, "0");
  const min = String(date.getMinutes()).padStart(2, "0");
  return `${y}-${m}-${d}T${h}:${min}`;
}

const DIAS_SEMANA = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

// Renderiza texto convirtiendo URLs en hipervínculos clicables
function renderTexto(texto) {
  if (!texto) return null;
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const partes = texto.split(urlRegex);
  return partes.map((parte, i) =>
    urlRegex.test(parte)
      ? <a key={i} href={parte} target="_blank" rel="noopener noreferrer" className="text-blue-600 underline hover:text-blue-800 break-all">{parte}</a>
      : parte
  );
}

const COLORES_EVENTO = [
  { label: "Azul",   value: "#3B82F6" },
  { label: "Verde",  value: "#10B981" },
  { label: "Morado", value: "#8B5CF6" },
  { label: "Rojo",   value: "#EF4444" },
  { label: "Naranja",value: "#F97316" },
  { label: "Amarillo",value: "#EAB308" },
  { label: "Rosa",   value: "#EC4899" },
  { label: "Gris",   value: "#6B7280" },
];

const FORM_INICIAL = {
  titulo: "",
  descripcion: "",
  imagen_url: "",
  fecha_inicio: "",
  fecha_fin: "",
  lugar: "",
  tipo: "especial",
  recurrencia: "ninguna",
  dia_semana: "",
  encargado_id: "",
  coordinador_id: "",
  predicador_id: "",
  notas: "",
  color: "#3B82F6",
  zoom_link: "",
};

function Avatar({ nombre, apellido, foto_url, label }) {
  const initials = `${nombre?.[0] || ""}${apellido?.[0] || ""}`.toUpperCase();
  return (
    <div className="flex items-center gap-2">
      {foto_url ? (
        <img src={foto_url} className="w-7 h-7 rounded-full object-cover border border-gray-200 flex-shrink-0" alt="" />
      ) : (
        <div className="w-7 h-7 rounded-full bg-indigo-100 flex items-center justify-center text-xs font-bold text-indigo-600 flex-shrink-0">{initials}</div>
      )}
      <span>{label && <span className="font-medium">{label}: </span>}{nombre} {apellido}</span>
    </div>
  );
}

function diasEnMes(anio, mes) {
  return new Date(anio, mes + 1, 0).getDate();
}

// Devuelve el offset lunes=0 … domingo=6
function primerDiaMes(anio, mes) {
  const dia = new Date(anio, mes, 1).getDay(); // 0=dom,1=lun…6=sab
  return dia === 0 ? 6 : dia - 1;
}

// Aplica el override de ocurrencia (si existe para esa fecha) sobre un evento base
function mergeOc(ev, fecha) {
  if (!ev.ocurrencias || !Array.isArray(ev.ocurrencias)) return ev;
  const fs = fecha.toLocaleDateString("sv"); // "2026-03-19" usando hora local
  const oc = ev.ocurrencias.find(o => o.fecha && String(o.fecha).slice(0, 10) === fs);
  if (!oc) return ev;
  if (oc.excluida) return { ...ev, _excluida: true }; // fecha quitada de la serie
  // Para las fotos: si la ocurrencia asigna un id, se usa la foto de esa persona
  // (aunque sea null porque no tiene foto). Solo se hereda la foto base si no se asignó nadie.
  const tieneEncargadoOc = oc.encargado_id   !== undefined && oc.encargado_id   !== null;
  const tieneCoordOc     = oc.coordinador_id !== undefined && oc.coordinador_id !== null;
  const tienePredOc      = oc.predicador_id  !== undefined && oc.predicador_id  !== null;
  return {
    ...ev,
    encargado_id:         oc.encargado_id        !== undefined ? oc.encargado_id        : ev.encargado_id,
    encargado_nombre:     oc.encargado_nombre    != null      ? oc.encargado_nombre    : ev.encargado_nombre,
    encargado_apellido:   oc.encargado_apellido  != null      ? oc.encargado_apellido  : ev.encargado_apellido,
    encargado_foto:       tieneEncargadoOc ? oc.encargado_foto   : ev.encargado_foto,
    coordinador_id:       oc.coordinador_id      !== undefined ? oc.coordinador_id      : ev.coordinador_id,
    coordinador_nombre:   oc.coordinador_id      !== undefined ? (tieneCoordOc ? oc.coordinador_nombre   : null) : ev.coordinador_nombre,
    coordinador_apellido: oc.coordinador_id      !== undefined ? (tieneCoordOc ? oc.coordinador_apellido : null) : ev.coordinador_apellido,
    coordinador_foto:     oc.coordinador_id      !== undefined ? (tieneCoordOc ? oc.coordinador_foto     : null) : ev.coordinador_foto,
    predicador_id:        oc.predicador_id       !== undefined ? oc.predicador_id       : ev.predicador_id,
    predicador_nombre:    oc.predicador_id       !== undefined ? (tienePredOc  ? oc.predicador_nombre    : null) : ev.predicador_nombre,
    predicador_apellido:  oc.predicador_id       !== undefined ? (tienePredOc  ? oc.predicador_apellido  : null) : ev.predicador_apellido,
    predicador_foto:      oc.predicador_id       !== undefined ? (tienePredOc  ? oc.predicador_foto      : null) : ev.predicador_foto,
    notas:                oc.notas               != null      ? oc.notas                : ev.notas,
  };
}

// Expande un evento recurrente dentro de un mes dado
function expandirEventos(eventos, anio, mes) {
  const resultado = [];
  const primerDia = new Date(anio, mes, 1);
  const ultimoDia = new Date(anio, mes + 1, 0);

  for (const ev of eventos) {
    const inicio = parseLocalDate(ev.fecha_inicio);

    if (ev.tipo === "recurrente" && ev.recurrencia !== "ninguna") {
      switch (ev.recurrencia) {
        case "semanal": {
          const diaSemana = ev.dia_semana ?? inicio.getDay();
          // Encontrar el primer día del mes que coincida con el día de semana
          let d = new Date(anio, mes, 1);
          while (d.getDay() !== diaSemana) d.setDate(d.getDate() + 1);
          while (d <= ultimoDia) {
            resultado.push({ ...mergeOc(ev, d), _fecha: new Date(d), _key: `${ev.id}-${d.getDate()}` });
            d.setDate(d.getDate() + 7);
          }
          break;
        }
        case "quincenal": {
          const diaSemana = ev.dia_semana ?? inicio.getDay();
          let d = new Date(anio, mes, 1);
          while (d.getDay() !== diaSemana) d.setDate(d.getDate() + 1);
          let count = 0;
          while (d <= ultimoDia) {
            if (count % 2 === 0) {
              resultado.push({ ...mergeOc(ev, d), _fecha: new Date(d), _key: `${ev.id}-${d.getDate()}` });
            }
            d.setDate(d.getDate() + 7);
            count++;
          }
          break;
        }
        case "mensual": {
          const dia = inicio.getDate();
          const fecha = new Date(anio, mes, dia);
          if (fecha >= primerDia && fecha <= ultimoDia) {
            resultado.push({ ...mergeOc(ev, fecha), _fecha: fecha, _key: `${ev.id}-m` });
          }
          break;
        }
        case "anual": {
          if (inicio.getMonth() === mes) {
            const fecha = new Date(anio, mes, inicio.getDate());
            resultado.push({ ...mergeOc(ev, fecha), _fecha: fecha, _key: `${ev.id}-a` });
          }
          break;
        }
        default: break;
      }
    } else {
      // Evento especial (una sola vez)
      if (inicio.getFullYear() === anio && inicio.getMonth() === mes) {
        resultado.push({ ...mergeOc(ev, inicio), _fecha: inicio, _key: `${ev.id}` });
      }
    }
  }
  return resultado.filter(e => !e._excluida);
}

// Fondo y lema del PDF del calendario según el mes.
// Semana Santa cae en marzo o abril según el año; el otro de esos meses lleva otoño.
const ANIO_FUNDACION_TEMPLO = 1979; // 48 años en 2027
function domingoDePascua(anio) {
  const a = anio % 19, b = Math.floor(anio / 100), c = anio % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31) - 1;
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(anio, mes, dia);
}
function temaDelMes(mes, anio) {
  const mesPascua = domingoDePascua(anio).getMonth(); // 2 = marzo, 3 = abril
  switch (mes) {
    case 0:  return { archivo: "enero-verano.jpg" };
    case 1:  return { archivo: "febrero-aniversario-templo.jpg",
                      lema: `Aniversario Templo Vida Nueva · ${anio - ANIO_FUNDACION_TEMPLO} años` };
    case 2:
    case 3:  return mes === mesPascua
               ? { archivo: "semana-santa.jpg", lema: "Semana Santa" }
               : { archivo: "otono.jpg" };
    case 4:  return { archivo: "mayo-mar.jpg", lema: "Mes del Mar" };
    case 5:  return { archivo: "junio-invierno.jpg" };
    case 6:  return { archivo: "julio-lluvia.jpg" };
    case 7:  return { archivo: "agosto-aniversario-mision.jpg", lema: "Aniversario de la Mision" };
    case 8:  return { archivo: "septiembre-fiestas-patrias.jpg", lema: "Fiestas Patrias" };
    case 9:  return { archivo: "octubre-reforma.jpg", lema: "Dia de las Iglesias Evangelicas y Protestantes" };
    case 10: return { archivo: "noviembre-primavera.jpg" };
    case 11: return { archivo: "diciembre-navidad.jpg", lema: "Feliz Navidad" };
    default: return {};
  }
}

// Normaliza URLs relativas añadiendo / al inicio si es necesario
const normUrl = (url) => {
  if (!url) return null;
  if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("/")) return url;
  return "/" + url;
};

export default function AdminCalendario() {
  const { getToken } = useAuth();
  const calendarRef = useRef(null);
  const [eventos, setEventos] = useState([]);
  const [miembros, setMiembros] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hoy] = useState(new Date());
  const [mesActual, setMesActual] = useState(new Date().getMonth());
  const [anioActual, setAnioActual] = useState(new Date().getFullYear());
  const [modalAbierto, setModalAbierto] = useState(false);
  const [editando, setEditando] = useState(null);
  // "YYYY-MM-DD" de la fecha de la serie desde la que se abrió la edición (solo eventos recurrentes)
  const [editandoFechaSerie, setEditandoFechaSerie] = useState(null);
  const [form, setForm] = useState(FORM_INICIAL);
  const [guardando, setGuardando] = useState(false);
  const [diaSeleccionado, setDiaSeleccionado] = useState(null);
  const [vistaEvento, setVistaEvento] = useState(null);
  const [modalCumple, setModalCumple] = useState(null); // { miembro, edad }
  const [saludoDeNombre, setSaludoDeNombre] = useState("Iglesia Vida Nueva IMP");
  const [ocForm, setOcForm] = useState({ encargado_id: "", coordinador_id: "", predicador_id: "", notas: "" });
  const [guardandoOc, setGuardandoOc] = useState(false);

  // Portero del mes
  const [portero, setPortero] = useState(null); // { miembro_id, nombre, apellido, foto_url }
  const [guardandoPortero, setGuardandoPortero] = useState(false);
  const [porteroSeleccionado, setPorteroSeleccionado] = useState("");

  // PDF
  const [generandoPDF, setGenerandoPDF] = useState(false);

  // Hero
  const [heroEventoIds, setHeroEventoIds] = useState(new Set());
  const [togglingHero, setTogglingHero] = useState(null); // id del evento en proceso

  // Disponibilidad bloqueada
  const [bloqueadosPorFecha, setBloqueadosPorFecha] = useState(new Set()); // IDs de miembros no disponibles

  const headers = () => ({ Authorization: `Bearer ${getToken()}` });

  const cargar = async () => {
    try {
      const [resEv, resMem, resHero] = await Promise.all([
        fetch(`${API}/api/eventos`, { headers: headers() }),
        fetch(`${API}/api/miembros`, { headers: headers() }),
        fetch(`${API}/api/hero/eventos-ids`, { headers: headers() }),
      ]);
      const ev = await resEv.json();
      const mem = await resMem.json();
      const heroIds = await resHero.json();
      setEventos(Array.isArray(ev) ? ev : []);
      setMiembros(Array.isArray(mem) ? mem : []);
      setHeroEventoIds(new Set(Array.isArray(heroIds) ? heroIds : []));
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  // Cargar portero cada vez que cambia el mes/año
  const cargarPortero = async (anio, mes) => {
    try {
      const res = await fetch(`${API}/api/portero-mes/${anio}/${mes + 1}`, { headers: headers() });
      const data = await res.json();
      setPortero(data);
      setPorteroSeleccionado(data?.miembro_id ? String(data.miembro_id) : "");
    } catch {
      setPortero(null);
      setPorteroSeleccionado("");
    }
  };

  useEffect(() => { cargar(); }, []);
  useEffect(() => { cargarPortero(anioActual, mesActual); }, [anioActual, mesActual]);

  const agregarAlHero = async (ev) => {
    setTogglingHero(ev.id);
    try {
      const res = await fetch(`${API}/api/hero/from-evento/${ev.id}`, {
        method: "POST", headers: headers(),
      });
      if (!res.ok) {
        const data = await res.json();
        alert(data.error || "Error al agregar al Hero");
        return;
      }
      setHeroEventoIds(prev => new Set([...prev, ev.id]));
    } catch {
      alert("Error de conexión");
    } finally {
      setTogglingHero(null);
    }
  };

  const quitarDelHero = async (ev) => {
    setTogglingHero(ev.id);
    try {
      const res = await fetch(`${API}/api/hero/from-evento/${ev.id}`, {
        method: "DELETE", headers: headers(),
      });
      if (!res.ok) { alert("Error al quitar del Hero"); return; }
      setHeroEventoIds(prev => { const s = new Set(prev); s.delete(ev.id); return s; });
    } catch {
      alert("Error de conexión");
    } finally {
      setTogglingHero(null);
    }
  };

  const cargarBloqueados = async (fecha) => {
    if (!fecha) { setBloqueadosPorFecha(new Set()); return; }
    try {
      const fechaSolo = fecha.slice(0, 10);
      const res = await fetch(
        `${API}/api/miembros/disponibilidad-bloqueada?fecha=${fechaSolo}`,
        { headers: headers() }
      );
      const ids = await res.json();
      setBloqueadosPorFecha(new Set(Array.isArray(ids) ? ids : []));
    } catch {
      setBloqueadosPorFecha(new Set());
    }
  };

  const cerrarModalCumple = () => {
    setModalCumple(null);
  };

  // Días transcurridos desde el cumpleaños de un miembro (0 = hoy, 1-7 = ventana)
  const diasDesdeCumple = (m) => {
    if (!m?.fecha_nacimiento) return 999;
    const hoy = new Date();
    const f = new Date(m.fecha_nacimiento);
    const cumple = new Date(Date.UTC(hoy.getUTCFullYear(), f.getUTCMonth(), f.getUTCDate()));
    const hoyUTC = new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth(), hoy.getUTCDate()));
    let diff = Math.floor((hoyUTC - cumple) / 86400000);
    if (diff < 0) {
      // cumpleaños es el año anterior
      const cumplePrev = new Date(Date.UTC(hoy.getUTCFullYear() - 1, f.getUTCMonth(), f.getUTCDate()));
      diff = Math.floor((hoyUTC - cumplePrev) / 86400000);
    }
    return diff;
  };

  const guardarPortero = async (miembro_id) => {
    setGuardandoPortero(true);
    try {
      const res = await fetch(`${API}/api/portero-mes/${anioActual}/${mesActual + 1}`, {
        method: "PUT",
        headers: { ...headers(), "Content-Type": "application/json" },
        body: JSON.stringify({ miembro_id: miembro_id || null }),
      });
      const data = await res.json();
      setPortero(data);
    } catch {
      alert("Error al guardar portero del mes");
    } finally {
      setGuardandoPortero(false);
    }
  };

  const mesAnterior = () => {
    if (mesActual === 0) { setMesActual(11); setAnioActual(a => a - 1); }
    else setMesActual(m => m - 1);
  };
  const mesSiguiente = () => {
    if (mesActual === 11) { setMesActual(0); setAnioActual(a => a + 1); }
    else setMesActual(m => m + 1);
  };

  // --- Generación de PDF ---
  const generarPDF = async () => {
    setGenerandoPDF(true);
    try {
      // ── 12 colores de cabecera, uno por mes ──────────────────────────────────
      const COLORES_MES = [
        [13,  71, 161],  // Enero     — azul profundo
        [106,  27, 154], // Febrero   — violeta
        [0,   105,  62], // Marzo     — verde selva
        [183,  28,  28], // Abril     — rojo (Semana Santa)
        [230,  81,   0], // Mayo      — naranja
        [0,   131, 143], // Junio     — cian oscuro
        [74,   20, 140], // Julio     — morado
        [0,    77,  64], // Agosto    — verde azulado
        [27,   94,  32], // Septiembre— verde patria
        [121,  85,  72], // Octubre   — marrón cálido
        [21,  101, 192], // Noviembre — azul marino
        [183,  28,  28], // Diciembre — rojo Navidad
      ];
      const [cR, cG, cB] = COLORES_MES[mesActual];

      // ── Feriados de Chile (cálculo dinámico vía algoritmo de Gauss) ──────────
      const calcularFeriados = (anio) => {
        const a = anio % 19, b = Math.floor(anio / 100), c = anio % 100;
        const d = Math.floor(b / 4), e = b % 4;
        const f = Math.floor((b + 8) / 25), gg = Math.floor((b - f + 1) / 3);
        const hh = (19 * a + b - d - gg + 15) % 30;
        const ii = Math.floor(c / 4), k = c % 4;
        const l  = (32 + 2 * e + 2 * ii - hh - k) % 7;
        const mm = Math.floor((a + 11 * hh + 22 * l) / 451);
        const mesP = Math.floor((hh + l - 7 * mm + 114) / 31);
        const diaP = ((hh + l - 7 * mm + 114) % 31) + 1;
        const pascua = new Date(anio, mesP - 1, diaP);
        const add = (base, n) => { const dt = new Date(base); dt.setDate(dt.getDate() + n); return dt; };
        const k2d = (m, dy) => `${m}-${dy}`;
        const kD  = (dt)    => k2d(dt.getMonth() + 1, dt.getDate());
        return {
          [k2d(1,  1)]:  "Anio Nuevo",
          [kD(add(pascua, -2))]: "Viernes Santo",
          [kD(add(pascua, -1))]: "Sabado Santo",
          [kD(pascua)]:          "Domingo Resurreccion",
          [k2d(5,  1)]:  "Dia del Trabajo",
          [k2d(5, 21)]:  "Glorias Navales",
          [k2d(6, 29)]:  "San Pedro y Pablo",
          [k2d(7, 16)]:  "Virgen del Carmen",
          [k2d(8, 15)]:  "Asuncion",
          [k2d(9, 18)]:  "Independencia",
          [k2d(9, 19)]:  "Glo. del Ejercito",
          [k2d(10, 12)]: "Enc. Dos Mundos",
          [k2d(10, 31)]: "Igl. Evangelicas",
          [k2d(11,  1)]: "Todos los Santos",
          [k2d(12,  8)]: "Inmaculada",
          [k2d(12, 25)]: "Navidad",
        };
      };
      const feriados = calcularFeriados(anioActual);

      // ── Página 900×720mm landscape ───────────────────────────────────────────
      // El alto de la página se calcula más abajo según el contenido; este doc sirve para medir textos.
      let doc = new jsPDF({ orientation: "landscape", unit: "mm", format: [900, 720], compress: true });
      const W = 900;
      let H = 720;
      const margen    = 6;
      const anchoUtil = W - margen * 2;

      // ── Expandir y agrupar eventos por día ───────────────────────────────────
      const eventosExpandidosPDF = expandirEventos(eventos, anioActual, mesActual);
      const eventosPorDiaPDF = {};
      for (const ev of eventosExpandidosPDF) {
        const dy = ev._fecha.getDate();
        if (!eventosPorDiaPDF[dy]) eventosPorDiaPDF[dy] = [];
        eventosPorDiaPDF[dy].push(ev);
      }
      for (const dy in eventosPorDiaPDF) {
        eventosPorDiaPDF[dy].sort((a, b) => {
          const tA = a.fecha_inicio ? a.fecha_inicio.slice(11, 16) : "00:00";
          const tB = b.fecha_inicio ? b.fecha_inicio.slice(11, 16) : "00:00";
          return tA.localeCompare(tB);
        });
      }

      // ── Anchos de columna variables ───────────────────────────────────────────
      // Lun(0) Mie(2) Sab(5) se angostan si NO tienen ningún evento este mes
      const totalDias = diasEnMes(anioActual, mesActual);
      const pDia      = primerDiaMes(anioActual, mesActual);
      const COLS_EST  = new Set([0, 2, 5]);
      const colConEv  = Array(7).fill(false);
      for (let dia = 1; dia <= totalDias; dia++) {
        if (eventosPorDiaPDF[dia]?.length > 0)
          colConEv[(pDia + dia - 1) % 7] = true;
      }
      // columna estrecha = es "normalmente vacía" y no tiene eventos este mes
      const colEst    = Array.from({ length: 7 }, (_, i) => COLS_EST.has(i) && !colConEv[i]);
      const normalW   = anchoUtil / 7;
      const estrechoW = normalW * 0.45;
      const numEst    = colEst.filter(Boolean).length;
      const numNorm   = 7 - numEst;
      const ahorrado  = numEst * (normalW - estrechoW);
      const anchoNorm = numNorm > 0 ? normalW + ahorrado / numNorm : normalW;
      const colWidths = colEst.map(e => e ? estrechoW : anchoNorm);
      const colX      = colWidths.reduce((acc, w, i) => {
        acc.push(i === 0 ? margen : acc[i - 1] + colWidths[i - 1]);
        return acc;
      }, []);

      // ── Mapa id → prefijo de título (P. / O.) ─────────────────────────────────
      const tituloPor = {};
      for (const m of miembros) {
        const rolesLow = (m.roles || []).map(r => r.toLowerCase());
        if (rolesLow.includes('pastor'))      tituloPor[m.id] = 'P.';
        else if (rolesLow.includes('obispo')) tituloPor[m.id] = 'O.';
      }

      // ── Pre-cargar todas las fotos ────────────────────────────────────────────
      const fotosCache = {};
      const fotosCirculoCache = {};
      const fotoUrls   = new Set();
      if (portero?.foto_url) fotoUrls.add(portero.foto_url);
      for (const evs of Object.values(eventosPorDiaPDF)) {
        for (const ev of evs) {
          if (ev.encargado_foto)   fotoUrls.add(ev.encargado_foto);
          if (ev.coordinador_foto) fotoUrls.add(ev.coordinador_foto);
          if (ev.predicador_foto)  fotoUrls.add(ev.predicador_foto);
        }
      }
      await Promise.all([...fotoUrls].map(async (url) => {
        const data = await cargarImagenBase64(url);
        if (!data) return;
        fotosCache[url] = data;
        const circle = await recortarCirculo(data);
        if (circle) fotosCirculoCache[url] = circle;
      }));

      // ── Constantes de layout (jsPDF, helvetica sin emojis) ────────────────────
      const PAD    = 2.5;     // padding horizontal
      const NR     = 13;      // radio círculo número de día
      const GAP    = 3;       // separación entre eventos
      const OY_INI = NR * 2 + 5;   // offset inicial desde top de celda (deja espacio al número del día)
      // Todo el calendario usa la MISMA letra grande (legible en celular y para la 3ra edad).
      // En vez de achicar la letra, cada fila crece hasta lo que necesite su día más lleno.
      const K = 1.8;
      const ESCALA_MIN_NOMBRE = 0.85; // los nombres largos se achican un poco antes de abreviarse
      const ALTO_FILA_MIN = 100;      // alto mínimo de una fila (mm)
      const fotoSz = 10.5 * K;  // foto de persona (mm)
      const H_BAR  = 14 * K;    // barra título evento
      const H_LUG  = 10 * K;    // fila lugar
      const H_PERS = 12 * K;    // fila persona
      const H_NLIN = 9 * K;     // línea de nota

      // Ajusta el tamaño de letra para que el texto quepa en UNA línea (sin desbordar a la fila
      // siguiente). Si aun al mínimo no cabe, lo recorta con "..".
      const limpiar = (t) => (t || "").replace(/\s+/g, " ").trim(); // quita espacios dobles
      const textoQueCabe = (texto, maxW, sizeMax, sizeMin) => {
        let size = sizeMax;
        doc.setFontSize(size);
        while (size > sizeMin && doc.getTextWidth(texto) > maxW) {
          size -= 0.5;
          doc.setFontSize(size);
        }
        if (doc.getTextWidth(texto) <= maxW) return texto;
        let t = texto;
        while (t.length > 1 && doc.getTextWidth(t + "..") > maxW) t = t.slice(0, -1);
        return t.trimEnd() + "..";
      };

      // Cumpleaños: siempre del mismo tamaño en todo el calendario (como los nombres de los eventos).
      // Si el nombre no cabe en una línea (columnas angostas), va en dos: nombre / apellido.
      const ALTO_CUMPLE = 28;
      const dibujarCumple = (m, cx, cy, cw) => {
        const maxW = cw - PAD * 2 - 1;
        doc.setFont("helvetica", "bold");
        doc.setTextColor(219, 39, 119);
        doc.text(textoQueCabe("Cumpleaños", maxW, 20, 12), cx + PAD, cy + 7);
        const nom = limpiar(m.nombre);
        const ape = limpiar(m.apellido).split(" ")[0];
        const unaLinea = limpiar(`${nom} ${ape}`);
        doc.setFontSize(24);
        if (doc.getTextWidth(unaLinea) <= maxW) {
          doc.text(unaLinea, cx + PAD, cy + 16.5);
        } else {
          doc.text(textoQueCabe(nom, maxW, 24, 14), cx + PAD, cy + 16.5);
          if (ape) doc.text(textoQueCabe(ape, maxW, 24, 14), cx + PAD, cy + 25.5);
        }
      };

      // ── Alto que necesita cada día ────────────────────────────────────────────
      const cumplesDe = (mes0, dia) => miembros.filter(m => {
        if (!m.fecha_nacimiento) return false;
        const f = new Date(m.fecha_nacimiento);
        return f.getUTCMonth() === mes0 && f.getUTCDate() === dia;
      });
      const esZoomEv = (e) => !!((e.zoom_link && e.zoom_link.trim()) ||
        (e.descripcion && (e.descripcion.includes("zoom.us") || e.descripcion.includes("zoom.com"))) ||
        (e.lugar && e.lugar.toLowerCase().includes("zoom")));
      const tieneEscuelaDominical = (evs) =>
        evs.length > 1 && evs.some(e => (e.titulo || "").toLowerCase().includes("escuela dominical"));
      // Un solo cumpleaños sin feriado va arriba, junto al número del día (espacio que queda libre)
      const cumpleVaArriba = (cumples, dia, col) =>
        cumples.length === 1 && !feriados[`${mesActual + 1}-${dia}`] && !colEst[col];
      const altoDia = (dia, col) => {
        const evs = eventosPorDiaPDF[dia] || [];
        const cw = colWidths[col];
        const cumples = cumplesDe(mesActual, dia);
        const enCuerpo = cumpleVaArriba(cumples, dia, col) ? 0 : cumples.length;
        let total = enCuerpo > 0 ? enCuerpo * ALTO_CUMPLE + 3 : 0;
        const conEscuela = tieneEscuelaDominical(evs);
        for (const e of evs) {
          const conLugar = !!(esZoomEv(e) || e.lugar) &&
            !(conEscuela && (e.titulo || "").toLowerCase().includes("culto dominical"));
          let notas = 0;
          if (e.notas) {
            doc.setFontSize(14 * K);
            notas = 4 + Math.min(doc.splitTextToSize(e.notas, cw - PAD * 2 - 4).length, 2) * H_NLIN;
          }
          total += H_BAR + 1 + (conLugar ? H_LUG : 0) +
            [e.encargado_nombre, e.coordinador_nombre, e.predicador_nombre].filter(Boolean).length * H_PERS +
            notas + GAP;
        }
        return OY_INI + total + 3;
      };

      // ── Dimensiones ───────────────────────────────────────────────────────────
      const altoCabecera   = 44;
      const altoDiasLabel  = 17;
      const altoFooter     = 12;
      const topGrilla      = altoCabecera + altoDiasLabel;
      const numFilas       = Math.ceil((pDia + totalDias) / 7);
      // Regla explícita: si el mes cae en 6 filas, eliminar la 6ta del PDF.
      const filasRender    = numFilas === 6 ? 5 : numFilas;
      const mesPrev0  = mesActual === 0 ? 11 : mesActual - 1;
      const anioPrev0 = mesActual === 0 ? anioActual - 1 : anioActual;
      const rowHeights = Array(filasRender).fill(ALTO_FILA_MIN);
      for (let c = 0; c < pDia; c++) {
        const n = cumplesDe(mesPrev0, diasEnMes(anioPrev0, mesPrev0) - (pDia - 1 - c)).length;
        rowHeights[0] = Math.max(rowHeights[0], OY_INI + n * ALTO_CUMPLE + 3);
      }
      for (let dia = 1; dia <= totalDias; dia++) {
        const fila = Math.floor((pDia + dia - 1) / 7);
        if (fila >= filasRender) break;
        rowHeights[fila] = Math.max(rowHeights[fila], altoDia(dia, (pDia + dia - 1) % 7));
      }
      const rowTops = [];
      let accTop = topGrilla;
      for (let r = 0; r < rowHeights.length; r++) {
        rowTops.push(accTop);
        accTop += rowHeights[r];
      }
      H = accTop + margen + altoFooter;
      doc = new jsPDF({ orientation: H > W ? "portrait" : "landscape", unit: "mm", format: [W, H], compress: true });

      // ── Fondo temático del mes (marca de agua) ────────────────────────────────
      const tema = temaDelMes(mesActual, anioActual);
      const fondoData = await cargarFondoMes(tema.archivo);
      // Opacidad del velo blanco sobre el fondo en la grilla: más alto = letra más destacada.
      const VELO_CELDA = 0.80;
      const conOpacidad = (op, fn) => {
        doc.setGState(new doc.GState({ opacity: op }));
        fn();
        doc.setGState(new doc.GState({ opacity: 1 }));
      };
      if (fondoData) {
        doc.addImage(fondoData, "JPEG", 0, 0, W, H, "fondo-mes", "FAST");
      }

      // ── CABECERA (color del mes) ───────────────────────────────────────────────
      doc.setFillColor(cR, cG, cB);
      doc.rect(0, 0, W, altoCabecera, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(44);
      doc.setFont("helvetica", "bold");
      doc.text(`CALENDARIO ${MESES[mesActual].toUpperCase()} ${anioActual}`, W / 2, 30, { align: "center" });

      if (portero?.nombre) {
        const fotoPortero = portero.foto_url ? (fotosCirculoCache[portero.foto_url] || null) : null;
        const fotoW = 36;
        if (fotoPortero) doc.addImage(fotoPortero, "PNG", W - margen - fotoW, 4, fotoW, fotoW, `foto-${portero.foto_url}`, "FAST");
        const xTxt = W - margen - (fotoPortero ? fotoW + 4 : 0);
        doc.setFontSize(15);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(200, 225, 255);
        doc.text("Portero/a del Mes:", xTxt, 16, { align: "right" });
        doc.setFontSize(24);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(255, 255, 255);
        doc.text(`${portero.nombre} ${portero.apellido}`, xTxt, 32, { align: "right" });
      }
      doc.setFontSize(13);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(200, 225, 255);
      doc.text(`Generado: ${new Date().toLocaleDateString("es-CL")}`, margen, 40);
      if (tema.lema) {
        doc.setFontSize(18);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(255, 255, 255);
        doc.text(tema.lema, W / 2, 41, { align: "center" });
      }

      // Líneas divisoras de días: oscuras y gruesas para que cada día quede bien enmarcado
      const lineaGrilla = () => { doc.setDrawColor(70, 85, 120); doc.setLineWidth(1); };

      // ── ENCABEZADO DÍAS ────────────────────────────────────────────────────────
      const DIAS_PDF   = ["Lunes", "Martes", "Miercoles", "Jueves", "Viernes", "Sabado", "Domingo"];
      const DIAS_CORTO = ["LUN",   "MAR",    "MIE",       "JUE",    "VIE",     "SAB",    "DOM"];
      DIAS_PDF.forEach((d, i) => {
        const esDom = i === 6;
        const cw    = colWidths[i];
        doc.setFillColor(esDom ? 241 : 229, esDom ? 235 : 237, esDom ? 251 : 255);
        doc.rect(colX[i], altoCabecera, cw, altoDiasLabel, "F");
        lineaGrilla();
        doc.rect(colX[i], altoCabecera, cw, altoDiasLabel);
        doc.setTextColor(50, 70, 120);
        doc.setFontSize(colEst[i] ? 16 : 22);
        doc.setFont("helvetica", "bold");
        doc.text(
          colEst[i] ? DIAS_CORTO[i] : d.toUpperCase(),
          colX[i] + cw / 2,
          altoCabecera + 12.5,
          { align: "center" }
        );
      });


      // ── GRILLA — celdas vacías pre-mes (con cumpleaños del mes anterior) ────────
      const mesPrev    = mesActual === 0 ? 11 : mesActual - 1;
      const anioPrev   = mesActual === 0 ? anioActual - 1 : anioActual;
      const diasPrevMes = diasEnMes(anioPrev, mesPrev);
      lineaGrilla();
      for (let c = 0; c < pDia; c++) {
        const diaPrev = diasPrevMes - (pDia - 1 - c);
        const xPrev   = colX[c];
        const cwPrev  = colWidths[c];
        doc.setFillColor(246, 247, 250);
        conOpacidad(fondoData ? VELO_CELDA + 0.08 : 1, () => doc.rect(xPrev, topGrilla, cwPrev, rowHeights[0], "F"));
        doc.rect(xPrev, topGrilla, cwPrev, rowHeights[0], "S");
        const cumplesPrev = miembros.filter(m => {
          if (!m.fecha_nacimiento) return false;
          const f = new Date(m.fecha_nacimiento);
          return f.getUTCMonth() === mesPrev && f.getUTCDate() === diaPrev;
        });
        let oyPrev = topGrilla + OY_INI;
        cumplesPrev.forEach(m => {
          if (oyPrev + ALTO_CUMPLE > topGrilla + rowHeights[0] - 2) return;
          dibujarCumple(m, xPrev, oyPrev, cwPrev);
          oyPrev += ALTO_CUMPLE;
        });
      }

      let col = pDia, fila = 0;

      for (let dia = 1; dia <= totalDias; dia++) {
        if (fila >= filasRender) break;

        const x      = colX[col];
        const cw     = colWidths[col];
        const y      = rowTops[fila];
        const altoCelda = rowHeights[fila];
        const esHoy    = dia === hoy.getDate() && mesActual === hoy.getMonth() && anioActual === hoy.getFullYear();
        const esDomCol = col === 6;

        if (esHoy)         doc.setFillColor(219, 234, 254);
        else if (esDomCol) doc.setFillColor(253, 250, 255);
        else               doc.setFillColor(255, 255, 255);
        conOpacidad(fondoData ? VELO_CELDA : 1, () => doc.rect(x, y, cw, altoCelda, "F"));
        lineaGrilla();
        doc.rect(x, y, cw, altoCelda, "S");

        // Número del día
        if (esHoy) {
          doc.setFillColor(cR, cG, cB);
          doc.circle(x + cw - NR - 3, y + NR + 3, NR, "F");
          doc.setTextColor(255, 255, 255);
        } else {
          doc.setTextColor(esDomCol ? 150 : 80, esDomCol ? 50 : 80, esDomCol ? 60 : 110);
        }
        doc.setFontSize(48);
        doc.setFont("helvetica", "bold");
        doc.text(String(dia), x + cw - NR - 3, y + NR + 9.1, { align: "center" });

        // Feriado chileno (texto rojo pequeño, sin tildes ni caracteres especiales)
        const keyF = `${mesActual + 1}-${dia}`;
        if (feriados[keyF]) {
          doc.setFontSize(13);
          doc.setFont("helvetica", "bold");
          doc.setTextColor(180, 20, 20);
          const maxFW = cw - PAD * 2 - NR * 2 - 8;
          doc.text(feriados[keyF].toUpperCase(), x + PAD + 1, y + 9, { maxWidth: maxFW > 5 ? maxFW : cw * 0.6 });
        }

        const evs = eventosPorDiaPDF[dia] || [];
        const celdaConEscuelaDominical =
          evs.length > 1 &&
          evs.some(e => (e.titulo || "").toLowerCase().includes("escuela dominical"));
        const lugarFrecuenciaDia = evs.reduce((acc, e) => {
          const zoomEv =
            (e.zoom_link && e.zoom_link.trim()) ||
            (e.descripcion && (e.descripcion.includes("zoom.us") || e.descripcion.includes("zoom.com"))) ||
            (e.lugar && e.lugar.toLowerCase().includes("zoom"));
          const key = zoomEv ? "zoom" : (e.lugar || "").trim().toLowerCase();
          if (!key) return acc;
          acc[key] = (acc[key] || 0) + 1;
          return acc;
        }, {});
        let oy = y + OY_INI;

        // Cumpleaños del día (jsPDF no soporta emoji, usamos texto plano)
        const cumplesPDF = cumplesDe(mesActual, dia);
        const cumpleArriba = cumpleVaArriba(cumplesPDF, dia, col);
        const cumplesEnCuerpo = cumpleArriba ? [] : cumplesPDF;
        // Misma letra en todo el calendario: la fila ya tiene el alto que necesita este día.
        const k = K, ocultarLugares = false, lineasNotaMax = 2;

        if (cumpleArriba) {
          dibujarCumple(cumplesPDF[0], x, y + 1.5, cw - NR * 2 - 8);
        } else if (cumplesEnCuerpo.length > 0 && oy + cumplesEnCuerpo.length * ALTO_CUMPLE < y + altoCelda - 2) {
          cumplesEnCuerpo.forEach(m => {
            dibujarCumple(m, x, oy, cw);
            oy += ALTO_CUMPLE;
          });
          oy += 3;
        }

        for (const ev of evs) {
          // Hora
          const horaDate = ev.fecha_inicio ? parseLocalDate(ev.fecha_inicio) : null;
          const hora = (horaDate && !(horaDate.getHours() === 0 && horaDate.getMinutes() === 0))
            ? horaDate.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" })
            : null;

          // Lugar / Zoom
          const esZoom =
            (ev.zoom_link && ev.zoom_link.trim()) ||
            (ev.descripcion && (ev.descripcion.includes("zoom.us") || ev.descripcion.includes("zoom.com"))) ||
            (ev.lugar && ev.lugar.toLowerCase().includes("zoom"));
          const lugarTexto = esZoom ? "Zoom" : (ev.lugar || null);
          const esCultoDominical = (ev.titulo || "").toLowerCase().includes("culto dominical");
          const lugarKey = esZoom ? "zoom" : (ev.lugar || "").trim().toLowerCase();
          const lugarRepetidoEnDia = !!(lugarKey && lugarFrecuenciaDia[lugarKey] > 1);
          let mostrarLugar = !!lugarTexto && !ocultarLugares;

          // Regla solicitada: si la celda tiene Escuela Dominical, ocultar
          // ubicación de Culto Dominical para asegurar que entren ambos bloques.
          if (celdaConEscuelaDominical && esCultoDominical) {
            mostrarLugar = false;
          }

          // Notas
          let notaLines = [], altoNotas = 0;
          let maxNotaLines = lineasNotaMax;
          if (ev.notas) {
            doc.setFontSize(14 * k);
            notaLines = doc.splitTextToSize(ev.notas, cw - PAD * 2 - 4);
            altoNotas = 4 + Math.min(notaLines.length, maxNotaLines) * H_NLIN;
          }

          const calcularAltoBloque = () => (
            H_BAR + 1 +
            (mostrarLugar          ? H_LUG  : 0) +
            (ev.encargado_nombre   ? H_PERS : 0) +
            (ev.coordinador_nombre ? H_PERS : 0) +
            (ev.predicador_nombre  ? H_PERS : 0) +
            altoNotas + GAP
          );

          let altoBloque = calcularAltoBloque();

          // Si falta espacio, ocultar primero ubicación repetida (no Zoom) para preservar notas.
          if (oy + altoBloque > y + altoCelda - 1 && mostrarLugar && lugarRepetidoEnDia && !esZoom) {
            mostrarLugar = false;
            altoBloque = calcularAltoBloque();
          }

          // Si aún no cabe, mantener comentario reducido a 1 línea.
          if (oy + altoBloque > y + altoCelda - 1 && notaLines.length > 1) {
            maxNotaLines = 1;
            altoNotas = 4 + Math.min(notaLines.length, maxNotaLines) * H_NLIN;
            altoBloque = calcularAltoBloque();
          }

          if (oy + altoBloque > y + altoCelda - 1) {
            // No achicar texto ni degradar datos: si no cabe completo, cortar aquí.
            break;
          }

          // Barra coloreada: título + hora
          const [r, g, b] = hexToRgb(ev.color || "#3B82F6");
          doc.setFillColor(r, g, b);
          doc.roundedRect(x + PAD, oy, cw - PAD * 2, H_BAR, 2, 2, "F");
          doc.setTextColor(255, 255, 255);
          const baseBar = oy + H_BAR / 2 + 2.2 * k;
          doc.setFont("helvetica", "bold");
          let hw = 0;
          if (hora) {
            doc.setFontSize(16 * k);
            hw = doc.getTextWidth(hora);
            doc.text(hora, x + cw - PAD - 2.5, baseBar, { align: "right" });
          }
          const tituloTxt = textoQueCabe(ev.titulo || "", cw - PAD * 2 - (hora ? hw + 7 : 5), 17 * k, 13);
          doc.text(tituloTxt, x + PAD + 3, baseBar);

          let innerY = oy + H_BAR + 1;

          // Lugar
          if (mostrarLugar) {
            doc.setFont("helvetica", "normal");
            doc.setTextColor(esZoom ? 30 : 35, esZoom ? 90 : 120, esZoom ? 220 : 35);
            const lugarTxt = textoQueCabe(lugarTexto, cw - PAD * 2 - 4, 15 * k, 12);
            doc.text(lugarTxt, x + PAD + 2.5, innerY + 7 * k);
            innerY += H_LUG;
          }

          // Personas — nombres en 16pt BOLD: prioridad de legibilidad para 3ra edad
          const dibujarPersona = (nombre, apellido, fotoUrl, label, lColor, titulo = '') => {
            if (!nombre) return;
            const foto = fotoUrl ? (fotosCirculoCache[fotoUrl] || fotosCache[fotoUrl]) : null;
            if (foto) {
              const fmt = foto.startsWith("data:image/png") ? "PNG" : "JPEG";
              doc.addImage(foto, fmt, x + PAD + 1, innerY + 0.5, fotoSz, fotoSz, `foto-${fotoUrl}`, "FAST");
            }
            const textX = x + PAD + 1 + (foto ? fotoSz + 2 : 0);
            const baseY = innerY + fotoSz / 2 + 3.2 * k;
            // Label (pequeño, en color)
            doc.setFontSize(12 * k);
            doc.setFont("helvetica", "bold");
            doc.setTextColor(lColor[0], lColor[1], lColor[2]);
            doc.text(label, textX, baseY);
            const lw = doc.getTextWidth(label);
            // Nombre — lo más grande posible, negro intenso, con prefijo P./O. si corresponde.
            // Si no cabe en una línea, primero se achica un poco y luego se usa solo el primer apellido.
            doc.setTextColor(15, 15, 50);
            const maxW = cw - (textX - x) - lw - PAD - 3;
            const pref = titulo ? titulo + ' ' : '';
            const completo = limpiar(`${pref}${nombre} ${apellido || ''}`);
            const corto = limpiar(`${pref}${nombre} ${(apellido || '').trim().split(/\s+/)[0]}`);
            const minNombre = 20 * ESCALA_MIN_NOMBRE;
            doc.setFontSize(20 * k);
            let nombreTxt = completo;
            if (doc.getTextWidth(completo) > maxW) {
              doc.setFontSize(Math.max(minNombre, 20 * k * 0.85));
              if (doc.getTextWidth(completo) > maxW) nombreTxt = corto;
            }
            nombreTxt = textoQueCabe(nombreTxt, maxW, 20 * k, minNombre);
            doc.text(nombreTxt, textX + lw + 1.5, baseY);
            innerY += H_PERS;
          };

          dibujarPersona(ev.encargado_nombre,   ev.encargado_apellido,   ev.encargado_foto,   "Enc:",   [80, 80, 160],  tituloPor[ev.encargado_id]   || '');
          dibujarPersona(ev.coordinador_nombre, ev.coordinador_apellido, ev.coordinador_foto, "Coord:", [80, 80, 160],  tituloPor[ev.coordinador_id] || '');
          dibujarPersona(ev.predicador_nombre,  ev.predicador_apellido,  ev.predicador_foto,  "Pred:",  [110, 50, 140], tituloPor[ev.predicador_id]  || '');

          // Notas (fondo amarillo claro)
          if (ev.notas && altoNotas > 0) {
            doc.setFillColor(255, 251, 225);
            doc.roundedRect(x + PAD, innerY, cw - PAD * 2, altoNotas, 1.5, 1.5, "F");
            doc.setTextColor(130, 90, 20);
            doc.setFontSize(14 * k);
            doc.setFont("helvetica", "italic");
            notaLines.slice(0, maxNotaLines).forEach((linea, li) => {
              doc.text(linea, x + PAD + 3, innerY + H_NLIN + li * H_NLIN);
            });
          }

          oy += altoBloque;
        }

        col++;
        if (col === 7) { col = 0; fila++; }
      }

      // ── GRILLA — celdas post-mes (días del mes siguiente visibles en la grilla) ──
      if (col > 0 && fila < filasRender) {
        const mesSig = mesActual === 11 ? 0 : mesActual + 1;
        let diaSig = 1;
        lineaGrilla();
        while (col < 7) {
          const xSig  = colX[col];
          const ySig  = rowTops[fila];
          const cwSig = colWidths[col];
          doc.setFillColor(246, 247, 250);
          conOpacidad(fondoData ? VELO_CELDA + 0.08 : 1, () => doc.rect(xSig, ySig, cwSig, rowHeights[fila], "F"));
          doc.rect(xSig, ySig, cwSig, rowHeights[fila], "S");
          const cumplesSig = miembros.filter(m => {
            if (!m.fecha_nacimiento) return false;
            const f = new Date(m.fecha_nacimiento);
            return f.getUTCMonth() === mesSig && f.getUTCDate() === diaSig;
          });
          let oySig = ySig + OY_INI;
          cumplesSig.forEach(m => {
            if (oySig + ALTO_CUMPLE > ySig + rowHeights[fila] - 2) return;
            dibujarCumple(m, xSig, oySig, cwSig);
            oySig += ALTO_CUMPLE;
          });
          col++;
          diaSig++;
        }
      }

      // ── PIE DE PÁGINA ─────────────────────────────────────────────────────────
      const yFooter = H - altoFooter;
      doc.setFillColor(241, 245, 249);
      doc.rect(0, yFooter, W, altoFooter, "F");
      doc.setDrawColor(200, 210, 225);
      doc.setLineWidth(0.3);
      doc.line(0, yFooter, W, yFooter);
      doc.setTextColor(140, 155, 180);
      doc.setFontSize(17);
      doc.setFont("helvetica", "normal");
      doc.text("Iglesia Vida Nueva · vidanuevaimp.com", W / 2, yFooter + 10, { align: "center" });

      doc.save(`Calendario_${MESES[mesActual]}_${anioActual}.pdf`);
    } catch (err) {
      console.error("Error generando PDF:", err);
      alert("Error al generar el PDF");
    } finally {
      setGenerandoPDF(false);
    }
  };

  // Convierte una URL de imagen a base64 para jsPDF, reducida a lo que necesita el PDF.
  // Las fotos se imprimen a ~2 cm, así que 220 px bastan (las originales pesan varios MB).
  const FOTO_MAX_PX = 220;
  const cargarImagenBase64 = (url) => new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const escala = Math.min(1, FOTO_MAX_PX / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.naturalWidth * escala);
      canvas.height = Math.round(img.naturalHeight * escala);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = () => resolve(null);
    img.src = url.startsWith("/") ? window.location.origin + url : url;
  });

  // Fondo temático del mes, comprimido para que el PDF siga siendo liviano
  const cargarFondoMes = (archivo) => new Promise((resolve) => {
    if (!archivo) return resolve(null);
    const img = new Image();
    img.onload = () => {
      // Recorte tipo "cover" a la proporción de la página (900×720) para no deformar la imagen
      const prop = 900 / 720;
      let sw = img.naturalWidth, sh = img.naturalHeight;
      if (sw / sh > prop) sw = sh * prop; else sh = sw / prop;
      const sx = (img.naturalWidth - sw) / 2, sy = (img.naturalHeight - sh) / 2;
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(Math.min(1400, sw));
      canvas.height = Math.round(canvas.width / prop);
      canvas.getContext("2d").drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", 0.72));
    };
    img.onerror = () => resolve(null);
    img.src = `/calendario-fondos/${archivo}`;
  });

  // Recorta una imagen base64 en círculo y devuelve nuevo base64 PNG
  const recortarCirculo = (base64) => new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const size = Math.min(img.naturalWidth, img.naturalHeight);
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      const ox = (img.naturalWidth  - size) / 2;
      const oy = (img.naturalHeight - size) / 2;
      ctx.drawImage(img, -ox, -oy);
      resolve(canvas.toDataURL("image/png"));
    };
    img.onerror = () => resolve(null);
    img.src = base64;
  });

  // Convierte hex a [r,g,b]
  const hexToRgb = (hex) => {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return [r, g, b];
  };

  const abrirNuevo = (diaInicio = null) => {
    setEditando(null);
    const fechaBase = diaInicio
      ? new Date(anioActual, mesActual, diaInicio)
      : new Date();
    const iso = toLocalISOString(fechaBase);
    setForm({ ...FORM_INICIAL, fecha_inicio: iso });
    // Cargar no disponibles para la fecha seleccionada
    const fechaStr = toLocalDateStr(fechaBase);
    cargarBloqueados(fechaStr);
    setModalAbierto(true);
  };

  const abrirEditar = (ev) => {
    setVistaEvento(null);
    setEditando(ev.id);
    setEditandoFechaSerie(ev.tipo === "recurrente" && ev._fecha ? toLocalDateStr(ev._fecha) : null);
    setForm({
      titulo: ev.titulo || "",
      descripcion: ev.descripcion || "",
      imagen_url: ev.imagen_url || "",
      fecha_inicio: ev.fecha_inicio ? ev.fecha_inicio.slice(0, 16) : "",
      fecha_fin: ev.fecha_fin ? ev.fecha_fin.slice(0, 16) : "",
      lugar: ev.lugar || "",
      tipo: ev.tipo || "especial",
      recurrencia: ev.recurrencia || "ninguna",
      dia_semana: ev.dia_semana ?? "",
      encargado_id: ev.encargado_id || "",
      coordinador_id: ev.coordinador_id || "",
      predicador_id: ev.predicador_id || "",
      notas: ev.notas || "",
      color: ev.color || "#3B82F6",
      zoom_link: ev.zoom_link || "",
    });
    if (ev.fecha_inicio) cargarBloqueados(ev.fecha_inicio.slice(0, 10));
    setModalAbierto(true);
  };

  const cerrarModal = () => {
    setModalAbierto(false);
    setEditando(null);
    setEditandoFechaSerie(null);
    setForm(FORM_INICIAL);
  };

  // Sincroniza el formulario de ocurrencia al seleccionar un evento recurrente
  useEffect(() => {
    if (vistaEvento && vistaEvento.tipo === "recurrente") {
      setOcForm({
        encargado_id:   vistaEvento.encargado_id   ? String(vistaEvento.encargado_id)   : "",
        coordinador_id: vistaEvento.coordinador_id ? String(vistaEvento.coordinador_id) : "",
        predicador_id:  vistaEvento.predicador_id  ? String(vistaEvento.predicador_id)  : "",
        notas:          vistaEvento.notas || "",
      });
      // Cargar bloqueados para la ocurrencia seleccionada
      if (vistaEvento._fecha) cargarBloqueados(toLocalDateStr(vistaEvento._fecha));
    }
    if (!vistaEvento) setBloqueadosPorFecha(new Set());
  }, [vistaEvento]);

  // Actualizar bloqueados cuando cambia la fecha en el modal de crear/editar
  useEffect(() => {
    if (modalAbierto && form.fecha_inicio) cargarBloqueados(form.fecha_inicio.slice(0, 10));
  }, [form.fecha_inicio, modalAbierto]);

  const guardarOcurrencia = async () => {
    if (!vistaEvento || !vistaEvento._fecha) return;
    setGuardandoOc(true);
    try {
      const fecha = toLocalDateStr(vistaEvento._fecha);
      const res = await fetch(`${API}/api/eventos/${vistaEvento.id}/ocurrencias`, {
        method: "POST",
        headers: { ...headers(), "Content-Type": "application/json" },
        body: JSON.stringify({
          fecha,
          encargado_id:   ocForm.encargado_id   || null,
          coordinador_id: ocForm.coordinador_id || null,
          predicador_id:  ocForm.predicador_id  || null,
          notas:          ocForm.notas          || null,
        }),
      });
      if (!res.ok) throw new Error("Error al guardar");
      await cargar();
      setVistaEvento(null);
    } catch {
      alert("Error al guardar la asignación para esta fecha.");
    } finally {
      setGuardandoOc(false);
    }
  };

  const guardar = async () => {
    if (!form.titulo.trim() || !form.fecha_inicio) {
      alert("Título y fecha de inicio son obligatorios");
      return;
    }
    setGuardando(true);
    try {
      // Pasar UNA fecha de una serie recurrente a "una sola vez": se separa solo esa fecha
      // y el resto de la serie queda intacto.
      const separarFecha = editando && editandoFechaSerie && form.tipo === "especial";
      const url = separarFecha
        ? `${API}/api/eventos/${editando}/separar-fecha`
        : editando ? `${API}/api/eventos/${editando}` : `${API}/api/eventos`;
      const method = editando && !separarFecha ? "PUT" : "POST";
      const body = {
        ...form,
        ...(separarFecha ? { fecha: editandoFechaSerie } : {}),
        dia_semana: form.dia_semana !== "" ? parseInt(form.dia_semana) : null,
        encargado_id: form.encargado_id || null,
        coordinador_id: form.coordinador_id || null,
        predicador_id: form.predicador_id || null,
      };
      const res = await fetch(url, {
        method,
        headers: { ...headers(), "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error("Error al guardar");
      await cargar();
      cerrarModal();
    } catch (e) {
      alert("Error al guardar el evento");
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = async (id) => {
    const ev = eventos.find(e => e.id === id);
    const msg = ev?.tipo === "recurrente"
      ? "¿Eliminar TODA la serie? Se borrarán todas las fechas de este evento recurrente (pasadas y futuras).\n\nSi solo quieres quitar un día, usa \"Quitar solo esta fecha\"."
      : "¿Eliminar este evento?";
    if (!confirm(msg)) return;
    try {
      await fetch(`${API}/api/eventos/${id}`, { method: "DELETE", headers: headers() });
      setEventos(prev => prev.filter(e => e.id !== id));
      setVistaEvento(null);
    } catch (e) {
      alert("Error al eliminar");
    }
  };

  const quitarSoloEstaFecha = async (ev) => {
    if (!ev?._fecha) return;
    const fecha = toLocalDateStr(ev._fecha);
    if (!confirm(`¿Quitar solo el ${ev._fecha.toLocaleDateString("es-CL", { weekday: "long", day: "numeric", month: "long" })}? El resto de la serie no se modifica.`)) return;
    try {
      const res = await fetch(`${API}/api/eventos/${ev.id}/excluir-fecha`, {
        method: "POST",
        headers: { ...headers(), "Content-Type": "application/json" },
        body: JSON.stringify({ fecha }),
      });
      if (!res.ok) throw new Error();
      await cargar();
      setVistaEvento(null);
    } catch {
      alert("Error al quitar la fecha");
    }
  };

  // Construir la grilla del mes
  const totalDias = diasEnMes(anioActual, mesActual);
  const primerDia = primerDiaMes(anioActual, mesActual);
  const eventosExpandidos = expandirEventos(eventos, anioActual, mesActual);

  const eventosPorDia = {};
  for (const ev of eventosExpandidos) {
    const dia = ev._fecha.getDate();
    if (!eventosPorDia[dia]) eventosPorDia[dia] = [];
    eventosPorDia[dia].push(ev);
  }
  for (const dia in eventosPorDia) {
    eventosPorDia[dia].sort((a, b) => {
      const tA = a.fecha_inicio ? a.fecha_inicio.slice(11, 16) : "00:00";
      const tB = b.fecha_inicio ? b.fecha_inicio.slice(11, 16) : "00:00";
      return tA.localeCompare(tB);
    });
  }

  const celdasVacias = Array(primerDia).fill(null);
  const dias = Array.from({ length: totalDias }, (_, i) => i + 1);

  // Cumpleaños del mes actual
  const cumpleaniosPorDia = React.useMemo(() => {
    const map = {};
    miembros.forEach(m => {
      if (!m.fecha_nacimiento) return;
      const f = new Date(m.fecha_nacimiento);
      const mes = f.getUTCMonth();
      const dia = f.getUTCDate();
      if (mes !== mesActual) return;
      if (!map[dia]) map[dia] = [];
      const edad = anioActual - f.getUTCFullYear();
      map[dia].push({ ...m, edad });
    });
    return map;
  }, [miembros, mesActual, anioActual]);

  const esHoy = (dia) =>
    dia === hoy.getDate() && mesActual === hoy.getMonth() && anioActual === hoy.getFullYear();

  // Vista lista de próximos eventos
  const proximosEventos = eventosExpandidos
    .filter(ev => {
      const f = ev._fecha;
      const hoyDate = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
      return f >= hoyDate;
    })
    .sort((a, b) => a._fecha - b._fecha)
    .slice(0, 8);

  const horaEvento = (ev) => {
    const h = ev.fecha_inicio ? ev.fecha_inicio.slice(11, 16) : "";
    return h && h !== "00:00" ? h : "";
  };
  const btnSecundario = "inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 sm:px-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50";

  return (
    <>
      <div className="mx-auto w-full max-w-7xl px-3 py-4 sm:px-6 sm:py-6">
        <div className="grid grid-cols-1 gap-4 sm:gap-6 xl:grid-cols-4">
          {/* Columna principal */}
          <div className="min-w-0 space-y-4 sm:space-y-6 xl:col-span-3">
            {/* Barra de herramientas */}
            <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                {/* Navegación mes */}
                <div className="flex w-full shrink-0 items-center justify-between gap-2 sm:w-auto sm:justify-start">
                  <button
                    onClick={mesAnterior}
                    aria-label="Mes anterior"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-600 transition hover:bg-slate-50"
                  >
                    <ChevronLeft size={20} />
                  </button>
                  <div className="min-w-0 text-center sm:min-w-[9.5rem]">
                    <h2 className="text-lg font-bold text-slate-800 sm:text-xl">
                      {MESES[mesActual]} {anioActual}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {eventos.length} evento{eventos.length !== 1 ? "s" : ""} registrado{eventos.length !== 1 ? "s" : ""}
                    </p>
                  </div>
                  <button
                    onClick={mesSiguiente}
                    aria-label="Mes siguiente"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-600 transition hover:bg-slate-50"
                  >
                    <ChevronRight size={20} />
                  </button>
                </div>

                {/* Acciones */}
                <div className="grid w-full grid-cols-2 gap-2 whitespace-nowrap sm:flex sm:w-auto sm:items-center">
                  <button
                    onClick={() => abrirNuevo()}
                    className="col-span-2 inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
                  >
                    <Plus size={18} /> Nuevo evento
                  </button>
                  <button
                    onClick={generarPDF}
                    disabled={generandoPDF}
                    className={btnSecundario}
                  >
                    {generandoPDF ? (
                      <><span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-slate-500 border-t-transparent" /> Generando...</>
                    ) : (
                      <><FileDown size={16} className="text-rose-600" /> Descargar PDF</>
                    )}
                  </button>
                  <button
                    onClick={async () => {
                      if (!confirm(`¿Borrar todas las asignaciones de ${MESES[mesActual]} ${anioActual}?\n\nSe eliminarán coordinadores, predicadores y portero del mes.\nLos encargados y eventos se conservan.`)) return;
                      try {
                        const res = await fetch(`${API}/api/calendario/${anioActual}/${mesActual + 1}/asignaciones`, {
                          method: "DELETE",
                          headers: headers(),
                        });
                        if (!res.ok) throw new Error();
                        // Recargar eventos y portero
                        const evRes = await fetch(`${API}/api/eventos`, { headers: headers() });
                        const evData = await evRes.json();
                        setEventos(evData);
                        setPorteroSeleccionado("");
                        setPortero(null);
                      } catch {
                        alert("Error al resetear asignaciones");
                      }
                    }}
                    className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-rose-200 bg-white px-3 text-sm font-semibold text-rose-600 transition hover:bg-rose-50 sm:px-4"
                    title="Borrar coordinadores, predicadores y portero de este mes"
                  >
                    <Trash2 size={16} /> Resetear mes
                  </button>
                </div>
              </div>

              {/* Portero del mes */}
              <div className="mt-4 border-t border-slate-100 pt-4">
                <label htmlFor="portero-mes" className="mb-1.5 flex items-center gap-2 text-sm font-semibold text-slate-700">
                  <DoorOpen size={16} className="text-slate-500" /> Portero del mes
                  {guardandoPortero && <span className="text-xs font-normal text-slate-400">Guardando...</span>}
                </label>
                <div className="flex items-center gap-2">
                  {portero?.foto_url ? (
                    <img src={portero.foto_url} alt="" className="h-9 w-9 flex-shrink-0 rounded-full border border-slate-200 object-cover" />
                  ) : portero?.nombre ? (
                    <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-600">
                      {portero.nombre[0]}{portero.apellido?.[0]}
                    </div>
                  ) : null}
                  <select
                    id="portero-mes"
                    value={porteroSeleccionado}
                    onChange={e => {
                      setPorteroSeleccionado(e.target.value);
                      guardarPortero(e.target.value || null);
                    }}
                    disabled={guardandoPortero}
                    className="min-h-[40px] w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-base focus:outline-none focus:ring-2 focus:ring-indigo-400 disabled:opacity-60 sm:max-w-sm sm:text-sm"
                  >
                    <option value="">Sin asignar</option>
                    {miembros.map(m => (
                      <option key={m.id} value={m.id}>{m.nombre} {m.apellido}</option>
                    ))}
                  </select>
                </div>
              </div>
            </section>

            {/* Grilla */}
            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              {/* Días de la semana */}
              <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50">
                {DIAS_SEMANA.map(d => (
                  <div key={d} className="py-2 text-center text-[11px] font-semibold uppercase tracking-wide text-slate-500 sm:text-xs">
                    <span className="sm:hidden">{d.slice(0, 2)}</span>
                    <span className="hidden sm:inline">{d.slice(0, 3)}</span>
                  </div>
                ))}
              </div>

              {/* Celdas */}
              <div className="grid grid-cols-7">
                {celdasVacias.map((_, i) => (
                  <div key={`v-${i}`} className="min-h-[56px] border-r border-t border-slate-100 bg-slate-50/60 p-1 sm:min-h-[96px]" />
                ))}
                {dias.map(dia => {
                  const evsDia = eventosPorDia[dia] || [];
                  const cumplesDia = cumpleaniosPorDia[dia] || [];
                  const activo = diaSeleccionado === dia;
                  return (
                    <div
                      key={dia}
                      onClick={() => setDiaSeleccionado(activo ? null : dia)}
                      className={`min-h-[56px] min-w-0 cursor-pointer border-r border-t border-slate-100 p-1 transition sm:min-h-[96px] ${
                        activo ? "bg-indigo-50 ring-2 ring-inset ring-indigo-400" : "hover:bg-slate-50"
                      }`}
                    >
                      <div className={`mx-auto mb-1 flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold sm:mx-0 ${
                        esHoy(dia) ? "bg-indigo-600 text-white" : "text-slate-600"
                      }`}>{dia}</div>

                      {/* Móvil: puntos de color */}
                      {(evsDia.length > 0 || cumplesDia.length > 0) && (
                        <div className="flex flex-wrap justify-center gap-0.5 sm:hidden">
                          {evsDia.slice(0, 4).map(ev => (
                            <span key={ev._key} className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: ev.color || "#3B82F6" }} />
                          ))}
                          {cumplesDia.length > 0 && <span className="h-1.5 w-1.5 rounded-full bg-pink-400" />}
                          {evsDia.length > 4 && (
                            <span className="w-full text-center text-[10px] leading-none text-slate-400">+{evsDia.length - 4}</span>
                          )}
                        </div>
                      )}

                      {/* Escritorio: etiquetas */}
                      <div className="hidden space-y-0.5 sm:block">
                        {evsDia.slice(0, 3).map(ev => (
                          <div
                            key={ev._key}
                            onClick={e => { e.stopPropagation(); setVistaEvento(ev); }}
                            className="cursor-pointer truncate rounded px-1 py-0.5 text-xs font-medium text-white transition hover:opacity-80"
                            style={{ backgroundColor: ev.color || "#3B82F6" }}
                            title={ev.titulo}
                          >
                            {ev.titulo}
                          </div>
                        ))}
                        {evsDia.length > 3 && (
                          <div className="pl-1 text-xs text-slate-400">+{evsDia.length - 3} más</div>
                        )}
                        {cumplesDia.map(m => (
                          <div
                            key={`b-${m.id}`}
                            onClick={e => { e.stopPropagation(); setModalCumple(m); }}
                            className={`cursor-pointer truncate rounded px-1 py-0.5 text-xs font-medium transition ${m.sexo === 'masculino' ? 'bg-blue-100 text-blue-800 hover:bg-blue-200' : 'bg-pink-100 text-pink-700 hover:bg-pink-200'}`}
                            title={`Cumpleaños: ${m.nombre} ${m.apellido} (${m.edad} años)`}
                          >
                            🎂 {m.nombre} {m.apellido}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Detalle día seleccionado */}
            {diaSeleccionado ? (
              <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-slate-800">
                    {diaSeleccionado} de {MESES[mesActual]} {anioActual}
                  </h3>
                  <button
                    onClick={() => abrirNuevo(diaSeleccionado)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100"
                  >
                    <Plus size={16} /> Agregar evento
                  </button>
                </div>
                {(eventosPorDia[diaSeleccionado] || []).length === 0 && (cumpleaniosPorDia[diaSeleccionado] || []).length === 0 ? (
                  <p className="text-sm text-slate-400">Sin eventos este día.</p>
                ) : (
                  <div className="space-y-2">
                    {(eventosPorDia[diaSeleccionado] || []).map(ev => (
                      <div
                        key={ev._key}
                        className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 p-3 transition hover:bg-slate-50"
                        onClick={() => setVistaEvento(ev)}
                      >
                        <div className="h-3 w-3 flex-shrink-0 rounded-full" style={{ background: ev.color }} />
                        <div className="min-w-0 flex-1">
                          <p className="break-words text-sm font-semibold text-slate-800">{ev.titulo}</p>
                          <p className="break-words text-xs text-slate-500">
                            {horaEvento(ev) && <span className="mr-2 font-medium text-slate-600">{horaEvento(ev)}</span>}
                            {ev.lugar && <span>📍 {ev.lugar}</span>}
                          </p>
                        </div>
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${ev.tipo === "recurrente" ? "bg-purple-100 text-purple-700" : "bg-blue-100 text-blue-700"}`}>
                          {ev.tipo}
                        </span>
                      </div>
                    ))}
                    {(cumpleaniosPorDia[diaSeleccionado] || []).length > 0 && (
                      <div className="mt-2 border-t border-pink-100 pt-2">
                        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-pink-500">🎂 Cumpleaños</p>
                        <div className="space-y-1">
                          {(cumpleaniosPorDia[diaSeleccionado] || []).map(m => (
                            <div
                              key={m.id}
                              className={`flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 transition hover:opacity-80 ${m.sexo === 'masculino' ? 'bg-blue-50' : 'bg-pink-50'}`}
                              onClick={() => setModalCumple(m)}
                            >
                              {m.foto_url ? (
                                <img src={m.foto_url} alt="" className="h-7 w-7 flex-shrink-0 rounded-full object-cover" />
                              ) : (
                                <div className={`flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold ${m.sexo === 'masculino' ? 'bg-blue-200 text-blue-700' : 'bg-pink-200 text-pink-600'}`}>
                                  {m.nombre[0]}{m.apellido?.[0]}
                                </div>
                              )}
                              <span className="min-w-0 break-words text-sm font-medium text-slate-800">{m.nombre} {m.apellido}</span>
                              <span className={`ml-auto shrink-0 text-xs font-semibold ${m.sexo === 'masculino' ? 'text-blue-600' : 'text-pink-500'}`}>{m.edad} años</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </section>
            ) : (
              <p className="px-1 text-center text-sm text-slate-500 sm:hidden">
                Toca un día para ver sus eventos y cumpleaños.
              </p>
            )}
          </div>

          {/* Próximos eventos */}
          <aside className="min-w-0">
            <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 xl:p-4">
              <h3 className="mb-3 text-base font-bold text-slate-800">Próximos eventos</h3>
              {loading ? (
                <p className="text-sm text-slate-400">Cargando...</p>
              ) : proximosEventos.length === 0 ? (
                <p className="text-sm text-slate-400">No hay eventos próximos.</p>
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-1">
                  {proximosEventos.map(ev => (
                    <div
                      key={ev._key}
                      onClick={() => setVistaEvento(ev)}
                      className="min-w-0 cursor-pointer rounded-lg border border-l-4 border-slate-200 bg-white p-3 transition hover:bg-slate-50 hover:shadow-sm"
                      style={{ borderLeftColor: ev.color }}
                    >
                      <p className="break-words text-sm font-semibold text-slate-800">{ev.titulo}</p>
                      <p className="mt-0.5 text-xs text-slate-500 first-letter:uppercase">
                        {ev._fecha.toLocaleDateString("es-CL", {
                          weekday: "long", day: "numeric", month: "short"
                        })}
                        {horaEvento(ev) && <span> · {horaEvento(ev)}</span>}
                      </p>
                      {ev.lugar && <p className="mt-0.5 break-words text-xs text-slate-400">📍 {ev.lugar}</p>}
                      {ev.encargado_nombre ? (
                        <div className="mt-1 text-xs text-slate-600">
                          <Avatar nombre={ev.encargado_nombre} apellido={ev.encargado_apellido} foto_url={ev.encargado_foto} />
                        </div>
                      ) : (
                        <>
                          {ev.coordinador_nombre && (
                            <div className="mt-1 text-xs text-slate-600">
                              <Avatar nombre={ev.coordinador_nombre} apellido={ev.coordinador_apellido} foto_url={ev.coordinador_foto} />
                            </div>
                          )}
                          {ev.predicador_nombre && (
                            <div className="mt-1 text-xs text-slate-600">
                              <Avatar nombre={ev.predicador_nombre} apellido={ev.predicador_apellido} foto_url={ev.predicador_foto} />
                            </div>
                          )}
                        </>
                      )}
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <span className={`inline-block rounded-full px-2 py-0.5 text-xs ${ev.tipo === "recurrente" ? "bg-purple-100 text-purple-700" : "bg-blue-100 text-blue-700"}`}>
                          {ev.tipo === "recurrente" ? `🔁 ${ev.recurrencia}` : "📅 especial"}
                        </span>
                        {heroEventoIds.has(ev.id) ? (
                          <button
                            onClick={e => { e.stopPropagation(); quitarDelHero(ev); }}
                            disabled={togglingHero === ev.id}
                            className="rounded-full border border-orange-200 bg-orange-50 px-2.5 py-1 text-xs font-medium text-orange-600 transition hover:bg-orange-100 hover:text-orange-800 disabled:opacity-50"
                          >
                            {togglingHero === ev.id ? "..." : "✕ Quitar del Hero"}
                          </button>
                        ) : (
                          <button
                            onClick={e => { e.stopPropagation(); agregarAlHero(ev); }}
                            disabled={togglingHero === ev.id}
                            className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-600 transition hover:bg-indigo-100 hover:text-indigo-800 disabled:opacity-50"
                          >
                            {togglingHero === ev.id ? "..." : "✦ Agregar al Hero"}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </aside>
        </div>
      </div>

      {/* Modal detalle evento */}
      {vistaEvento && !modalAbierto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6">
          <div className="mx-auto flex max-h-[calc(100dvh-1.5rem)] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-2xl sm:max-h-[calc(100dvh-3rem)]">
            {vistaEvento.imagen_url && (
              <img src={normUrl(vistaEvento.imagen_url)} alt={vistaEvento.titulo} className="w-full h-40 object-cover rounded-t-2xl shrink-0" />
            )}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              <div className="flex items-start gap-3 mb-4">
                <div className="w-4 h-4 rounded-full mt-1 flex-shrink-0" style={{ background: vistaEvento.color }} />
                <div className="min-w-0 flex-1">
                  <h3 className="break-words text-lg font-bold text-slate-800 sm:text-xl">{vistaEvento.titulo}</h3>
                  <div className="flex flex-wrap items-center gap-2 mt-0.5">
                    <p className="text-sm text-gray-500 capitalize">
                      {vistaEvento._fecha.toLocaleDateString("es-CL", {
                        weekday: "long", year: "numeric", month: "long", day: "numeric"
                      })}
                    </p>
                    {vistaEvento.fecha_inicio && (() => {
                      const hora = parseLocalDate(vistaEvento.fecha_inicio);
                      if (hora && !(hora.getHours() === 0 && hora.getMinutes() === 0)) {
                        return (
                          <span className="inline-flex items-center gap-1 bg-blue-50 border border-blue-200 text-blue-700 text-xs font-semibold px-2.5 py-0.5 rounded-full">
                            🕐 {hora.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" })}
                          </span>
                        );
                      }
                      return null;
                    })()}
                  </div>
                </div>
                <button
                  onClick={() => setVistaEvento(null)}
                  aria-label="Cerrar"
                  className="-mr-1 -mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                >
                  <X size={20} />
                </button>
              </div>
              {vistaEvento.descripcion && (
                <p className="mb-3 break-words text-sm text-slate-600">{renderTexto(vistaEvento.descripcion)}</p>
              )}
              {vistaEvento.notas && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-3">
                  <p className="text-xs font-semibold text-amber-700 mb-0.5">📝 Notas</p>
                  <p className="whitespace-pre-wrap break-words text-sm text-amber-900">{vistaEvento.notas}</p>
                </div>
              )}
              {vistaEvento.lugar && <p className="mb-1 break-words text-sm text-slate-500">📍 {vistaEvento.lugar}</p>}
              {vistaEvento.encargado_nombre ? (
                <div className="text-sm text-gray-600 mb-1">
                  <Avatar nombre={vistaEvento.encargado_nombre} apellido={vistaEvento.encargado_apellido} foto_url={vistaEvento.encargado_foto} label="Encargado/a" />
                </div>
              ) : (
                <>
                  {vistaEvento.coordinador_nombre && (
                    <div className="text-sm text-gray-600 mb-1">
                      <Avatar nombre={vistaEvento.coordinador_nombre} apellido={vistaEvento.coordinador_apellido} foto_url={vistaEvento.coordinador_foto} label="Coordinador/a" />
                    </div>
                  )}
                  {vistaEvento.predicador_nombre && (
                    <div className="text-sm text-gray-600 mb-1">
                      <Avatar nombre={vistaEvento.predicador_nombre} apellido={vistaEvento.predicador_apellido} foto_url={vistaEvento.predicador_foto} label="Predicador/a" />
                    </div>
                  )}
                </>
              )}

              {/* Asignación específica para esta ocurrencia (solo recurrentes) */}
              {vistaEvento.tipo === "recurrente" && (
                <div className="border-t pt-4 mt-3">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Asignar para esta fecha</p>
                  <div className="mb-2">
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      Encargado/a{(ocForm.coordinador_id || ocForm.predicador_id) ? " (bloqueado)" : ""}
                    </label>
                    <select
                      value={ocForm.encargado_id}
                      onChange={e => setOcForm(p => ({ ...p, encargado_id: e.target.value, coordinador_id: "", predicador_id: "" }))}
                      disabled={!!(ocForm.coordinador_id || ocForm.predicador_id)}
                      className={`min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base focus:outline-none focus:ring-2 focus:ring-indigo-400 sm:text-sm ${
                        ocForm.coordinador_id || ocForm.predicador_id ? "opacity-40 cursor-not-allowed bg-gray-100" : ""
                      }`}
                    >
                      <option value="">Sin asignar</option>
                      {miembros.map(m => {
                        const bl = bloqueadosPorFecha.has(m.id);
                        return <option key={m.id} value={m.id} disabled={bl}>{bl ? `✕ ${m.nombre} ${m.apellido} — no disponible` : `${m.nombre} ${m.apellido}`}</option>;
                      })}
                    </select>
                  </div>
                  <p className="text-center text-xs text-gray-400 mb-2">— o separar en —</p>
                  <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">
                        Coordinador/a{ocForm.encargado_id ? " (bloqueado)" : ""}
                      </label>
                      <select
                        value={ocForm.coordinador_id}
                        onChange={e => setOcForm(p => ({ ...p, coordinador_id: e.target.value, encargado_id: "" }))}
                        disabled={!!ocForm.encargado_id}
                        className={`min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base focus:outline-none focus:ring-2 focus:ring-indigo-400 sm:text-sm ${
                          ocForm.encargado_id ? "opacity-40 cursor-not-allowed bg-gray-100" : ""
                        }`}
                      >
                        <option value="">Sin asignar</option>
                        {miembros.map(m => {
                          const bl = bloqueadosPorFecha.has(m.id);
                          return <option key={m.id} value={m.id} disabled={bl}>{bl ? `✕ ${m.nombre} ${m.apellido} — no disponible` : `${m.nombre} ${m.apellido}`}</option>;
                        })}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">
                        Predicador/a{ocForm.encargado_id ? " (bloqueado)" : ""}
                      </label>
                      <select
                        value={ocForm.predicador_id}
                        onChange={e => setOcForm(p => ({ ...p, predicador_id: e.target.value, encargado_id: "" }))}
                        disabled={!!ocForm.encargado_id}
                        className={`min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base focus:outline-none focus:ring-2 focus:ring-indigo-400 sm:text-sm ${
                          ocForm.encargado_id ? "opacity-40 cursor-not-allowed bg-gray-100" : ""
                        }`}
                      >
                        <option value="">Sin asignar</option>
                        {miembros.map(m => {
                          const bl = bloqueadosPorFecha.has(m.id);
                          return <option key={m.id} value={m.id} disabled={bl}>{bl ? `✕ ${m.nombre} ${m.apellido} — no disponible` : `${m.nombre} ${m.apellido}`}</option>;
                        })}
                      </select>
                    </div>
                  </div>
                  <div className="mb-3">
                    <label className="block text-xs font-medium text-gray-600 mb-1">Notas para esta fecha</label>
                    <textarea
                      rows={3}
                      value={ocForm.notas}
                      onChange={e => setOcForm(p => ({ ...p, notas: e.target.value }))}
                      className="w-full resize-none rounded-lg border border-slate-300 px-3 py-2 text-base focus:outline-none focus:ring-2 focus:ring-indigo-400 sm:text-sm"
                      placeholder="Anuncios, cambios, instrucciones especiales..."
                    />
                  </div>
                  <button
                    onClick={guardarOcurrencia}
                    disabled={guardandoOc}
                    className="min-h-[40px] w-full rounded-lg bg-indigo-600 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {guardandoOc ? "Guardando..." : "💾 Guardar para esta fecha"}
                  </button>
                </div>
              )}
              <p className="text-sm mt-3">
                <span className={`px-2 py-1 rounded-full text-xs font-semibold ${
                  vistaEvento.tipo === "recurrente" ? "bg-purple-100 text-purple-700" : "bg-blue-100 text-blue-700"
                }`}>
                  {vistaEvento.tipo === "recurrente"
                    ? `🔁 Recurrente · ${vistaEvento.recurrencia}`
                    : "📅 Evento especial"}
                </span>
              </p>
            </div>
            <div className="shrink-0 space-y-2 border-t border-slate-200 bg-slate-50 p-3 sm:p-4">
              {heroEventoIds.has(vistaEvento.id) ? (
                <button
                  onClick={() => quitarDelHero(vistaEvento)}
                  disabled={togglingHero === vistaEvento.id}
                  className="w-full bg-orange-100 hover:bg-orange-200 text-orange-700 min-h-[40px] font-semibold py-2 rounded-lg transition text-sm disabled:opacity-50"
                >
                  {togglingHero === vistaEvento.id ? "Procesando..." : "✕ Quitar del HeroSection"}
                </button>
              ) : (
                <button
                  onClick={() => agregarAlHero(vistaEvento)}
                  disabled={togglingHero === vistaEvento.id}
                  className="w-full bg-indigo-100 hover:bg-indigo-200 text-indigo-700 min-h-[40px] font-semibold py-2 rounded-lg transition text-sm disabled:opacity-50"
                >
                  {togglingHero === vistaEvento.id ? "Procesando..." : "✦ Agregar al HeroSection"}
                </button>
              )}
              <div className="grid grid-cols-2 gap-2 sm:flex">
                <button
                  onClick={() => abrirEditar(vistaEvento)}
                  className="min-h-[40px] flex-1 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
                >
                  Editar
                </button>
                {vistaEvento.tipo === "recurrente" && vistaEvento._fecha && (
                  <button
                    onClick={() => quitarSoloEstaFecha(vistaEvento)}
                    className="min-h-[40px] flex-1 rounded-lg border border-orange-200 bg-white px-3 py-2 text-sm font-semibold text-orange-700 transition hover:bg-orange-50"
                  >
                    Quitar solo esta fecha
                  </button>
                )}
                <button
                  onClick={() => eliminar(vistaEvento.id)}
                  className="min-h-[40px] flex-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-600 transition hover:bg-rose-100"
                >
                  {vistaEvento.tipo === "recurrente" ? "Eliminar serie" : "Eliminar"}
                </button>
                <button
                  onClick={() => setVistaEvento(null)}
                  className="min-h-[40px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal crear/editar evento */}
      {modalAbierto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6">
          <div className="mx-auto flex max-h-[calc(100dvh-1.5rem)] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl sm:max-h-[calc(100dvh-3rem)]">
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 sm:px-6 sm:py-4">
              <h2 className="text-lg font-bold text-slate-800 sm:text-xl">
                {editando ? "Editar Evento" : "Nuevo Evento"}
              </h2>
              <button onClick={cerrarModal} aria-label="Cerrar" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"><X size={20} /></button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
              {/* Título */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">Título *</label>
                <input
                  type="text"
                  value={form.titulo}
                  onChange={e => setForm(p => ({ ...p, titulo: e.target.value }))}
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
                />
              </div>

              {/* Fechas */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Fecha/Hora inicio *</label>
                  <input
                    type="datetime-local"
                    value={form.fecha_inicio}
                    onChange={e => setForm(p => ({ ...p, fecha_inicio: e.target.value }))}
                    className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Fecha/Hora término</label>
                  <input
                    type="datetime-local"
                    value={form.fecha_fin}
                    onChange={e => setForm(p => ({ ...p, fecha_fin: e.target.value }))}
                    className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
                  />
                </div>
              </div>

              {/* Tipo y recurrencia */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Tipo</label>
                  <select
                    value={form.tipo}
                    onChange={e => setForm(p => {
                      const tipo = e.target.value;
                      const next = {
                        ...p,
                        tipo,
                        recurrencia: tipo === "especial"
                          ? "ninguna"
                          : (p.recurrencia === "ninguna" ? "semanal" : p.recurrencia),
                      };
                      // Al pasar una fecha de la serie a "una sola vez", usar esa fecha (con la misma hora)
                      if (tipo === "especial" && editando && editandoFechaSerie) {
                        const hora = (v) => (v && v.length >= 16 ? v.slice(11, 16) : "00:00");
                        next.fecha_inicio = `${editandoFechaSerie}T${hora(p.fecha_inicio)}`;
                        if (p.fecha_fin) next.fecha_fin = `${editandoFechaSerie}T${hora(p.fecha_fin)}`;
                      }
                      return next;
                    })}
                    className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
                  >
                    <option value="especial">📅 Especial (una sola vez)</option>
                    <option value="recurrente">🔁 Recurrente</option>
                  </select>
                </div>
                {editando && editandoFechaSerie && form.tipo === "especial" && (
                  <div className="sm:col-span-2 text-xs bg-amber-50 border border-amber-200 text-amber-800 rounded-lg px-3 py-2">
                    Solo el <strong>{parseLocalDate(editandoFechaSerie + "T00:00").toLocaleDateString("es-CL", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</strong> se convertirá
                    en un evento de una sola vez. Las demás fechas de la serie no se modifican.
                  </div>
                )}
                {form.tipo === "recurrente" && (
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">Frecuencia</label>
                    <select
                      value={form.recurrencia}
                      onChange={e => setForm(p => ({ ...p, recurrencia: e.target.value }))}
                      className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
                    >
                      <option value="semanal">Semanal</option>
                      <option value="quincenal">Quincenal</option>
                      <option value="mensual">Mensual</option>
                      <option value="anual">Anual</option>
                    </select>
                  </div>
                )}
              </div>

              {/* Día de semana para recurrentes semanales/quincenales */}
              {form.tipo === "recurrente" && (form.recurrencia === "semanal" || form.recurrencia === "quincenal") && (
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Día de la semana</label>
                  <select
                    value={form.dia_semana}
                    onChange={e => setForm(p => ({ ...p, dia_semana: e.target.value }))}
                    className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
                  >
                    <option value="">Usar el día de la fecha de inicio</option>
                    {[
                      { label: "Lunes",     jsDay: 1 },
                      { label: "Martes",    jsDay: 2 },
                      { label: "Miércoles", jsDay: 3 },
                      { label: "Jueves",    jsDay: 4 },
                      { label: "Viernes",   jsDay: 5 },
                      { label: "Sábado",    jsDay: 6 },
                      { label: "Domingo",   jsDay: 0 },
                    ].map(({ label, jsDay }) => (
                      <option key={jsDay} value={jsDay}>{label}</option>
                    ))}
                  </select>
                </div>
              )}

              {/* Lugar */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">Lugar</label>
                <input
                  type="text"
                  value={form.lugar}
                  onChange={e => setForm(p => ({ ...p, lugar: e.target.value }))}
                  placeholder="Templo, Salón, etc."
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
                />
              </div>

              {/* Responsables (exclusión mutua: Encargado vs Coordinador+Predicador) */}
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:p-4">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Responsables</p>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">
                    Encargado/a{(form.coordinador_id || form.predicador_id) ? " (bloqueado)" : ""}
                  </label>
                  <select
                    value={form.encargado_id}
                    onChange={e => setForm(p => ({ ...p, encargado_id: e.target.value, coordinador_id: "", predicador_id: "" }))}
                    disabled={!!(form.coordinador_id || form.predicador_id)}
                    className={`w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 ${
                      form.coordinador_id || form.predicador_id ? "opacity-40 cursor-not-allowed bg-gray-100" : ""
                    }`}
                  >
                    <option value="">Sin asignar</option>
                    {miembros.map(m => {
                      const bl = bloqueadosPorFecha.has(m.id);
                      return <option key={m.id} value={m.id} disabled={bl}>{bl ? `✕ ${m.nombre} ${m.apellido} — no disponible` : `${m.nombre} ${m.apellido}`}</option>;
                    })}
                  </select>
                </div>
                <p className="text-center text-xs text-gray-400">— o separar en —</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">
                      Coordinador/a{form.encargado_id ? " (bloqueado)" : ""}
                    </label>
                    <select
                      value={form.coordinador_id}
                      onChange={e => setForm(p => ({ ...p, coordinador_id: e.target.value, encargado_id: "" }))}
                      disabled={!!form.encargado_id}
                      className={`w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 ${
                        form.encargado_id ? "opacity-40 cursor-not-allowed bg-gray-100" : ""
                      }`}
                    >
                      <option value="">Sin asignar</option>
                      {miembros.map(m => {
                        const bl = bloqueadosPorFecha.has(m.id);
                        return <option key={m.id} value={m.id} disabled={bl}>{bl ? `✕ ${m.nombre} ${m.apellido} — no disponible` : `${m.nombre} ${m.apellido}`}</option>;
                      })}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">
                      Predicador/a{form.encargado_id ? " (bloqueado)" : ""}
                    </label>
                    <select
                      value={form.predicador_id}
                      onChange={e => setForm(p => ({ ...p, predicador_id: e.target.value, encargado_id: "" }))}
                      disabled={!!form.encargado_id}
                      className={`w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 ${
                        form.encargado_id ? "opacity-40 cursor-not-allowed bg-gray-100" : ""
                      }`}
                    >
                      <option value="">Sin asignar</option>
                      {miembros.map(m => {
                        const bl = bloqueadosPorFecha.has(m.id);
                        return <option key={m.id} value={m.id} disabled={bl}>{bl ? `✕ ${m.nombre} ${m.apellido} — no disponible` : `${m.nombre} ${m.apellido}`}</option>;
                      })}
                    </select>
                  </div>
                </div>
              </div>

              {/* Descripción */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">Descripción</label>
                <textarea
                  rows={3}
                  value={form.descripcion}
                  onChange={e => setForm(p => ({ ...p, descripcion: e.target.value }))}
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 resize-none"
                  placeholder="Detalles del evento..."
                />
              </div>

              {/* Notas */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">Notas</label>
                <textarea
                  rows={3}
                  value={form.notas}
                  onChange={e => setForm(p => ({ ...p, notas: e.target.value }))}
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 resize-none"
                  placeholder="Notas internas, instrucciones generales del evento..."
                />
              </div>

              {/* Link Zoom */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">Link de Zoom <span className="block font-normal text-gray-400 sm:inline">(solo visible para usuarios con sesión)</span></label>
                <input
                  type="url"
                  value={form.zoom_link}
                  onChange={e => setForm(p => ({ ...p, zoom_link: e.target.value }))}
                  placeholder="https://us06web.zoom.us/j/..."
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
                />
              </div>

              {/* Imagen */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">URL Imagen</label>
                <input
                  type="text"
                  value={form.imagen_url}
                  onChange={e => setForm(p => ({ ...p, imagen_url: e.target.value }))}
                  placeholder="https://... o /carpeta/imagen.jpg"
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
                />
                {form.imagen_url && (
                  <img
                    src={normUrl(form.imagen_url)}
                    alt="preview"
                    className="mt-2 h-24 w-full object-cover rounded-lg border"
                    onError={e => { e.target.style.display = "none"; }}
                    onLoad={e => { e.target.style.display = "block"; }}
                  />
                )}
              </div>

              {/* Color */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Color del evento</label>
                <div className="flex flex-wrap gap-2">
                  {COLORES_EVENTO.map(c => (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() => setForm(p => ({ ...p, color: c.value }))}
                      className={`w-8 h-8 rounded-full border-4 transition ${
                        form.color === c.value ? "border-gray-800 scale-110" : "border-transparent"
                      }`}
                      style={{ backgroundColor: c.value }}
                      title={c.label}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 gap-3 border-t border-slate-200 bg-slate-50 px-4 py-3 sm:px-6 sm:py-4">
              <button onClick={cerrarModal} className="min-h-[40px] flex-1 rounded-lg border border-slate-300 bg-white py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">
                Cancelar
              </button>
              <button
                onClick={guardar}
                disabled={guardando}
                className="min-h-[40px] flex-1 rounded-lg bg-indigo-600 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
              >
                {guardando ? "Guardando..." : editando ? "Guardar Cambios" : "Crear Evento"}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Modal Cumpleaños 🎉 */}
      {modalCumple && (
        <CumpleaniosModal
          miembro={modalCumple}
          diasDesde={diasDesdeCumple(modalCumple)}
          onClose={cerrarModalCumple}
          onEnviarSaludo={async (texto, deNombre) => {
            const res = await fetch(`${API}/api/cumple-saludos`, {
              method: "POST",
              headers: { ...headers(), "Content-Type": "application/json" },
              body: JSON.stringify({
                para_miembro_id: modalCumple.id,
                de_nombre: deNombre,
                mensaje: texto,
                publico: false,
              }),
            });
            if (!res.ok) { const d = await res.json(); throw new Error(d.error || "Error al enviar"); }
          }}
          conCampoDe
          deNombreInicial={saludoDeNombre}
        />
      )}

    </>
  );
}
