const API = import.meta.env.VITE_BACKEND_URL || "https://iglesia-backend.onrender.com";

export const MENSAJE_CELEBRAR = "¡Felicidades! 🎉";

// ¿Ya se puede saludar? Desde el día del cumpleaños (de este año) en adelante,
// más una semana de gracia para los cumpleaños de fin de diciembre.
export function puedeSaludar(miembro, diasDesde = 999) {
  if (diasDesde <= 7) return true;
  if (!miembro?.fecha_nacimiento) return false;
  const f = new Date(miembro.fecha_nacimiento);
  const hoy = new Date();
  const mesNac = f.getUTCMonth(), diaNac = f.getUTCDate();
  const mesHoy = hoy.getMonth(), diaHoy = hoy.getDate();
  return mesNac < mesHoy || (mesNac === mesHoy && diaNac <= diaHoy);
}

export const haySesion = () => !!(localStorage.getItem("miembro_token") || localStorage.getItem("token"));

// Envía un saludo. Si hay sesión de miembro se firma con su nombre;
// si solo hay sesión de administración se firma con deNombre.
export async function enviarSaludoCumple({ paraId, mensaje, deNombre = "Iglesia Vida Nueva IMP" }) {
  const miembroToken = localStorage.getItem("miembro_token");
  const adminToken = localStorage.getItem("token");
  if (!miembroToken && !adminToken) throw new Error("Inicia sesión para enviar un saludo");
  const comoMiembro = !!miembroToken;
  const res = await fetch(`${API}${comoMiembro ? "/api/cumple-saludos/from-member" : "/api/cumple-saludos"}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${comoMiembro ? miembroToken : adminToken}` },
    body: JSON.stringify(comoMiembro
      ? { para_miembro_id: paraId, mensaje, publico: true }
      : { para_miembro_id: paraId, de_nombre: deNombre, mensaje, publico: true }),
  });
  if (!res.ok) {
    const d = await res.json().catch(() => ({}));
    throw new Error(d.error || "No se pudo enviar el saludo");
  }
  return res.json();
}
