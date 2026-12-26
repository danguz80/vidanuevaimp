import React, { useEffect, useState, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import EditarMiembroModal from "../components/EditarMiembroModal";
import { ArrowLeft, Camera, Pencil, CalendarDays, User, Phone, Mail, MapPin } from "lucide-react";

const API = import.meta.env.VITE_BACKEND_URL;

const ROLES_DISPONIBLES = [
  "admin","Pastor","Obispo","Diácono","Tesorero","Secretario","Granero","Músico",
  "Líder de Alabanza","Encargado de Ministerio","Profesor","Ujieres",
  "Voluntario","Miembro","Joven","Adolescente","Niño","Dorca","Coordinador/a","Predicador/a",
];

const PARENTESCO_LABEL = {
  cónyuge: "💑", padre: "👨", madre: "👩", hijo: "👦", hija: "👧",
  hermano: "🧑", hermana: "🧒", abuelo: "👴", abuela: "👵",
  nieto: "👦", nieta: "👧", "tío": "🧔", "tía": "👩", otro: "🙂",
};

const ESTADO_COLORES = {
  activo: "bg-green-100 text-green-800",
  inactivo: "bg-gray-100 text-gray-600",
  visita: "bg-yellow-100 text-yellow-800",
};

export default function PerfilMiembro() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { getToken, user } = useAuth();
  const fileInputRef = useRef(null);

  const [miembro, setMiembro] = useState(null);
  const [familias, setFamilias] = useState([]);
  const [loading, setLoading] = useState(true);
  const [subiendoFoto, setSubiendoFoto] = useState(false);
  const [errorFoto, setErrorFoto] = useState("");

  // Modal edición
  const [modalEditar, setModalEditar] = useState(false);

  const headers = () => ({ Authorization: `Bearer ${getToken()}` });

  const cargar = async () => {
    try {
      const [mRes, fRes] = await Promise.all([
        fetch(`${API}/api/miembros/${id}`, { headers: headers() }),
        fetch(`${API}/api/miembros/${id}/familia`, { headers: headers() }),
      ]);
      const mData = await mRes.json();
      const fData = await fRes.json();
      setMiembro(mData);
      setFamilias(Array.isArray(fData) ? fData : []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { cargar(); }, [id]);

  const calcularEdad = (fechaNac) => {
    if (!fechaNac) return null;
    const hoy = new Date();
    const nac = new Date(fechaNac);
    let edad = hoy.getFullYear() - nac.getFullYear();
    const m = hoy.getMonth() - nac.getMonth();
    if (m < 0 || (m === 0 && hoy.getDate() < nac.getDate())) edad--;
    return edad;
  };

  const formatFecha = (fecha) => {
    if (!fecha) return "—";
    return new Date(fecha).toLocaleDateString("es-CL", {
      day: "2-digit", month: "long", year: "numeric",
    });
  };

  const cambiarFoto = (file) => {
    if (!file) return;
    setErrorFoto("");

    if (file.size > 1 * 1024 * 1024) {
      setErrorFoto("La imagen supera 1 MB. Por favor elige una más pequeña.");
      return;
    }

    const reader = new FileReader();
    reader.onload = async (e) => {
      setSubiendoFoto(true);
      try {
        const res = await fetch(`${API}/api/miembros/${id}/foto-perfil`, {
          method: "POST",
          headers: { ...headers(), "Content-Type": "application/json" },
          body: JSON.stringify({ imagen_base64: e.target.result }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || `Error ${res.status}`);
        }
        const data = await res.json();
        setMiembro((prev) => ({ ...prev, foto_url: data.foto_url }));
      } catch (err) {
        setErrorFoto(err.message);
      } finally {
        setSubiendoFoto(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const abrirEditar = () => {
    setModalEditar(true);
  };

  if (loading) {
    return (
      <>
        <div className="mx-auto w-full max-w-7xl px-3 py-4 sm:px-6 sm:py-6">
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-slate-400 shadow-sm">Cargando perfil...</div>
        </div>
      </>
    );
  }

  if (!miembro || miembro.error) {
    return (
      <>
        <div className="mx-auto w-full max-w-7xl px-3 py-4 sm:px-6 sm:py-6 flex flex-col items-center justify-center h-64 gap-4">
          <p className="text-gray-400">Miembro no encontrado.</p>
          <button onClick={() => navigate("/admin/miembros")} className="text-blue-600 hover:underline">
            ← Volver a miembros
          </button>
        </div>
      </>
    );
  }

  const fotoBroken = !miembro.foto_url;
  const edad = calcularEdad(miembro.fecha_nacimiento);
  const tieneEspiritual = miembro.bautizado || miembro.declaracion_fe || miembro.estado_civil || miembro.nivel_discipulado;

  return (
    <>
      <div className="mx-auto w-full max-w-7xl px-3 py-4 sm:px-6 sm:py-6 space-y-4 sm:space-y-5">
        {/* Botón volver */}
        <button
          onClick={() => navigate("/admin/miembros")}
          className="inline-flex items-center gap-1.5 h-10 rounded-lg px-2 -ml-2 text-sm font-medium text-indigo-700 hover:bg-indigo-50"
        >
          <ArrowLeft size={16} /> Volver a miembros
        </button>

        {/* Cabecera con foto */}
        <section className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="h-20 sm:h-24 bg-gradient-to-r from-indigo-600 to-indigo-400" />
          <div className="px-4 pb-5 sm:px-6 sm:pb-6 -mt-12 sm:-mt-14 flex flex-col items-center gap-4 sm:flex-row sm:items-start">
            {/* Foto + botón cambiar */}
            <div className="relative group shrink-0">
              {miembro.foto_url ? (
                <img
                  src={
                    miembro.foto_url.startsWith("/fotos_perfil/")
                      ? miembro.foto_url
                      : miembro.foto_url
                  }
                  alt={miembro.nombre}
                  className="w-24 h-24 sm:w-28 sm:h-28 rounded-full object-cover border-4 border-white shadow-md bg-slate-100"
                />
              ) : (
                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-indigo-100 border-4 border-white flex items-center justify-center text-3xl font-bold text-indigo-700 shadow-md">
                  {miembro.nombre?.[0]}{miembro.apellido?.[0]}
                </div>
              )}

              {/* Overlay cambiar foto */}
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={subiendoFoto}
                className="absolute inset-0 rounded-full bg-black/40 opacity-0 group-hover:opacity-100 focus:opacity-100 transition flex items-center justify-center text-white text-xs font-semibold"
              >
                {subiendoFoto ? "Subiendo..." : "📷 Cambiar"}
              </button>
              {/* Botón visible para pantallas táctiles */}
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={subiendoFoto}
                aria-label="Cambiar foto"
                title="Cambiar foto"
                className="absolute bottom-0 right-0 inline-flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-indigo-600 text-white shadow hover:bg-indigo-700"
              >
                <Camera size={16} />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => cambiarFoto(e.target.files[0])}
              />
            </div>

            <div className="min-w-0 flex-1 text-center sm:text-left sm:pt-16">
              <h2 className="text-xl sm:text-2xl font-bold text-slate-800 break-words">
                {miembro.nombre} {miembro.apellido}
              </h2>
              <div className="flex flex-wrap gap-1.5 mt-2 justify-center sm:justify-start">
                <span className={`text-xs font-semibold px-2 py-1 rounded-full capitalize ${ESTADO_COLORES[miembro.estado || "activo"] || "bg-gray-100 text-gray-600"}`}>
                  {miembro.estado || "activo"}
                </span>
                {(miembro.roles || []).map((r) => (
                  <span key={r} className="text-xs px-2 py-1 rounded-full bg-indigo-50 text-indigo-700">
                    {r}
                  </span>
                ))}
              </div>
              {errorFoto && (
                <p className="mt-2 inline-block text-xs text-rose-700 bg-rose-50 border border-rose-200 px-3 py-1 rounded-lg">
                  ⚠ {errorFoto}
                </p>
              )}
              <p className="text-xs text-slate-400 mt-2">
                Toca el ícono de cámara para cambiar la foto (máx. 1 MB · JPG/PNG/WebP)
              </p>
            </div>

            {user && (
              <button
                onClick={abrirEditar}
                className="w-full sm:w-auto sm:mt-16 shrink-0 inline-flex items-center justify-center gap-2 h-10 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition"
              >
                <Pencil size={16} /> Editar
              </button>
            )}
          </div>
        </section>

        <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-3">
          {/* Datos personales */}
          <section className="rounded-xl border border-slate-200 bg-white shadow-sm p-4 sm:p-6 lg:col-span-2">
            <h3 className="text-base font-semibold text-slate-800 mb-4">Datos personales</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
              <Dato icono={CalendarDays} label="Fecha de nacimiento" valor={formatFecha(miembro.fecha_nacimiento)} />
              <Dato icono={User} label="Edad" valor={edad !== null ? `${edad} años` : "—"} />
              <Dato icono={Phone} label="Celular" valor={miembro.celular} />
              <Dato icono={Mail} label="Email" valor={miembro.email} />
              <Dato icono={MapPin} label="Dirección" valor={miembro.direccion} className="sm:col-span-2" />
            </div>
          </section>

          {/* Datos espirituales */}
          <section className="rounded-xl border border-slate-200 bg-white shadow-sm p-4 sm:p-6">
            <h3 className="text-base font-semibold text-slate-800 mb-4">Datos espirituales</h3>
            {tieneEspiritual ? (
              <div className="flex flex-wrap gap-2">
                {miembro.bautizado && (
                  <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-semibold">
                    💧 Bautizado/a
                  </span>
                )}
                {miembro.declaracion_fe && (
                  <span className="px-3 py-1 bg-emerald-100 text-emerald-700 rounded-full text-xs font-semibold">
                    ✝️ Declaración de Fe
                  </span>
                )}
                {miembro.estado_civil && (
                  <span className="px-3 py-1 bg-indigo-100 text-indigo-700 rounded-full text-xs font-semibold">
                    {miembro.estado_civil === "casado" && miembro.separado
                      ? "💍 Casado/a (Separado/a)"
                      : miembro.estado_civil === "soltero"    ? "🙂 Soltero/a"
                      : miembro.estado_civil === "casado"     ? "💍 Casado/a"
                      : miembro.estado_civil === "viudo"      ? "🕊️ Viudo/a"
                      : miembro.estado_civil === "divorciado" ? "📄 Divorciado/a"
                      : miembro.estado_civil}
                  </span>
                )}
                {miembro.nivel_discipulado && (
                  <span className="px-3 py-1 bg-purple-100 text-purple-700 rounded-full text-xs font-semibold">
                    ⭐ Nivel {miembro.nivel_discipulado} — {["Fundamentos", "Crecimiento", "Servicio", "Liderazgo"][miembro.nivel_discipulado - 1]}
                  </span>
                )}
              </div>
            ) : (
              <p className="text-sm text-slate-400">Sin datos registrados.</p>
            )}
          </section>

          {miembro.notas && (
            <section className={`rounded-xl border border-amber-200 bg-amber-50 shadow-sm p-4 sm:p-6 ${miembro.acerca_de_mi && miembro.acerca_de_mi.trim() ? "" : "lg:col-span-3"}`}>
              <h3 className="text-xs font-semibold text-amber-700 mb-2 uppercase tracking-wide">Notas</h3>
              <p className="text-sm text-slate-700 whitespace-pre-line break-words">{miembro.notas}</p>
            </section>
          )}
          {miembro.acerca_de_mi && miembro.acerca_de_mi.trim() && (
            <section className={`rounded-xl border border-slate-200 bg-white shadow-sm p-4 sm:p-6 ${miembro.notas ? "lg:col-span-2" : "lg:col-span-3"}`}>
              <h3 className="text-base font-semibold text-slate-800 mb-2">Acerca de mí</h3>
              <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed break-words">{miembro.acerca_de_mi}</p>
            </section>
          )}

          {/* Familia */}
          {familias.length > 0 && (
            <section className="rounded-xl border border-slate-200 bg-white shadow-sm p-4 sm:p-6 lg:col-span-3">
              <h3 className="text-base font-semibold text-slate-800 mb-4">👨‍👩‍👧 Familia</h3>
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                {familias.map((familia) => (
                  <div key={familia.id} className="rounded-xl border border-slate-200 bg-slate-50/50 p-3 sm:p-4">
                    <h4 className="text-sm font-semibold text-slate-500 mb-3 break-words">
                      {familia.nombre || `Grupo familiar #${familia.id}`}
                    </h4>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {familia.miembros
                        .filter((rel) => rel.miembro_id !== parseInt(id))
                        .map((rel) => (
                          <button
                            key={rel.miembro_id}
                            onClick={() => navigate(`/admin/miembros/${rel.miembro_id}`)}
                            className="flex min-w-0 items-center gap-2 bg-white hover:bg-indigo-50 border border-slate-200 rounded-xl px-3 py-2 transition group text-left"
                          >
                            {rel.foto_url ? (
                              <img
                                src={rel.foto_url}
                                alt={rel.nombre}
                                className="w-9 h-9 rounded-full object-cover shrink-0"
                              />
                            ) : (
                              <div className="w-9 h-9 rounded-full bg-indigo-100 flex items-center justify-center text-xs font-bold text-indigo-700 shrink-0">
                                {rel.nombre?.[0]}{rel.apellido?.[0]}
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-slate-700 group-hover:text-indigo-700 break-words">
                                {rel.nombre} {rel.apellido}
                              </p>
                              <p className="text-xs text-slate-400 capitalize mt-0.5">
                                {PARENTESCO_LABEL[rel.parentesco] || "🙂"} {rel.parentesco}
                              </p>
                            </div>
                          </button>
                        ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Modal editar */}
      {modalEditar && (
        <EditarMiembroModal
          miembro={miembro}
          onClose={() => setModalEditar(false)}
          onGuardado={cargar}
        />
      )}
    </>
  );
}

function Dato({ label, valor, icono: Icono, className = "" }) {
  return (
    <div className={`min-w-0 ${className}`}>
      <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">
        {Icono && <Icono size={14} className="shrink-0" />}{label}
      </p>
      <p className="text-sm text-slate-800 break-words">{valor || "—"}</p>
    </div>
  );
}
