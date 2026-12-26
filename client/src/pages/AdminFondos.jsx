import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from "recharts";
import { Edit2, Save, X, ChevronDown, ChevronUp, CheckCircle, XCircle, Plus, Trash2 } from "lucide-react";

const API_URL = import.meta.env.VITE_BACKEND_URL || "https://iglesia-backend.onrender.com";
const COLORS = ["#3B82F6", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6"];

const F_CARD = "rounded-xl border border-slate-200 bg-white shadow-sm";
const F_LABEL = "mb-1 block text-xs font-semibold text-slate-600";
const F_INPUT = "w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-800 sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500";
const F_BTN_PRIMARY = "inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60";
const F_BTN_SECONDARY = "inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60";
const F_ICON_BTN = "inline-flex h-10 w-10 items-center justify-center rounded-lg transition sm:h-9 sm:w-9";

export default function AdminFondos() {
  const { getToken } = useAuth();
  const [fondos, setFondos] = useState([]);;
  const [loading, setLoading] = useState(true);
  const [editando, setEditando] = useState(null);
  const [nuevaMeta, setNuevaMeta] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [expandido, setExpandido] = useState(null);
  const [donacionesFondo, setDonacionesFondo] = useState({});
  const [mostrarFormNuevo, setMostrarFormNuevo] = useState(false);
  const [nuevoFondo, setNuevoFondo] = useState({ nombre: "", descripcion: "", meta: "" });
  const [creando, setCreando] = useState(false);

  const cargarFondos = () => {
    const token = getToken();
    fetch(`${API_URL}/api/fondos`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(r => r.json())
      .then(data => {
        setFondos(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  };

  useEffect(() => {
    cargarFondos();
  }, []);

  const iniciarEdicion = (fondo) => {
    setEditando(fondo.id);
    setNuevaMeta(fondo.meta != null ? fondo.meta.toString() : "");
  };

  const cancelarEdicion = () => {
    setEditando(null);
    setNuevaMeta("");
  };

  const guardarMeta = async (fondoId) => {
    if (!nuevaMeta || isNaN(nuevaMeta) || parseFloat(nuevaMeta) <= 0) {
      alert("Ingresa un valor válido para la meta");
      return;
    }
    setGuardando(true);
    try {
      const res = await fetch(`${API_URL}/api/fondos/${fondoId}/meta`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({ meta: parseFloat(nuevaMeta) }),
      });
      if (!res.ok) throw new Error("Error al guardar");
      setEditando(null);
      setNuevaMeta("");
      cargarFondos();
    } catch (e) {
      alert("Error al guardar la meta");
    } finally {
      setGuardando(false);
    }
  };

  const cargarDonaciones = async (fondoId) => {
    try {
      const res = await fetch(`${API_URL}/api/fondos/${fondoId}/donaciones`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      const data = await res.json();
      setDonacionesFondo(prev => ({ ...prev, [fondoId]: Array.isArray(data) ? data : [] }));
    } catch {
      setDonacionesFondo(prev => ({ ...prev, [fondoId]: [] }));
    }
  };

  const toggleDetalle = async (fondoId) => {
    if (expandido === fondoId) {
      setExpandido(null);
      return;
    }
    setExpandido(fondoId);
    await cargarDonaciones(fondoId);
  };

  const confirmarEfectivo = async (donacionId, fondoId) => {
    if (!confirm("¿Confirmar que se recibió el efectivo?")) return;
    try {
      const res = await fetch(`${API_URL}/api/donaciones/${donacionId}/confirmar`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      if (!res.ok) throw new Error();
      await cargarDonaciones(fondoId);
      cargarFondos();
    } catch {
      alert("Error al confirmar la donación.");
    }
  };

  const anularEfectivo = async (donacionId, fondoId) => {
    if (!confirm("¿Anular esta donación en efectivo?")) return;
    try {
      const res = await fetch(`${API_URL}/api/donaciones/${donacionId}/anular`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      if (!res.ok) throw new Error();
      await cargarDonaciones(fondoId);
      cargarFondos();
    } catch {
      alert("Error al anular la donación.");
    }
  };

  const crearFondo = async () => {
    if (!nuevoFondo.nombre.trim()) { alert("El nombre es requerido"); return; }
    setCreando(true);
    try {
      const res = await fetch(`${API_URL}/api/fondos`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` },
        body: JSON.stringify({
          nombre: nuevoFondo.nombre.trim(),
          descripcion: nuevoFondo.descripcion.trim() || null,
          meta: nuevoFondo.meta ? parseFloat(nuevoFondo.meta) : null,
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Error al crear");
      setNuevoFondo({ nombre: "", descripcion: "", meta: "" });
      setMostrarFormNuevo(false);
      cargarFondos();
    } catch (e) {
      alert(e.message);
    } finally {
      setCreando(false);
    }
  };

  const eliminarFondo = async (fondo) => {
    const tieneBalance = parseFloat(fondo.total_disponible || 0) > 0 || parseFloat(fondo.total_pendiente || 0) > 0;
    const msg = tieneBalance
      ? `"${fondo.nombre}" tiene donaciones activas y será desactivado (no se eliminará). ¿Continuar?`
      : `¿Eliminar definitivamente el fondo "${fondo.nombre}"?`;
    if (!confirm(msg)) return;
    try {
      const res = await fetch(`${API_URL}/api/fondos/${fondo.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      if (!res.ok) throw new Error("Error al eliminar");
      cargarFondos();
    } catch (e) {
      alert(e.message);
    }
  };

  const totalDisponible = fondos.reduce((s, f) => s + parseFloat(f.total_disponible || 0), 0);
  const totalPendiente = fondos.reduce((s, f) => s + parseFloat(f.total_pendiente || 0), 0);
  const totalContable = fondos.reduce((s, f) => s + parseFloat(f.total_contable || 0), 0);

  const estadoBadge = (d) => (
    <span className={`inline-block whitespace-nowrap px-2 py-0.5 rounded-full text-xs font-semibold ${
      d.estado === 'confirmado' ? 'bg-green-100 text-green-700' :
      d.estado === 'pendiente' ? 'bg-amber-100 text-amber-700' :
      'bg-red-100 text-red-600'
    }`}>
      {d.estado === 'confirmado' ? '✓ Confirmado' : d.estado === 'pendiente' ? '⏳ Pendiente' : '✗ Anulado'}
    </span>
  );

  const metodoBadge = (d) => (
    <span className={`inline-block whitespace-nowrap px-2 py-0.5 rounded-full text-xs font-semibold ${d.metodo_pago === 'efectivo' ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'}`}>
      {d.metodo_pago === 'efectivo' ? '💵 Efectivo' : '💳 PayPal'}
    </span>
  );

  const accionesEfectivo = (d, fondoId) =>
    d.metodo_pago === 'efectivo' && d.estado === 'pendiente' && (
      <div className="flex gap-1">
        <button
          onClick={() => confirmarEfectivo(d.id, fondoId)}
          title="Confirmar recepción"
          aria-label="Confirmar recepción"
          className={`${F_ICON_BTN} text-green-600 hover:bg-green-50 hover:text-green-800`}
        >
          <CheckCircle size={18} />
        </button>
        <button
          onClick={() => anularEfectivo(d.id, fondoId)}
          title="Anular donación"
          aria-label="Anular donación"
          className={`${F_ICON_BTN} text-rose-500 hover:bg-rose-50 hover:text-rose-700`}
        >
          <XCircle size={18} />
        </button>
      </div>
    );

  return (
    <>
      <div className="mx-auto w-full max-w-6xl px-3 py-4 sm:px-6 sm:py-6 space-y-4 sm:space-y-6">

      {/* Barra de herramientas */}
      <div className={`${F_CARD} p-3 sm:p-4`}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-slate-500">Gestiona las metas y revisa los montos recaudados por fondo.</p>
          <button
            onClick={() => setMostrarFormNuevo(v => !v)}
            className={`${F_BTN_PRIMARY} w-full sm:w-auto shrink-0`}
          >
            <Plus size={16} />
            Nuevo fondo
          </button>
        </div>

        {mostrarFormNuevo && (
          <div className="mt-4 border-t border-slate-100 pt-4 space-y-4">
            <h2 className="font-sans text-base font-semibold text-slate-800">Crear nuevo fondo</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className={F_LABEL}>Nombre *</label>
                <input
                  type="text"
                  value={nuevoFondo.nombre}
                  onChange={e => setNuevoFondo(p => ({ ...p, nombre: e.target.value }))}
                  placeholder="Ej: Instrumentos"
                  className={F_INPUT}
                />
              </div>
              <div>
                <label className={F_LABEL}>Descripción</label>
                <input
                  type="text"
                  value={nuevoFondo.descripcion}
                  onChange={e => setNuevoFondo(p => ({ ...p, descripcion: e.target.value }))}
                  placeholder="Descripción breve (opcional)"
                  className={F_INPUT}
                />
              </div>
              <div>
                <label className={F_LABEL}>Meta ($CLP, opcional)</label>
                <input
                  type="number"
                  inputMode="numeric"
                  value={nuevoFondo.meta}
                  onChange={e => setNuevoFondo(p => ({ ...p, meta: e.target.value }))}
                  placeholder="Ej: 1000000"
                  min="1"
                  className={F_INPUT}
                />
              </div>
            </div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                onClick={() => { setMostrarFormNuevo(false); setNuevoFondo({ nombre: "", descripcion: "", meta: "" }); }}
                className={F_BTN_SECONDARY}
              >
                Cancelar
              </button>
              <button
                onClick={crearFondo}
                disabled={creando}
                className={F_BTN_PRIMARY}
              >
                {creando ? "Creando..." : "Crear fondo"}
              </button>
            </div>
          </div>
        )}
      </div>

      {loading ? (
        <div className={`${F_CARD} flex justify-center py-16`}>
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
          <span className="sr-only">Cargando fondos...</span>
        </div>
      ) : (
        <>
          {/* Resumen general */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
            <div className={`${F_CARD} p-4 sm:p-5 border-l-4 border-l-blue-500 min-w-0`}>
              <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">Saldo disponible</p>
              <p className="text-xs text-slate-500">Dinero efectivamente recibido</p>
              <p className="mt-2 text-xl lg:text-2xl font-bold text-blue-800 tabular-nums break-words">
                ${totalDisponible.toLocaleString("es-CL")} <span className="text-sm font-semibold text-blue-600">CLP</span>
              </p>
            </div>
            <div className={`${F_CARD} p-4 sm:p-5 border-l-4 border-l-amber-500 min-w-0`}>
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">Efectivo pendiente</p>
              <p className="text-xs text-slate-500">Prometido, no entregado aún</p>
              <p className="mt-2 text-xl lg:text-2xl font-bold text-amber-800 tabular-nums break-words">
                ${totalPendiente.toLocaleString("es-CL")} <span className="text-sm font-semibold text-amber-600">CLP</span>
              </p>
            </div>
            <div className={`${F_CARD} p-4 sm:p-5 border-l-4 border-l-green-500 min-w-0`}>
              <p className="text-xs font-semibold uppercase tracking-wide text-green-700">Saldo contable</p>
              <p className="text-xs text-slate-500">Disponible + Pendiente</p>
              <p className="mt-2 text-xl lg:text-2xl font-bold text-green-800 tabular-nums break-words">
                ${totalContable.toLocaleString("es-CL")} <span className="text-sm font-semibold text-green-600">CLP</span>
              </p>
            </div>
          </div>

          {/* Gráfico de distribución */}
          {fondos.some(f => parseFloat(f.total_disponible) > 0) && (
            <section className={`${F_CARD} p-4 sm:p-6`}>
              <h2 className="font-sans text-base font-semibold text-slate-800 mb-2">Distribución — Saldo disponible</h2>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={fondos.filter(f => parseFloat(f.total_disponible) > 0).map(f => ({
                      name: f.nombre,
                      value: parseFloat(f.total_disponible),
                    }))}
                    cx="50%"
                    cy="45%"
                    outerRadius="70%"
                    dataKey="value"
                  >
                    {fondos.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v) => [`$${v.toLocaleString("es-CL")} CLP`, "Disponible"]} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </section>
          )}

          {/* Fondos */}
          <section className="space-y-3 sm:space-y-4">
            <h2 className="font-sans text-base font-semibold text-slate-800 px-1">Fondos ({fondos.length})</h2>
            {fondos.length === 0 && (
              <div className={`${F_CARD} p-6 text-center text-sm text-slate-400 italic`}>No hay fondos activos.</div>
            )}
            {fondos.map((fondo, index) => {
              const pct = parseFloat(fondo.porcentaje) || 0;
              const color = COLORS[index % COLORS.length];
              return (
                <div key={fondo.id} className={`${F_CARD} overflow-hidden`}>
                  <div className="p-4 sm:p-6">
                    {/* Encabezado del fondo */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="w-3.5 h-3.5 rounded-full flex-shrink-0" style={{ backgroundColor: color }} />
                        <h3 className="font-sans text-base sm:text-lg font-bold text-slate-800 break-words min-w-0">{fondo.nombre}</h3>
                      </div>
                      <button
                        onClick={() => eliminarFondo(fondo)}
                        title="Eliminar o desactivar fondo"
                        aria-label="Eliminar o desactivar fondo"
                        className={`${F_ICON_BTN} text-rose-400 hover:bg-rose-50 hover:text-rose-600 shrink-0 -mr-1 -mt-1`}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>

                    {/* Cifras */}
                    <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 lg:grid-cols-6">
                      <div className="min-w-0">
                        <dt className="text-xs text-blue-600 font-semibold">Disponible</dt>
                        <dd className="font-bold text-blue-800 tabular-nums">
                          ${parseFloat(fondo.total_disponible || 0).toLocaleString("es-CL")}
                        </dd>
                      </div>

                      {parseFloat(fondo.total_pendiente || 0) > 0 && (
                        <div className="min-w-0">
                          <dt className="text-xs text-amber-600 font-semibold">Pendiente</dt>
                          <dd className="font-bold text-amber-700 tabular-nums">
                            ${parseFloat(fondo.total_pendiente).toLocaleString("es-CL")}
                          </dd>
                        </div>
                      )}

                      <div className="min-w-0">
                        <dt className="text-xs text-green-600 font-semibold">Contable</dt>
                        <dd className="font-bold text-green-800 tabular-nums">
                          ${parseFloat(fondo.total_contable || 0).toLocaleString("es-CL")}
                        </dd>
                      </div>

                      <div className={`min-w-0 ${editando === fondo.id ? "col-span-2 sm:col-span-1 lg:col-span-2" : ""}`}>
                        <dt className="text-xs text-slate-500 font-semibold">Meta</dt>
                        {editando === fondo.id ? (
                          <dd className="mt-1 flex items-center gap-1">
                            <input
                              type="number"
                              inputMode="numeric"
                              value={nuevaMeta}
                              onChange={e => setNuevaMeta(e.target.value)}
                              className={`${F_INPUT} min-w-0 flex-1`}
                              min="1"
                            />
                            <button
                              onClick={() => guardarMeta(fondo.id)}
                              disabled={guardando}
                              title="Guardar meta"
                              aria-label="Guardar meta"
                              className={`${F_ICON_BTN} text-green-600 hover:bg-green-50 hover:text-green-800 shrink-0`}
                            >
                              <Save size={18} />
                            </button>
                            <button onClick={cancelarEdicion} title="Cancelar" aria-label="Cancelar" className={`${F_ICON_BTN} text-rose-500 hover:bg-rose-50 hover:text-rose-700 shrink-0`}>
                              <X size={18} />
                            </button>
                          </dd>
                        ) : (
                          <dd className="flex items-center gap-1">
                            <span className="font-bold text-slate-800 tabular-nums">
                              {fondo.meta != null
                                ? `$${parseFloat(fondo.meta).toLocaleString("es-CL")}`
                                : <span className="text-slate-400 italic text-sm font-normal">Sin meta</span>}
                            </span>
                            <button
                              onClick={() => iniciarEdicion(fondo)}
                              title="Editar meta"
                              aria-label="Editar meta"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-indigo-500 hover:bg-indigo-50 hover:text-indigo-700 shrink-0"
                            >
                              <Edit2 size={15} />
                            </button>
                          </dd>
                        )}
                      </div>

                      {fondo.meta != null && (
                        <div className="min-w-0">
                          <dt className="text-xs text-slate-500 font-semibold">Progreso</dt>
                          <dd className="font-bold tabular-nums" style={{ color }}>{pct}%</dd>
                        </div>
                      )}

                      <div className="min-w-0">
                        <dt className="text-xs text-slate-500 font-semibold">Donaciones</dt>
                        <dd className="font-bold text-slate-800 tabular-nums">{fondo.cantidad_donaciones}</dd>
                      </div>
                    </dl>

                    {/* Barra de progreso: solo si tiene meta */}
                    {fondo.meta != null && (
                      <div className="mt-4">
                        <div className="bg-slate-100 rounded-full h-3">
                          <div
                            className="h-3 rounded-full transition-all duration-500"
                            style={{ width: `${pct}%`, backgroundColor: color }}
                          />
                        </div>
                        {parseFloat(fondo.total_pendiente || 0) > 0 && fondo.meta != null && (
                          <div className="bg-slate-100 rounded-full h-1.5 mt-1">
                            <div
                              className="h-1.5 rounded-full bg-amber-400 opacity-70"
                              style={{ width: `${Math.min(parseFloat(fondo.total_contable || 0) / parseFloat(fondo.meta) * 100, 100)}%` }}
                            />
                          </div>
                        )}
                        <p className="text-xs text-slate-400 mt-1">
                          Azul: disponible · Amarillo: contable (incluye pendiente)
                        </p>
                      </div>
                    )}

                    <div className="mt-4 border-t border-slate-100 pt-3">
                      <button
                        onClick={() => toggleDetalle(fondo.id)}
                        aria-expanded={expandido === fondo.id}
                        className={`${F_BTN_SECONDARY} w-full sm:w-auto`}
                      >
                        {expandido === fondo.id ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                        {expandido === fondo.id ? "Ocultar donaciones" : "Ver donaciones"}
                      </button>
                    </div>
                  </div>

                  {/* Detalle donaciones */}
                  {expandido === fondo.id && (
                    <div className="border-t border-slate-200 bg-slate-50 p-3 sm:p-6">
                      <h4 className="font-sans text-sm font-semibold text-slate-700 mb-3">Donaciones registradas</h4>
                      {!donacionesFondo[fondo.id] ? (
                        <p className="text-slate-500 text-sm">Cargando...</p>
                      ) : donacionesFondo[fondo.id].length === 0 ? (
                        <p className="text-slate-500 text-sm">No hay donaciones aún para este fondo.</p>
                      ) : (
                        <>
                          {/* Móvil: tarjetas */}
                          <ul className="space-y-2 md:hidden">
                            {donacionesFondo[fondo.id].map(d => (
                              <li key={d.id} className={`rounded-lg border p-3 ${d.estado === 'pendiente' ? 'border-amber-200 bg-amber-50' : 'border-slate-200 bg-white'}`}>
                                <div className="flex items-start justify-between gap-3">
                                  <div className="min-w-0">
                                    <p className="text-sm font-semibold text-slate-800 break-words">{d.nombre_donante || d.payer_name || "Anónimo"}</p>
                                    <p className="text-xs text-slate-500">{new Date(d.fecha).toLocaleDateString("es-CL")}</p>
                                  </div>
                                  <p className="shrink-0 text-right font-bold text-slate-800 tabular-nums">${parseFloat(d.amount_clp).toLocaleString("es-CL")}</p>
                                </div>
                                {d.email && <p className="mt-1 text-xs text-slate-500 break-all">{d.email}</p>}
                                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex flex-wrap gap-1.5">
                                    {metodoBadge(d)}
                                    {estadoBadge(d)}
                                  </div>
                                  {accionesEfectivo(d, fondo.id)}
                                </div>
                              </li>
                            ))}
                          </ul>

                          {/* Escritorio: tabla */}
                          <div className="hidden md:block overflow-x-auto rounded-lg border border-slate-200 bg-white">
                            <table className="w-full text-sm">
                              <thead className="bg-slate-50">
                                <tr className="text-left text-xs uppercase text-slate-500">
                                  <th className="py-2.5 pl-4 pr-3 font-semibold">Donante</th>
                                  <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">Monto CLP</th>
                                  <th className="py-2.5 px-3 font-semibold">Método</th>
                                  <th className="py-2.5 px-3 font-semibold">Estado</th>
                                  <th className="hidden lg:table-cell py-2.5 px-3 font-semibold">Email</th>
                                  <th className="py-2.5 px-3 font-semibold">Fecha</th>
                                  <th className="py-2.5 pl-3 pr-4 font-semibold"><span className="sr-only">Acciones</span></th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {donacionesFondo[fondo.id].map(d => (
                                  <tr key={d.id} className={`hover:bg-slate-50 ${d.estado === 'pendiente' ? 'bg-amber-50' : ''}`}>
                                    <td className="py-2 pl-4 pr-3 text-slate-800 break-words min-w-[9rem]">{d.nombre_donante || d.payer_name || "Anónimo"}</td>
                                    <td className="py-2 px-3 font-semibold text-right tabular-nums whitespace-nowrap">${parseFloat(d.amount_clp).toLocaleString("es-CL")}</td>
                                    <td className="py-2 px-3">{metodoBadge(d)}</td>
                                    <td className="py-2 px-3">{estadoBadge(d)}</td>
                                    <td className="hidden lg:table-cell py-2 px-3 text-slate-600 break-all">{d.email || "-"}</td>
                                    <td className="py-2 px-3 whitespace-nowrap text-slate-600">{new Date(d.fecha).toLocaleDateString("es-CL")}</td>
                                    <td className="py-1 pl-3 pr-4">{accionesEfectivo(d, fondo.id)}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        </>
      )}
    </div>
    </>
  );
}
