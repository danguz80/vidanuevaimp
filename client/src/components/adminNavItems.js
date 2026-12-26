import {
  LayoutDashboard, Users, Mail, CalendarDays, ListChecks, Image, Video,
  Images, Music, FileMusic, ClipboardList, Wallet, PiggyBank,
} from "lucide-react";

// Roles con acceso total al panel
export const ROLES_FULL = ["admin", "Pastor", "Obispo"];
// Roles con acceso restringido
export const ROLES_SECRETARIO = ["Secretario"];
export const ROLES_TESORERO = ["Tesorero"];

// acceso: "full" (solo acceso total), "tesorero", "secretario"
export const ADMIN_GRUPOS = [
  {
    titulo: null,
    items: [
      { label: "Inicio", path: "/admin", icon: LayoutDashboard, acceso: ["full"], exacto: true,
        descripcion: "Resumen del panel" },
    ],
  },
  {
    titulo: "Comunidad",
    items: [
      { label: "Miembros", path: "/admin/miembros", icon: Users, acceso: ["full"],
        descripcion: "Fichas, roles y cumpleaños" },
      { label: "Mensajes", path: "/admin/mensajes", icon: Mail, acceso: ["full"], badge: "mensajes",
        descripcion: "Mensajes del formulario de contacto" },
      { label: "Calendario", path: "/admin/calendario", icon: CalendarDays, acceso: ["full"],
        descripcion: "Cultos, eventos y calendario en PDF" },
      { label: "Planificación", path: "/admin/planificacion", icon: ListChecks, acceso: ["full"],
        descripcion: "Listas de canciones por culto" },
    ],
  },
  {
    titulo: "Sitio web",
    items: [
      { label: "Portada", path: "/admin/hero", icon: Image, acceso: ["full"],
        descripcion: "Imágenes y textos del inicio" },
      { label: "Sermones", path: "/admin/videos", icon: Video, acceso: ["full"],
        descripcion: "Videos de prédicas" },
      { label: "Galería", path: "/admin/galeria", icon: Images, acceso: ["full"],
        descripcion: "Álbumes de fotos" },
      { label: "Música", path: "/admin/musica", icon: Music, acceso: ["full"],
        descripcion: "Configuración de la biblioteca" },
      { label: "Cancionero", path: "/admin/canciones", icon: FileMusic, acceso: ["full"],
        descripcion: "Canciones con acordes" },
    ],
  },
  {
    titulo: "Gestión",
    items: [
      { label: "Secretaría", path: "/admin/secretaria", icon: ClipboardList, acceso: ["full", "secretario"],
        descripcion: "Actas, documentos y registros" },
      { label: "Tesorería", path: "/admin/tesoreria", icon: Wallet, acceso: ["full", "tesorero"],
        descripcion: "Ingresos, egresos e informes" },
      { label: "Fondos", path: "/admin/fondos", icon: PiggyBank, acceso: ["full", "tesorero"],
        descripcion: "Metas de fondos y donaciones" },
    ],
  },
];

export function accesosDe(roles = []) {
  const esFull = roles.some((r) => ROLES_FULL.includes(r));
  const acc = new Set();
  if (esFull) acc.add("full");
  if (roles.some((r) => ROLES_SECRETARIO.includes(r))) acc.add("secretario");
  if (roles.some((r) => ROLES_TESORERO.includes(r))) acc.add("tesorero");
  return { esFull, acc };
}

// Grupos filtrados según los roles del usuario
export function gruposVisibles(roles = []) {
  const { acc } = accesosDe(roles);
  return ADMIN_GRUPOS
    .map((g) => ({ ...g, items: g.items.filter((it) => it.acceso.some((a) => acc.has(a))) }))
    .filter((g) => g.items.length > 0);
}

export function itemActivo(pathname, item) {
  if (item.exacto) return pathname === item.path || pathname === item.path + "/";
  return pathname === item.path || pathname.startsWith(item.path + "/");
}

export function itemDeRuta(pathname) {
  for (const g of ADMIN_GRUPOS) {
    for (const it of g.items) if (itemActivo(pathname, it)) return it;
  }
  return null;
}
