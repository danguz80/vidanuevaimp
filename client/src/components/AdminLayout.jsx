import React, { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Menu, X, LogOut, ExternalLink, UserCircle2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { gruposVisibles, itemActivo, itemDeRuta } from "./adminNavItems";

const API_URL = import.meta.env.VITE_BACKEND_URL || "";

function usePendientesMensajes(habilitado, pathname) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!habilitado) return;
    const token = localStorage.getItem("token");
    if (!token) return;
    let cancelado = false;
    fetch(`${API_URL}/api/mensajes`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (!cancelado && Array.isArray(data)) setN(data.filter((m) => !m.respondido).length);
      })
      .catch(() => {});
    return () => { cancelado = true; };
  }, [habilitado, pathname]);
  return n;
}

function Navegacion({ grupos, pathname, pendientes, onNavigate }) {
  return (
    <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Secciones del panel">
      {grupos.map((g, i) => (
        <div key={g.titulo || i}>
          {g.titulo && (
            <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {g.titulo}
            </p>
          )}
          <ul className="space-y-1">
            {g.items.map((it) => {
              const activo = itemActivo(pathname, it);
              const Icono = it.icon;
              const badge = it.badge === "mensajes" ? pendientes : 0;
              return (
                <li key={it.path}>
                  <NavLink
                    to={it.path}
                    end={it.exacto}
                    onClick={onNavigate}
                    className={`group flex items-center gap-3 rounded-lg px-3 py-2 text-[15px] font-medium transition ${
                      activo
                        ? "bg-white/10 text-white shadow-inner"
                        : "text-slate-300 hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition ${
                        activo ? "bg-amber-400 text-slate-900" : "bg-white/5 text-slate-300 group-hover:text-white"
                      }`}
                    >
                      <Icono size={18} strokeWidth={2} />
                    </span>
                    <span className="flex-1 truncate">{it.label}</span>
                    {badge > 0 && (
                      <span className="min-w-[1.5rem] rounded-full bg-rose-500 px-1.5 py-0.5 text-center text-xs font-bold text-white">
                        {badge > 99 ? "99+" : badge}
                      </span>
                    )}
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function PieUsuario({ user, onLogout }) {
  return (
    <div className="border-t border-white/10 p-3 space-y-2">
      <div className="flex items-center gap-3 px-2 py-1">
        <UserCircle2 size={28} className="text-slate-400 shrink-0" />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-white truncate">{user?.username}</p>
          <p className="text-xs text-slate-400">Administrador</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Link
          to="/"
          className="flex items-center justify-center gap-1.5 rounded-lg bg-white/5 px-3 py-2 text-sm text-slate-200 hover:bg-white/10"
        >
          <ExternalLink size={15} /> Ver sitio
        </Link>
        <button
          onClick={onLogout}
          className="flex items-center justify-center gap-1.5 rounded-lg bg-rose-600/90 px-3 py-2 text-sm font-semibold text-white hover:bg-rose-600"
        >
          <LogOut size={15} /> Salir
        </button>
      </div>
    </div>
  );
}

function Marca() {
  return (
    <Link to="/admin" className="flex items-center gap-3 px-5 h-16 shrink-0 border-b border-white/10">
      <img src="/icon-192.png" alt="" className="h-9 w-9 rounded-lg" />
      <div className="leading-tight">
        <p className="text-white font-bold">Vida Nueva</p>
        <p className="text-xs text-slate-400">Panel de administración</p>
      </div>
    </Link>
  );
}

export default function AdminLayout() {
  const { user, roles, logout } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [abierto, setAbierto] = useState(false);

  const grupos = gruposVisibles(roles);
  const tieneMensajes = grupos.some((g) => g.items.some((it) => it.badge === "mensajes"));
  const pendientes = usePendientesMensajes(tieneMensajes, pathname);
  const actual = itemDeRuta(pathname);

  // Cerrar el menú móvil al cambiar de página y subir al inicio
  useEffect(() => {
    setAbierto(false);
    window.scrollTo(0, 0);
  }, [pathname]);

  // Bloquear el scroll del fondo con el menú móvil abierto
  useEffect(() => {
    document.body.style.overflow = abierto ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [abierto]);

  useEffect(() => {
    const t = actual ? `${actual.label} · Admin Vida Nueva` : "Admin Vida Nueva";
    document.title = t;
  }, [actual]);

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <div className="min-h-screen bg-slate-100 admin-shell">
      {/* Barra lateral fija (escritorio) */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 z-40 w-64 flex-col bg-slate-900">
        <Marca />
        <Navegacion grupos={grupos} pathname={pathname} pendientes={pendientes} />
        <PieUsuario user={user} onLogout={handleLogout} />
      </aside>

      {/* Menú deslizable (móvil y tablet) */}
      <div className={`lg:hidden fixed inset-0 z-[60] ${abierto ? "" : "pointer-events-none"}`} aria-hidden={!abierto}>
        <div
          className={`absolute inset-0 bg-slate-900/60 transition-opacity ${abierto ? "opacity-100" : "opacity-0"}`}
          onClick={() => setAbierto(false)}
        />
        <aside
          className={`absolute inset-y-0 left-0 flex w-[85%] max-w-xs flex-col bg-slate-900 shadow-2xl transition-transform duration-200 ${
            abierto ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="flex items-center justify-between pr-2">
            <Marca />
            <button
              onClick={() => setAbierto(false)}
              className="p-2 text-slate-300 hover:text-white"
              aria-label="Cerrar menú"
            >
              <X size={24} />
            </button>
          </div>
          <Navegacion
            grupos={grupos}
            pathname={pathname}
            pendientes={pendientes}
            onNavigate={() => setAbierto(false)}
          />
          <PieUsuario user={user} onLogout={handleLogout} />
        </aside>
      </div>

      {/* Contenido */}
      <div className="lg:pl-64 flex min-h-screen flex-col">
        <header className="sticky top-0 z-30 flex h-14 lg:h-16 items-center gap-3 border-b border-slate-200 bg-white/95 backdrop-blur px-3 sm:px-6">
          <button
            onClick={() => setAbierto(true)}
            className="lg:hidden -ml-1 rounded-lg p-2 text-slate-700 hover:bg-slate-100"
            aria-label="Abrir menú"
          >
            <Menu size={24} />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg lg:text-xl font-bold text-slate-800">
              {actual?.label || "Panel de administración"}
            </h1>
            {actual?.descripcion && (
              <p className="hidden sm:block truncate text-xs text-slate-500">{actual.descripcion}</p>
            )}
          </div>
          {pendientes > 0 && actual?.badge !== "mensajes" && tieneMensajes && (
            <Link
              to="/admin/mensajes"
              className="hidden sm:flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1.5 text-sm font-medium text-rose-700 hover:bg-rose-100"
            >
              {pendientes} {pendientes === 1 ? "mensaje sin responder" : "mensajes sin responder"}
            </Link>
          )}
        </header>
        <main className="flex-1 w-full min-w-0 overflow-x-clip">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
