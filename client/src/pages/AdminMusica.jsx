import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { CheckCircle, AlertCircle, Loader2, RefreshCw, Save, Link, ChevronDown, ChevronRight, Music2, ArrowRight, Clock3 } from "lucide-react";

const API = import.meta.env.VITE_BACKEND_URL || "https://iglesia-backend.onrender.com";

export default function AdminMusica() {
  const navigate = useNavigate();
  const { getToken } = useAuth();
  const [estado, setEstado] = useState(null);
  const [loading, setLoading] = useState(true);
  const [shareUrl, setShareUrl] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [guardadoOk, setGuardadoOk] = useState(false);
  const [error, setError] = useState(null);
  const [showRequisitos, setShowRequisitos] = useState(false);
  const [showEstructura, setShowEstructura] = useState(false);
  const [showAuditoria, setShowAuditoria] = useState(false);
  const [auditoria, setAuditoria] = useState([]);
  const [loadingAuditoria, setLoadingAuditoria] = useState(false);

  const hdrs = () => ({ Authorization: `Bearer ${getToken()}` });

  const verificar = async () => {
    setLoading(true);
    try {
      const r = await fetch(`${API}/api/musica/estado`, { headers: hdrs() });
      const data = await r.json();
      setEstado(data);
      if (data.folderId) setShareUrl(data.folderId);
    } catch { setEstado({ configurado: false }); }
    finally { setLoading(false); }
  };

  useEffect(() => { verificar(); }, []);

  const cargarAuditoria = async () => {
    setLoadingAuditoria(true);
    try {
      const r = await fetch(`${API}/api/musica/auditoria?limit=120`, { headers: hdrs() });
      const data = await r.json();
      setAuditoria(Array.isArray(data) ? data : []);
    } catch {
      setAuditoria([]);
    } finally {
      setLoadingAuditoria(false);
    }
  };

  useEffect(() => {
    if (showAuditoria) cargarAuditoria();
  }, [showAuditoria]);

  const labelAccion = (a) => {
    if (a === "delete") return "Borrado";
    if (a === "event_save") return "Guardado de evento";
    if (a === "config_change") return "Cambio de configuración";
    return a;
  };

  const labelTarget = (t) => {
    switch (t) {
      case "planificacion_evento": return "Evento cancionero";
      case "calendario_evento": return "Evento calendario";
      case "secretaria_evento": return "Evento secretaría";
      case "cancion_chordpro": return "Canción";
      case "musica_config": return "Config música";
      case "musica_mixer": return "Config banda/mixer";
      case "musica_guias": return "Guías";
      case "musica_setlist": return "Setlist";
      case "musica_playlist": return "Playlist";
      default: return t || "Recurso";
    }
  };

  const guardar = async () => {
    if (!shareUrl.trim()) return;
    setGuardando(true);
    setError(null);
    setGuardadoOk(false);
    try {
      const r = await fetch(`${API}/api/musica/configurar`, {
        method: "POST",
        headers: { ...hdrs(), "Content-Type": "application/json" },
        body: JSON.stringify({ share_url: shareUrl.trim() }),
      });
      const data = await r.json();
      if (!r.ok) { setError(data.error || "Error al guardar"); return; }
      setGuardadoOk(true);
      await verificar();
    } catch { setError("Error de red al guardar"); }
    finally { setGuardando(false); }
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-3 py-4 sm:px-6 sm:py-6 space-y-5 sm:space-y-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Acceso rápido a Canciones */}
        <button
          onClick={() => navigate("/admin/canciones")}
          className="w-full min-w-0 flex items-center justify-between gap-3 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-xl px-4 py-4 sm:px-6 transition group text-left"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-indigo-600 shadow-sm">
              <Music2 size={20} />
            </span>
            <div className="min-w-0">
              <p className="font-semibold text-indigo-900">Canciones (ChordPro)</p>
              <p className="text-xs text-indigo-600">Gestionar letras y cifrados</p>
            </div>
          </div>
          <ArrowRight size={18} className="shrink-0 text-indigo-400 group-hover:translate-x-1 transition-transform" />
        </button>

        {/* Estado actual */}
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm px-4 py-4 sm:px-6 space-y-2 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Estado</h2>
            <button onClick={verificar} className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition" title="Actualizar" aria-label="Actualizar estado">
              <RefreshCw size={15} />
            </button>
          </div>
          {loading ? (
            <div className="flex items-center gap-2 text-gray-400 text-sm">
              <Loader2 size={16} className="animate-spin" /> Verificando...
            </div>
          ) : estado?.configurado ? (
            <div className="flex items-center gap-2 text-green-600 text-sm font-medium">
              <CheckCircle size={17} /> Carpeta de Google Drive configurada
            </div>
          ) : (
            <div className="flex items-center gap-2 text-amber-600 text-sm font-medium">
              <AlertCircle size={17} /> No configurado — sigue las instrucciones más abajo
            </div>
          )}
        </div>
      </div>

        {/* Formulario */}
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm p-4 sm:p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-800 flex items-center gap-2">
            <Link size={16} className="text-indigo-500" /> Carpeta de Google Drive
          </h2>
          <p className="text-sm text-slate-600">
            Abre <strong>Google Drive</strong> → haz clic derecho sobre la carpeta de música →
            <strong> Compartir</strong> → cambia a <strong>"Cualquier persona con el enlace"</strong>
            (Rol: Lector) → <strong>Copiar enlace</strong> y pégalo aquí.
          </p>
          <input
            type="text"
            value={shareUrl}
            onChange={e => { setShareUrl(e.target.value); setGuardadoOk(false); }}
            placeholder="https://drive.google.com/drive/folders/1BxiMV... o solo el ID"
            aria-label="Enlace o ID de la carpeta de Google Drive"
            className="block w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-800 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 sm:text-sm"
          />
          {error && <p className="text-red-500 text-xs">{error}</p>}
          {guardadoOk && <p className="text-green-600 text-xs font-medium">✓ Carpeta guardada correctamente</p>}
          <button
            onClick={guardar}
            disabled={guardando || !shareUrl.trim()}
            className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50 sm:w-auto"
          >
            {guardando ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
            {guardando ? "Guardando..." : "Guardar carpeta"}
          </button>
        </div>

        {/* Requisitos */}
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <button
            onClick={() => setShowRequisitos(v => !v)}
            className="w-full min-h-[48px] flex items-center justify-between gap-3 px-4 sm:px-6 py-4 text-left hover:bg-slate-50 transition"
          >
            <h2 className="font-semibold text-slate-800">Requisito: GOOGLE_API_KEY en Render</h2>
            {showRequisitos ? <ChevronDown size={16} className="shrink-0 text-gray-400" /> : <ChevronRight size={16} className="shrink-0 text-gray-400" />}
          </button>
          {showRequisitos && (
            <div className="px-4 sm:px-6 pb-6 space-y-3 border-t border-gray-100">
              <p className="text-sm text-gray-500 pt-3">
                Agrega esta variable en <strong>Render → tu servicio → Environment</strong>:
              </p>
              <div className="bg-slate-50 rounded-lg px-4 py-3 font-mono text-sm break-all">
                <span className="text-indigo-600">GOOGLE_API_KEY</span>
                <span className="text-gray-400 text-xs"> # API key de Google Cloud Console</span>
              </div>
              <ol className="text-sm text-gray-600 space-y-2 list-decimal list-outside pl-4">
                <li>Ve a <strong>console.cloud.google.com</strong> → selecciona tu proyecto</li>
                <li><strong>APIs y servicios</strong> → <strong>Credenciales</strong> → <strong>+ Crear credencial</strong> → <strong>Clave de API</strong></li>
                <li>Copia la clave generada → pégala en Render como <code className="bg-gray-100 px-1 rounded">GOOGLE_API_KEY</code></li>
                <li>Activa la <strong>Google Drive API</strong>: APIs y servicios → Biblioteca → busca "Google Drive API" → Activar</li>
              </ol>
            </div>
          )}
        </div>

        {/* Estructura */}
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <button
            onClick={() => setShowEstructura(v => !v)}
            className="w-full min-h-[48px] flex items-center justify-between gap-3 px-4 sm:px-6 py-4 text-left hover:bg-slate-50 transition"
          >
            <h2 className="font-semibold text-slate-800">Estructura de carpetas recomendada</h2>
            {showEstructura ? <ChevronDown size={16} className="shrink-0 text-gray-400" /> : <ChevronRight size={16} className="shrink-0 text-gray-400" />}
          </button>
          {showEstructura && (
            <div className="px-4 sm:px-6 pb-6 border-t border-gray-100">
              <pre className="text-xs text-indigo-600 leading-relaxed font-mono whitespace-pre-wrap pt-3">
{`📁 Musica Iglesia/      ← comparte ESTA carpeta
  📁 Adoración/
      🎵 Tu Gracia Me Alcanza.mp3
      🎵 Santo Espíritu.mp3
  📁 Alabanza/
      🎵 Al Rey de Reyes.mp3
  📁 Coros/
      🎵 ...`}
              </pre>
              <p className="text-xs text-indigo-500 mt-2">
                Cada subcarpeta aparece como categoría en la biblioteca de los miembros.
              </p>
            </div>
          )}
        </div>

        {/* Auditoría */}
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <button
            onClick={() => setShowAuditoria(v => !v)}
            className="w-full min-h-[48px] flex items-center justify-between gap-3 px-4 sm:px-6 py-4 text-left hover:bg-slate-50 transition"
          >
            <h2 className="font-semibold text-slate-800 flex items-center gap-2">
              <Clock3 size={16} className="text-indigo-400" /> Bitácora de cambios y borrados
            </h2>
            {showAuditoria ? <ChevronDown size={16} className="shrink-0 text-gray-400" /> : <ChevronRight size={16} className="shrink-0 text-gray-400" />}
          </button>
          {showAuditoria && (
            <div className="px-4 sm:px-6 pb-6 border-t border-gray-100">
              <div className="pt-3 pb-2 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-gray-500">Incluye borrados, guardados de eventos y cambios de configuración.</p>
                <button
                  onClick={cargarAuditoria}
                  className="inline-flex min-h-[36px] items-center rounded-lg border border-slate-300 bg-white px-3 text-xs text-indigo-600 hover:bg-slate-50 font-medium"
                >
                  Actualizar
                </button>
              </div>

              {loadingAuditoria ? (
                <div className="flex items-center gap-2 text-gray-400 text-sm py-4">
                  <Loader2 size={15} className="animate-spin" /> Cargando bitácora...
                </div>
              ) : auditoria.length === 0 ? (
                <p className="text-sm text-gray-400 py-4">Aún no hay registros.</p>
              ) : (
                <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                  {auditoria.map((row) => {
                    const when = row.created_at ? new Date(row.created_at) : null;
                    const actor = row.actor_name || (row.actor_type === "miembro" ? "Miembro" : "Sistema/Admin");
                    return (
                      <div key={row.id} className="border border-slate-200 rounded-lg p-3 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-semibold">{labelAccion(row.action)}</span>
                          <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-700">{labelTarget(row.target_type)}</span>
                          {row.target_id && <span className="text-gray-500">ID: {row.target_id}</span>}
                        </div>
                        <p className="text-sm text-gray-700 mt-1.5 break-words">
                          <span className="font-medium">Usuario:</span> {actor}
                        </p>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {when ? `${when.toLocaleDateString("es-CL")} ${when.toLocaleTimeString("es-CL")}` : "Sin fecha"}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
    </div>
  );
}

