import React, { useState, useEffect, useCallback } from "react";
import { useAuth } from "../context/AuthContext";
import {
  Plus, Trash2, X, Save, Loader2, ArrowLeft,
  FileText, Music2, Tag, ChevronUp, ChevronDown, Download, Pencil, GripVertical, ChevronRight
} from "lucide-react";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import ChordProRenderer from "../components/ChordProRenderer";

const API = import.meta.env.VITE_BACKEND_URL;

const TIPOS_EVENTO = [
  { value: "culto_jueves",  label: "Culto Jueves" },
  { value: "culto_domingo", label: "Culto Domingo" },
  { value: "otro",          label: "Otro..." },
];

function etiquetaTipo(tipo, nombre) {
  if (tipo === "culto_jueves")  return "Culto Jueves";
  if (tipo === "culto_domingo") return "Culto Domingo";
  return nombre || "Evento";
}

function formatFecha(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleDateString("es-CL", { weekday: "long", year: "numeric", month: "long", day: "numeric" })
    + " · " + d.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });
}

function formatFechaCorta(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleDateString("es-CL", { day: "2-digit", month: "2-digit", year: "numeric" })
    + " " + d.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });
}

// Convierte datetime-local value ↔ ISO string
function toInputValue(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// ─── Generador de PDF ─────────────────────────────────────────────────────────
function generarPDF(plan) {
  const titulo = etiquetaTipo(plan.tipo, plan.nombre);
  const fecha  = formatFecha(plan.fecha);

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const margen = 18;
  const ancho  = doc.internal.pageSize.getWidth();
  let y = margen;

  // Cabecera
  doc.setFillColor(109, 40, 217); // violeta
  doc.rect(0, 0, ancho, 28, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.text(titulo, margen, 13);
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.text(fecha, margen, 22);

  y = 36;
  doc.setTextColor(30, 30, 30);

  const items = plan.items || [];
  if (!items.length) {
    doc.setFontSize(10);
    doc.text("Sin elementos en el programa.", margen, y);
  }

  let num = 0;
  for (const item of items) {
    if (y > 270) { doc.addPage(); y = margen; }

    if (item.tipo === "etiqueta") {
      // Separador de sección
      y += 4;
      doc.setFillColor(245, 243, 255);
      doc.setDrawColor(109, 40, 217);
      doc.roundedRect(margen - 2, y - 5, ancho - margen * 2 + 4, 9, 2, 2, "FD");
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(109, 40, 217);
      doc.text(item.texto.toUpperCase(), margen + 2, y + 1);
      doc.setTextColor(30, 30, 30);
      y += 10;
    } else if (item.tipo === "cancion") {
      num++;
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      const lineTitulo = `${num}. ${item.titulo}`;
      doc.text(lineTitulo, margen + 4, y);
      y += 5;
      if (item.artista || item.tono) {
        doc.setFontSize(8.5);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(100, 100, 100);
        const sub = [item.artista, item.tono ? `Tono: ${item.tono}` : ""].filter(Boolean).join("  ·  ");
        doc.text(sub, margen + 7, y);
        doc.setTextColor(30, 30, 30);
        y += 6;
      } else {
        y += 2;
      }
    }
  }

  // Pie
  const totalPages = doc.internal.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFontSize(8);
    doc.setTextColor(160, 160, 160);
    doc.text(`Página ${p} de ${totalPages}`, ancho / 2, 292, { align: "center" });
  }

  const nombreArchivo = `${titulo.replace(/\s+/g, "_")}_${formatFechaCorta(plan.fecha).replace(/[/:]/g, "-")}.pdf`;
  doc.save(nombreArchivo);
}

// ─── Modal de selector de canciones ──────────────────────────────────────────
function ModalCanciones({ onSeleccionar, onCerrar, hdrs }) {
  const [canciones, setCanciones] = useState([]);
  const [loading, setLoading]     = useState(true);
  const [busqueda, setBusqueda]   = useState("");

  useEffect(() => {
    fetch(`${API}/api/chordpro`, { headers: hdrs() })
      .then(r => r.json())
      .then(d => { setCanciones(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const filtradas = canciones.filter(c =>
    c.titulo.toLowerCase().includes(busqueda.toLowerCase()) ||
    (c.artista || "").toLowerCase().includes(busqueda.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-3 sm:p-6">
      <div className="mx-auto flex max-h-[calc(100dvh-1.5rem)] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-xl sm:max-h-[80vh]">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 sm:px-5">
          <h3 className="font-bold text-gray-800 flex items-center gap-2">
            <Music2 size={17} className="text-violet-500" /> Agregar canción
          </h3>
          <button onClick={onCerrar} aria-label="Cerrar" className="flex h-10 w-10 items-center justify-center rounded-lg text-gray-400 transition hover:bg-slate-100 hover:text-gray-600"><X size={19} /></button>
        </div>
        <div className="px-4 pt-3 pb-2">
          <input
            type="text"
            value={busqueda}
            onChange={e => setBusqueda(e.target.value)}
            placeholder="Buscar canción..."
            autoFocus
            className="min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-2 text-base focus:outline-none focus:ring-2 focus:ring-indigo-400 sm:text-sm"
          />
        </div>
        <div className="overflow-y-auto flex-1 divide-y divide-gray-100 px-2 pb-3">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-gray-400 text-sm">
              <Loader2 size={17} className="animate-spin" /> Cargando...
            </div>
          ) : filtradas.length === 0 ? (
            <p className="text-center text-gray-400 text-sm py-10">Sin resultados</p>
          ) : filtradas.map(c => (
            <button
              key={c.id}
              onClick={() => onSeleccionar(c)}
              className="w-full text-left px-3 py-3 rounded-xl hover:bg-violet-50 transition"
            >
              <p className="break-words text-sm font-semibold text-gray-800">{c.titulo}</p>
              <p className="text-xs text-gray-400">
                {c.artista && <span>{c.artista}</span>}
                {c.artista && c.tono && <span className="mx-1">·</span>}
                {c.tono && <span className="text-violet-600 font-medium">Tono: {c.tono}</span>}
              </p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Editor de programa (lista de items con drag conceptual) ─────────────────
function EditorPrograma({ items, onChange }) {
  const agregar = (nuevoItem) => onChange([...items, nuevoItem]);
  const eliminar = (idx) => onChange(items.filter((_, i) => i !== idx));
  const mover = (idx, dir) => {
    const arr = [...items];
    const target = idx + dir;
    if (target < 0 || target >= arr.length) return;
    [arr[idx], arr[target]] = [arr[target], arr[idx]];
    onChange(arr);
  };

  const [mostrarCanciones, setMostrarCanciones]   = useState(false);
  const [inputEtiqueta, setInputEtiqueta]         = useState("");
  const [mostrarInputEtq, setMostrarInputEtq]     = useState(false);
  const { getToken } = useAuth?.() || {};
  const hdrs = useCallback(() => ({
    Authorization: `Bearer ${getToken ? getToken() : ""}`,
    "Content-Type": "application/json",
  }), [getToken]);

  const agregarEtiqueta = () => {
    if (!inputEtiqueta.trim()) return;
    agregar({ tipo: "etiqueta", texto: inputEtiqueta.trim() });
    setInputEtiqueta("");
    setMostrarInputEtq(false);
  };

  return (
    <div className="space-y-3">
      {/* Lista de items */}
      <div className="space-y-1.5">
        {items.length === 0 && (
          <p className="text-sm text-gray-400 text-center py-4 border-2 border-dashed border-gray-200 rounded-xl">
            El programa está vacío — agrega etiquetas y canciones
          </p>
        )}
        {items.map((item, idx) => (
          <div
            key={idx}
            className={`flex items-center gap-2 rounded-lg px-2 py-2 border sm:px-3 ${
              item.tipo === "etiqueta"
                ? "bg-amber-50 border-amber-200"
                : "bg-white border-gray-200"
            }`}
          >
            <GripVertical size={14} className="text-gray-300 flex-shrink-0" />

            <div className="flex-1 min-w-0">
              {item.tipo === "etiqueta" ? (
                <p className="break-words text-xs font-bold text-amber-600 uppercase tracking-widest">{item.texto}</p>
              ) : (
                <>
                  <p className="break-words text-sm font-semibold text-gray-800">{item.titulo}</p>
                  <p className="break-words text-xs text-gray-400">
                    {item.artista && <span>{item.artista}</span>}
                    {item.artista && item.tono && <span className="mx-1">·</span>}
                    {item.tono && <span className="text-violet-600 font-medium">Tono: {item.tono}</span>}
                  </p>
                </>
              )}
            </div>

            <div className="flex items-center gap-0.5 flex-shrink-0">
              <button onClick={() => mover(idx, -1)} disabled={idx === 0}
                className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-gray-100 text-gray-500 disabled:opacity-30 transition">
                <ChevronUp size={16} />
              </button>
              <button onClick={() => mover(idx, 1)} disabled={idx === items.length - 1}
                className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-gray-100 text-gray-500 disabled:opacity-30 transition">
                <ChevronDown size={16} />
              </button>
              <button onClick={() => eliminar(idx)}
                className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-rose-50 text-gray-500 hover:text-rose-600 transition">
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Botones para agregar */}
      <div className="grid grid-cols-1 gap-2 pt-1 sm:flex sm:flex-wrap">
        {/* Etiqueta */}
        {mostrarInputEtq ? (
          <div className="flex w-full flex-wrap items-center gap-2 sm:flex-nowrap">
            <Tag size={15} className="text-amber-500 flex-shrink-0" />
            <input
              type="text"
              value={inputEtiqueta}
              onChange={e => setInputEtiqueta(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter") agregarEtiqueta(); if (e.key === "Escape") { setMostrarInputEtq(false); setInputEtiqueta(""); }}}
              placeholder="Ej: Alabanza, Oración, Palabra..."
              autoFocus
              className="min-h-[40px] min-w-0 flex-1 rounded-lg border border-amber-300 px-3 py-2 text-base focus:outline-none focus:ring-2 focus:ring-amber-200 sm:text-sm"
            />
            <button onClick={agregarEtiqueta}
              className="min-h-[40px] rounded-lg bg-amber-500 px-4 text-sm font-semibold text-white transition hover:bg-amber-600">
              Agregar
            </button>
            <button onClick={() => { setMostrarInputEtq(false); setInputEtiqueta(""); }}
              aria-label="Cancelar" className="flex h-10 w-10 items-center justify-center rounded-lg text-gray-400 hover:bg-slate-100 hover:text-gray-600">
              <X size={16} />
            </button>
          </div>
        ) : (
          <button
            onClick={() => setMostrarInputEtq(true)}
            className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-amber-300 bg-white px-4 text-sm font-semibold text-amber-700 transition hover:bg-amber-50"
          >
            <Tag size={14} /> Agregar sección
          </button>
        )}

        {/* Canción */}
        <button
          onClick={() => setMostrarCanciones(true)}
          className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-violet-300 bg-white px-4 text-sm font-semibold text-violet-700 transition hover:bg-violet-50"
        >
          <Music2 size={14} /> Agregar canción
        </button>
      </div>

      {mostrarCanciones && (
        <ModalCanciones
          hdrs={hdrs}
          onCerrar={() => setMostrarCanciones(false)}
          onSeleccionar={(c) => {
            agregar({ tipo: "cancion", cancion_id: c.id, titulo: c.titulo, artista: c.artista || "", tono: c.tono || "" });
            setMostrarCanciones(false);
          }}
        />
      )}
    </div>
  );
}

// ─── Componente principal ─────────────────────────────────────────────────────
export default function AdminPlanificacion() {
  const { getToken } = useAuth();
  const hdrs = useCallback(() => ({
    Authorization: `Bearer ${getToken()}`,
    "Content-Type": "application/json",
  }), [getToken]);

  const [planes, setPlanes]     = useState([]);
  const [loading, setLoading]   = useState(true);

  // Modal crear/editar
  const [modal, setModal]       = useState(null); // null | "nuevo" | { ...plan }
  const [form, setForm]         = useState({ fecha: "", tipo: "culto_domingo", nombre: "", items: [] });
  const [guardando, setGuardando] = useState(false);
  const [errorForm, setErrorForm] = useState(null);

  // Vista detalle
  const [vistaPlan, setVistaPlan]         = useState(null);
  const [loadingVista, setLoadingVista]   = useState(false);

  // Vista canción dentro del plan
  const [vistaCancion, setVistaCancion]   = useState(null);
  const [loadingCancion, setLoadingCancion] = useState(false);
  const [semitonos, setSemitonos]         = useState(0);

  // Confirmar borrado
  const [borrandoId, setBorrandoId] = useState(null);

  // Descargando PDF
  const [descargando, setDescargando] = useState(null);

  const cargar = async () => {
    setLoading(true);
    try {
      const r = await fetch(`${API}/api/planificacion`, { headers: hdrs() });
      const data = await r.json();
      setPlanes(Array.isArray(data) ? data : []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { cargar(); }, []);

  const abrirNuevo = () => {
    // Próximo domingo por defecto
    const d = new Date();
    d.setDate(d.getDate() + ((7 - d.getDay()) % 7 || 7));
    d.setHours(11, 0, 0, 0);
    setForm({ fecha: toInputValue(d.toISOString()), tipo: "culto_domingo", nombre: "", items: [] });
    setErrorForm(null);
    setModal("nuevo");
  };

  const abrirEditar = async (plan) => {
    setErrorForm(null);
    const r  = await fetch(`${API}/api/planificacion/${plan.id}`, { headers: hdrs() });
    const d  = await r.json();
    setForm({ fecha: toInputValue(d.fecha), tipo: d.tipo, nombre: d.nombre || "", items: d.items || [] });
    setModal(d);
  };

  const cerrarModal = () => { setModal(null); setErrorForm(null); };

  const guardar = async () => {
    if (!form.fecha) { setErrorForm("La fecha es obligatoria"); return; }
    if (form.tipo === "otro" && !form.nombre.trim()) { setErrorForm("Escribe el nombre del evento"); return; }
    setGuardando(true);
    setErrorForm(null);
    try {
      const esEdicion = modal && modal !== "nuevo";
      const url    = esEdicion ? `${API}/api/planificacion/${modal.id}` : `${API}/api/planificacion`;
      const r      = await fetch(url, {
        method: esEdicion ? "PUT" : "POST",
        headers: hdrs(),
        body: JSON.stringify({ ...form, fecha: new Date(form.fecha).toISOString() }),
      });
      const data = await r.json();
      if (!r.ok) { setErrorForm(data.error || "Error al guardar"); return; }
      await cargar();
      cerrarModal();
    } catch {
      setErrorForm("Error de red");
    } finally {
      setGuardando(false);
    }
  };

  const borrar = async (id) => {
    await fetch(`${API}/api/planificacion/${id}`, {
      method: "DELETE",
      headers: { ...hdrs(), "X-Delete-Confirm": "true" },
    });
    setBorrandoId(null);
    await cargar();
  };

  const verPlan = async (plan) => {
    setLoadingVista(true);
    setVistaPlan(null);
    const r    = await fetch(`${API}/api/planificacion/${plan.id}`, { headers: hdrs() });
    const data = await r.json();
    setVistaPlan(data);
    setLoadingVista(false);
  };

  const verCancion = async (item) => {
    if (!item.cancion_id) return;
    setSemitonos(0);
    setLoadingCancion(true);
    setVistaCancion(null);
    const r    = await fetch(`${API}/api/chordpro/${item.cancion_id}`, { headers: hdrs() });
    const data = await r.json();
    setVistaCancion(data);
    setLoadingCancion(false);
  };

  const descargarPDF = async (plan) => {
    setDescargando(plan.id);
    try {
      // Cargar plan completo (con items)
      const r = await fetch(`${API}/api/planificacion/${plan.id}`, { headers: hdrs() });
      const full = await r.json();
      generarPDF(full);
    } finally {
      setDescargando(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-3 py-4 sm:px-6 sm:py-6 space-y-4 sm:space-y-6">
        {/* Barra de acciones */}
        <section className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-800">Planes de culto</h2>
            <p className="text-sm text-slate-500">
              Arma el programa de cada culto con secciones y canciones, y descárgalo en PDF.
            </p>
          </div>
          <button
            onClick={abrirNuevo}
            className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            <Plus size={16} /> Nuevo plan
          </button>
        </section>

        {/* Lista de planes */}
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3 sm:px-6">
            <h3 className="text-sm font-semibold text-slate-700">Planes</h3>
            {!loading && <span className="text-xs text-slate-500">{planes.length} {planes.length === 1 ? "plan" : "planes"}</span>}
          </div>
          <div className="divide-y divide-slate-100">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-gray-400 text-sm">
              <Loader2 size={18} className="animate-spin" /> Cargando...
            </div>
          ) : planes.length === 0 ? (
            <div className="py-12 text-center text-gray-400 text-sm">
              No hay planes aún — crea el primero
            </div>
          ) : planes.map(plan => (
            <div
              key={plan.id}
              onClick={() => verPlan(plan)}
              className="flex cursor-pointer flex-col gap-2 px-4 py-3 transition hover:bg-slate-50 sm:flex-row sm:items-center sm:gap-3 sm:px-6 sm:py-4"
            >
              <div className="min-w-0 flex-1">
                <p className="break-words font-semibold text-gray-800">{etiquetaTipo(plan.tipo, plan.nombre)}</p>
                <p className="text-sm text-gray-500 first-letter:uppercase">{formatFecha(plan.fecha)}</p>
                {plan.num_items != null && (
                  <span className="mt-1 inline-block rounded-full bg-violet-50 px-2 py-0.5 text-xs font-medium text-violet-700">
                    {plan.num_items} elemento{Number(plan.num_items) === 1 ? "" : "s"}
                  </span>
                )}
              </div>
              <div className="flex flex-shrink-0 items-center gap-2">
                <button
                  onClick={e => { e.stopPropagation(); descargarPDF(plan); }}
                  disabled={descargando === plan.id}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                  title="Descargar PDF"
                >
                  {descargando === plan.id
                    ? <Loader2 size={14} className="animate-spin" />
                    : <Download size={14} />}
                  PDF
                </button>
                <button
                  onClick={e => { e.stopPropagation(); abrirEditar(plan); }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                  title="Editar"
                >
                  <Pencil size={14} /> <span className="sm:sr-only">Editar</span>
                </button>
                <button
                  onClick={e => { e.stopPropagation(); setBorrandoId(plan.id); }}
                  className="ml-auto inline-flex h-10 w-10 items-center justify-center rounded-lg border border-rose-200 bg-white text-rose-600 transition hover:bg-rose-50 sm:ml-0"
                  title="Eliminar"
                  aria-label="Eliminar"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
          </div>
        </section>

      {/* Panel de vista detalle */}
      {(vistaPlan || loadingVista) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6">
          <div className="mx-auto flex max-h-[calc(100dvh-1.5rem)] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-xl sm:max-h-[calc(100dvh-3rem)]">
            {/* Cabecera */}
            <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-slate-200 bg-white px-4 py-3 sm:px-5">
              <button
                onClick={() => setVistaPlan(null)}
                aria-label="Cerrar"
                className="flex h-10 w-10 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 transition flex-shrink-0"
              >
                <X size={20} />
              </button>
              <div className="flex-1 min-w-0">
                <p className="break-words font-bold text-gray-800">
                  {vistaPlan ? etiquetaTipo(vistaPlan.tipo, vistaPlan.nombre) : ""}
                </p>
                {vistaPlan && (
                  <p className="text-xs text-gray-500 first-letter:uppercase">{formatFecha(vistaPlan.fecha)}</p>
                )}
              </div>
              {vistaPlan && (
                <div className="flex w-full items-center justify-end gap-2 sm:w-auto sm:flex-shrink-0">
                  <button
                    onClick={() => descargarPDF(vistaPlan)}
                    disabled={descargando === vistaPlan.id}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                  >
                    {descargando === vistaPlan.id
                      ? <Loader2 size={14} className="animate-spin" />
                      : <Download size={14} />}
                    PDF
                  </button>
                  <button
                    onClick={() => { setVistaPlan(null); abrirEditar(vistaPlan); }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
                  >
                    <Pencil size={14} /> Editar
                  </button>
                </div>
              )}
            </div>

            {/* Contenido */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              {loadingVista ? (
                <div className="flex items-center justify-center gap-2 py-16 text-gray-400">
                  <Loader2 size={20} className="animate-spin" /> Cargando...
                </div>
              ) : (
                <div className="space-y-1.5">
                  {(!vistaPlan.items || vistaPlan.items.length === 0) ? (
                    <p className="text-gray-400 text-sm text-center py-8">Este plan no tiene elementos aún</p>
                  ) : vistaPlan.items.map((item, idx) => (
                    item.tipo === "etiqueta" ? (
                      <div key={idx} className="pt-3 pb-1">
                        <p className="text-xs font-bold text-amber-600 uppercase tracking-widest"
                           style={{ letterSpacing: "0.1em" }}>
                          {item.texto}
                        </p>
                        <div className="h-px bg-amber-100 mt-1" />
                      </div>
                    ) : (
                      <div
                        key={idx}
                        onClick={() => verCancion(item)}
                        className={`flex items-center gap-3 py-2.5 pl-2 pr-2 rounded-xl transition ${
                          item.cancion_id
                            ? "cursor-pointer hover:bg-violet-50 active:bg-violet-100"
                            : ""
                        }`}
                      >
                        <Music2 size={14} className="text-violet-400 flex-shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="break-words text-sm font-semibold text-gray-800">{item.titulo}</p>
                          {(item.artista || item.tono) && (
                            <p className="text-xs text-gray-400">
                              {item.artista && <span>{item.artista}</span>}
                              {item.artista && item.tono && <span className="mx-1">·</span>}
                              {item.tono && <span className="text-violet-600 font-medium">Tono: {item.tono}</span>}
                            </p>
                          )}
                        </div>
                        {item.cancion_id && (
                          <ChevronRight size={14} className="text-gray-300 flex-shrink-0" />
                        )}
                      </div>
                    )
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Vista canción — PANTALLA COMPLETA */}
      {(vistaCancion || loadingCancion) && (
        <div className="fixed inset-0 bg-white z-[60] flex flex-col">
          {/* Barra superior */}
          <div className="flex items-center gap-2 px-3 py-3 border-b border-gray-100 bg-white flex-shrink-0 sm:gap-3 sm:px-4">
            <button
              onClick={() => { setVistaCancion(null); setSemitonos(0); }}
              aria-label="Volver"
              className="flex h-10 w-10 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 active:bg-gray-200 transition flex-shrink-0"
            >
              <ArrowLeft size={22} />
            </button>
            <div className="flex-1 min-w-0">
              <p className="font-bold text-gray-900 text-base leading-tight truncate">{vistaCancion?.titulo || ""}</p>
              {vistaCancion?.artista && (
                <p className="text-sm text-gray-400 truncate">{vistaCancion.artista}</p>
              )}
            </div>
            {/* Transposición */}
            <div className="flex items-center gap-0.5 bg-gray-100 rounded-xl px-1 py-1 flex-shrink-0">
              <button
                onClick={() => setSemitonos(s => s - 1)}
                className="p-2 rounded-lg hover:bg-white active:bg-gray-200 transition text-gray-600"
              >
                <ChevronDown size={18} />
              </button>
              <span className="text-sm font-bold text-violet-700 w-14 text-center select-none sm:w-16">
                {semitonos === 0 ? "Original" : semitonos > 0 ? `+${semitonos}` : semitonos}
              </span>
              <button
                onClick={() => setSemitonos(s => s + 1)}
                className="p-2 rounded-lg hover:bg-white active:bg-gray-200 transition text-gray-600"
              >
                <ChevronUp size={18} />
              </button>
              {semitonos !== 0 && (
                <button
                  onClick={() => setSemitonos(0)}
                  className="p-1.5 rounded-lg hover:bg-white transition text-gray-400"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>

          {/* Contenido scrolleable */}
          <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
            {loadingCancion ? (
              <div className="flex items-center justify-center gap-2 h-full text-gray-400">
                <Loader2 size={24} className="animate-spin" /> Cargando...
              </div>
            ) : (
              <>
                {vistaCancion?.tono && (
                  <div className="mb-5">
                    <span className="inline-block bg-violet-100 text-violet-700 text-sm font-semibold px-3 py-1 rounded-full">
                      Tono original: {vistaCancion.tono}
                    </span>
                  </div>
                )}
                <div className="text-xl leading-relaxed">
                  <ChordProRenderer contenido={vistaCancion?.contenido || ""} transponer={semitonos} escala="grande" />
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Modal crear/editar */}
      {modal !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6">
          <div className="mx-auto flex max-h-[calc(100dvh-1.5rem)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl sm:max-h-[calc(100dvh-3rem)]">
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 sm:px-6 sm:py-4">
              <h2 className="text-lg font-bold text-gray-800">
                {modal === "nuevo" ? "Nuevo plan de evento" : "Editar plan"}
              </h2>
              <button onClick={cerrarModal} aria-label="Cerrar" className="flex h-10 w-10 items-center justify-center rounded-lg text-gray-400 transition hover:bg-slate-100 hover:text-gray-600">
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
              {/* Fecha y hora */}
              <div className="space-y-1">
                <label className="block text-sm font-semibold text-gray-700">Fecha y hora *</label>
                <input
                  type="datetime-local"
                  value={form.fecha}
                  onChange={e => setForm(f => ({ ...f, fecha: e.target.value }))}
                  className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base focus:outline-none focus:ring-2 focus:ring-indigo-400 sm:text-sm"
                />
              </div>

              {/* Tipo de evento */}
              <div className="space-y-1">
                <label className="block text-sm font-semibold text-gray-700">Tipo de evento *</label>
                <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
                  {TIPOS_EVENTO.map(t => (
                    <button
                      key={t.value}
                      onClick={() => setForm(f => ({ ...f, tipo: t.value }))}
                      className={`min-h-[40px] px-4 py-2 rounded-lg text-sm font-semibold border transition ${
                        form.tipo === t.value
                          ? "bg-indigo-600 border-indigo-600 text-white"
                          : "bg-white border-slate-300 text-gray-700 hover:border-indigo-300"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Nombre personalizado (solo si tipo === "otro") */}
              {form.tipo === "otro" && (
                <div className="space-y-1">
                  <label className="block text-sm font-semibold text-gray-700">Nombre del evento *</label>
                  <input
                    type="text"
                    value={form.nombre}
                    onChange={e => setForm(f => ({ ...f, nombre: e.target.value }))}
                    placeholder="Ej: Vigilia, Aniversario, Retiro..."
                    autoFocus
                    className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base focus:outline-none focus:ring-2 focus:ring-indigo-400 sm:text-sm"
                  />
                </div>
              )}

              {/* Programa */}
              <div className="space-y-2">
                <label className="flex items-center gap-1.5 text-sm font-semibold text-gray-700">
                  <FileText size={13} /> Programa del evento
                </label>
                <EditorPrograma
                  items={form.items}
                  onChange={items => setForm(f => ({ ...f, items }))}
                />
              </div>

              {errorForm && <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{errorForm}</p>}
            </div>

            <div className="flex shrink-0 gap-3 border-t border-slate-200 bg-slate-50 px-4 py-3 sm:justify-end sm:px-6">
              <button onClick={cerrarModal}
                className="min-h-[40px] flex-1 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 sm:flex-none">
                Cancelar
              </button>
              <button
                onClick={guardar}
                disabled={guardando}
                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50 sm:flex-none"
              >
                {guardando ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                {guardando ? "Guardando..." : "Guardar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmar borrado */}
      {borrandoId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6">
          <div className="mx-auto w-full max-w-sm space-y-4 rounded-2xl bg-white p-5 shadow-xl sm:p-6">
            <h3 className="font-bold text-gray-800">¿Eliminar este plan?</h3>
            <p className="text-sm text-gray-500">Esta acción no se puede deshacer.</p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setBorrandoId(null)}
                className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">
                Cancelar
              </button>
              <button
                onClick={() => borrar(borrandoId)}
                className="min-h-[40px] rounded-lg bg-rose-600 px-4 text-sm font-semibold text-white transition hover:bg-rose-700">
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
