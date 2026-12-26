import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Music2, Plus, Pencil, Trash2, X, Save, Loader2, Eye, EyeOff, Search, Upload, ArrowLeft, CheckSquare, Square, ListChecks, ChevronUp, ChevronDown, Filter } from "lucide-react";
import ChordProRenderer from "../components/ChordProRenderer";

const API = import.meta.env.VITE_BACKEND_URL;

const BTN_PRIMARY =
  "inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50";
const BTN_SECONDARY =
  "inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50";
const BTN_DANGER =
  "inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-rose-700";
const INPUT =
  "block w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-800 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 sm:text-sm";
const LABEL = "mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500";

const FORM_VACIO = { titulo: "", artista: "", tono: "", tags: "", contenido: "" };

/** Extrae texto de un PDF usando pdfjs-dist (carga dinámica para no penalizar el bundle) */
async function extraerTextoPDF(file) {
  const { default: pdfjsLib } = await import("pdfjs-dist");
  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.min.mjs",
    import.meta.url
  ).href;
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  let texto = "";
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    texto += content.items.map(item => item.str).join(" ") + "\n";
  }
  return texto.trim();
}

/** Detecta si una línea es "texto plano" (no es acorde ni directiva) */
function esLineaPlana(linea) {
  const l = linea.trim();
  if (!l) return false;
  if (l.startsWith("{")) return false;       // directiva ChordPro
  if (/\[[A-G][^\]]*\]/.test(l)) return false; // contiene acorde
  if (l.length > 70) return false;             // probablemente letra larga
  return true;
}

/**
 * Extrae artista del contenido del archivo.
 * - Ignora la línea 1 (es el título en el archivo).
 * - Busca la PRIMERA línea plana a partir de la línea 2.
 * - También intenta directivas {artist:} / {composer:}.
 */
function parsearMetadatos(contenido) {
  const get = (key) => {
    const m = contenido.match(new RegExp(`\\{(?:${key}):\\s*([^}]+)\\}`, "i"));
    return m ? m[1].trim() : "";
  };
  const tono = get("key");
  const artista = get("artist|composer|a") || (() => {
    const lineas = contenido.split("\n");
    // Saltamos la línea 0 (es el título del archivo)
    for (let i = 1; i < Math.min(lineas.length, 6); i++) {
      if (esLineaPlana(lineas[i])) return lineas[i].trim();
    }
    return "";
  })();
  return { artista, tono };
}

