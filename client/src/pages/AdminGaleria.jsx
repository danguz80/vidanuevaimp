import { useState, useEffect } from "react";
import axios from "axios";

const API = "https://iglesia-backend.onrender.com";

const CARD = "rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6";
const LABEL = "mb-1 block text-sm font-medium text-slate-700";
const INPUT =
  "block w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-800 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 sm:text-sm";

export default function AdminGaleria() {
  const token = localStorage.getItem("token");
  const headers = { Authorization: `Bearer ${token}` };

  const [albums, setAlbums] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [refreshingId, setRefreshingId] = useState(null);

  const [nombre, setNombre] = useState("");
  const [url, setUrl] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchAlbums = async () => {
    setLoading(true);
    try {
      const { data } = await axios.get(`${API}/api/admin/galeria/albums`, { headers });
      setAlbums(data);
    } catch (err) {
      setError("No se pudieron cargar los álbumes.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAlbums(); }, []); // eslint-disable-line

  const handleAdd = async (e) => {
    e.preventDefault();
    setError(""); setSuccess("");
    setSaving(true);
    try {
      await axios.post(`${API}/api/admin/galeria/albums`, { nombre, url }, { headers });
      setSuccess("Álbum agregado correctamente.");
      setNombre(""); setUrl("");
      fetchAlbums();
    } catch (err) {
      setError(err.response?.data?.error || "Error al agregar álbum.");
    } finally {
      setSaving(false);
    }
  };

  const toggleActivo = async (album) => {
    try {
      await axios.put(`${API}/api/admin/galeria/albums/${album.id}`, { activo: !album.activo }, { headers });
      fetchAlbums();
    } catch (err) {
      setError("Error al actualizar el álbum.");
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("¿Eliminar este álbum de la galería?")) return;
    try {
      await axios.delete(`${API}/api/admin/galeria/albums/${id}`, { headers });
      setSuccess("Álbum eliminado.");
      fetchAlbums();
    } catch (err) {
      setError("Error al eliminar el álbum.");
    }
  };

  const handleRefreshThumbnail = async (id) => {
    setRefreshingId(id);
    setError(""); setSuccess("");
    try {
      await axios.post(`${API}/api/admin/galeria/albums/${id}/refresh-thumbnail`, {}, { headers });
      setSuccess("Miniatura actualizada.");
      fetchAlbums();
    } catch (err) {
      setError(err.response?.data?.error || "No se pudo obtener la miniatura automáticamente.");
    } finally {
      setRefreshingId(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-3 py-4 sm:px-6 sm:py-6 space-y-5 sm:space-y-6">
      <p className="text-sm text-slate-600">
        Agrega los álbumes de Google Photos que quieres mostrar. Los visitantes hacen clic y se abre el álbum directamente en Google Photos.
      </p>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-5 lg:items-start">
        {/* Formulario + ayuda */}
        <div className="space-y-4 lg:col-span-2">
          <form onSubmit={handleAdd} className={`${CARD} space-y-4`}>
            <h2 className="text-base font-semibold text-slate-800">Agregar álbum</h2>
            <div>
              <label className={LABEL}>Nombre del álbum</label>
              <input
                type="text"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej: Navidad 2024"
                required
                className={INPUT}
              />
            </div>
            <div>
              <label className={LABEL}>Enlace del álbum</label>
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://photos.google.com/share/..."
                required
                className={INPUT}
              />
            </div>
            {error && <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 break-words">{error}</p>}
            {success && <p className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700 break-words">{success}</p>}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[40px] w-full items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50 sm:w-auto"
            >
              {saving ? "Guardando…" : "Agregar álbum"}
            </button>
          </form>

          <div className="rounded-xl border border-indigo-100 bg-indigo-50 p-4 text-sm text-indigo-900">
            <strong>¿Cómo obtener el enlace del álbum?</strong>
            <ol className="list-decimal ml-4 mt-2 space-y-1">
              <li>Abre el álbum en <a href="https://photos.google.com" target="_blank" rel="noopener noreferrer" className="underline">Google Photos</a></li>
              <li>Clic en el ícono de compartir → <strong>"Crear enlace compartido"</strong></li>
              <li>Copia el enlace y pégalo en el formulario</li>
            </ol>
          </div>
        </div>

        {/* Lista */}
        <section className={`${CARD} lg:col-span-3`}>
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-800">Álbumes configurados</h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">{albums.length}</span>
          </div>
          {loading ? (
            <p className="text-slate-400 text-sm">Cargando…</p>
          ) : albums.length === 0 ? (
            <p className="text-slate-400 text-sm">No hay álbumes configurados todavía.</p>
          ) : (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {albums.map((a) => (
                <li key={a.id} className={`flex flex-col overflow-hidden rounded-lg border ${a.activo ? "border-slate-200" : "border-dashed border-slate-300 bg-slate-50"}`}>
                  <div className="relative aspect-[16/9] w-full bg-slate-100">
                    {a.thumbnail ? (
                      <img src={a.thumbnail} alt={a.nombre} className={`absolute inset-0 h-full w-full object-cover text-transparent ${a.activo ? "" : "opacity-60"}`} />
                    ) : (
                      <div className="absolute inset-0 bg-gradient-to-br from-blue-400 to-indigo-500 flex items-center justify-center">
                        <svg className="w-10 h-10 text-white opacity-70" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                      </div>
                    )}
                    <span className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-xs font-semibold shadow-sm ${a.activo ? "bg-green-100 text-green-700" : "bg-slate-200 text-slate-600"}`}>
                      {a.activo ? "Visible" : "Oculto"}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col gap-3 p-3">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-800 break-words">{a.nombre}</p>
                      <a href={a.url} target="_blank" rel="noopener noreferrer" className="mt-0.5 block text-xs text-indigo-600 hover:underline break-all line-clamp-2">{a.url}</a>
                    </div>
                    <div className="mt-auto grid grid-cols-3 gap-2">
                      <button
                        onClick={() => handleRefreshThumbnail(a.id)}
                        disabled={refreshingId === a.id}
                        className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        title="Obtener portada automáticamente desde Google Photos"
                      >
                        {refreshingId === a.id ? "Cargando…" : "🖼️ Portada"}
                      </button>
                      <button
                        onClick={() => toggleActivo(a)}
                        className={`min-h-[40px] rounded-lg border px-2 py-1.5 text-xs font-medium ${a.activo ? "border-green-200 bg-green-50 text-green-700 hover:bg-green-100" : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"}`}
                        title={a.activo ? "Clic para ocultar" : "Clic para mostrar"}
                      >
                        {a.activo ? "Visible" : "Oculto"}
                      </button>
                      <button
                        onClick={() => handleDelete(a.id)}
                        className="min-h-[40px] rounded-lg border border-rose-200 bg-white px-2 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                      >
                        Eliminar
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
