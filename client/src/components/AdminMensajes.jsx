import React, { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import AdminNav from "./AdminNav";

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

  return (
    <>
      <AdminNav />
      <div className="p-4 sm:p-6 max-w-4xl mx-auto">
        <h2 className="text-2xl font-bold text-center mb-1">Mensajes Recibidos</h2>
        <p className="text-center text-gray-500 mb-4 text-sm">
          {pendientes === 0 ? "No hay mensajes pendientes" : `${pendientes} pendiente${pendientes === 1 ? "" : "s"} de respuesta`}
        </p>

        <div className="flex justify-center gap-2 mb-6">
          {[
            ["pendientes", "Pendientes"],
            ["respondidos", "Respondidos"],
            ["todos", "Todos"],
          ].map(([v, label]) => (
            <button
              key={v}
              onClick={() => setFiltro(v)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium transition ${
                filtro === v ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {cargando && <p className="text-center text-gray-500">Cargando...</p>}
        {error && <p className="text-center text-red-600">{error}</p>}
        {!cargando && !error && visibles.length === 0 && (
          <p className="text-center text-gray-400">No hay mensajes en esta vista.</p>
        )}

        <div className="space-y-4">
          {visibles.map((msg) => (
            <div
              key={msg.id}
              className={`rounded-xl border p-4 shadow-sm bg-white ${msg.respondido ? "border-gray-200" : "border-blue-300"}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-gray-900">{msg.nombre}</p>
                  <a href={`mailto:${msg.correo}`} className="text-sm text-blue-600 break-all">{msg.correo}</a>
                </div>
                <div className="text-right">
                  <p className="text-xs text-gray-500">{formatearFecha(msg.fecha)}</p>
                  <span
                    className={`inline-block mt-1 text-xs px-2 py-0.5 rounded-full ${
                      msg.respondido ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"
                    }`}
                  >
                    {msg.respondido ? "Respondido" : "Pendiente"}
                  </span>
                </div>
              </div>

              <p className="mt-3 text-gray-800 whitespace-pre-wrap">{msg.mensaje}</p>

              {msg.respuesta && (
                <div className="mt-3 rounded-lg bg-green-50 border border-green-200 p-3">
                  <p className="text-xs font-semibold text-green-700 mb-1">
                    Respuesta enviada {msg.respondido_en ? `el ${formatearFecha(msg.respondido_en)}` : ""}
                  </p>
                  <p className="text-sm text-gray-800 whitespace-pre-wrap">{msg.respuesta}</p>
                </div>
              )}

              {respondiendo === msg.id ? (
                <div className="mt-3">
                  <textarea
                    value={textoRespuesta}
                    onChange={(e) => setTextoRespuesta(e.target.value)}
                    rows={6}
                    autoFocus
                    placeholder={`Escribe tu respuesta para ${msg.nombre}...`}
                    className="w-full border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-400"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Se enviará por correo a {msg.correo}, con el saludo y su mensaje original incluidos.
                  </p>
                  <div className="flex gap-2 mt-2">
                    <button
                      onClick={() => enviarRespuesta(msg)}
                      disabled={enviando || !textoRespuesta.trim()}
                      className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2 rounded-lg text-sm disabled:opacity-50"
                    >
                      {enviando ? "Enviando..." : "Enviar respuesta"}
                    </button>
                    <button
                      onClick={() => setRespondiendo(null)}
                      disabled={enviando}
                      className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2 rounded-lg text-sm"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2 mt-4">
                  <button
                    onClick={() => abrirRespuesta(msg)}
                    className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-1.5 rounded-lg text-sm"
                  >
                    {msg.respuesta ? "Responder de nuevo" : "Responder"}
                  </button>
                  <label className="flex items-center gap-1.5 text-sm text-gray-600 ml-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!!msg.respondido}
                      onChange={(e) => handleRespondidoToggle(msg.id, e.target.checked)}
                    />
                    Respondido
                  </label>
                  <button
                    onClick={() => handleEliminar(msg.id)}
                    className="ml-auto bg-red-50 hover:bg-red-100 text-red-600 px-3 py-1.5 rounded-lg text-sm"
                  >
                    Eliminar
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
