import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useMemberAuth } from "../context/MemberAuthContext";
import CumpleaniosModal from "./CumpleaniosModal";
import { enviarSaludoCumple, puedeSaludar } from "./saludosCumple";

const API = import.meta.env.VITE_BACKEND_URL || "https://iglesia-backend.onrender.com";
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const SALUDOS_VISIBLES = 3;

function Avatar({ m }) {
  const masc = m.sexo === "masculino";
  if (m.foto_url) {
    return (
      <img
        src={m.foto_url} alt="" loading="lazy"
        className={`h-16 w-16 shrink-0 rounded-full object-cover border-4 ${masc ? "border-blue-200" : "border-pink-200"}`}
      />
    );
  }
  return (
    <div
      className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-4 text-xl font-extrabold ${
        masc ? "border-blue-200 bg-blue-100 text-blue-700" : "border-pink-200 bg-pink-100 text-pink-700"
      }`}
    >
      {m.nombre?.[0]}{m.apellido?.[0]}
    </div>
  );
}

function TarjetaCumple({ m, mes, hoy, logueado, onSaludar }) {
  const [verTodos, setVerTodos] = useState(false);
  const esHoy = hoy.getMonth() + 1 === mes && hoy.getDate() === m.dia;
  const yaPaso = hoy.getMonth() + 1 === mes && m.dia < hoy.getDate();
  const habilitado = logueado && puedeSaludar(m);
  const saludos = verTodos ? m.saludos : m.saludos.slice(-SALUDOS_VISIBLES);
  const ocultos = m.saludos.length - SALUDOS_VISIBLES;

  return (
    <article
      className={`flex flex-col rounded-2xl border bg-white/90 p-5 text-left shadow-md backdrop-blur-sm ${
        esHoy ? "border-amber-300 ring-2 ring-amber-200" : "border-pink-100"
      }`}
    >
      <div className="flex items-center gap-4">
        <Avatar m={m} />
        <div className="min-w-0">
          <h3 className="truncate text-lg font-bold text-violet-900">{m.nombre} {m.apellido}</h3>
          <p className="text-sm text-slate-600">
            🎂 {m.dia} de {MESES[mes - 1]}
          </p>
          {esHoy && (
            <span className="mt-1 inline-block rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-700">¡Hoy está de cumpleaños!</span>
          )}
          {yaPaso && (
            <span className="mt-1 inline-block rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-500">Ya estuvo de cumpleaños</span>
          )}
        </div>
      </div>

      <div className="mt-4 flex-1">
        {m.saludos.length === 0 ? (
          <p className="text-sm text-slate-400">
            {habilitado || yaPaso || esHoy ? "Aún no tiene saludos. ¡Sé el primero!" : "Todavía no es su cumpleaños."}
          </p>
        ) : (
          <ul className="space-y-2">
            {ocultos > 0 && !verTodos && (
              <li>
                <button onClick={() => setVerTodos(true)} className="text-sm font-medium text-violet-600 hover:underline">
                  Ver {ocultos} saludo{ocultos === 1 ? "" : "s"} más
                </button>
              </li>
            )}
            {saludos.map((s) => (
              <li key={s.id} className="rounded-xl bg-pink-50 px-3 py-2">
                <p className="whitespace-pre-wrap break-words text-sm text-slate-700">{s.mensaje}</p>
                <p className="mt-0.5 text-xs font-semibold text-pink-600">— {s.de_nombre}</p>
              </li>
            ))}
          </ul>
        )}
      </div>

      {habilitado ? (
        <button
          onClick={() => onSaludar(m)}
          className="mt-4 w-full rounded-xl bg-gradient-to-r from-pink-500 to-violet-500 py-2.5 text-sm font-bold text-white shadow transition hover:opacity-90"
        >
          🎉 Saludar
        </button>
      ) : !logueado && (yaPaso || esHoy) ? (
        <Link
          to="/portal/login"
          className="mt-4 block w-full rounded-xl border border-violet-200 py-2.5 text-center text-sm font-semibold text-violet-700 transition hover:bg-violet-50"
        >
          Inicia sesión para saludar
        </Link>
      ) : null}
    </article>
  );
}

export default function CumpleanosMes() {
  const { user } = useAuth();
  const { miembro } = useMemberAuth();
  const logueado = !!(user || miembro);
  const [datos, setDatos] = useState(null);
  const [modal, setModal] = useState(null);

  const cargar = useCallback(() => {
    const token = localStorage.getItem("miembro_token") || localStorage.getItem("token");
    fetch(`${API}/api/cumpleanos/home`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setDatos(d && Array.isArray(d.cumpleaneros) ? d : null))
      .catch(() => setDatos(null));
  }, []);

  useEffect(() => { cargar(); }, [cargar, logueado]);

  if (!datos || datos.cumpleaneros.length === 0) return null;
  const hoy = new Date();

  return (
    <section id="cumpleanos" className="relative overflow-hidden bg-gradient-to-br from-pink-50 via-white to-amber-50 px-4 py-20 text-center">
      <div className="pointer-events-none absolute -top-24 right-0 h-72 w-72 rounded-full bg-pink-100 opacity-40 blur-3xl" />
      <div className="relative mx-auto max-w-6xl">
        <span className="mb-3 inline-block text-sm font-bold uppercase tracking-widest text-amber-600">Celebramos juntos</span>
        <h2 className="mb-3 text-4xl font-bold text-violet-900 md:text-5xl" style={{ fontFamily: '"Playfair Display", Georgia, serif' }}>
          Cumpleaños del mes
        </h2>
        <p className="mb-2 text-slate-600">Hermanos y hermanas que están de cumpleaños en {MESES[datos.mes - 1]}.</p>
        <div className="mx-auto mb-10 h-1 w-16 rounded-full bg-gradient-to-r from-amber-400 to-orange-400" />

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {datos.cumpleaneros.map((m) => (
            <TarjetaCumple key={m.id} m={m} mes={datos.mes} hoy={hoy} logueado={logueado} onSaludar={setModal} />
          ))}
        </div>
      </div>

      {modal && (
        <CumpleaniosModal
          miembro={modal}
          onClose={() => { setModal(null); cargar(); }}
          onEnviarSaludo={(texto, deNombre) => enviarSaludoCumple({ paraId: modal.id, mensaje: texto, deNombre })}
        />
      )}
    </section>
  );
}
