import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Package, PackagePlus, Plus, Trash2, Save, Loader2, X, Copy, HandHeart, History,
  CheckCircle2, Clock, Search, FileDown, Pencil, UserRound, Home, Phone, MapPin, ChevronDown,
} from "lucide-react";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { useAuth } from "../context/AuthContext";

const API = import.meta.env.VITE_BACKEND_URL;

const MESES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

// ── utilidades de fechas ────────────────────────────────────────────────────
const pad = (n) => String(n).padStart(2, "0");
const mesActual = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
const hoyISO = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const nombreMes = (ym) => { if (!ym) return ""; const [a, m] = ym.split("-"); return `${MESES[+m - 1]} ${a}`; };
const sumarMeses = (ym, n) => { const [a, m] = ym.split("-").map(Number); const d = new Date(a, m - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
const fechaLarga = (iso) => { if (!iso) return ""; const [a, m, d] = iso.split("-"); return `${+d} de ${MESES[+m - 1].toLowerCase()} de ${a}`; };
const fechaCorta = (iso) => { if (!iso) return ""; const [a, m, d] = iso.split("-"); return `${d}/${m}/${a}`; };
const ultimoDia = (ym) => { const [a, m] = ym.split("-").map(Number); return `${ym}-${pad(new Date(a, m, 0).getDate())}`; };

// Granero comienza en 2026: los select muestran desde enero de 2026 hasta 6 meses adelante.
const PRIMER_MES = "2026-01";
function opcionesMeses(extra = []) {
  const set = new Set(extra.filter((m) => m >= PRIMER_MES));
  const inicio = PRIMER_MES;
  const fin = sumarMeses(mesActual(), 6);
  for (let ym = inicio; ym <= fin; ym = sumarMeses(ym, 1)) set.add(ym);
  return [...set].sort().reverse();
}

const fmtCantidad = (c) => {
  const n = Number(c);
  return Number.isInteger(n) ? String(n) : String(n).replace(".", ",");
};
const textoInsumo = (i) => `${fmtCantidad(i.cantidad)}${i.unidad ? " " + i.unidad : ""} ${i.nombre}`.trim();

function tratamiento(m) {
  if (m?.sexo === "masculino") return "Hno.";
  if (m?.sexo === "femenino") return "Hna.";
  return "Hno/a.";
}

// ── estilos comunes ─────────────────────────────────────────────────────────
const card = "rounded-xl border border-slate-200 bg-white shadow-sm";
const inputBase = "min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-800 placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-200 sm:text-sm";
const input = `${inputBase} w-full`;
const label = "mb-1 block text-sm font-medium text-slate-600";
const btnPri = "inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50";
const btnSec = "inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50";
const btnIcono = "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600";

const PESTANAS = [
  { id: "armar", label: "Armar paquetes", corto: "Armar", icon: PackagePlus },
  { id: "distribuir", label: "Distribuir", corto: "Distribuir", icon: HandHeart },
  { id: "historial", label: "Historial e informe", corto: "Historial", icon: History },
];

function SelectMes({ value, onChange, meses, id }) {
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={input}>
      {meses.map((m) => <option key={m} value={m}>{nombreMes(m)}</option>)}
    </select>
  );
}

function Aviso({ tipo = "error", children, onCerrar }) {
  if (!children) return null;
  const c = tipo === "ok" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-700";
  return (
    <div className={`flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${c}`}>
      <span>{children}</span>
      {onCerrar && <button onClick={onCerrar} aria-label="Cerrar aviso" className="shrink-0 opacity-60 hover:opacity-100"><X size={16} /></button>}
    </div>
  );
}

function EstadoEntrega({ entrega }) {
  if (!entrega) return <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">Sin asignar</span>;
  if (entrega.estado === "entregado") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
        <CheckCircle2 size={13} /> Entregado {fechaCorta(entrega.fecha_entrega)}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 ring-1 ring-amber-200">
      <Clock size={13} /> Por entregar
    </span>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// Armar paquetes
// ═════════════════════════════════════════════════════════════════════════════
function TarjetaPaquete({ paquete, onGuardar, onEliminar }) {
  const normalizar = (arr) => (arr || []).map((i) => ({ ...i, cantidad: Number(i.cantidad) }));
  const [insumos, setInsumos] = useState(normalizar(paquete.insumos));
  const [notas, setNotas] = useState(paquete.notas || "");
  const [guardando, setGuardando] = useState(false);
  const [cambios, setCambios] = useState(false);

  useEffect(() => {
    setInsumos(normalizar(paquete.insumos));
    setNotas(paquete.notas || "");
    setCambios(false);
  }, [paquete]);

  const cambiar = (idx, campo, valor) => {
    setInsumos((arr) => arr.map((it, i) => (i === idx ? { ...it, [campo]: valor } : it)));
    setCambios(true);
  };
  const agregar = () => { setInsumos((arr) => [...arr, { nombre: "", cantidad: 1, unidad: "" }]); setCambios(true); };
  const quitar = (idx) => { setInsumos((arr) => arr.filter((_, i) => i !== idx)); setCambios(true); };

  const guardar = async () => {
    setGuardando(true);
    const ok = await onGuardar(paquete.id, { notas, insumos });
    setGuardando(false);
    if (ok) setCambios(false);
  };

  const entregado = paquete.entrega?.estado === "entregado";
  const validos = insumos.filter((i) => String(i.nombre || "").trim()).length;

  return (
    <div className={`${card} flex flex-col`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-100 text-amber-700"><Package size={18} /></span>
          <div>
            <p className="font-bold text-slate-800">Paquete N°{paquete.numero}</p>
            <p className="text-xs text-slate-500">{validos} {validos === 1 ? "insumo" : "insumos"}</p>
          </div>
        </div>
        <EstadoEntrega entrega={paquete.entrega} />
      </div>

      <div className="flex-1 space-y-2 p-4">
        {entregado && (
          <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
            Este paquete ya fue entregado. Si lo cambias, el historial conserva lo que se entregó.
          </p>
        )}
        {insumos.length === 0 && (
          <p className="rounded-lg border-2 border-dashed border-slate-200 py-4 text-center text-sm text-slate-400">
            Sin insumos. Agrega el primero.
          </p>
        )}
        {insumos.map((it, idx) => (
          <div key={idx} className="flex flex-wrap gap-2 rounded-lg bg-slate-50 p-2 sm:flex-nowrap sm:bg-transparent sm:p-0">
            <input
              type="text" aria-label="Insumo" placeholder="Ej: Arroz"
              value={it.nombre} onChange={(e) => cambiar(idx, "nombre", e.target.value)}
              className={`${inputBase} order-1 min-w-0 flex-1 basis-[calc(100%-3rem)] sm:order-3 sm:basis-auto`}
            />
            <button onClick={() => quitar(idx)} className={`${btnIcono} order-2 sm:order-4`} aria-label="Quitar insumo" title="Quitar insumo">
              <Trash2 size={17} />
            </button>
            <input
              type="number" min="0" step="any" inputMode="decimal" aria-label="Cantidad"
              value={it.cantidad} onChange={(e) => cambiar(idx, "cantidad", e.target.value)}
              className={`${inputBase} order-3 w-20 shrink-0 px-2 text-center sm:order-1`}
            />
            <input
              type="text" aria-label="Unidad" placeholder="Unidad (kg, litro…)"
              value={it.unidad || ""} onChange={(e) => cambiar(idx, "unidad", e.target.value)}
              className={`${inputBase} order-4 min-w-0 flex-1 sm:order-2 sm:w-32 sm:flex-none`}
            />
          </div>
        ))}
        <button onClick={agregar} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-indigo-600 hover:bg-indigo-50">
          <Plus size={16} /> Agregar insumo
        </button>
        <div>
          <label className={label}>Notas <span className="font-normal text-slate-400">(opcional)</span></label>
          <textarea
            rows={2} value={notas} onChange={(e) => { setNotas(e.target.value); setCambios(true); }}
            placeholder="Ej: incluye útiles escolares"
            className={`${input} resize-y`}
          />
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-slate-100 px-4 py-3">
        <button
          onClick={() => onEliminar(paquete)}
          disabled={entregado}
          title={entregado ? "No se puede eliminar un paquete entregado" : "Eliminar paquete"}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-rose-600 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Trash2 size={16} /> Eliminar
        </button>
        <button onClick={guardar} disabled={!cambios || guardando} className={btnPri}>
          {guardando ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
          {cambios ? "Guardar cambios" : "Guardado"}
        </button>
      </div>
    </div>
  );
}

function Armar({ mes, setMes, meses, paquetes, cargando, api, recargar }) {
  const [creando, setCreando] = useState(false);
  const [copiando, setCopiando] = useState(false);
  const [msg, setMsg] = useState(null);
  const [aEliminar, setAEliminar] = useState(null);

  const siguiente = (paquetes.reduce((m, p) => Math.max(m, p.numero), 0) || 0) + 1;
  const mesAnterior = sumarMeses(mes, -1);

  const crear = async () => {
    setCreando(true); setMsg(null);
    // El nuevo paquete parte con los mismos insumos del último, para no escribirlos de nuevo
    const ultimo = paquetes[paquetes.length - 1];
    const insumos = (ultimo?.insumos || []).map(({ nombre, cantidad, unidad }) => ({ nombre, cantidad, unidad }));
    const r = await api("POST", "/api/granero/paquetes", { mes, insumos });
    setCreando(false);
    if (r.ok) recargar(); else setMsg({ tipo: "error", texto: r.error });
  };

  const copiar = async () => {
    setCopiando(true); setMsg(null);
    const r = await api("POST", "/api/granero/paquetes/copiar", { desde: mesAnterior, hasta: mes });
    setCopiando(false);
    if (r.ok) { setMsg({ tipo: "ok", texto: `Se copiaron ${r.data.copiados} paquetes de ${nombreMes(mesAnterior)}.` }); recargar(); }
    else setMsg({ tipo: "error", texto: r.error });
  };

  const guardar = async (id, datos) => {
    const r = await api("PUT", `/api/granero/paquetes/${id}`, datos);
    if (!r.ok) { setMsg({ tipo: "error", texto: r.error }); return false; }
    recargar();
    return true;
  };

  const eliminar = async () => {
    const p = aEliminar; setAEliminar(null);
    const r = await api("DELETE", `/api/granero/paquetes/${p.id}`);
    if (r.ok) recargar(); else setMsg({ tipo: "error", texto: r.error });
  };

  return (
    <div className="space-y-4">
      <div className={`${card} flex flex-col gap-3 p-4 sm:flex-row sm:items-end sm:justify-between sm:p-5`}>
        <div className="w-full sm:max-w-xs">
          <label htmlFor="mes-armar" className={label}>Mes</label>
          <SelectMes id="mes-armar" value={mes} onChange={setMes} meses={meses} />
        </div>
        <p className="text-sm text-slate-500">
          {paquetes.length === 0 ? "Este mes todavía no tiene paquetes." : `${paquetes.length} ${paquetes.length === 1 ? "paquete armado" : "paquetes armados"} en ${nombreMes(mes)}.`}
        </p>
      </div>

      <Aviso tipo={msg?.tipo} onCerrar={() => setMsg(null)}>{msg?.texto}</Aviso>

      {cargando ? (
        <div className="flex items-center justify-center gap-2 py-16 text-slate-400"><Loader2 className="animate-spin" size={20} /> Cargando…</div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {paquetes.map((p) => (
            <TarjetaPaquete key={p.id} paquete={p} onGuardar={guardar} onEliminar={setAEliminar} />
          ))}

          <div className="flex flex-col gap-3">
            <button
              onClick={crear}
              disabled={creando}
              className="flex min-h-[9rem] flex-1 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-indigo-300 bg-indigo-50/40 p-6 text-indigo-700 transition hover:border-indigo-400 hover:bg-indigo-50 disabled:opacity-60"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-600 text-white shadow">
                {creando ? <Loader2 size={24} className="animate-spin" /> : <Plus size={26} />}
              </span>
              <span className="text-base font-bold">Agregar Paquete N°{siguiente}</span>
              {paquetes.length > 0 && <span className="text-xs text-indigo-500">Se crea con los mismos insumos del paquete anterior; puedes cambiarlos.</span>}
            </button>
            {paquetes.length === 0 && (
              <button onClick={copiar} disabled={copiando} className={btnSec}>
                {copiando ? <Loader2 size={16} className="animate-spin" /> : <Copy size={16} />}
                Copiar los paquetes de {nombreMes(mesAnterior)}
              </button>
            )}
          </div>
        </div>
      )}

      {aEliminar && (
        <Confirmar
          titulo={`¿Eliminar el Paquete N°${aEliminar.numero}?`}
          texto={aEliminar.entrega ? "También se quitará la asignación que tiene." : "Se borrará con todos sus insumos."}
          accion="Eliminar"
          onCancelar={() => setAEliminar(null)}
          onConfirmar={eliminar}
        />
      )}
    </div>
  );
}

function Confirmar({ titulo, texto, accion, onCancelar, onConfirmar }) {
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-slate-900/50 p-3 sm:p-6">
      <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
        <p className="text-lg font-bold text-slate-800">{titulo}</p>
        {texto && <p className="mt-1 text-sm text-slate-500">{texto}</p>}
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button onClick={onCancelar} className={btnSec}>Cancelar</button>
          <button onClick={onConfirmar} className="inline-flex min-h-[42px] items-center justify-center rounded-lg bg-rose-600 px-4 text-sm font-semibold text-white hover:bg-rose-700">{accion}</button>
        </div>
      </div>
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// Distribuir
// ═════════════════════════════════════════════════════════════════════════════
function ModalAsignar({ paquete, miembros, onCerrar, onGuardar }) {
  const e = paquete.entrega;
  const [form, setForm] = useState({
    procedencia: e?.procedencia || "congregacion",
    miembro_id: e?.miembro_id || "",
    beneficiario_nombre: e?.beneficiario_nombre || "",
    telefono: e?.telefono || "",
    direccion: e?.direccion || "",
    observaciones: e?.observaciones || "",
    estado: e?.estado || "pendiente",
    fecha_entrega: e?.fecha_entrega || hoyISO(),
  });
  const [busca, setBusca] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(null);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return miembros
      .filter((m) => !q || `${m.nombre} ${m.apellido}`.toLowerCase().includes(q))
      .slice(0, 50);
  }, [busca, miembros]);

  const elegir = (m) => {
    setForm((f) => ({
      ...f,
      miembro_id: m.id,
      beneficiario_nombre: `${tratamiento(m)} ${m.nombre} ${m.apellido}`.replace(/\s+/g, " ").trim(),
      telefono: m.celular || "",
      direccion: m.direccion || "",
    }));
    setBusca("");
  };

  const guardar = async () => {
    if (!form.beneficiario_nombre.trim()) { setError(form.procedencia === "congregacion" ? "Elige al hermano o hermana." : "Escribe el nombre de quien recibe."); return; }
    if (form.estado === "entregado" && !form.fecha_entrega) { setError("Indica la fecha de entrega."); return; }
    setGuardando(true); setError(null);
    const err = await onGuardar(paquete.id, {
      ...form,
      miembro_id: form.procedencia === "congregacion" ? form.miembro_id || null : null,
    });
    setGuardando(false);
    if (err) setError(err);
  };

  const elegido = form.procedencia === "congregacion" && form.miembro_id;

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-slate-900/50 p-3 sm:items-center sm:p-6">
      <div className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-xl sm:max-h-[calc(100dvh-3rem)]">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 sm:px-5">
          <div>
            <p className="text-lg font-bold text-slate-800">Paquete N°{paquete.numero}</p>
            <p className="text-xs text-slate-500">{nombreMes(paquete.mes)}</p>
          </div>
          <button onClick={onCerrar} aria-label="Cerrar" className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100"><X size={20} /></button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          <div>
            <span className={label}>¿Para quién es?</span>
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
              {[["congregacion", "Congregación", UserRound], ["barrio", "Barrio", Home]].map(([v, t, I]) => (
                <button
                  key={v}
                  onClick={() => setForm((f) => ({ ...f, procedencia: v, miembro_id: "", beneficiario_nombre: "", telefono: "", direccion: "" }))}
                  className={`flex min-h-[40px] items-center justify-center gap-2 rounded-md text-sm font-semibold transition ${form.procedencia === v ? "bg-white text-indigo-700 shadow" : "text-slate-600 hover:text-slate-800"}`}
                >
                  <I size={16} /> {t}
                </button>
              ))}
            </div>
          </div>

          {form.procedencia === "congregacion" ? (
            <div>
              <span className={label}>Hermano o hermana</span>
              {elegido ? (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2">
                  <span className="font-semibold text-indigo-800">{form.beneficiario_nombre}</span>
                  <button onClick={() => setForm((f) => ({ ...f, miembro_id: "", beneficiario_nombre: "" }))} className="text-sm font-semibold text-indigo-600 hover:underline">Cambiar</button>
                </div>
              ) : (
                <>
                  <div className="relative">
                    <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nombre…" className={`${input} pl-9`} autoFocus />
                  </div>
                  <div className="mt-2 max-h-56 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
                    {filtrados.length === 0 && <p className="py-6 text-center text-sm text-slate-400">Sin resultados</p>}
                    {filtrados.map((m) => (
                      <button key={m.id} onClick={() => elegir(m)} className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-indigo-50">
                        {m.foto_url
                          ? <img src={m.foto_url} alt="" className="h-8 w-8 rounded-full object-cover" />
                          : <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-200 text-xs font-bold text-slate-600">{(m.nombre?.[0] || "") + (m.apellido?.[0] || "")}</span>}
                        <span className="min-w-0 flex-1 truncate text-sm text-slate-800">{tratamiento(m)} {m.nombre} {m.apellido}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          ) : (
            <div>
              <label className={label}>Nombre de quien recibe</label>
              <input value={form.beneficiario_nombre} onChange={(e) => set("beneficiario_nombre", e.target.value)} placeholder="Ej: Familia Muñoz Soto" className={input} />
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className={label}>Teléfono <span className="font-normal text-slate-400">(opcional)</span></label>
              <input value={form.telefono} onChange={(e) => set("telefono", e.target.value)} inputMode="tel" className={input} />
            </div>
            <div>
              <label className={label}>Dirección <span className="font-normal text-slate-400">(opcional)</span></label>
              <input value={form.direccion} onChange={(e) => set("direccion", e.target.value)} className={input} />
            </div>
          </div>

          <div>
            <label className={label}>Observaciones <span className="font-normal text-slate-400">(opcional)</span></label>
            <textarea rows={2} value={form.observaciones} onChange={(e) => set("observaciones", e.target.value)} className={`${input} resize-y`} />
          </div>

          <div className="rounded-lg border border-slate-200 p-3">
            <label className="flex min-h-[40px] cursor-pointer items-center gap-3">
              <input
                type="checkbox" checked={form.estado === "entregado"}
                onChange={(e) => set("estado", e.target.checked ? "entregado" : "pendiente")}
                className="h-5 w-5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              <span className="text-sm font-semibold text-slate-700">Ya fue entregado</span>
            </label>
            {form.estado === "entregado" && (
              <div className="mt-2">
                <label className={label}>Fecha de entrega</label>
                <input type="date" value={form.fecha_entrega} onChange={(e) => set("fecha_entrega", e.target.value)} className={input} />
              </div>
            )}
          </div>

          {error && <Aviso>{error}</Aviso>}
        </div>

        <div className="grid shrink-0 grid-cols-2 gap-2 border-t border-slate-200 px-4 py-3 sm:flex sm:justify-end sm:px-5">
          <button onClick={onCerrar} className={btnSec}>Cancelar</button>
          <button onClick={guardar} disabled={guardando} className={btnPri}>
            {guardando ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Guardar
          </button>
        </div>
      </div>
    </div>
  );
}

function Distribuir({ mes, setMes, meses, paquetes, cargando, api, recargar, miembros }) {
  const [editando, setEditando] = useState(null);
  const [msg, setMsg] = useState(null);
  const [aQuitar, setAQuitar] = useState(null);

  const asignados = paquetes.filter((p) => p.entrega).length;
  const entregados = paquetes.filter((p) => p.entrega?.estado === "entregado").length;

  const guardar = async (id, datos) => {
    const r = await api("PUT", `/api/granero/paquetes/${id}/entrega`, datos);
    if (!r.ok) return r.error;
    setEditando(null);
    recargar();
    return null;
  };

  const marcarEntregado = async (p) => {
    const e = p.entrega;
    const r = await api("PUT", `/api/granero/paquetes/${p.id}/entrega`, { ...e, estado: "entregado", fecha_entrega: hoyISO() });
    if (r.ok) recargar(); else setMsg(r.error);
  };

  const quitar = async () => {
    const p = aQuitar; setAQuitar(null);
    const r = await api("DELETE", `/api/granero/paquetes/${p.id}/entrega`);
    if (r.ok) recargar(); else setMsg(r.error);
  };

  return (
    <div className="space-y-4">
      <div className={`${card} p-4 sm:p-5`}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="w-full sm:max-w-xs">
            <label htmlFor="mes-dist" className={label}>Mes</label>
            <SelectMes id="mes-dist" value={mes} onChange={setMes} meses={meses} />
          </div>
          <div className="grid grid-cols-3 gap-2 text-center sm:w-auto">
            {[["Paquetes", paquetes.length, "text-slate-800"], ["Asignados", asignados, "text-amber-600"], ["Entregados", entregados, "text-emerald-600"]].map(([t, n, c]) => (
              <div key={t} className="rounded-lg bg-slate-50 px-3 py-2">
                <p className={`text-xl font-bold ${c}`}>{n}</p>
                <p className="text-xs text-slate-500">{t}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <Aviso onCerrar={() => setMsg(null)}>{msg}</Aviso>

      {cargando ? (
        <div className="flex items-center justify-center gap-2 py-16 text-slate-400"><Loader2 className="animate-spin" size={20} /> Cargando…</div>
      ) : paquetes.length === 0 ? (
        <div className={`${card} p-8 text-center text-slate-500`}>
          No hay paquetes armados en {nombreMes(mes)}. Ármalos primero en la pestaña <strong>Armar paquetes</strong>.
        </div>
      ) : (
        <ul className="space-y-3">
          {paquetes.map((p) => {
            const e = p.entrega;
            return (
              <li key={p.id} className={`${card} p-4`}>
                <div className="flex flex-col gap-3 md:flex-row md:items-center">
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${e?.estado === "entregado" ? "bg-emerald-100 text-emerald-700" : e ? "bg-amber-100 text-amber-700" : "bg-slate-100 text-slate-500"}`}>
                      <Package size={20} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-base text-slate-800">
                        <span className="font-bold">Paquete N°{p.numero}</span>
                        {e ? <> para <span className="font-semibold text-indigo-700">{e.beneficiario_nombre}</span></> : <span className="text-slate-400"> — sin asignar</span>}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <EstadoEntrega entrega={e} />
                        {e && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{e.procedencia === "barrio" ? "Barrio" : "Congregación"}</span>}
                      </div>
                      {e && (e.telefono || e.direccion) && (
                        <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-500">
                          {e.telefono && <span className="inline-flex items-center gap-1"><Phone size={13} />{e.telefono}</span>}
                          {e.direccion && <span className="inline-flex min-w-0 items-center gap-1 break-words"><MapPin size={13} className="shrink-0" />{e.direccion}</span>}
                        </p>
                      )}
                      <p className="mt-1.5 line-clamp-2 text-xs text-slate-400">{(p.insumos || []).map(textoInsumo).join(" · ") || "Sin insumos"}</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 md:flex md:shrink-0">
                    {!e ? (
                      <button onClick={() => setEditando(p)} className={`${btnPri} col-span-2`}><HandHeart size={16} /> Asignar</button>
                    ) : (
                      <>
                        {e.estado !== "entregado" && (
                          <button onClick={() => marcarEntregado(p)} className="col-span-2 inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700 md:col-span-1">
                            <CheckCircle2 size={16} /> Marcar entregado
                          </button>
                        )}
                        <button onClick={() => setEditando(p)} className={btnSec}><Pencil size={15} /> Editar</button>
                        <button onClick={() => setAQuitar(p)} className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-rose-200 bg-white px-4 text-sm font-semibold text-rose-600 hover:bg-rose-50">
                          <X size={15} /> Quitar
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {editando && <ModalAsignar paquete={editando} miembros={miembros} onCerrar={() => setEditando(null)} onGuardar={guardar} />}
      {aQuitar && (
        <Confirmar
          titulo={`¿Quitar la asignación del Paquete N°${aQuitar.numero}?`}
          texto={aQuitar.entrega?.estado === "entregado" ? "Este paquete figura como entregado: también saldrá del historial." : "El paquete quedará sin asignar."}
          accion="Quitar"
          onCancelar={() => setAQuitar(null)}
          onConfirmar={quitar}
        />
      )}
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// Historial e informe PDF
// ═════════════════════════════════════════════════════════════════════════════
function generarInformePDF(entregas, desde, hasta) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const ancho = doc.internal.pageSize.getWidth();
  const m = 14;

  doc.setFillColor(20, 60, 125);
  doc.rect(0, 0, ancho, 28, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("Informe de Granero", m, 13);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text("Templo Vida Nueva", m, 20);
  const rango = desde === hasta ? nombreMes(desde) : `${nombreMes(desde)} a ${nombreMes(hasta)}`;
  doc.text(`Período: ${rango}`, ancho - m, 13, { align: "right" });
  doc.text(`Emitido el ${fechaLarga(hoyISO())}`, ancho - m, 20, { align: "right" });

  // Resumen
  const familias = new Set(entregas.map((e) => (e.miembro_id ? `m${e.miembro_id}` : e.beneficiario_nombre.toLowerCase())));
  const congregacion = entregas.filter((e) => e.procedencia !== "barrio").length;
  const barrio = entregas.length - congregacion;
  doc.setTextColor(30, 30, 30);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("Resumen", m, 38);
  autoTable(doc, {
    startY: 41,
    theme: "grid",
    styles: { fontSize: 10, cellPadding: 2.5 },
    headStyles: { fillColor: [241, 245, 249], textColor: [30, 41, 59] },
    head: [["Paquetes entregados", "Familias beneficiadas", "Congregación", "Barrio"]],
    body: [[entregas.length, familias.size, congregacion, barrio]],
    margin: { left: m, right: m },
  });

  // Total de insumos entregados
  const totales = new Map();
  for (const e of entregas) {
    for (const i of e.insumos || []) {
      const clave = `${i.nombre.trim().toLowerCase()}|${(i.unidad || "").trim().toLowerCase()}`;
      const prev = totales.get(clave) || { nombre: i.nombre.trim(), unidad: (i.unidad || "").trim(), cantidad: 0 };
      prev.cantidad += Number(i.cantidad) || 0;
      totales.set(clave, prev);
    }
  }
  let y = doc.lastAutoTable.finalY + 9;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("Total de insumos entregados", m, y);
  autoTable(doc, {
    startY: y + 3,
    theme: "striped",
    styles: { fontSize: 9.5, cellPadding: 2 },
    headStyles: { fillColor: [20, 60, 125] },
    head: [["Insumo", "Cantidad", "Unidad"]],
    body: [...totales.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))
      .map((t) => [t.nombre, fmtCantidad(Math.round(t.cantidad * 100) / 100), t.unidad || "—"]),
    columnStyles: { 1: { halign: "right", cellWidth: 26 }, 2: { cellWidth: 32 } },
    margin: { left: m, right: m },
  });

  // Detalle de entregas
  y = doc.lastAutoTable.finalY + 9;
  if (y > 260) { doc.addPage(); y = 18; }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("Detalle de entregas", m, y);
  const orden = [...entregas].sort((a, b) => (a.fecha_entrega || "").localeCompare(b.fecha_entrega || "") || a.numero - b.numero);
  autoTable(doc, {
    startY: y + 3,
    theme: "grid",
    styles: { fontSize: 8.5, cellPadding: 1.8, valign: "top" },
    headStyles: { fillColor: [20, 60, 125], fontSize: 8.5 },
    head: [["Fecha", "Paquete", "Beneficiario", "Contacto", "Insumos", "Observaciones"]],
    body: orden.map((e) => [
      fechaCorta(e.fecha_entrega),
      `N°${e.numero}\n${nombreMes(e.mes)}`,
      `${e.beneficiario_nombre}\n(${e.procedencia === "barrio" ? "Barrio" : "Congregación"})`,
      [e.telefono, e.direccion].filter(Boolean).join("\n") || "—",
      (e.insumos || []).map(textoInsumo).join("\n") || "—",
      [e.observaciones, e.entregado_por ? `Registró: ${e.entregado_por}` : ""].filter(Boolean).join("\n") || "—",
    ]),
    columnStyles: { 0: { cellWidth: 19 }, 1: { cellWidth: 22 }, 2: { cellWidth: 34 }, 3: { cellWidth: 32 }, 4: { cellWidth: 45 } },
    margin: { left: m, right: m },
  });

  const paginas = doc.internal.getNumberOfPages();
  for (let p = 1; p <= paginas; p++) {
    doc.setPage(p);
    doc.setFontSize(8);
    doc.setTextColor(150, 150, 150);
    doc.text(`Granero · Templo Vida Nueva · Página ${p} de ${paginas}`, ancho / 2, 290, { align: "center" });
  }
  doc.save(`Informe_Granero_${desde}${desde === hasta ? "" : "_a_" + hasta}.pdf`);
}

function Historial({ api, meses }) {
  const [datos, setDatos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [anio, setAnio] = useState("");
  const [mesF, setMesF] = useState("");
  const [persona, setPersona] = useState("");
  const [procedencia, setProcedencia] = useState("");
  const [texto, setTexto] = useState("");
  const [abierto, setAbierto] = useState(null);

  const [desde, setDesde] = useState(() => { const d = sumarMeses(mesActual(), -2); return d < PRIMER_MES ? PRIMER_MES : d; });
  const [hasta, setHasta] = useState(mesActual());
  const [generando, setGenerando] = useState(false);
  const [errInforme, setErrInforme] = useState(null);

  useEffect(() => {
    (async () => {
      setCargando(true);
      const r = await api("GET", "/api/granero/historial");
      if (r.ok) setDatos(Array.isArray(r.data) ? r.data : []); else setError(r.error);
      setCargando(false);
    })();
  }, [api]);

  const anios = useMemo(() => [...new Set(datos.map((d) => (d.fecha_entrega || "").slice(0, 4)).filter(Boolean))].sort().reverse(), [datos]);
  const personas = useMemo(() => [...new Set(datos.map((d) => d.beneficiario_nombre))].sort((a, b) => a.localeCompare(b, "es")), [datos]);

  const filtrados = datos.filter((d) => {
    const f = d.fecha_entrega || "";
    if (anio && f.slice(0, 4) !== anio) return false;
    if (mesF && f.slice(5, 7) !== mesF) return false;
    if (persona && d.beneficiario_nombre !== persona) return false;
    if (procedencia && (d.procedencia || "congregacion") !== procedencia) return false;
    if (texto) {
      const q = texto.toLowerCase();
      const blob = `${d.beneficiario_nombre} ${d.direccion || ""} ${d.observaciones || ""} ${(d.insumos || []).map((i) => i.nombre).join(" ")}`.toLowerCase();
      if (!blob.includes(q)) return false;
    }
    return true;
  });
  const hayFiltros = anio || mesF || persona || procedencia || texto;
  const limpiar = () => { setAnio(""); setMesF(""); setPersona(""); setProcedencia(""); setTexto(""); };

  const informe = async () => {
    setErrInforme(null);
    if (desde > hasta) { setErrInforme("El mes «Desde» debe ser anterior o igual al mes «Hasta»."); return; }
    setGenerando(true);
    const r = await api("GET", `/api/granero/historial?desde=${desde}-01&hasta=${ultimoDia(hasta)}`);
    setGenerando(false);
    if (!r.ok) { setErrInforme(r.error); return; }
    if (!r.data.length) { setErrInforme("No hay paquetes entregados en ese período."); return; }
    generarInformePDF(r.data, desde, hasta);
  };

  const mesesInforme = [...meses].reverse();

  return (
    <div className="space-y-4">
      {/* Informe PDF */}
      <div className={`${card} p-4 sm:p-5`}>
        <div className="mb-3 flex items-center gap-2">
          <FileDown size={18} className="text-indigo-600" />
          <h2 className="font-bold text-slate-800">Informe en PDF de lo entregado</h2>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <div>
            <label htmlFor="inf-desde" className={label}>Desde</label>
            <select id="inf-desde" value={desde} onChange={(e) => setDesde(e.target.value)} className={input}>
              {mesesInforme.map((m) => <option key={m} value={m}>{nombreMes(m)}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="inf-hasta" className={label}>Hasta</label>
            <select id="inf-hasta" value={hasta} onChange={(e) => setHasta(e.target.value)} className={input}>
              {mesesInforme.map((m) => <option key={m} value={m}>{nombreMes(m)}</option>)}
            </select>
          </div>
          <button onClick={informe} disabled={generando} className={btnPri}>
            {generando ? <Loader2 size={16} className="animate-spin" /> : <FileDown size={16} />} Generar informe PDF
          </button>
        </div>
        <p className="mt-2 text-xs text-slate-500">Incluye resumen, total de insumos entregados y el detalle de cada entrega del período.</p>
        {errInforme && <div className="mt-3"><Aviso>{errInforme}</Aviso></div>}
      </div>

      {/* Filtros */}
      <div className={`${card} p-4 sm:p-5`}>
        <div className="relative">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Buscar por nombre, dirección o insumo…" className={`${input} pl-9`} />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div>
            <label className={label}>Año</label>
            <select value={anio} onChange={(e) => setAnio(e.target.value)} className={input}>
              <option value="">Todos</option>
              {anios.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
          </div>
          <div>
            <label className={label}>Mes</label>
            <select value={mesF} onChange={(e) => setMesF(e.target.value)} className={input}>
              <option value="">Todos</option>
              {MESES.map((n, i) => <option key={n} value={pad(i + 1)}>{n}</option>)}
            </select>
          </div>
          <div className="col-span-2 lg:col-span-1">
            <label className={label}>Hermano/a o familia</label>
            <select value={persona} onChange={(e) => setPersona(e.target.value)} className={input}>
              <option value="">Todos</option>
              {personas.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>
          <div className="col-span-2 lg:col-span-1">
            <label className={label}>Procedencia</label>
            <select value={procedencia} onChange={(e) => setProcedencia(e.target.value)} className={input}>
              <option value="">Todas</option>
              <option value="congregacion">Congregación</option>
              <option value="barrio">Barrio</option>
            </select>
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between text-sm">
          <span className="text-slate-500">{filtrados.length} {filtrados.length === 1 ? "entrega" : "entregas"}</span>
          {hayFiltros && <button onClick={limpiar} className="font-semibold text-indigo-600 hover:underline">Limpiar filtros</button>}
        </div>
      </div>

      {error && <Aviso>{error}</Aviso>}

      {cargando ? (
        <div className="flex items-center justify-center gap-2 py-16 text-slate-400"><Loader2 className="animate-spin" size={20} /> Cargando…</div>
      ) : filtrados.length === 0 ? (
        <div className={`${card} p-8 text-center text-slate-500`}>
          {datos.length === 0 ? "Todavía no hay paquetes entregados." : "Ninguna entrega coincide con los filtros."}
        </div>
      ) : (
        <div className={`${card} overflow-hidden`}>
          {/* Encabezado tabla (escritorio) */}
          <div className="hidden grid-cols-[7rem_8rem_1fr_9rem_2.5rem] gap-3 border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500 md:grid">
            <span>Fecha</span><span>Paquete</span><span>Beneficiario</span><span>Procedencia</span><span />
          </div>
          <ul className="divide-y divide-slate-100">
            {filtrados.map((d) => {
              const open = abierto === d.id;
              return (
                <li key={d.id}>
                  <button
                    onClick={() => setAbierto(open ? null : d.id)}
                    className="grid w-full grid-cols-[1fr_auto] gap-x-3 gap-y-1 px-4 py-3 text-left hover:bg-slate-50 md:grid-cols-[7rem_8rem_1fr_9rem_2.5rem] md:items-center"
                  >
                    <span className="text-sm text-slate-500 md:order-none">{fechaCorta(d.fecha_entrega)}</span>
                    <ChevronDown size={18} className={`justify-self-end text-slate-400 transition md:order-last ${open ? "rotate-180" : ""}`} />
                    <span className="text-sm text-slate-600 md:order-none">N°{d.numero} · {nombreMes(d.mes)}</span>
                    <span className="col-span-2 min-w-0 break-words font-semibold text-slate-800 md:col-span-1">{d.beneficiario_nombre}</span>
                    <span className="col-span-2 md:col-span-1">
                      <span className={`rounded-full px-2 py-0.5 text-xs ${d.procedencia === "barrio" ? "bg-sky-50 text-sky-700" : "bg-indigo-50 text-indigo-700"}`}>
                        {d.procedencia === "barrio" ? "Barrio" : "Congregación"}
                      </span>
                    </span>
                  </button>
                  {open && (
                    <div className="grid gap-3 bg-slate-50 px-4 pb-4 pt-1 text-sm md:grid-cols-2">
                      <div>
                        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Insumos entregados</p>
                        <ul className="list-inside list-disc text-slate-700">
                          {(d.insumos || []).map((i, k) => <li key={k}>{textoInsumo(i)}</li>)}
                          {(!d.insumos || d.insumos.length === 0) && <li className="list-none text-slate-400">Sin detalle</li>}
                        </ul>
                      </div>
                      <div className="space-y-1 text-slate-600">
                        {d.telefono && <p className="flex items-center gap-1.5"><Phone size={14} />{d.telefono}</p>}
                        {d.direccion && <p className="flex items-start gap-1.5 break-words"><MapPin size={14} className="mt-0.5 shrink-0" />{d.direccion}</p>}
                        {d.observaciones && <p className="break-words"><span className="font-medium">Obs.:</span> {d.observaciones}</p>}
                        {d.entregado_por && <p className="text-xs text-slate-400">Registró: {d.entregado_por}</p>}
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
export default function AdminGranero() {
  const { getToken } = useAuth();
  const [pestana, setPestana] = useState("armar");
  const [mes, setMes] = useState(mesActual());
  const [mesesConPaquetes, setMesesConPaquetes] = useState([]);
  const [paquetes, setPaquetes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [miembros, setMiembros] = useState([]);

  const api = useCallback(async (method, url, body) => {
    try {
      const r = await fetch(`${API}${url}`, {
        method,
        headers: { Authorization: `Bearer ${getToken()}`, ...(body ? { "Content-Type": "application/json" } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await r.json().catch(() => ({}));
      return r.ok ? { ok: true, data } : { ok: false, error: data.error || "No se pudo completar la acción." };
    } catch {
      return { ok: false, error: "Error de conexión. Intenta de nuevo." };
    }
  }, [getToken]);

  const cargarPaquetes = useCallback(async () => {
    setCargando(true);
    const [r, rm] = await Promise.all([
      api("GET", `/api/granero/paquetes?mes=${mes}`),
      api("GET", "/api/granero/meses"),
    ]);
    if (r.ok) { setPaquetes(Array.isArray(r.data) ? r.data : []); setError(null); } else setError(r.error);
    if (rm.ok && Array.isArray(rm.data)) setMesesConPaquetes(rm.data.map((x) => x.mes));
    setCargando(false);
  }, [api, mes]);

  useEffect(() => { cargarPaquetes(); }, [cargarPaquetes]);

  useEffect(() => {
    api("GET", "/api/miembros").then((r) => {
      if (r.ok && Array.isArray(r.data)) {
        setMiembros(r.data.filter((m) => m.estado !== "inactivo")
          .sort((a, b) => `${a.nombre} ${a.apellido}`.localeCompare(`${b.nombre} ${b.apellido}`, "es")));
      }
    });
  }, [api]);

  const meses = useMemo(() => opcionesMeses(mesesConPaquetes), [mesesConPaquetes]);
  const comunes = { mes, setMes, meses, paquetes, cargando, api, recargar: cargarPaquetes };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4 px-3 py-4 sm:space-y-5 sm:px-6 sm:py-6">
      <div className="-mx-3 overflow-x-auto px-3 sm:mx-0 sm:px-0">
        <div className="inline-flex min-w-full gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm sm:min-w-0">
          {PESTANAS.map(({ id, label: t, corto, icon: I }) => (
            <button
              key={id}
              onClick={() => setPestana(id)}
              className={`flex min-h-[42px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-sm sm:gap-2 sm:px-4 font-semibold transition sm:flex-none ${
                pestana === id ? "bg-indigo-600 text-white shadow" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <I size={16} className="shrink-0" /> <span className="sm:hidden">{corto}</span><span className="hidden sm:inline">{t}</span>
            </button>
          ))}
        </div>
      </div>

      {error && pestana !== "historial" && <Aviso>{error}</Aviso>}

      {pestana === "armar" && <Armar {...comunes} />}
      {pestana === "distribuir" && <Distribuir {...comunes} miembros={miembros} />}
      {pestana === "historial" && <Historial api={api} meses={meses} />}
    </div>
  );
}