export default function AdminChordPro() {
  const navigate = useNavigate();
  const { getToken } = useAuth();
  const [canciones, setCanciones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busqueda, setBusqueda] = useState("");

  // Modal crear/editar
  const [modal, setModal] = useState(null); // null | "nuevo" | { ...cancion }
  const [form, setForm] = useState(FORM_VACIO);
  const [guardando, setGuardando] = useState(false);
  const [errorForm, setErrorForm] = useState(null);

  // Vista previa en modal
  const [preview, setPreview] = useState(false);

  // Vista lectura (click en fila)
  const [vistaCancion, setVistaCancion] = useState(null); // cancion completa
  const [loadingVista, setLoadingVista] = useState(false);
  const [semitonos, setSemitonos] = useState(0);

  // Importar archivos
  const inputRef = useRef(null);
  const [importando, setImportando] = useState(false);
  const [importError, setImportError] = useState(null);

  // Filtros
  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const [filtroTono, setFiltroTono] = useState(null);
  const [filtroArtista, setFiltroArtista] = useState(null);
  const [filtroTag, setFiltroTag] = useState(null);

  const limpiarFiltros = () => { setFiltroTono(null); setFiltroArtista(null); setFiltroTag(null); };
  const filtrosActivos = [filtroTono, filtroArtista, filtroTag].filter(Boolean).length;

  // Valores únicos para chips de filtro
  const tonosUnicos = [...new Set(canciones.map(c => c.tono).filter(Boolean))].sort();
  const artistasUnicos = [...new Set(canciones.map(c => c.artista).filter(Boolean))].sort();
  const tagsUnicos = [...new Set(canciones.flatMap(c =>
    (c.tags || "").split(/[,\s]+/).map(t => t.trim()).filter(Boolean)
  ))].sort();

  // Selección para borrado en lote
  const [modoSeleccion, setModoSeleccion] = useState(false);
  const [seleccionados, setSeleccionados] = useState(new Set());
  const [borrandoLote, setBorrandoLote] = useState(false);

  const activarSeleccion = () => setModoSeleccion(true);
  const salirSeleccion = () => { setModoSeleccion(false); setSeleccionados(new Set()); };

  // Confirmar borrado individual
  const [borrandoId, setBorrandoId] = useState(null);

  const hdrs = () => ({ Authorization: `Bearer ${getToken()}`, "Content-Type": "application/json" });

  const cargar = async () => {
    setLoading(true);
    try {
      const r = await fetch(`${API}/api/chordpro`, { headers: hdrs() });
      setCanciones(await r.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { cargar(); }, []);

  const abrirNuevo = () => {
    setForm(FORM_VACIO);
    setErrorForm(null);
    setPreview(false);
    setModal("nuevo");
  };

  const verCancion = async (c) => {
    setSemitonos(0);
    setLoadingVista(true);
    setVistaCancion(null);
    const r = await fetch(`${API}/api/chordpro/${c.id}`, { headers: hdrs() });
    const data = await r.json();
    setVistaCancion(data);
    setLoadingVista(false);
  };

  const abrirEditar = async (cancion) => {
    setPreview(false);
    setErrorForm(null);
    // Cargar contenido completo
    const r = await fetch(`${API}/api/chordpro/${cancion.id}`, { headers: hdrs() });
    const data = await r.json();
    setForm({ titulo: data.titulo, artista: data.artista || "", tono: data.tono || "", tags: data.tags || "", contenido: data.contenido });
    setModal(data);
  };

  const cerrarModal = () => { setModal(null); setErrorForm(null); };

  const guardar = async () => {
    if (!form.titulo.trim()) { setErrorForm("El título es obligatorio"); return; }
    if (!form.contenido.trim()) { setErrorForm("El contenido ChordPro no puede estar vacío"); return; }
    setGuardando(true);
    setErrorForm(null);
    try {
      const esEdicion = modal && modal !== "nuevo";
      const url = esEdicion ? `${API}/api/chordpro/${modal.id}` : `${API}/api/chordpro`;
      const r = await fetch(url, {
        method: esEdicion ? "PUT" : "POST",
        headers: hdrs(),
        body: JSON.stringify(form),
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
    await fetch(`${API}/api/chordpro/${id}`, { method: "DELETE", headers: hdrs() });
    setBorrandoId(null);
    await cargar();
  };

  const borrarSeleccionados = async () => {
    const ids = Array.from(seleccionados);
    await fetch(`${API}/api/chordpro`, {
      method: "DELETE",
      headers: hdrs(),
      body: JSON.stringify({ ids }),
    });
    setSeleccionados(new Set());
    setBorrandoLote(false);
    await cargar();
  };

  const toggleSeleccion = (id) => {
    setSeleccionados(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const toggleTodos = () => {
    if (seleccionados.size === cancionesFiltradas.length) {
      setSeleccionados(new Set());
    } else {
      setSeleccionados(new Set(cancionesFiltradas.map(c => c.id)));
    }
  };

  /** Importar uno o varios archivos .txt / .cho / .pdf */
  const importarArchivos = async (files) => {
    if (!files?.length) return;
    setImportando(true);
    setImportError(null);
    let importados = 0;
    const errores = [];
    for (const file of Array.from(files)) {
      try {
        let contenido = "";
        const ext = file.name.split(".").pop().toLowerCase();
        if (ext === "pdf") {
          contenido = await extraerTextoPDF(file);
        } else {
          // .txt y .cho: texto plano
          contenido = await file.text();
        }
        if (!contenido.trim()) { errores.push(`${file.name}: archivo vacío`); continue; }
        // Título siempre desde el nombre del archivo
        const titulo = file.name.replace(/\.[^.]+$/, "");
        const meta = parsearMetadatos(contenido);
        const r = await fetch(`${API}/api/chordpro`, {
          method: "POST",
          headers: hdrs(),
          body: JSON.stringify({ titulo, artista: "", tono: meta.tono, tags: ext === "cho" ? "cho" : "", contenido }),
        });
        if (!r.ok) { const d = await r.json(); errores.push(`${file.name}: ${d.error}`); continue; }
        importados++;
      } catch (e) {
        errores.push(`${file.name}: ${e.message}`);
      }
    }
    await cargar();
    setImportando(false);
    if (errores.length) setImportError(`Importados: ${importados}. Errores: ${errores.join(" | ")}`);
    else if (importados > 0) setImportError(`✓ ${importados} canción${importados > 1 ? "es" : ""} importada${importados > 1 ? "s" : ""} correctamente`);
    if (inputRef.current) inputRef.current.value = "";
  };

  const cancionesFiltradas = canciones.filter(c => {
    const q = busqueda.toLowerCase();
    const matchSearch = !q ||
      c.titulo.toLowerCase().includes(q) ||
      (c.artista || "").toLowerCase().includes(q) ||
      (c.tono || "").toLowerCase().includes(q) ||
      (c.tags || "").toLowerCase().includes(q);
    const matchTono = !filtroTono || (c.tono || "") === filtroTono;
    const matchArtista = !filtroArtista || (c.artista || "") === filtroArtista;
    const matchTag = !filtroTag || (c.tags || "").split(/[,\s]+/).map(t => t.trim()).includes(filtroTag);
    return matchSearch && matchTono && matchArtista && matchTag;
  });

  const todosSeleccionados = cancionesFiltradas.length > 0 && seleccionados.size === cancionesFiltradas.length;

  return (
    <>
      <div className="mx-auto w-full max-w-5xl px-3 py-4 sm:px-6 sm:py-6 space-y-4 sm:space-y-5">
        {/* Barra de acciones */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <button
              onClick={() => navigate("/admin/musica")}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-slate-600 hover:bg-white hover:text-slate-800 transition"
              title="Volver a Música"
            >
              <ArrowLeft size={18} /> Música
            </button>
            <span className="text-slate-300">/</span>
            <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-slate-800">
              <Music2 size={16} className="shrink-0 text-indigo-600" />
              Canciones (ChordPro)
              {!loading && <span className="ml-1 rounded-full bg-white px-2 py-0.5 text-xs font-medium text-slate-500 ring-1 ring-slate-200">{canciones.length}</span>}
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2 sm:flex sm:items-center">
            {/* Importar */}
            <input
              ref={inputRef}
              type="file"
              accept=".txt,.cho,.pdf"
              multiple
              className="hidden"
              onChange={e => importarArchivos(e.target.files)}
            />
            <button
              onClick={() => { setImportError(null); inputRef.current?.click(); }}
              disabled={importando}
              className={`${BTN_SECONDARY} px-2 sm:px-4`}
              title="Importar .txt, .cho o .pdf"
            >
              {importando ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
              {importando ? "Importando..." : "Importar"}
            </button>
            {!modoSeleccion ? (
              <button
                onClick={activarSeleccion}
                className={`${BTN_SECONDARY} px-2 sm:px-4`}
                title="Activar modo selección"
              >
                <ListChecks size={15} /> Seleccionar
              </button>
            ) : (
              <button
                onClick={salirSeleccion}
                className={`${BTN_SECONDARY} bg-slate-100 px-2 sm:px-4`}
              >
                <X size={15} /> Cancelar
              </button>
            )}
            <button
              onClick={abrirNuevo}
              className={`${BTN_PRIMARY} px-2 sm:px-4`}
            >
              <Plus size={16} className="shrink-0" /> <span className="truncate"><span className="hidden sm:inline">Nueva canción</span><span className="sm:hidden">Nueva</span></span>
            </button>
          </div>
        </div>

        {/* Mensaje de importación */}
        {importError && (
          <div className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${importError.startsWith("✓") ? "border-green-200 bg-green-50 text-green-700" : "border-amber-200 bg-amber-50 text-amber-700"}`}>
            <span className="min-w-0 break-words">{importError}</span>
            <button onClick={() => setImportError(null)} className="flex-shrink-0 opacity-60 hover:opacity-100" aria-label="Cerrar">
              <X size={15} />
            </button>
          </div>
        )}

        {/* Buscador + filtros + borrar seleccionados */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap sm:gap-3">
            <div className="relative w-full sm:flex-1">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={busqueda}
                onChange={e => setBusqueda(e.target.value)}
                placeholder="Buscar por título, artista, tono o etiqueta..."
                aria-label="Buscar canciones"
                className={`${INPUT} pl-9`}
              />
            </div>
            <button
              onClick={() => setMostrarFiltros(v => !v)}
              className={`inline-flex min-h-[40px] flex-1 sm:flex-none items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition border ${
                mostrarFiltros || filtrosActivos > 0
                  ? "bg-indigo-50 border-indigo-300 text-indigo-700"
                  : "bg-white border-slate-300 text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Filter size={15} />
              Filtros
              {filtrosActivos > 0 && (
                <span className="bg-indigo-600 text-white text-xs font-bold rounded-full w-4 h-4 flex items-center justify-center leading-none">
                  {filtrosActivos}
                </span>
              )}
            </button>
            {modoSeleccion && seleccionados.size > 0 && (
              <button
                onClick={() => setBorrandoLote(true)}
                className={`${BTN_DANGER} flex-1 sm:flex-none`}
              >
                <Trash2 size={15} /> Borrar {seleccionados.size}
              </button>
            )}
          </div>

          {/* Panel de filtros */}
          {mostrarFiltros && (
            <div className="bg-white border border-slate-200 shadow-sm rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Filtros activos</p>
                {filtrosActivos > 0 && (
                  <button
                    onClick={limpiarFiltros}
                    className="text-xs text-red-500 hover:text-red-700 font-medium transition flex items-center gap-1"
                  >
                    <X size={12} /> Limpiar todo
                  </button>
                )}
              </div>

              {/* Tono */}
              {tonosUnicos.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs text-gray-400 font-medium">Tono</p>
                  <div className="flex flex-wrap gap-1.5">
                    {tonosUnicos.map(t => (
                      <button
                        key={t}
                        onClick={() => setFiltroTono(prev => prev === t ? null : t)}
                        className={`min-h-[36px] max-w-full break-words px-3 py-1 rounded-lg text-xs font-semibold transition border ${
                          filtroTono === t
                            ? "bg-indigo-600 border-indigo-600 text-white"
                            : "bg-slate-50 border-slate-200 text-slate-600 hover:border-indigo-300 hover:text-indigo-700"
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Artista */}
              {artistasUnicos.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs text-gray-400 font-medium">Artista</p>
                  <div className="flex flex-wrap gap-1.5">
                    {artistasUnicos.map(a => (
                      <button
                        key={a}
                        onClick={() => setFiltroArtista(prev => prev === a ? null : a)}
                        className={`min-h-[36px] max-w-full break-words px-3 py-1 rounded-lg text-xs font-semibold transition border ${
                          filtroArtista === a
                            ? "bg-indigo-600 border-indigo-600 text-white"
                            : "bg-slate-50 border-slate-200 text-slate-600 hover:border-indigo-300 hover:text-indigo-700"
                        }`}
                      >
                        {a}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Etiquetas */}
              {tagsUnicos.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs text-gray-400 font-medium">Etiqueta</p>
                  <div className="flex flex-wrap gap-1.5">
                    {tagsUnicos.map(tag => (
                      <button
                        key={tag}
                        onClick={() => setFiltroTag(prev => prev === tag ? null : tag)}
                        className={`min-h-[36px] max-w-full break-words px-3 py-1 rounded-lg text-xs font-semibold transition border ${
                          filtroTag === tag
                            ? "bg-amber-500 border-amber-500 text-white"
                            : "bg-gray-50 border-gray-200 text-gray-600 hover:border-amber-300 hover:text-amber-700"
                        }`}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {tonosUnicos.length === 0 && artistasUnicos.length === 0 && tagsUnicos.length === 0 && (
                <p className="text-sm text-gray-400 text-center py-2">No hay metadatos disponibles para filtrar</p>
              )}
            </div>
          )}

          {/* Chips de filtros activos (visibles aunque el panel esté cerrado) */}
          {!mostrarFiltros && filtrosActivos > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {filtroTono && (
                <span className="flex items-center gap-1 bg-indigo-100 text-indigo-700 text-xs font-semibold px-2.5 py-1 rounded-lg">
                  Tono: {filtroTono}
                  <button onClick={() => setFiltroTono(null)} className="hover:text-indigo-900"><X size={11} /></button>
                </span>
              )}
              {filtroArtista && (
                <span className="flex items-center gap-1 bg-indigo-100 text-indigo-700 text-xs font-semibold px-2.5 py-1 rounded-lg">
                  Artista: {filtroArtista}
                  <button onClick={() => setFiltroArtista(null)} className="hover:text-indigo-900"><X size={11} /></button>
                </span>
              )}
              {filtroTag && (
                <span className="flex items-center gap-1 bg-amber-100 text-amber-700 text-xs font-semibold px-2.5 py-1 rounded-lg">
                  Tag: {filtroTag}
                  <button onClick={() => setFiltroTag(null)} className="hover:text-amber-900"><X size={11} /></button>
                </span>
              )}
            </div>
          )}
        </div>

        {/* Lista */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm divide-y divide-slate-100 overflow-hidden">
          {/* Fila de cabecera con "seleccionar todas" — solo en modo selección */}
          {!loading && modoSeleccion && cancionesFiltradas.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 sm:px-5 py-2 bg-slate-50">
              <button onClick={toggleTodos} className="inline-flex min-h-[40px] items-center gap-2 text-sm text-slate-600 hover:text-slate-800 transition">
                {todosSeleccionados
                  ? <CheckSquare size={17} className="text-indigo-600" />
                  : <Square size={17} />}
                <span>{todosSeleccionados ? "Deseleccionar todas" : "Seleccionar todas"}</span>
              </button>
              {seleccionados.size > 0 && (
                <span className="text-xs text-indigo-600 font-medium">{seleccionados.size} seleccionada{seleccionados.size > 1 ? "s" : ""}</span>
              )}
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-gray-400 text-sm">
              <Loader2 size={18} className="animate-spin" /> Cargando...
            </div>
          ) : cancionesFiltradas.length === 0 ? (
            <div className="py-12 text-center text-gray-400 text-sm">
              {busqueda ? "Sin resultados" : "A\u00fan no hay canciones \u2014 agrega la primera"}
            </div>
          ) : (
            cancionesFiltradas.map(c => {
              const selec = seleccionados.has(c.id);
              return (
                <div
                  key={c.id}
                  onClick={() => !modoSeleccion && verCancion(c)}
                  className={`flex items-center gap-3 px-4 py-3 sm:px-5 sm:py-4 transition
                    ${!modoSeleccion ? "cursor-pointer hover:bg-slate-50" : ""}
                    ${selec ? "bg-indigo-50" : ""}`}
                >
                  {modoSeleccion && (
                    <button
                      onClick={e => { e.stopPropagation(); toggleSeleccion(c.id); }}
                      className="flex h-10 w-10 -ml-2 items-center justify-center flex-shrink-0 text-slate-300 hover:text-indigo-500 transition"
                      aria-label={selec ? "Quitar de la selección" : "Seleccionar"}
                    >
                      {selec ? <CheckSquare size={18} className="text-indigo-600" /> : <Square size={18} />}
                    </button>
                  )}
                  <div
                    className="min-w-0 flex-1"
                    onClick={modoSeleccion ? () => toggleSeleccion(c.id) : undefined}
                  >
                    <p className="font-semibold text-slate-800 break-words">{c.titulo}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-slate-500">
                      {c.artista && <span className="break-words">{c.artista}</span>}
                      {c.artista && c.tono && <span className="text-slate-300">·</span>}
                      {c.tono && <span className="rounded bg-indigo-50 px-1.5 text-xs font-semibold text-indigo-700">Tono: {c.tono}</span>}
                      {c.tags && <span className="text-xs text-slate-400 break-words">{c.tags}</span>}
                    </p>
                  </div>
                  {!modoSeleccion && (
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <button
                        onClick={e => { e.stopPropagation(); abrirEditar(c); }}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition"
                        title="Editar"
                        aria-label="Editar"
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        onClick={e => { e.stopPropagation(); setBorrandoId(c.id); }}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                        title="Eliminar"
                        aria-label="Eliminar"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Vista pantalla completa */}
      {(vistaCancion || loadingVista) && (
        <div className="fixed inset-0 bg-white z-[60] flex flex-col">
          {/* Barra superior */}
          <div className="flex-shrink-0 bg-white flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2 sm:px-4 sm:py-3 border-b border-slate-200 shadow-sm">
            <button
              onClick={() => { setVistaCancion(null); setSemitonos(0); }}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 transition flex-shrink-0"
              aria-label="Cerrar vista"
            >
              <ArrowLeft size={22} />
            </button>
            <div className="flex-1 min-w-0">
              <p className="font-bold text-gray-800 truncate">{vistaCancion?.titulo || ""}</p>
              {vistaCancion?.artista && <p className="text-xs text-gray-500 truncate">{vistaCancion.artista}</p>}
            </div>
            {/* Transposición */}
            <div className="order-last sm:order-none flex w-full sm:w-auto items-center justify-center gap-1 bg-slate-100 rounded-lg px-2 py-1 flex-shrink-0">
              <button onClick={() => setSemitonos(s => s - 1)} className="p-2 rounded-lg hover:bg-white transition text-gray-600" title="Bajar semitono">
                <ChevronDown size={18} />
              </button>
              <span className="text-sm font-bold text-indigo-700 w-16 text-center select-none">
                {semitonos === 0 ? "Original" : semitonos > 0 ? `+${semitonos}` : semitonos}
              </span>
              <button onClick={() => setSemitonos(s => s + 1)} className="p-2 rounded-lg hover:bg-white transition text-gray-600" title="Subir semitono">
                <ChevronUp size={18} />
              </button>
              {semitonos !== 0 && (
                <button onClick={() => setSemitonos(0)} className="p-1.5 rounded-lg hover:bg-white transition text-gray-400" title="Restablecer">
                  <X size={14} />
                </button>
              )}
            </div>
            {/* Editar */}
            {vistaCancion && (
              <button
                onClick={() => { setVistaCancion(null); setSemitonos(0); abrirEditar(vistaCancion); }}
                className={`${BTN_PRIMARY} px-3 flex-shrink-0`}
              >
                <Pencil size={14} /> Editar
              </button>
            )}
          </div>

          {/* Contenido scrolleable */}
          <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-8 sm:py-6">
            {loadingVista ? (
              <div className="flex items-center justify-center gap-2 h-full text-gray-400">
                <Loader2 size={24} className="animate-spin" /> Cargando...
              </div>
            ) : (
              <>
                {vistaCancion.tono && (
                  <div className="mb-5">
                    <span className="inline-block bg-indigo-100 text-indigo-700 text-sm font-semibold px-3 py-1 rounded-full">
                      Tono original: {vistaCancion.tono}
                    </span>
                  </div>
                )}
                <ChordProRenderer contenido={vistaCancion.contenido} transponer={semitonos} escala="grande" />
              </>
            )}
          </div>
        </div>
      )}

      {/* Modal crear/editar */}
      {modal !== null && (
        <div className="fixed inset-0 bg-slate-900/50 z-[60] flex items-start justify-center p-3 sm:p-6 overflow-y-auto">
          <div role="dialog" aria-modal="true" className="relative bg-white rounded-xl shadow-xl w-full max-w-3xl mx-auto">
            {/* Header */}
            <div className="sticky top-0 z-10 flex items-center justify-between gap-3 rounded-t-xl bg-white px-4 py-3 sm:px-6 sm:py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-800">
                {modal === "nuevo" ? "Nueva canción" : "Editar canción"}
              </h2>
              <button onClick={cerrarModal} className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600" aria-label="Cerrar">
                <X size={20} />
              </button>
            </div>

            <div className="p-4 sm:p-6 space-y-4">
              {/* Campos de metadatos */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={LABEL}>Título *</label>
                  <input
                    type="text"
                    value={form.titulo}
                    onChange={e => setForm(f => ({ ...f, titulo: e.target.value }))}
                    placeholder="Nombre de la canción"
                    className={INPUT}
                  />
                </div>
                <div>
                  <label className={LABEL}>Artista</label>
                  <input
                    type="text"
                    value={form.artista}
                    onChange={e => setForm(f => ({ ...f, artista: e.target.value }))}
                    placeholder="Ej: Hillsong, Marcos Witt..."
                    className={INPUT}
                  />
                </div>
                <div>
                  <label className={LABEL}>Tono</label>
                  <input
                    type="text"
                    value={form.tono}
                    onChange={e => setForm(f => ({ ...f, tono: e.target.value }))}
                    placeholder="Ej: G, Am, Bb..."
                    className={INPUT}
                  />
                </div>
                <div>
                  <label className={LABEL}>Etiquetas</label>
                  <input
                    type="text"
                    value={form.tags}
                    onChange={e => setForm(f => ({ ...f, tags: e.target.value }))}
                    placeholder="Ej: adoracion, alabanza, coro"
                    className={INPUT}
                  />
                </div>
              </div>

              {/* Contenido ChordPro */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className={`${LABEL} mb-0`}>Contenido ChordPro *</label>
                  <button
                    onClick={() => setPreview(v => !v)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs text-indigo-600 hover:bg-indigo-50 font-semibold transition"
                  >
                    {preview ? <EyeOff size={13} /> : <Eye size={13} />}
                    {preview ? "Editar" : "Vista previa"}
                  </button>
                </div>
                {preview ? (
                  <div className="border border-slate-200 rounded-lg p-3 sm:p-4 min-h-[50vh] bg-white overflow-auto">
                    <ChordProRenderer contenido={form.contenido} />
                  </div>
                ) : (
                  <textarea
                    value={form.contenido}
                    onChange={e => setForm(f => ({ ...f, contenido: e.target.value }))}
                    rows={16}
                    placeholder={`{title: Nombre de la canción}\n{key: G}\n\n[G]Letra de la [C]canción aquí\n[Am]con acordes [G]inline`}
                    className="block w-full min-h-[50vh] sm:min-h-[22rem] rounded-lg border border-slate-300 px-3 py-2 font-mono text-[15px] leading-relaxed sm:text-sm shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 resize-y"
                    spellCheck={false}
                  />
                )}
              </div>

              {errorForm && <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{errorForm}</p>}
            </div>

            <div className="sticky bottom-0 flex flex-col-reverse gap-2 rounded-b-xl border-t border-slate-200 bg-white px-4 py-3 sm:flex-row sm:justify-end sm:px-6">
                <button onClick={cerrarModal} className={BTN_SECONDARY}>
                  Cancelar
                </button>
                <button
                  onClick={guardar}
                  disabled={guardando}
                  className={BTN_PRIMARY}
                >
                  {guardando ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                  {guardando ? "Guardando..." : "Guardar"}
                </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmar borrado individual */}
      {borrandoId && (
        <div className="fixed inset-0 bg-slate-900/50 z-[60] flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div role="dialog" aria-modal="true" className="bg-white rounded-xl shadow-xl p-5 sm:p-6 max-w-sm w-full mx-auto space-y-4">
            <h3 className="text-base font-semibold text-slate-800 break-words">¿Eliminar canción?</h3>
            <p className="text-sm text-gray-500">Esta acción no se puede deshacer.</p>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button onClick={() => setBorrandoId(null)} className={BTN_SECONDARY}>
                Cancelar
              </button>
              <button
                onClick={() => borrar(borrandoId)}
                className={BTN_DANGER}
              >
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmar borrado en lote */}
      {borrandoLote && (
        <div className="fixed inset-0 bg-slate-900/50 z-[60] flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div role="dialog" aria-modal="true" className="bg-white rounded-xl shadow-xl p-5 sm:p-6 max-w-sm w-full mx-auto space-y-4">
            <h3 className="text-base font-semibold text-slate-800 break-words">¿Eliminar {seleccionados.size} canción{seleccionados.size > 1 ? "es" : ""}?</h3>
            <p className="text-sm text-gray-500">Esta acción no se puede deshacer.</p>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button onClick={() => setBorrandoLote(false)} className={BTN_SECONDARY}>
                Cancelar
              </button>
              <button
                onClick={borrarSeleccionados}
                className={BTN_DANGER}
              >
                Eliminar todas
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
