import React, { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { accesosDe, gruposVisibles } from "../components/adminNavItems";

function saludo() {
  const h = new Date().getHours();
  if (h < 12) return "Buenos días";
  if (h < 20) return "Buenas tardes";
  return "Buenas noches";
}

export default function AdminPanel() {
  const { user, roles } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (roles.length === 0) return; // esperar a que carguen los roles
    const { esFull, acc } = accesosDe(roles);
    if (esFull) return; // acceso total, se queda en el panel
    // Roles restringidos: redirigir a su sección
    if (acc.has("tesorero")) navigate("/admin/tesoreria", { replace: true });
    else if (acc.has("secretario")) navigate("/admin/secretaria", { replace: true });
    else if (acc.has("granero")) navigate("/admin/granero", { replace: true });
  }, [roles]); // eslint-disable-line

  const grupos = gruposVisibles(roles).filter((g) => g.titulo);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:py-8 space-y-8">
      <section className="rounded-2xl bg-gradient-to-br from-slate-900 via-indigo-950 to-violet-900 p-6 sm:p-8 text-white shadow-lg">
        <p className="text-sm text-violet-200">{saludo()},</p>
        <h2 className="mt-1 text-2xl sm:text-3xl font-bold">{user?.username}</h2>
        <p className="mt-2 max-w-xl text-sm sm:text-base text-slate-300">
          Elige una sección para comenzar. En el celular, el menú está en el botón ☰ de arriba a la izquierda.
        </p>
      </section>

      {grupos.map((g) => (
        <section key={g.titulo}>
          <p className="mb-3 px-1 text-xs font-semibold uppercase tracking-wider text-slate-500">{g.titulo}</p>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {g.items.map((it) => {
              const Icono = it.icon;
              return (
                <Link
                  key={it.path}
                  to={it.path}
                  className="group flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md"
                >
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white transition">
                    <Icono size={24} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-slate-800">{it.label}</span>
                    <span className="block text-sm text-slate-500">{it.descripcion}</span>
                  </span>
                  <ChevronRight size={20} className="shrink-0 text-slate-300 group-hover:text-indigo-500" />
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
