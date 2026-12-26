import React, { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";

const backendUrl = import.meta.env.VITE_BACKEND_URL;

export default function AdminMensajes() {
  const [mensajes, setMensajes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [filtro, setFiltro] = useState("pendientes"); // pendientes | respondidos | todos
  const [respondiendo, setRespondiendo] = useState(null); // id del mensaje con el cuadro abierto
  const [textoRespuesta, setTextoRespuesta] = useState("");
  const [enviando, setEnviando] = useState(false);
  const { getToken } = useAuth();

  const authHeaders = () => ({ Authorization: `Bearer ${getToken()}` });

  useEffect(() => {
    const fetchMensajes = async () => {
      try {
        const res = await fetch(`${backendUrl}/api/mensajes`, { headers: authHeaders() });
        if (!res.ok) throw new Error();
        setMensajes(await res.json());
      } catch {
        setError("No se pudieron cargar los mensajes. Vuelve a iniciar sesión e intenta de nuevo.");
      } finally {
        setCargando(false);
      }
    };
    fetchMensajes();
  }, []);

  const handleRespondidoToggle = async (id, nuevoEstado) => {
    try {
      const res = await fetch(`${backendUrl}/api/mensajes/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ respondido: nuevoEstado }),
      });
      if (!res.ok) throw new Error();
      setMensajes((prev) => prev.map((m) => (m.id === id ? { ...m, respondido: nuevoEstado } : m)));
    } catch {
      alert("No se pudo actualizar el mensaje.");
    }
  };

  const handleEliminar = async (id) => {
    if (!confirm("¿Estás seguro de que quieres eliminar este mensaje?")) return;
    try {
      const res = await fetch(`${backendUrl}/api/mensajes/${id}`, { method: "DELETE", headers: authHeaders() });
      if (!res.ok) throw new Error();
      setMensajes((prev) => prev.filter((m) => m.id !== id));
    } catch {
      alert("No se pudo eliminar el mensaje.");
    }
  };

  const abrirRespuesta = (msg) => {
    setRespondiendo(msg.id);
    setTextoRespuesta("");
  };

  const enviarRespuesta = async (msg) => {
    if (!textoRespuesta.trim()) return;
    if (!confirm(`¿Enviar esta respuesta a ${msg.correo}?`)) return;
    setEnviando(true);
    try {
      const res = await fetch(`${backendUrl}/api/mensajes/${msg.id}/responder`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ respuesta: textoRespuesta }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo enviar la respuesta.");
      setMensajes((prev) => prev.map((m) => (m.id === msg.id ? { ...m, ...data } : m)));
      setRespondiendo(null);
      setTextoRespuesta("");
      alert(`Respuesta enviada a ${msg.correo}`);
    } catch (e) {
      alert(e.message);
    } finally {
      setEnviando(false);
    }
  };

  const formatearFecha = (fechaIso) => (fechaIso ? new Date(fechaIso).toLocaleString("es-CL") : "");

  const pendientes = mensajes.filter((m) => !m.respondido).length;
  const visibles = mensajes.filter((m) =>
    filtro === "todos" ? true : filtro === "pendientes" ? !m.respondido : m.respondido
  );

  const conteo = {
    pendientes,
    respondidos: mensajes.length - pendientes,
    todos: mensajes.length,
  };

  return (
    <div className="mx-auto w-full max-w-4xl px-3 py-4 sm:px-6 sm:py-6 space-y-4 sm:space-y-5">
      {/* Barra de filtros */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-4">
        <p className="px-1 text-sm text-slate-600">
          {pendientes === 0 ? "No hay mensajes pendientes" : `${pendientes} pendiente${pendientes === 1 ? "" : "s"} de respuesta`}
        </p>
        <div className="grid grid-cols-3 gap-1.5 sm:flex sm:gap-2" role="tablist" aria-label="Filtrar mensajes">
          {[
            ["pendientes", "Pendientes"],
            ["respondidos", "Respondidos"],
            ["todos", "Todos"],
          ].map(([v, label]) => (
            <button
              key={v}
              role="tab"
              aria-selected={filtro === v}
              onClick={() => setFiltro(v)}
              className={`inline-flex min-h-[40px] min-w-0 items-center justify-center gap-2 whitespace-nowrap rounded-full px-2 text-sm sm:px-4 font-medium transition ${
                filtro === v ? "bg-indigo-600 text-white shadow-sm" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {label}
              <span className={`hidden rounded-full px-1.5 text-xs min-[400px]:inline ${filtro === v ? "bg-white/20" : "bg-white text-slate-500"}`}>
                {conteo[v]}
              </span>
            </button>
          ))}
        </div>
      </div>

      {cargando && <p className="py-8 text-center text-slate-500">Cargando...</p>}
      {error && <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-center text-rose-700">{error}</p>}
      {!cargando && !error && visibles.length === 0 && (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white py-10 text-center text-slate-400">No hay mensajes en esta vista.</p>
      )}

      <div className="space-y-4">
        {visibles.map((msg) => (
          <article
            key={msg.id}
            className={`rounded-xl border bg-white p-4 shadow-sm sm:p-6 ${msg.respondido ? "border-slate-200" : "border-indigo-200 ring-1 ring-indigo-100"}`}
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <p className="font-semibold text-slate-900 break-words">{msg.nombre}</p>
                <a href={`mailto:${msg.correo}`} className="text-sm text-indigo-600 hover:underline break-all">{msg.correo}</a>
              </div>
              <div className="flex shrink-0 items-center gap-2 sm:flex-col sm:items-end sm:gap-1">
                <span
                  className={`inline-block text-xs font-medium px-2 py-0.5 rounded-full ${
                    msg.respondido ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"
                  }`}
                >
                  {msg.respondido ? "Respondido" : "Pendiente"}
                </span>
                <p className="text-xs text-slate-500">{formatearFecha(msg.fecha)}</p>
              </div>
            </div>

            <p className="mt-3 rounded-lg bg-slate-50 p-3 text-slate-800 whitespace-pre-wrap break-words">{msg.mensaje}</p>

            {msg.respuesta && (
              <div className="mt-3 rounded-lg bg-green-50 border border-green-200 p-3">
                <p className="text-xs font-semibold text-green-700 mb-1">
                  Respuesta enviada {msg.respondido_en ? `el ${formatearFecha(msg.respondido_en)}` : ""}
                </p>
                <p className="text-sm text-gray-800 whitespace-pre-wrap break-words">{msg.respuesta}</p>
              </div>
            )}

            {respondiendo === msg.id ? (
              <div className="mt-4 border-t border-slate-100 pt-4">
                <label htmlFor={`respuesta-${msg.id}`} className="mb-1 block text-sm font-medium text-slate-700">Tu respuesta</label>
                <textarea
                  id={`respuesta-${msg.id}`}
                  value={textoRespuesta}
                  onChange={(e) => setTextoRespuesta(e.target.value)}
                  rows={6}
                  autoFocus
                  placeholder={`Escribe tu respuesta para ${msg.nombre}...`}
                  className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-base shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 sm:text-sm"
                />
                <p className="text-xs text-slate-500 mt-1 break-words">
                  Se enviará por correo a {msg.correo}, con el saludo y su mensaje original incluidos.
                </p>
                <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                  <button
                    onClick={() => setRespondiendo(null)}
                    disabled={enviando}
                    className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={() => enviarRespuesta(msg)}
                    disabled={enviando || !textoRespuesta.trim()}
                    className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {enviando ? "Enviando..." : "Enviar respuesta"}
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                <button
                  onClick={() => abrirRespuesta(msg)}
                  className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
                >
                  {msg.respuesta ? "Responder de nuevo" : "Responder"}
                </button>
                <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg px-2 text-sm text-slate-600 hover:bg-slate-50">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-indigo-600"
                    checked={!!msg.respondido}
                    onChange={(e) => handleRespondidoToggle(msg.id, e.target.checked)}
                  />
                  Respondido
                </label>
                <button
                  onClick={() => handleEliminar(msg.id)}
                  className="ml-auto inline-flex min-h-[40px] items-center justify-center rounded-lg border border-rose-200 bg-white px-3 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50"
                >
                  Eliminar
                </button>
              </div>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
