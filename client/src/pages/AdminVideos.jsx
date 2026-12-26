import React, { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import {
  Video, Plus, Trash2, Save, Clock, Search, Check,
  AlertCircle, Loader2, Youtube, Calendar, ExternalLink, Sparkles, Link2, Unlink, RefreshCw,
} from "lucide-react";

const API = import.meta.env.VITE_BACKEND_URL;

const CARD = "rounded-xl border border-slate-200 bg-white shadow-sm";
const LABEL = "mb-1 block text-sm font-medium text-slate-700";
const INPUT =
  "block w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-800 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 sm:text-sm";
const BTN_PRIMARY =
  "inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50";
const BTN_SECONDARY =
  "inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50";
const BTN_DANGER =
  "inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-rose-700";

export default function AdminVideos() {
  const { getToken } = useAuth();
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState({});
  const [guardandoId, setGuardandoId] = useState(null);
  const [borrandoId, setBorrandoId] = useState(null);
  const [agregando, setAgregando] = useState(false);
  const [nuevoVideo, setNuevoVideo] = useState({ videoId: "", title: "", thumbnail: "", start: "" });
  const [ytEstado, setYtEstado] = useState(null);
  const [conectando, setConectando] = useState(false);
  const [detectandoId, setDetectandoId] = useState(null);

  // Convierte segundos a "H:MM:SS"
  const segsAHms = (s) => {
    const n = Number(s) || 0;
    const h = Math.floor(n / 3600);
    const m = Math.floor((n % 3600) / 60);
    const sec = n % 60;
    return `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  };

  // Convierte "H:MM:SS" o "MM:SS" o número a segundos
  const hmsASegs = (str) => {
    if (!str && str !== 0) return 0;
    const s = String(str).trim();
    if (!s.includes(":")) return Number(s) || 0;
    const parts = s.split(":").map(Number);
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    return 0;
  };
  const [feedback, setFeedback] = useState(null); // { tipo: "ok"|"error", texto }

  // Auto-búsqueda YouTube
  const [busquedaEstado, setBusquedaEstado] = useState(null);
  const [buscando, setBuscando] = useState(false);

  const hdrs = () => ({
    "Content-Type": "application/json",
    Authorization: `Bearer ${getToken()}`,
  });

  const mostrarFeedback = (tipo, texto) => {
    setFeedback({ tipo, texto });
    setTimeout(() => setFeedback(null), 5000);
  };

  const cargar = async () => {
    setLoading(true);
    try {
      const r = await fetch(`${API}/api/sermones`);
      setVideos(await r.json());
    } finally {
      setLoading(false);
    }
  };

  const cargarEstadoBusqueda = async () => {
    try {
      const r = await fetch(`${API}/api/sermones/buscar-youtube`, { headers: hdrs() });
      if (r.ok) setBusquedaEstado(await r.json());
    } catch {}
  };

  const cargarYt = async () => {
    try {
      const r = await fetch(`${API}/api/youtube/oauth/estado`, { headers: hdrs() });
      if (r.ok) setYtEstado(await r.json());
    } catch {}
  };

  useEffect(() => {
    cargar();
    cargarEstadoBusqueda();
    cargarYt();
    // Vuelta desde Google después de conectar la cuenta
    const q = new URLSearchParams(window.location.search);
    if (q.get("youtube") === "conectado") mostrarFeedback("ok", "Cuenta de YouTube conectada. Los inicios se calcularán automáticamente.");
    else if (q.get("youtube") === "error") mostrarFeedback("error", q.get("motivo") || "No se pudo conectar la cuenta de YouTube");
    if (q.get("youtube")) window.history.replaceState(null, "", window.location.pathname);
  }, []);

  /* ── Conexión con YouTube e inicio automático ────────────────────────── */
  const conectarYoutube = async () => {
    setConectando(true);
    try {
      const r = await fetch(`${API}/api/youtube/oauth/url`, { headers: hdrs() });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      window.location.href = d.url;
    } catch (e) {
      mostrarFeedback("error", e.message || "No se pudo iniciar la conexión");
      setConectando(false);
    }
  };

  const desconectarYoutube = async () => {
    if (!window.confirm("¿Desconectar la cuenta de YouTube? Los inicios dejarán de calcularse solos.")) return;
    const r = await fetch(`${API}/api/youtube/oauth`, { method: "DELETE", headers: hdrs() });
    if (r.ok) { mostrarFeedback("ok", "Cuenta desconectada"); cargarYt(); }
    else mostrarFeedback("error", (await r.json().catch(() => ({}))).error || "No se pudo desconectar");
  };

  const detectarInicio = async (videoId) => {
    setDetectandoId(videoId);
    try {
      const r = await fetch(`${API}/api/sermones/${videoId}/detectar-inicio`, { method: "POST", headers: hdrs() });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      if (d.ok) mostrarFeedback("ok", `Inicio calculado: ${segsAHms(d.segundos)}`);
      else mostrarFeedback("error", d.detalle || "No se pudo calcular el inicio");
      setEditing(p => { const n = { ...p }; delete n[videoId]; return n; });
      await cargar();
    } catch (e) {
      mostrarFeedback("error", e.message || "No se pudo calcular el inicio");
    } finally {
      setDetectandoId(null);
    }
  };

  /* ── Buscar en YouTube ahora ─────────────────────────────────────────── */
  const buscarAhora = async () => {
    setBuscando(true);
    try {
      const r = await fetch(`${API}/api/sermones/buscar-youtube`, {
        method: "POST",
        headers: hdrs(),
      });
      const data = await r.json();
      setBusquedaEstado(data);
      if (data.encontrado) {
        mostrarFeedback("ok", `Nuevo video agregado: "${data.titulo}"`);
        await cargar();
      } else if (data.error) {
        mostrarFeedback("error", `Error: ${data.error}`);
      } else {
        mostrarFeedback("ok", data.titulo || "No se encontraron videos nuevos.");
      }
    } catch {
      mostrarFeedback("error", "Error de red al buscar en YouTube.");
    } finally {
      setBuscando(false);
    }
  };

  /* ── CRUD ────────────────────────────────────────────────────────────── */
  const handleInputChange = (videoId, field, value) => {
    setEditing(prev => ({
      ...prev,
      [videoId]: {
        ...videos.find(v => v.videoId === videoId),
        ...prev[videoId],
        [field]: value,
      },
    }));
  };

  const handleSave = async (videoId) => {
    const changes = editing[videoId];
    if (!changes) return;
    setGuardandoId(videoId);
    try {
      const r = await fetch(`${API}/api/sermones/${videoId}`, {
        method: "PUT",
        headers: hdrs(),
        body: JSON.stringify({
          start: hmsASegs(changes.start),
          title: changes.title,
          thumbnail: changes.thumbnail,
          fecha_publicacion: changes.publishedAt,
          sunday_date: changes.sundayDate,
        }),
      });
      if (!r.ok) throw new Error();
      setEditing(p => { const n = { ...p }; delete n[videoId]; return n; });
      mostrarFeedback("ok", "Video actualizado");
      await cargar();
    } catch {
      mostrarFeedback("error", "Error al guardar cambios");
    } finally {
      setGuardandoId(null);
    }
  };

  const handleDelete = async (videoId) => {
    try {
      await fetch(`${API}/api/sermones/${videoId}`, { method: "DELETE", headers: hdrs() });
      setBorrandoId(null);
      mostrarFeedback("ok", "Video eliminado");
      await cargar();
    } catch {
      mostrarFeedback("error", "Error al eliminar el video");
    }
  };

  const handleAdd = async () => {
    if (!nuevoVideo.videoId.trim()) {
      mostrarFeedback("error", "El Video ID de YouTube es obligatorio");
      return;
    }
    setAgregando(true);
    try {
      const r = await fetch(`${API}/api/sermones`, {
        method: "POST",
        headers: hdrs(),
        body: JSON.stringify({
          videoId: nuevoVideo.videoId.trim(),
          title: nuevoVideo.title,
          thumbnail: nuevoVideo.thumbnail,
          start: hmsASegs(nuevoVideo.start),
          fecha_publicacion: new Date().toISOString(),
          sundayDate: new Date().toISOString().split("T")[0],
        }),
      });
      if (!r.ok) throw new Error();
      setNuevoVideo({ videoId: "", title: "", thumbnail: "", start: "" });
      mostrarFeedback("ok", "Video agregado correctamente");
      await cargar();
    } catch {
      mostrarFeedback("error", "Error al agregar el video");
    } finally {
      setAgregando(false);
    }
  };

  /* ── Helpers ─────────────────────────────────────────────────────────── */
  const formatearFecha = (iso) => {
    if (!iso) return "—";
    // pg puede devolver la columna date como objeto Date o como string YYYY-MM-DD o YYYY-MM-DDTHH:mm:ssZ
    const str = (iso instanceof Date ? iso.toISOString() : String(iso)).split("T")[0];
    const [y, m, d] = str.split("-").map(Number);
    if (!y || !m || !d) return "—";
    return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("es-CL", {
      day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
    });
  };

  // Calcula la próxima búsqueda automática en hora Santiago
  const proximaBusqueda = () => {
    try {
      const now = new Date();
      const stg = new Date(now.toLocaleString("en-US", { timeZone: "America/Santiago" }));
      const day = stg.getDay(); // 0=domingo, 1=lunes
      const h = stg.getHours();

      // Días hasta el próximo lunes (1)
      let daysToLunes = (8 - day) % 7; // 1=lunes → 0 días si hoy es lunes
      if (daysToLunes === 0 && h >= 12) daysToLunes = 7; // lunes pasadas 12 → próximo lunes
      const nextLunes = new Date(stg);
      nextLunes.setDate(stg.getDate() + daysToLunes);
      nextLunes.setHours(12, 0, 0, 0);

      return nextLunes.toLocaleDateString("es-CL", {
        weekday: "long", day: "numeric", month: "long",
        hour: "2-digit", minute: "2-digit", timeZone: "America/Santiago",
      });
    } catch {
      return "calculando...";
    }
  };

  /* ── Render ──────────────────────────────────────────────────────────── */
  return (
    <>
      <div className="mx-auto w-full max-w-5xl px-3 py-4 sm:px-6 sm:py-6 space-y-5 sm:space-y-6">

        {/* Feedback */}
        {feedback && (
          <div role="status" className={`flex items-start gap-3 rounded-xl px-4 py-3 text-sm font-medium break-words ${
            feedback.tipo === "ok"
              ? "bg-green-50 text-green-700 border border-green-200"
              : "bg-red-50 text-red-700 border border-red-200"
          }`}>
            {feedback.tipo === "ok" ? <Check size={16} className="mt-0.5 shrink-0" /> : <AlertCircle size={16} className="mt-0.5 shrink-0" />}
            <span className="min-w-0">{feedback.texto}</span>
          </div>
        )}

        {/* ── Panel búsqueda automática ───────────────────────────────────── */}
        <section className={`${CARD} p-4 sm:p-6 space-y-4`}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-600">
                <Youtube size={18} />
              </span>
              <h2 className="text-base font-semibold text-slate-800">Búsqueda automática en YouTube</h2>
            </div>
            <button
              onClick={buscarAhora}
              disabled={buscando}
              className={`${BTN_PRIMARY} w-full sm:w-auto`}
            >
              {buscando ? <Loader2 size={15} className="animate-spin" /> : <Search size={15} />}
              {buscando ? "Buscando..." : "Buscar ahora"}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Horarios */}
            <div className="bg-slate-50 border border-slate-100 rounded-lg p-4 flex items-start gap-3">
              <Clock size={16} className="text-gray-400 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-xs font-semibold text-gray-500 mb-1">Búsquedas programadas</p>
                <p className="text-sm text-gray-700">Lunes 12:00</p>
                <p className="text-xs text-gray-400 mt-1">
                  Próxima: {proximaBusqueda()}
                </p>
              </div>
            </div>

            {/* Última búsqueda */}
            <div className="bg-slate-50 border border-slate-100 rounded-lg p-4 flex items-start gap-3 min-w-0">
              <Calendar size={16} className="text-gray-400 mt-0.5 flex-shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-gray-500 mb-1">Última búsqueda</p>
                {busquedaEstado?.fecha ? (
                  <>
                    <p className="text-sm text-gray-700">
                      {new Date(busquedaEstado.fecha).toLocaleString("es-CL", {
                        timeZone: "America/Santiago",
                        day: "2-digit", month: "short", year: "numeric",
                        hour: "2-digit", minute: "2-digit",
                      })}
                    </p>
                    {busquedaEstado.encontrado && (
                      <p className="text-xs text-green-600 font-medium mt-0.5 break-words">
                        ✓ {busquedaEstado.titulo}
                      </p>
                    )}
                    {!busquedaEstado.encontrado && busquedaEstado.error && (
                      <p className="text-xs text-red-500 mt-0.5 break-words">{busquedaEstado.error}</p>
                    )}
                    {!busquedaEstado.encontrado && !busquedaEstado.error && (
                      <p className="text-xs text-gray-400 mt-0.5 break-words">{busquedaEstado.titulo}</p>
                    )}
                  </>
                ) : (
                  <p className="text-sm text-gray-400">Aún no se ha ejecutado</p>
                )}
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-500 leading-relaxed">
            El sistema busca transmisiones en vivo completadas en los últimos 7 días.
            Cuando encuentra un video nuevo lo agrega y elimina el más antiguo para mantener siempre 3 sermones.
            Usa <strong>"Buscar ahora"</strong> para eventos especiales en cualquier momento.
          </p>
        </section>

        {/* ── Inicio automático del sermón ────────────────────────────────── */}
        <section className={`${CARD} p-4 sm:p-6 space-y-3`}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                <Sparkles size={18} />
              </span>
              <h2 className="text-base font-semibold text-slate-800">Inicio automático del sermón</h2>
            </div>
            {ytEstado?.conectado ? (
              <button onClick={desconectarYoutube} className={`${BTN_SECONDARY} w-full sm:w-auto`}>
                <Unlink size={15} /> Desconectar
              </button>
            ) : ytEstado?.configurado ? (
              <button onClick={conectarYoutube} disabled={conectando} className={`${BTN_PRIMARY} w-full sm:w-auto`}>
                {conectando ? <Loader2 size={15} className="animate-spin" /> : <Link2 size={15} />}
                Conectar cuenta de YouTube
              </button>
            ) : null}
          </div>
          {!ytEstado ? null : ytEstado.conectado ? (
            <p className="text-sm text-slate-600">
              <span className="font-semibold text-green-700">✓ Conectado</span>
              {ytEstado.canal && <> al canal <strong>{ytEstado.canal}</strong></>}.
              El inicio de cada sermón se calcula solo leyendo los subtítulos del video (cuando YouTube los tiene listos,
              normalmente unas horas después del culto). Corrige la hora a mano solo si no quedó bien.
            </p>
          ) : ytEstado.configurado ? (
            <p className="text-sm text-slate-600">
              {ytEstado.error && <span className="block font-medium text-red-600">{ytEstado.error}.</span>}
              Conecta una vez la <strong>cuenta de Google dueña del canal</strong> para que el inicio del sermón se calcule solo.
            </p>
          ) : (
            <p className="text-sm text-slate-600">
              Falta la configuración en el servidor (YOUTUBE_CLIENT_ID y YOUTUBE_CLIENT_SECRET en Render).
              Mientras tanto, ingresa la hora de inicio a mano.
            </p>
          )}
        </section>

        {/* ── Sermones actuales ───────────────────────────────────────────── */}
        <section className={`${CARD} overflow-hidden`}>
          <div className="px-4 py-3 sm:px-6 sm:py-4 border-b border-slate-100 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-800">
              <Video size={18} className="text-indigo-600" /> Sermones actuales
            </h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">{videos.length} de 3</span>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-gray-400">
              <Loader2 size={20} className="animate-spin" /> Cargando...
            </div>
          ) : !videos.length ? (
            <div className="py-12 text-center text-sm text-gray-400">
              No hay sermones registrados
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {videos.map(video => {
                const edit = editing[video.videoId] || {};
                return (
                  <div key={video.videoId} className="p-4 sm:p-6">
                    <div className="flex flex-col gap-4 md:flex-row">
                      {/* Miniatura */}
                      <div className="w-full md:w-56 md:shrink-0">
                        <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-slate-100">
                          {(edit.thumbnail ?? video.thumbnail) ? (
                            <img
                              src={edit.thumbnail ?? video.thumbnail}
                              alt=""
                              className="absolute inset-0 h-full w-full object-cover"
                            />
                          ) : (
                            <div className="absolute inset-0 flex items-center justify-center">
                              <Video size={28} className="text-slate-300" />
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="min-w-0 flex-1 space-y-3">
                        {/* Cabecera del video */}
                        <div className="min-w-0">
                          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{formatearFecha(video.sundayDate)}</p>
                          <p className="mt-0.5 text-sm font-semibold text-slate-800 break-words">
                            {(edit.title ?? video.title) || "Sin título"}
                          </p>
                          <a
                            href={`https://youtube.com/watch?v=${video.videoId}`}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-0.5 inline-flex items-center gap-1 text-xs text-indigo-600 hover:underline break-all"
                          >
                            {video.videoId} <ExternalLink size={11} />
                          </a>
                        </div>

                        {/* Campos editables */}
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div className="sm:col-span-2">
                            <label className={LABEL}>Título</label>
                            <input
                              type="text"
                              value={edit.title ?? video.title ?? ""}
                              onChange={e => handleInputChange(video.videoId, "title", e.target.value)}
                              className={INPUT}
                            />
                          </div>
                          <div>
                            <label className={LABEL}>URL miniatura</label>
                            <input
                              type="text"
                              value={edit.thumbnail ?? video.thumbnail ?? ""}
                              onChange={e => handleInputChange(video.videoId, "thumbnail", e.target.value)}
                              className={INPUT}
                            />
                          </div>
                          <div>
                            <label className={LABEL}>Inicio del sermón (h:mm:ss)</label>
                            <input
                              type="text"
                              value={edit.start !== undefined ? edit.start : segsAHms(video.start)}
                              onChange={e => handleInputChange(video.videoId, "start", e.target.value)}
                              placeholder="0:00:00"
                              className={INPUT}
                              aria-describedby={`inicio-${video.videoId}`}
                            />
                          </div>
                          <div id={`inicio-${video.videoId}`} className="sm:col-span-2 flex flex-col gap-2 rounded-lg bg-slate-50 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                            <div className="min-w-0 text-xs text-slate-600">
                              {video.startOrigen === "auto" ? (
                                <span className="mr-1.5 inline-flex rounded-full bg-green-100 px-2 py-0.5 font-semibold text-green-700">Calculado automáticamente</span>
                              ) : video.startOrigen === "manual" ? (
                                <span className="mr-1.5 inline-flex rounded-full bg-indigo-100 px-2 py-0.5 font-semibold text-indigo-700">Corregido a mano</span>
                              ) : (
                                <span className="mr-1.5 inline-flex rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-700">Pendiente</span>
                              )}
                              <span className="break-words">
                                {video.startDetalle || (video.startOrigen === "manual"
                                  ? "No se recalcula solo; usa «Recalcular» si quieres el automático."
                                  : ytEstado?.conectado ? "Se calculará en cuanto los subtítulos estén listos." : "Conecta la cuenta de YouTube para calcularlo solo.")}
                              </span>
                            </div>
                            {ytEstado?.conectado && (
                              <button
                                onClick={() => detectarInicio(video.videoId)}
                                disabled={detectandoId === video.videoId}
                                className={`${BTN_SECONDARY} shrink-0 min-h-[36px] px-3 py-1.5 text-xs`}
                              >
                                {detectandoId === video.videoId ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
                                {video.startOrigen === "auto" ? "Recalcular" : video.startOrigen === "manual" ? "Recalcular" : "Calcular ahora"}
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
                          <button
                            onClick={() => setBorrandoId(video.videoId)}
                            className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-rose-200 bg-white px-4 py-2 text-sm font-semibold text-rose-600 transition hover:bg-rose-50"
                            title="Eliminar"
                          >
                            <Trash2 size={15} /> Eliminar
                          </button>
                          {editing[video.videoId] && (
                            <button
                              onClick={() => handleSave(video.videoId)}
                              disabled={guardandoId === video.videoId}
                              className={BTN_PRIMARY}
                            >
                              {guardandoId === video.videoId
                                ? <Loader2 size={15} className="animate-spin" />
                                : <Save size={15} />}
                              Guardar
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* ── Agregar manualmente ─────────────────────────────────────────── */}
        <section className={`${CARD} p-4 sm:p-6 space-y-4`}>
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <Plus size={18} />
            </span>
            <h2 className="text-base font-semibold text-slate-800">Agregar video manualmente</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={LABEL}>Video ID de YouTube *</label>
              <input
                type="text"
                value={nuevoVideo.videoId}
                onChange={e => setNuevoVideo(v => ({ ...v, videoId: e.target.value }))}
                placeholder="ej: dQw4w9WgXcQ"
                className={INPUT}
              />
            </div>
            <div>
              <label className={LABEL}>Título</label>
              <input
                type="text"
                value={nuevoVideo.title}
                onChange={e => setNuevoVideo(v => ({ ...v, title: e.target.value }))}
                placeholder="Título del sermón"
                className={INPUT}
              />
            </div>
            <div>
              <label className={LABEL}>URL miniatura</label>
              <input
                type="text"
                value={nuevoVideo.thumbnail}
                onChange={e => setNuevoVideo(v => ({ ...v, thumbnail: e.target.value }))}
                placeholder="https://..."
                className={INPUT}
              />
            </div>
            <div>
              <label className={LABEL}>Inicio del sermón (opcional)</label>
              <input
                type="text"
                value={nuevoVideo.start}
                onChange={e => setNuevoVideo(v => ({ ...v, start: e.target.value }))}
                placeholder="Vacío = se calcula solo"
                className={INPUT}
              />
            </div>
          </div>
          <div className="flex justify-end border-t border-slate-100 pt-4">
            <button
              onClick={handleAdd}
              disabled={agregando}
              className={`${BTN_PRIMARY} w-full sm:w-auto`}
            >
              {agregando ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
              {agregando ? "Agregando..." : "Agregar video"}
            </button>
          </div>
        </section>

      </div>

      {/* Confirmar borrado */}
      {borrandoId && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-slate-900/50 p-3 sm:p-6">
          <div role="dialog" aria-modal="true" className="mx-auto w-full max-w-sm space-y-4 rounded-xl bg-white p-5 shadow-xl sm:p-6">
            <h3 className="text-base font-semibold text-slate-800">¿Eliminar sermón?</h3>
            <p className="text-sm text-slate-500">Esta acción no se puede deshacer.</p>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                onClick={() => setBorrandoId(null)}
                className={BTN_SECONDARY}
              >
                Cancelar
              </button>
              <button
                onClick={() => handleDelete(borrandoId)}
                className={BTN_DANGER}
              >
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
