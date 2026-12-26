import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import ModalComprobante from "../components/ModalComprobante";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { PlusCircle, Trash2, TrendingUp, TrendingDown, DollarSign, Wallet, Pencil, X, FileText, Receipt, CheckCircle, Clock, Printer } from "lucide-react";

const API = import.meta.env.VITE_BACKEND_URL;

const ROLES_TESORERIA = ["admin", "Tesorero"];

const CATEGORIAS_INGRESO = [
  { value: "ofrendas",       label: "Ofrendas" },
  { value: "cuotas_diezmos", label: "Cuotas / Diezmos" },
  { value: "cumpleanos",     label: "Cumpleaños" },
  { value: "otros",          label: "Otros" },
];

const CATEGORIAS_EGRESO = [
  { value: "gastos_comunes",          label: "Gastos comunes" },
  { value: "materiales_construccion", label: "Materiales construcción" },
  { value: "insumos",                 label: "Insumos" },
  { value: "diezmo",                  label: "Diezmo" },
  { value: "granero",                 label: "Granero" },
  { value: "otros",                   label: "Otros" },
];

const FMT = (n) => `$${Math.round(parseFloat(n || 0)).toLocaleString("es-CL")}`;

const mesPrevio = (mes) => {
  const [y, m] = mes.split("-").map(Number);
  if (m === 1) return `${y - 1}-12`;
  return `${y}-${String(m - 1).padStart(2, "0")}`;
};

const FORM_VACIO = { tipo: "ingreso", categoria: "", monto: "", descripcion: "", tipo_culto: "", notas: "", tipo_pago: "efectivo", fecha: new Date().toISOString().split("T")[0] };

// Categorías de ingreso que generan comprobante digital
const CATEGORIAS_CON_COMPROBANTE = ["cuotas_diezmos", "otros"];
// Categorías de egreso que generan comprobante digital
const CATEGORIAS_CON_COMPROBANTE_EGRESO = ["diezmo", "granero", "otros"];

const CONCEPTO_LABELS_COMP = { cuotas_diezmos: "Cuotas / Diezmos", otros: "Otros", diezmo: "Diezmo", granero: "Granero" };

const mensajeDefecto = (concepto, nombreMiembro) =>
  `Estimado/a ${nombreMiembro},\n\nLa iglesia Misión Pentecostés Templo Vida Nueva, a través de su Tesorera, nuestra hna. Priscilla Vásquez Núñez, acredita que Ud. ha realizado un aporte en dinero por concepto de ${CONCEPTO_LABELS_COMP[concepto] || concepto}.\n\nSu donación es bien recibida y se agradece profundamente su cooperación. Que Dios le bendiga grandemente.\n\n"El que siembra escasamente, también segará escasamente; y el que siembra generosamente, generosamente también segará." — 2 Corintios 9:6`;

const TIPO_PAGO_LABELS = { efectivo: "Efectivo", transferencia: "Transferencia online", deposito: "Depósito en banco" };

const mensajeDefectoEgreso = (concepto, nombreMiembro, tipoPago, monto, detalle) => {
  const tipoPagoLabel = TIPO_PAGO_LABELS[tipoPago] || tipoPago;
  const montoFmt = monto ? `$${Math.round(parseFloat(monto)).toLocaleString("es-CL")}` : "[Monto]";
  const categoriaLabel = concepto === "otros" && detalle ? detalle : (CONCEPTO_LABELS_COMP[concepto] || concepto);
  return `Estimado/a ${nombreMiembro},\n\nLa iglesia Misión Pentecostés Templo Vida Nueva, a través de su Tesorera, nuestra hna. Priscilla Vásquez Núñez, acredita que le ha entregado a Ud. un monto en ${tipoPagoLabel} equivalente a ${montoFmt}, correspondiente a ${categoriaLabel}.\n\nSu revisión y/o firma de este comprobante certifica su validez.\n\n"Pero todo debe hacerse de una manera apropiada y con orden." — 1 Corintios 14:40`;
};

const FORM_COMP_VACIO = { miembro_id: "", nombre_externo: "", tipo_pago: "efectivo", mensaje: "" };

const MESES_ES = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];

async function generarTesoreriaPDF({ mesFiltro, movimientos, saldoAnterior, saldoNoData, getToken }) {
  const [anio, mes] = mesFiltro.split("-");
  const mesNombre = MESES_ES[parseInt(mes) - 1];

  const CAT_INGRESO = { ofrendas: "Ofrendas", cuotas_diezmos: "Cuotas / Diezmos", cumpleanos: "Cumplea\u00f1os", otros: "Otros" };
  const CAT_EGRESO  = { gastos_comunes: "Gastos comunes", materiales_construccion: "Materiales construcci\u00f3n", insumos: "Insumos", otros: "Otros" };
  const labelCat = (tipo, cat) => (tipo === "ingreso" ? CAT_INGRESO[cat] : CAT_EGRESO[cat]) || cat;
  const fmtFecha = (f) => f ? String(f).split("T")[0].split("-").reverse().join("/") : "\u2014";
  const fmtMonto = (n) => `$${Math.round(parseFloat(n || 0)).toLocaleString("es-CL")}`;

  const ingresos = movimientos.filter(m => m.tipo === "ingreso");
  const egresos  = movimientos.filter(m => m.tipo === "egreso");
  const totalIng = ingresos.reduce((s, m) => s + parseFloat(m.monto), 0);
  const totalEgr = egresos.reduce((s, m)  => s + parseFloat(m.monto), 0);
  const saldoPrev = saldoNoData ? 0 : (saldoAnterior ?? 0);
  const balance   = saldoPrev + totalIng - totalEgr;

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const PW = doc.internal.pageSize.getWidth();
  const PH = doc.internal.pageSize.getHeight();
  const ML = 14;
  const MR = 14;
  const BOTTOM = PH - 14;
  let y = 16;

  const checkBreak = (needed = 10) => {
    if (y + needed > BOTTOM) { doc.addPage(); y = 16; }
  };

  // Encabezado
  doc.setFontSize(15);
  doc.setFont("helvetica", "bold");
  doc.text("IGLESIA VIDA NUEVA IMP", PW / 2, y, { align: "center" });
  y += 7;
  doc.setFontSize(12);
  doc.text(`BALANCE TESORER\u00cdA \u2014 ${mesNombre.toUpperCase()} ${anio}`, PW / 2, y, { align: "center" });
  y += 5;
  doc.setDrawColor(30, 80, 50);
  doc.setLineWidth(0.6);
  doc.line(ML, y, PW - MR, y);
  y += 7;

  // Resumen financiero
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.setFillColor(240, 247, 240);
  doc.roundedRect(ML, y, PW - ML - MR, 22, 2, 2, "F");
  doc.setFont("helvetica", "bold");
  const col = (PW - ML - MR) / 4;
  const labels = [
    { t: "Saldo Anterior", v: saldoNoData ? "Sin datos" : fmtMonto(saldoPrev), c: [80, 80, 80] },
    { t: "Total Ingresos",  v: fmtMonto(totalIng),  c: [22, 101, 52] },
    { t: "Total Egresos",   v: fmtMonto(totalEgr),  c: [185, 28, 28] },
    { t: "Balance Final",   v: fmtMonto(balance),   c: balance >= 0 ? [29, 78, 216] : [194, 65, 12] },
  ];
  labels.forEach((l, i) => {
    const cx = ML + col * i + col / 2;
    doc.setFontSize(8);
    doc.setTextColor(100, 100, 100);
    doc.setFont("helvetica", "normal");
    doc.text(l.t, cx, y + 7, { align: "center" });
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...l.c);
    doc.text(l.v, cx, y + 15, { align: "center" });
  });
  doc.setTextColor(0, 0, 0);
  y += 28;

  // Tabla de movimientos
  const rows = movimientos.map(m => {
    let desc = "\u2014";
    if (m.tipo_culto === "culto_domingo") desc = "Culto Domingo";
    else if (m.tipo_culto === "culto_jueves") desc = "Culto Jueves";
    else if (m.descripcion) desc = m.descripcion;
    return [
      fmtFecha(m.fecha),
      m.tipo === "ingreso" ? "Ingreso" : "Egreso",
      labelCat(m.tipo, m.categoria),
      desc,
      fmtMonto(m.monto),
      m.notas || "",
    ];
  });

  autoTable(doc, {
    startY: y,
    head: [["Fecha", "Tipo", "Categor\u00eda", "Descripci\u00f3n", "Monto", "Detalle"]],
    body: rows,
    margin: { left: ML, right: MR },
    styles: { fontSize: 8, cellPadding: 2.5, overflow: "linebreak" },
    headStyles: { fillColor: [30, 80, 50], textColor: 255, fontStyle: "bold", halign: "center" },
    columnStyles: {
      0: { cellWidth: 20 },
      1: { cellWidth: 22, halign: "center" },
      2: { cellWidth: 36 },
      3: { cellWidth: 34 },
      4: { cellWidth: 26, halign: "right" },
      5: { cellWidth: "auto" },
    },
    bodyStyles: { textColor: [40, 40, 40] },
    alternateRowStyles: { fillColor: [245, 250, 245] },
    didParseCell: (data) => {
      if (data.section === "body" && data.column.index === 1) {
        const v = data.cell.raw || "";
        data.cell.styles.textColor = v.includes("Ingreso") ? [22, 101, 52] : [185, 28, 28];
      }
      if (data.section === "body" && data.column.index === 4) {
        const v = data.row.raw?.[1] || "";
        data.cell.styles.textColor = v.includes("Ingreso") ? [22, 101, 52] : [185, 28, 28];
        data.cell.styles.fontStyle = "bold";
      }
    },
  });

  // Pie de página
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.text(`P\u00e1gina ${i} de ${totalPages}`, PW / 2, PH - 8, { align: "center" });
    doc.text(`Generado el ${new Date().toLocaleDateString("es-CL")}`, PW - MR, PH - 8, { align: "right" });
    doc.setTextColor(0);
  }

  doc.save(`tesoreria-${mesNombre.toLowerCase()}-${anio}.pdf`);
}

// Clases de UI compartidas (solo presentación)
const UI_CARD = "rounded-xl border border-slate-200 bg-white shadow-sm";
const UI_LABEL = "mb-1 block text-xs font-semibold text-slate-600";
const UI_INPUT = "w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-800 sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500";
const UI_H2 = "font-sans text-base font-semibold text-slate-800";
const UI_BTN_PRIMARY = "inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60";
const UI_BTN_SECONDARY = "inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60";
const UI_BTN_DANGER = "inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60";
const UI_ICON_BTN = "inline-flex h-10 w-10 items-center justify-center rounded-lg transition sm:h-8 sm:w-8";
const UI_OVERLAY = "fixed inset-0 z-[60] flex overflow-y-auto bg-slate-900/50 p-3 sm:p-6";
const UI_DIALOG = "m-auto flex w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-2xl max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-3rem)]";

const fmtFechaCorta = (f) => (f ? String(f).split("T")[0].split("-").reverse().join("/") : "—");
const nombreComprobante = (c) => c.nombre_externo || `${c.miembro_nombre || ""} ${c.miembro_apellido || ""}`.trim() || "—";
const tipoPagoCorto = (t) => (t === "efectivo" ? "Efectivo" : t === "transferencia" ? "Transferencia" : "Depósito");

export default function AdminTesoreria() {
  const navigate = useNavigate();
  const { roles, getToken } = useAuth();

  const tieneAcceso = roles.some(r => ROLES_TESORERIA.includes(r));

  const ahora = new Date();
  const mesActual = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, "0")}`;
  const [mesFiltro, setMesFiltro] = useState(mesActual);
  const [movimientos, setMovimientos] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [form, setForm] = useState(FORM_VACIO);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState(null);
  const [tabActiva, setTabActiva] = useState("ingreso");
  const [saldoAnterior, setSaldoAnterior] = useState(null);
  const [saldoNoData, setSaldoNoData] = useState(false);
  const [saldoManualInput, setSaldoManualInput] = useState("");
  const [guardandoSaldo, setGuardandoSaldo] = useState(false);
  const [editandoSaldo, setEditandoSaldo] = useState(false);
  const [editando, setEditando] = useState(null);
  const [formEdit, setFormEdit] = useState(null);
  const [guardandoEdit, setGuardandoEdit] = useState(false);
  const [mensajeEdit, setMensajeEdit] = useState(null);
  const [generandoPDF, setGenerandoPDF] = useState(false);

  // Comprobantes digitales
  const [modalComprobante, setModalComprobante] = useState(false);
  const [comprobantes, setComprobantes] = useState([]);
  const [cargandoComprobantes, setCargandoComprobantes] = useState(false);
  const [comprobanteDetalle, setComprobanteDetalle] = useState(null);
  const [comprobanteEditando, setComprobanteEditando] = useState(null);

  // Comprobante integrado al formulario de ingreso
  const [miembros, setMiembros] = useState([]);
  const [formComp, setFormComp] = useState(FORM_COMP_VACIO);
  const [comprobanteEditForm, setComprobanteEditForm] = useState(null);
  const [guardandoComprobante, setGuardandoComprobante] = useState(false);
  const [mensajeComprobante, setMensajeComprobante] = useState(null);
  const [eliminandoComprobante, setEliminandoComprobante] = useState(false);

  const cargarComprobantes = useCallback(async (mes) => {
    setCargandoComprobantes(true);
    try {
      const mesFiltroParam = mes || mesFiltro;
      const res = await fetch(`${API}/api/tesoreria/comprobantes?mes=${mesFiltroParam}`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      const data = await res.json();
      setComprobantes(Array.isArray(data) ? data : []);
    } catch {
      setComprobantes([]);
    } finally {
      setCargandoComprobantes(false);
    }
  }, [getToken, mesFiltro]);

  const abrirEditarComprobante = (c) => {
    setComprobanteEditForm({
      monto: c.monto,
      concepto: c.concepto,
      tipo_pago: c.tipo_pago,
      fecha: c.fecha ? String(c.fecha).split("T")[0] : new Date().toISOString().split("T")[0],
      mensaje: c.mensaje || "",
    });
    setComprobanteEditando(c);
    setComprobanteDetalle(null);
    setMensajeComprobante(null);
  };

  const guardarEditarComprobante = async () => {
    if (!comprobanteEditForm.monto || isNaN(comprobanteEditForm.monto) || parseFloat(comprobanteEditForm.monto) <= 0) {
      setMensajeComprobante({ tipo: "error", texto: "Monto inválido" });
      return;
    }
    setGuardandoComprobante(true);
    setMensajeComprobante(null);
    try {
      const res = await fetch(`${API}/api/tesoreria/comprobantes/${comprobanteEditando.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` },
        body: JSON.stringify(comprobanteEditForm),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Error al editar");
      setComprobanteEditando(null);
      setComprobanteEditForm(null);
      cargarComprobantes();
    } catch (e) {
      setMensajeComprobante({ tipo: "error", texto: e.message });
    } finally {
      setGuardandoComprobante(false);
    }
  };

  const eliminarComprobante = async (id) => {
    if (!window.confirm("¿Eliminar este comprobante? Desaparecerá también del portal del miembro.")) return;
    setEliminandoComprobante(true);
    try {
      const res = await fetch(`${API}/api/tesoreria/comprobantes/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      if (!res.ok) throw new Error((await res.json()).error || "Error al eliminar");
      setComprobanteDetalle(null);
      cargarComprobantes();
      cargar(mesFiltro);
    } catch (e) {
      alert("Error al eliminar: " + e.message);
    } finally {
      setEliminandoComprobante(false);
    }
  };

  const imprimirComprobante = async (c) => {
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const W = 210;
    const margin = 20;
    let y = 20;
    const esEgreso = c.folio?.startsWith("E-");
    // Color primario: rojo para egreso, verde para ingreso
    const [cr, cg, cb] = esEgreso ? [220, 38, 38] : [5, 150, 105];
    const [bgR, bgG, bgB] = esEgreso ? [254, 242, 242] : [240, 253, 244];

    // Cabecera
    doc.setFillColor(cr, cg, cb);
    doc.rect(0, 0, W, 28, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.text("Comprobante Digital", margin, 12);
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    if (c.folio) doc.text(`Folio: ${c.folio}`, margin, 20);
    const fechaStr = c.fecha ? String(c.fecha).split("T")[0].split("-").reverse().join("/") : "";
    doc.text(fechaStr, W - margin, 20, { align: "right" });
    y = 38;

    // Miembro y monto
    doc.setTextColor(80, 80, 80);
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.text("MIEMBRO", margin, y);
    doc.text("MONTO", W - margin, y, { align: "right" });
    y += 5;
    doc.setTextColor(20, 20, 20);
    doc.setFontSize(13);
    doc.setFont("helvetica", "bold");
    doc.text(c.nombre_externo || `${c.miembro_nombre} ${c.miembro_apellido}`, margin, y);
    doc.setTextColor(cr, cg, cb);
    doc.text(FMT(c.monto), W - margin, y, { align: "right" });
    y += 10;

    // Línea separadora
    doc.setDrawColor(220, 220, 220);
    doc.line(margin, y, W - margin, y);
    y += 7;

    // Concepto y tipo pago
    doc.setTextColor(80, 80, 80);
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.text("CONCEPTO", margin, y);
    doc.text("TIPO DE PAGO", W / 2, y);
    y += 5;
    doc.setTextColor(20, 20, 20);
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    const conceptoLabel = c.concepto === "cuotas_diezmos" ? "Cuotas / Diezmos" : c.concepto;
    const pagoLabel = c.tipo_pago === "efectivo" ? "Efectivo" : c.tipo_pago === "transferencia" ? "Transferencia" : "Depósito";
    doc.text(conceptoLabel, margin, y);
    doc.text(pagoLabel, W / 2, y);
    y += 10;

    // Notas/Detalle
    if (c.notas) {
      doc.setTextColor(80, 80, 80);
      doc.setFontSize(8);
      doc.setFont("helvetica", "normal");
      doc.text("DETALLE", margin, y);
      y += 5;
      doc.setTextColor(20, 20, 20);
      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      const notasLines = doc.splitTextToSize(c.notas, W - margin * 2);
      doc.text(notasLines, margin, y);
      y += notasLines.length * 5 + 5;
    }

    // Mensaje
    if (c.mensaje) {
      doc.setFillColor(bgR, bgG, bgB);
      const msgLines = doc.splitTextToSize(c.mensaje, W - margin * 2 - 8);
      const boxH = msgLines.length * 5 + 10;
      doc.roundedRect(margin, y, W - margin * 2, boxH, 3, 3, "F");
      doc.setTextColor(cr, cg, cb);
      doc.setFontSize(8);
      doc.setFont("helvetica", "bold");
      doc.text("Mensaje al miembro", margin + 4, y + 6);
      doc.setTextColor(40, 40, 40);
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.text(msgLines, margin + 4, y + 12);
      y += boxH + 10;
    }

    // Firma e imágenes
    // Timbre
    try {
      const timbreRes = await fetch("/Timbre%20iglesia%20sin%20fondo.png");
      const timbreBlob = await timbreRes.blob();
      const timbreB64 = await new Promise(resolve => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.readAsDataURL(timbreBlob);
      });
      doc.addImage(timbreB64, "PNG", margin, y, 32, 32);
    } catch (_) {}

    // Firma
    try {
      const firmaRes = await fetch("/Firma%20Pri.png");
      const firmaBlob = await firmaRes.blob();
      const firmaB64 = await new Promise(resolve => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.readAsDataURL(firmaBlob);
      });
      doc.addImage(firmaB64, "PNG", W / 2 - 10, y - 5, 50, 40);
    } catch (_) {}

    y += 38;
    doc.setDrawColor(180, 180, 180);
    doc.line(W / 2 - 25, y, W / 2 + 50, y);
    doc.setTextColor(80, 80, 80);
    doc.setFontSize(8);
    doc.setFont("helvetica", "bold");
    doc.text("Firma Tesorero/a:", W / 2 + 12, y + 5, { align: "center" });
    doc.setFont("helvetica", "normal");
    doc.text("Priscilla Vásquez Núñez", W / 2 + 12, y + 10, { align: "center" });

    // Sección firma destinatario (solo egresos)
    if (esEgreso) {
      y += 20;
      doc.setDrawColor(cr, cg, cb);
      doc.setFillColor(bgR, bgG, bgB);
      doc.roundedRect(margin, y, W - margin * 2, 28, 3, 3, "FD");
      doc.setTextColor(cr, cg, cb);
      doc.setFontSize(8);
      doc.setFont("helvetica", "bold");
      doc.text("NOMBRE Y FIRMA DEL DESTINATARIO", margin + 4, y + 6);
      // Línea nombre
      doc.setDrawColor(180, 180, 180);
      doc.setTextColor(150, 150, 150);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7);
      doc.text("Nombre:", margin + 4, y + 13);
      doc.line(margin + 22, y + 13, W - margin - 4, y + 13);
      // Línea firma
      doc.text("Firma:", margin + 4, y + 22);
      doc.line(margin + 18, y + 22, (W - margin * 2) / 2 + margin, y + 22);
    }

    doc.save(`Comprobante-${c.folio || c.id}.pdf`);
  };

  const cargar = useCallback(async (mes) => {
    setCargando(true);
    const [anio, m] = mes.split("-");
    const desde = `${anio}-${m}-01`;
    const diasEnMes = new Date(parseInt(anio), parseInt(m), 0).getDate();
    const hasta = `${anio}-${m}-${String(diasEnMes).padStart(2, "0")}`;
    try {
      const res = await fetch(`${API}/api/tesoreria?desde=${desde}&hasta=${hasta}`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      const data = await res.json();
      setMovimientos(Array.isArray(data) ? data : []);
    } catch {
      setMovimientos([]);
    } finally {
      setCargando(false);
    }
  }, [getToken]);

  const cargarSaldoAnterior = useCallback(async (mes) => {
    setSaldoAnterior(null);
    setSaldoNoData(false);
    setSaldoManualInput("");
    try {
      const res = await fetch(`${API}/api/tesoreria/saldo-anterior?mes=${mes}`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      const data = await res.json();
      if (data.noData) {
        setSaldoNoData(true);
      } else {
        setSaldoAnterior(data.saldo ?? 0);
      }
    } catch {
      setSaldoNoData(true);
    }
  }, [getToken]);

  // Cargar miembros activos para el selector del comprobante integrado
  useEffect(() => {
    if (!tieneAcceso) return;
    fetch(`${API}/api/miembros`, { headers: { Authorization: `Bearer ${getToken()}` } })
      .then(r => r.json())
      .then(data => { if (Array.isArray(data)) setMiembros(data.filter(m => m.estado === "activo")); })
      .catch(() => {});
  }, []); // eslint-disable-line

  // Auto-generar mensaje cuando cambia miembro, categoría, tipo de pago, monto o detalle
  useEffect(() => {
    if (!formComp.miembro_id) return;
    const nombreMiembro = formComp.miembro_id === "otro"
      ? (formComp.nombre_externo?.trim() || "")
      : (() => { const m = miembros.find(m => String(m.id) === String(formComp.miembro_id)); return m ? `${m.nombre} ${m.apellido}` : ""; })();
    if (!nombreMiembro) return;
    if (tabActiva === "egreso" && CATEGORIAS_CON_COMPROBANTE_EGRESO.includes(form.categoria)) {
      setFormComp(p => ({ ...p, mensaje: mensajeDefectoEgreso(form.categoria, nombreMiembro, form.tipo_pago, form.monto, form.notas) }));
    } else {
      setFormComp(p => ({ ...p, mensaje: mensajeDefecto(form.categoria, nombreMiembro) }));
    }
  }, [formComp.miembro_id, formComp.nombre_externo, form.categoria, form.tipo_pago, form.monto, form.notas, tabActiva, miembros]); // eslint-disable-line

  useEffect(() => {
    if (tieneAcceso) {
      cargar(mesActual);
      cargarSaldoAnterior(mesActual);
      cargarComprobantes(mesActual);
    }
  }, []); // eslint-disable-line

  const handleMes = (e) => {
    setMesFiltro(e.target.value);
    cargar(e.target.value);
    cargarSaldoAnterior(e.target.value);
    cargarComprobantes(e.target.value);
  };

  const handleForm = (campo, valor) => {
    setForm(p => ({ ...p, [campo]: valor }));
    // Si cambia la categoría y ya no aplica comprobante, limpiar formComp
    if (campo === "categoria" && !CATEGORIAS_CON_COMPROBANTE.includes(valor) && !CATEGORIAS_CON_COMPROBANTE_EGRESO.includes(valor)) {
      setFormComp(FORM_COMP_VACIO);
    }
  };

  const abrirTab = (tab) => {
    setTabActiva(tab);
    setForm(p => ({ ...p, tipo: tab, categoria: "", tipo_culto: "", descripcion: "" }));
    setFormComp(FORM_COMP_VACIO);
  };

  const guardar = async () => {
    if (!form.categoria) { setMensaje({ tipo: "error", texto: "Selecciona una categoría" }); return; }
    if (form.monto === "" || form.monto == null || isNaN(form.monto) || parseFloat(form.monto) < 0 || (parseFloat(form.monto) === 0 && form.categoria !== "ofrendas")) { setMensaje({ tipo: "error", texto: "Ingresa un monto válido (mínimo $0 para ofrendas)" }); return; }
    if (tabActiva === "ingreso" && !form.tipo_culto && !CATEGORIAS_CON_COMPROBANTE.includes(form.categoria)) { setMensaje({ tipo: "error", texto: "Selecciona el tipo de ingreso" }); return; }

    const emiteComprobante = tabActiva === "ingreso" && CATEGORIAS_CON_COMPROBANTE.includes(form.categoria);
    const emiteComprobanteEgreso = tabActiva === "egreso" && CATEGORIAS_CON_COMPROBANTE_EGRESO.includes(form.categoria);
    if ((emiteComprobante || emiteComprobanteEgreso) && !formComp.miembro_id) {
      setMensaje({ tipo: "error", texto: "Selecciona el miembro para emitir el comprobante" }); return;
    }
    if ((emiteComprobante || emiteComprobanteEgreso) && formComp.miembro_id === "otro" && !formComp.nombre_externo?.trim()) {
      setMensaje({ tipo: "error", texto: "Ingresa el nombre de la persona" }); return;
    }

    setGuardando(true);
    setMensaje(null);
    try {
      const payload = {
        ...form,
        tipo_culto: (tabActiva === "ingreso" && form.tipo_culto !== "otro") ? form.tipo_culto : null,
        descripcion: (tabActiva === "ingreso" && form.tipo_culto !== "otro") ? null : form.descripcion,
        notas: form.notas?.trim() || null,
      };
      const res = await fetch(`${API}/api/tesoreria`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Error");

      // Emitir comprobante digital si la categoría lo requiere
      if (emiteComprobante || emiteComprobanteEgreso) {
        const movData = await res.json();
        const compRes = await fetch(`${API}/api/tesoreria/comprobantes`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` },
          body: JSON.stringify({
            miembro_id: formComp.miembro_id === "otro" ? null : formComp.miembro_id,
            nombre_externo: formComp.miembro_id === "otro" ? formComp.nombre_externo.trim() : null,
            monto: Math.round(parseFloat(form.monto)),
            concepto: form.categoria,
            tipo_pago: form.tipo_pago,
            fecha: form.fecha,
            mensaje: formComp.mensaje?.trim() || null,
            movimiento_id: movData.id,
            notas: form.notas?.trim() || null,
            tipo_comprobante: emiteComprobanteEgreso ? "egreso" : "ingreso",
          }),
        });
        const compData = await compRes.json();
        const folio = compData.folio || "";
        const tipoLabel = emiteComprobanteEgreso ? "Egreso" : "Ingreso";
        setMensaje({ tipo: "ok", texto: `${tipoLabel} registrado y comprobante emitido${folio ? ` (${folio})` : ""}.` });
        cargarComprobantes();
      } else {
        setMensaje({ tipo: "ok", texto: `${tabActiva === "ingreso" ? "Ingreso" : "Egreso"} registrado correctamente.` });
      }

      setForm({ ...FORM_VACIO, tipo: tabActiva, fecha: new Date().toISOString().split("T")[0] });
      setFormComp(FORM_COMP_VACIO);
      cargar(mesFiltro);
    } catch (e) {
      setMensaje({ tipo: "error", texto: e.message });
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = async (id) => {
    if (!confirm("¿Eliminar este movimiento?")) return;
    try {
      await fetch(`${API}/api/tesoreria/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      cargar(mesFiltro);
    } catch {
      alert("Error al eliminar");
    }
  };
  const guardarSaldoManual = async () => {
    if (saldoManualInput === "" || isNaN(saldoManualInput)) return;
    setGuardandoSaldo(true);
    try {
      const res = await fetch(`${API}/api/tesoreria/saldo-inicial`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` },
        body: JSON.stringify({ mes: mesFiltro, monto: saldoManualInput }),
      });
      if (res.ok) {
        setSaldoAnterior(parseFloat(saldoManualInput));
        setSaldoNoData(false);
        setSaldoManualInput("");
        setEditandoSaldo(false);
      }
    } catch { /* silent */ } finally { setGuardandoSaldo(false); }
  };

  const handleFormEdit = (campo, valor) => setFormEdit(p => ({ ...p, [campo]: valor }));

  const abrirEditar = (m) => {
    setMensaje(null);
    setEditando(m);
    setFormEdit({
      tipo: m.tipo,
      categoria: m.categoria,
      monto: String(Math.round(parseFloat(m.monto))),
      descripcion: m.descripcion || "",
      tipo_culto: m.tipo_culto || (m.tipo === "ingreso" ? "otro" : ""),
      notas: m.notas || "",
      fecha: String(m.fecha).split("T")[0],
      tipo_pago: m.tipo_pago || "efectivo",
    });
    setMensajeEdit(null);
  };

  const guardarEdit = async () => {
    if (!formEdit.categoria) { setMensajeEdit({ tipo: "error", texto: "Selecciona una categor\u00eda" }); return; }
    if (formEdit.monto === "" || formEdit.monto == null || isNaN(formEdit.monto) || parseFloat(formEdit.monto) < 0 || (parseFloat(formEdit.monto) === 0 && formEdit.categoria !== "ofrendas")) { setMensajeEdit({ tipo: "error", texto: "Ingresa un monto válido (mínimo $0 para ofrendas)" }); return; }
    if (formEdit.tipo === "ingreso" && !formEdit.tipo_culto) { setMensajeEdit({ tipo: "error", texto: "Selecciona el tipo de ingreso" }); return; }
    setGuardandoEdit(true);
    setMensajeEdit(null);
    try {
      const payload = {
        ...formEdit,
        tipo_culto: (formEdit.tipo === "ingreso" && formEdit.tipo_culto !== "otro") ? formEdit.tipo_culto : null,
        descripcion: (formEdit.tipo === "ingreso" && formEdit.tipo_culto !== "otro") ? null : formEdit.descripcion,
        notas: formEdit.notas?.trim() || null,
      };
      const res = await fetch(`${API}/api/tesoreria/${editando.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Error");

      // Actualizar comprobante asociado si existe
      const compAsociado = comprobantes.find(c => String(c.movimiento_id) === String(editando.id));
      if (compAsociado) {
        await fetch(`${API}/api/tesoreria/comprobantes/${compAsociado.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` },
          body: JSON.stringify({
            monto: Math.round(parseFloat(formEdit.monto)),
            concepto: formEdit.categoria,
            tipo_pago: formEdit.tipo_pago,
            fecha: formEdit.fecha,
            mensaje: compAsociado.mensaje,
          }),
        });
        cargarComprobantes(mesFiltro);
      }

      setEditando(null);
      setFormEdit(null);
      cargar(mesFiltro);
    } catch (e) {
      setMensajeEdit({ tipo: "error", texto: e.message });
    } finally {
      setGuardandoEdit(false);
    }
  };
  const ingresos   = movimientos.filter(m => m.tipo === "ingreso");
  const egresos    = movimientos.filter(m => m.tipo === "egreso");
  const totalIng   = ingresos.reduce((s, m) => s + parseFloat(m.monto), 0);
  const totalEgr   = egresos.reduce((s, m) => s + parseFloat(m.monto), 0);
  const saldoPrev  = saldoAnterior ?? 0;
  const balance    = saldoPrev + totalIng - totalEgr;

  const [anioFiltro, mesFiltroN] = mesFiltro.split("-");
  const mesNombre = MESES_ES[parseInt(mesFiltroN) - 1];

  const labelCategoria = (tipo, cat) => {
    const lista = tipo === "ingreso" ? CATEGORIAS_INGRESO : CATEGORIAS_EGRESO;
    return lista.find(c => c.value === cat)?.label || cat;
  };

  if (!tieneAcceso) {
    return (
      <div className="mx-auto w-full max-w-6xl px-3 py-4 sm:px-6 sm:py-6">
        <div className={`${UI_CARD} p-6 text-center sm:p-10`}>
          <p className="font-sans text-xl font-bold text-slate-500 mb-2">Acceso restringido</p>
          <p className="text-sm text-slate-500">Solo el Tesorero y el administrador pueden acceder a esta sección.</p>
          <button onClick={() => navigate("/admin")} className={`${UI_BTN_SECONDARY} mt-4`}>
            Volver al panel
          </button>
        </div>
      </div>
    );
  }

  const esConComprobante =
    (tabActiva === "ingreso" && CATEGORIAS_CON_COMPROBANTE.includes(form.categoria)) ||
    (tabActiva === "egreso" && CATEGORIAS_CON_COMPROBANTE_EGRESO.includes(form.categoria));

  const descripcionMovimiento = (m) => (
    <>
      {m.tipo_culto === "culto_domingo"
        ? <span className="inline-block bg-cyan-100 text-cyan-700 text-xs px-2 py-0.5 rounded-full font-semibold not-italic">Culto Domingo</span>
        : m.tipo_culto === "culto_jueves"
        ? <span className="inline-block bg-indigo-100 text-indigo-700 text-xs px-2 py-0.5 rounded-full font-semibold not-italic">Culto Jueves</span>
        : <span className="italic">{m.descripcion || "—"}</span>}
      {m.notas && <p className="text-xs text-slate-400 mt-0.5 break-words">{m.notas}</p>}
    </>
  );

  const badgeEstadoComprobante = (c) =>
    c.estado === "revisado" ? (
      <span className={`inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold px-2 py-0.5 rounded-full border ${c.folio?.startsWith("E-") ? "text-red-700 bg-red-50 border-red-200" : "text-emerald-700 bg-emerald-50 border-emerald-200"}`}>
        <CheckCircle size={11} /> {c.folio?.startsWith("E-") ? "Aceptado" : "Revisado"}
      </span>
    ) : (
      <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
        <Clock size={11} /> Pendiente
      </span>
    );

  const folioBadge = (c) =>
    c.folio ? (
      <span className={`font-mono text-xs font-bold px-2 py-0.5 rounded border whitespace-nowrap ${c.folio.startsWith("E-") ? "text-red-700 bg-red-50 border-red-200" : "text-emerald-700 bg-emerald-50 border-emerald-200"}`}>{c.folio}</span>
    ) : <span className="text-slate-300 text-xs">—</span>;

  const selectorMiembro = (ring) => (
    <div>
      <label className={UI_LABEL}>Miembro *</label>
      <select
        value={formComp.miembro_id}
        onChange={e => setFormComp(p => ({ ...p, miembro_id: e.target.value, nombre_externo: "" }))}
        className={`${UI_INPUT} ${ring}`}
      >
        <option value="">Seleccionar miembro...</option>
        {[...miembros]
          .sort((a, b) => a.apellido.localeCompare(b.apellido))
          .map(m => (
            <option key={m.id} value={m.id}>
              {m.apellido}, {m.nombre}
            </option>
          ))}
        <option value="otro">-- Otro --</option>
      </select>
      {formComp.miembro_id === "otro" && (
        <input
          type="text"
          value={formComp.nombre_externo}
          onChange={e => setFormComp(p => ({ ...p, nombre_externo: e.target.value }))}
          placeholder="Nombre completo..."
          className={`${UI_INPUT} ${ring} mt-2`}
        />
      )}
    </div>
  );

  const mensajeMiembro = (ring) => (
    <div>
      <label className={UI_LABEL}>Mensaje al miembro</label>
      <textarea
        rows={5}
        value={formComp.mensaje}
        onChange={e => setFormComp(p => ({ ...p, mensaje: e.target.value }))}
        placeholder="El mensaje se genera automáticamente al seleccionar el miembro..."
        className={`${UI_INPUT} ${ring} resize-y`}
      />
    </div>
  );

  return (
    <>
      <div className="mx-auto w-full max-w-6xl px-3 py-4 sm:px-6 sm:py-6 space-y-4 sm:space-y-6">

        {/* Barra de herramientas: período + exportar */}
        <div className={`${UI_CARD} p-3 sm:p-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between`}>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Período</p>
            <p className="font-sans text-lg font-bold text-slate-800">{mesNombre} {anioFiltro}</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="sm:w-48">
              <label htmlFor="tes-mes" className={UI_LABEL}>Mes</label>
              <input
                id="tes-mes"
                type="month"
                value={mesFiltro}
                onChange={handleMes}
                className={UI_INPUT}
              />
            </div>
            <button
              onClick={async () => {
                setGenerandoPDF(true);
                try {
                  await generarTesoreriaPDF({ mesFiltro, movimientos, saldoAnterior, saldoNoData, getToken });
                } catch (e) {
                  alert("Error al generar PDF: " + e.message);
                } finally {
                  setGenerandoPDF(false);
                }
              }}
              disabled={generandoPDF || movimientos.length === 0}
              title="Generar PDF del balance del mes"
              className={`${UI_BTN_SECONDARY} min-h-[42px]`}
            >
              <FileText size={16} />
              {generandoPDF ? "Generando..." : "Descargar PDF"}
            </button>
          </div>
        </div>

        {/* Resumen */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 sm:gap-4">
          {/* Saldo Anterior */}
          <div className={`${UI_CARD} p-3 sm:p-5 min-w-0 border-l-4 border-l-slate-400`}>
            <div className="flex items-center gap-2">
              <div className="hidden sm:flex rounded-lg bg-slate-100 p-2 shrink-0">
                <Wallet className="text-slate-600" size={18} />
              </div>
              <p className="text-[11px] sm:text-xs text-slate-500 font-semibold uppercase tracking-wide">Saldo anterior</p>
            </div>
            {saldoNoData ? (
              <div className="mt-2 space-y-1">
                <p className="text-xs text-amber-600 font-medium">Sin datos del mes previo</p>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min="0"
                    value={saldoManualInput}
                    onChange={e => setSaldoManualInput(e.target.value)}
                    placeholder="0"
                    className={`${UI_INPUT} min-w-0 flex-1`}
                  />
                  <button
                    onClick={guardarSaldoManual}
                    disabled={guardandoSaldo || saldoManualInput === ""}
                    className={`${UI_BTN_PRIMARY} min-h-[42px] px-3`}
                  >
                    {guardandoSaldo ? "..." : "OK"}
                  </button>
                </div>
              </div>
            ) : editandoSaldo ? (
              <div className="mt-2 flex items-center gap-1">
                <input
                  type="number"
                  min="0"
                  value={saldoManualInput}
                  onChange={e => setSaldoManualInput(e.target.value)}
                  placeholder="0"
                  className={`${UI_INPUT} min-w-0 flex-1`}
                />
                <button
                  onClick={guardarSaldoManual}
                  disabled={guardandoSaldo || saldoManualInput === ""}
                  className={`${UI_BTN_PRIMARY} min-h-[42px] px-3`}
                >
                  {guardandoSaldo ? "..." : "OK"}
                </button>
                <button onClick={() => setEditandoSaldo(false)} title="Cancelar" className={`${UI_ICON_BTN} text-slate-400 hover:bg-slate-100 hover:text-slate-600 shrink-0`}><X size={16} /></button>
              </div>
            ) : (
              <div className="mt-2 flex items-center gap-0.5">
                <p className="text-base min-[400px]:text-lg sm:text-2xl font-bold text-slate-700 tabular-nums whitespace-nowrap">{FMT(saldoAnterior ?? 0)}</p>
                <button
                  onClick={() => { setMensaje(null); setSaldoManualInput(String(Math.round(saldoAnterior ?? 0))); setEditandoSaldo(true); }}
                  title="Editar saldo anterior"
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition text-slate-400 hover:bg-slate-100 hover:text-slate-600 shrink-0`}
                >
                  <Pencil size={14} />
                </button>
              </div>
            )}
          </div>

          {/* Ingresos */}
          <div className={`${UI_CARD} p-3 sm:p-5 min-w-0 border-l-4 border-l-emerald-500`}>
            <div className="flex items-center gap-2">
              <div className="hidden sm:flex rounded-lg bg-emerald-50 p-2 shrink-0">
                <TrendingUp className="text-emerald-600" size={18} />
              </div>
              <p className="text-[11px] sm:text-xs text-emerald-700 font-semibold uppercase tracking-wide">Ingresos</p>
            </div>
            <p className="mt-2 text-base min-[400px]:text-lg sm:text-2xl font-bold text-emerald-700 tabular-nums whitespace-nowrap">{FMT(totalIng)}</p>
          </div>

          {/* Egresos */}
          <div className={`${UI_CARD} p-3 sm:p-5 min-w-0 border-l-4 border-l-rose-500`}>
            <div className="flex items-center gap-2">
              <div className="hidden sm:flex rounded-lg bg-rose-50 p-2 shrink-0">
                <TrendingDown className="text-rose-600" size={18} />
              </div>
              <p className="text-[11px] sm:text-xs text-rose-700 font-semibold uppercase tracking-wide">Egresos</p>
            </div>
            <p className="mt-2 text-base min-[400px]:text-lg sm:text-2xl font-bold text-rose-700 tabular-nums whitespace-nowrap">{FMT(totalEgr)}</p>
          </div>

          {/* Balance */}
          <div className={`${UI_CARD} p-3 sm:p-5 min-w-0 border-l-4 ${balance >= 0 ? "border-l-indigo-500" : "border-l-orange-500"}`}>
            <div className="flex items-center gap-2">
              <div className={`hidden sm:flex rounded-lg p-2 shrink-0 ${balance >= 0 ? "bg-indigo-50" : "bg-orange-50"}`}>
                <DollarSign className={balance >= 0 ? "text-indigo-600" : "text-orange-500"} size={18} />
              </div>
              <p className={`text-[11px] sm:text-xs font-semibold uppercase tracking-wide ${balance >= 0 ? "text-indigo-700" : "text-orange-600"}`}>Balance total</p>
            </div>
            <p className={`mt-2 text-base min-[400px]:text-lg sm:text-2xl font-bold tabular-nums whitespace-nowrap ${balance >= 0 ? "text-indigo-800" : "text-orange-700"}`}>{FMT(balance)}</p>
          </div>
        </div>

        {/* Formulario nuevo movimiento */}
        <section className={`${UI_CARD} p-4 sm:p-6`}>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className={UI_H2}>Registrar movimiento</h2>
              <p className="text-xs text-slate-500 mt-0.5">Elige si es un ingreso o un egreso y completa los datos.</p>
            </div>

            {/* Tabs ingreso / egreso */}
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 sm:inline-grid sm:w-auto">
              <button
                onClick={() => abrirTab("ingreso")}
                className={`min-h-[40px] rounded-lg px-5 py-2 text-sm font-semibold transition-colors ${tabActiva === "ingreso" ? "bg-emerald-600 text-white shadow-sm" : "text-slate-600 hover:bg-white"}`}
              >
                ↑ Ingreso
              </button>
              <button
                onClick={() => abrirTab("egreso")}
                className={`min-h-[40px] rounded-lg px-5 py-2 text-sm font-semibold transition-colors ${tabActiva === "egreso" ? "bg-rose-600 text-white shadow-sm" : "text-slate-600 hover:bg-white"}`}
              >
                ↓ Egreso
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Categoría */}
            <div>
              <label className={UI_LABEL}>Categoría *</label>
              <select
                value={form.categoria}
                onChange={e => handleForm("categoria", e.target.value)}
                className={UI_INPUT}
              >
                <option value="">Seleccionar...</option>
                {(tabActiva === "ingreso" ? CATEGORIAS_INGRESO : CATEGORIAS_EGRESO).map(c => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </div>

            {/* Monto */}
            <div>
              <label className={UI_LABEL}>Monto (CLP) *</label>
              <input
                type="number"
                min="1"
                inputMode="numeric"
                value={form.monto}
                onChange={e => handleForm("monto", e.target.value)}
                placeholder="Ej: 50000"
                className={UI_INPUT}
              />
            </div>

            {/* Fecha */}
            <div>
              <label className={UI_LABEL}>Fecha *</label>
              <input
                type="date"
                value={form.fecha}
                onChange={e => handleForm("fecha", e.target.value)}
                className={UI_INPUT}
              />
            </div>

            {/* Tipo de pago */}
            <div>
              <label className={UI_LABEL}>Tipo de pago</label>
              <select
                value={form.tipo_pago}
                onChange={e => handleForm("tipo_pago", e.target.value)}
                className={UI_INPUT}
              >
                <option value="efectivo">Efectivo</option>
                <option value="transferencia">Transferencia online</option>
                <option value="deposito">Depósito en banco</option>
              </select>
            </div>

            {/* Descripción / Tipo culto */}
            {!CATEGORIAS_CON_COMPROBANTE.includes(form.categoria) && !(tabActiva === "egreso" && CATEGORIAS_CON_COMPROBANTE_EGRESO.includes(form.categoria)) && (
              tabActiva === "ingreso" ? (
                <div>
                  <label className={UI_LABEL}>Descripción *</label>
                  <select
                    value={form.tipo_culto}
                    onChange={e => handleForm("tipo_culto", e.target.value)}
                    className={UI_INPUT}
                  >
                    <option value="">Seleccionar...</option>
                    <option value="culto_domingo">Culto Domingo</option>
                    <option value="culto_jueves">Culto Jueves</option>
                    <option value="otro">Otro</option>
                  </select>
                </div>
              ) : (
                <div className="sm:col-span-2">
                  <label className={UI_LABEL}>Descripción (opcional)</label>
                  <input
                    type="text"
                    value={form.descripcion}
                    onChange={e => handleForm("descripcion", e.target.value)}
                    placeholder="Nota adicional..."
                    className={UI_INPUT}
                  />
                </div>
              )
            )}

            {/* Detalle libre cuando se elige "Otro" */}
            {tabActiva === "ingreso" && form.tipo_culto === "otro" && !CATEGORIAS_CON_COMPROBANTE.includes(form.categoria) && (
              <div className="sm:col-span-1 lg:col-span-3">
                <label className={UI_LABEL}>Detalle (opcional)</label>
                <input
                  type="text"
                  value={form.descripcion}
                  onChange={e => handleForm("descripcion", e.target.value)}
                  placeholder="Descripción del ingreso..."
                  className={UI_INPUT}
                />
              </div>
            )}

            {/* Anotación opcional (Detalle) */}
            <div className="sm:col-span-2 lg:col-span-4">
              <label className={UI_LABEL}>Detalle <span className="text-slate-400 font-normal">(opcional)</span></label>
              <textarea
                rows={2}
                value={form.notas}
                onChange={e => handleForm("notas", e.target.value)}
                placeholder="Anotación adicional sobre este registro..."
                className={`${UI_INPUT} resize-y`}
              />
            </div>
          </div>

          {/* Campos de comprobante integrado (cuotas/diezmos u Otros) */}
          {tabActiva === "ingreso" && CATEGORIAS_CON_COMPROBANTE.includes(form.categoria) && (
            <div className="mt-4 border border-emerald-200 rounded-xl bg-emerald-50/60 p-3 sm:p-4 space-y-4">
              <p className="text-xs font-bold text-emerald-700 uppercase tracking-wide flex items-center gap-1.5">
                <Receipt size={13} /> Comprobante digital — datos del miembro
              </p>
              {selectorMiembro("focus:ring-emerald-400")}
              {mensajeMiembro("focus:ring-emerald-400")}
            </div>
          )}

          {/* Campos de comprobante integrado — EGRESO (diezmo, granero, otros) */}
          {tabActiva === "egreso" && CATEGORIAS_CON_COMPROBANTE_EGRESO.includes(form.categoria) && (
            <div className="mt-4 border border-rose-200 rounded-xl bg-rose-50/60 p-3 sm:p-4 space-y-4">
              <p className="text-xs font-bold text-rose-700 uppercase tracking-wide flex items-center gap-1.5">
                <Receipt size={13} /> Comprobante digital — datos del miembro
              </p>
              {selectorMiembro("focus:ring-rose-400")}
              {mensajeMiembro("focus:ring-rose-400")}
            </div>
          )}

          <div className="mt-5 flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
            {mensaje && (
              <p className={`text-sm font-medium ${mensaje.tipo === "ok" ? "text-emerald-600" : "text-rose-600"}`}>
                {mensaje.tipo === "ok" ? "✓" : "✗"} {mensaje.texto}
              </p>
            )}
            <button
              onClick={guardar}
              disabled={guardando}
              className={`${UI_BTN_PRIMARY} w-full sm:ml-auto sm:w-auto`}
            >
              <PlusCircle size={16} />
              {guardando
                ? "Guardando..."
                : esConComprobante
                  ? "Registrar y Emitir Comprobante"
                  : `Registrar ${tabActiva === "ingreso" ? "ingreso" : "egreso"}`}
            </button>
          </div>
        </section>

        {/* Listado del mes */}
        <section className={UI_CARD}>
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 sm:px-6 sm:py-4">
            <h2 className={UI_H2}>Movimientos — {mesNombre} {anioFiltro}</h2>
            <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">{movimientos.length}</span>
          </div>

          {cargando ? (
            <div className="flex justify-center py-10">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
            </div>
          ) : movimientos.length === 0 ? (
            <p className="px-4 py-8 text-center text-slate-400 italic text-sm sm:px-6">Sin movimientos registrados en este mes.</p>
          ) : (
            <>
              {/* Móvil: tarjetas */}
              <ul className="divide-y divide-slate-100 md:hidden">
                {movimientos.map(m => (
                  <li key={m.id} className="px-4 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${m.tipo === "ingreso" ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-600"}`}>
                            {m.tipo === "ingreso" ? "↑ Ingreso" : "↓ Egreso"}
                          </span>
                          <span className="text-xs text-slate-500">{fmtFechaCorta(m.fecha)}</span>
                        </div>
                        <p className="mt-1 text-sm font-semibold text-slate-800 break-words">{labelCategoria(m.tipo, m.categoria)}</p>
                      </div>
                      <p className={`shrink-0 text-right text-base font-bold tabular-nums ${m.tipo === "ingreso" ? "text-emerald-700" : "text-red-600"}`}>
                        {FMT(m.monto)}
                      </p>
                    </div>
                    <div className="mt-1 text-sm text-slate-500 break-words">{descripcionMovimiento(m)}</div>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <p className="min-w-0 truncate text-xs text-slate-400">{m.registrado_por_nombre || "—"}</p>
                      <div className="flex shrink-0 items-center gap-1">
                        <button onClick={() => abrirEditar(m)} title="Editar" className={`${UI_ICON_BTN} text-slate-500 hover:bg-slate-100 hover:text-indigo-600`}>
                          <Pencil size={15} />
                        </button>
                        <button onClick={() => eliminar(m.id)} title="Eliminar" className={`${UI_ICON_BTN} text-rose-500 hover:bg-rose-50 hover:text-rose-700`}>
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              {/* Escritorio: tabla */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50">
                    <tr className="text-xs text-slate-500 uppercase">
                      <th className="py-2.5 pl-6 pr-3 text-left font-semibold">Fecha</th>
                      <th className="py-2.5 px-3 text-left font-semibold">Tipo</th>
                      <th className="py-2.5 px-3 text-left font-semibold">Categoría</th>
                      <th className="py-2.5 px-3 text-right font-semibold">Monto</th>
                      <th className="py-2.5 px-3 text-left font-semibold">Descripción</th>
                      <th className="hidden lg:table-cell py-2.5 px-3 text-left font-semibold">Registrado por</th>
                      <th className="py-2.5 pl-3 pr-6 text-right font-semibold"><span className="sr-only">Acciones</span></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {movimientos.map(m => (
                      <tr key={m.id} className="align-top hover:bg-slate-50">
                        <td className="py-2.5 pl-6 pr-3 text-slate-600 whitespace-nowrap">{fmtFechaCorta(m.fecha)}</td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${m.tipo === "ingreso" ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-600"}`}>
                            {m.tipo === "ingreso" ? "↑ Ingreso" : "↓ Egreso"}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">{labelCategoria(m.tipo, m.categoria)}</td>
                        <td className={`py-2.5 px-3 text-right font-semibold tabular-nums whitespace-nowrap ${m.tipo === "ingreso" ? "text-emerald-700" : "text-red-600"}`}>
                          {FMT(m.monto)}
                        </td>
                        <td className="py-2.5 px-3 text-slate-500 min-w-[12rem] max-w-xs break-words">{descripcionMovimiento(m)}</td>
                        <td className="hidden lg:table-cell py-2.5 px-3 text-slate-400 text-xs">{m.registrado_por_nombre || "—"}</td>
                        <td className="py-1.5 pl-3 pr-6">
                          <div className="flex items-center justify-end gap-1">
                            <button onClick={() => abrirEditar(m)} title="Editar" className={`${UI_ICON_BTN} text-slate-400 hover:bg-slate-100 hover:text-indigo-600`}>
                              <Pencil size={14} />
                            </button>
                            <button onClick={() => eliminar(m.id)} title="Eliminar" className={`${UI_ICON_BTN} text-rose-400 hover:bg-rose-50 hover:text-rose-600`}>
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>

        {/* Comprobantes digitales */}
        <section className={UI_CARD}>
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 sm:px-6 sm:py-4">
            <h2 className={`${UI_H2} flex items-center gap-2 min-w-0`}>
              <Receipt size={16} className="text-indigo-600 shrink-0" />
              Comprobantes digitales enviados
            </h2>
            <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">{comprobantes.length}</span>
          </div>

          {cargandoComprobantes ? (
            <div className="flex justify-center py-8">
              <div className="animate-spin rounded-full h-7 w-7 border-b-2 border-indigo-600" />
            </div>
          ) : comprobantes.length === 0 ? (
            <p className="px-4 py-8 text-center text-slate-400 italic text-sm sm:px-6">No hay comprobantes emitidos aún.</p>
          ) : (
            <>
              {/* Móvil: tarjetas */}
              <ul className="divide-y divide-slate-100 md:hidden">
                {comprobantes.map(c => (
                  <li
                    key={c.id}
                    className={`cursor-pointer px-4 py-3 transition ${c.folio?.startsWith("E-") ? "active:bg-red-50" : "active:bg-emerald-50"}`}
                    onClick={() => setComprobanteDetalle(c)}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {folioBadge(c)}
                          <span className="text-xs text-slate-500">{fmtFechaCorta(c.fecha)}</span>
                        </div>
                        <p className="mt-1 text-sm font-semibold text-slate-800 break-words">
                          {nombreComprobante(c)}
                          {c.nombre_externo && <span className="ml-1 text-xs text-slate-400 font-normal">(externo)</span>}
                        </p>
                        <p className="text-xs text-slate-500">
                          {c.concepto === "cuotas_diezmos" ? "Cuotas / Diezmos" : c.concepto} · {tipoPagoCorto(c.tipo_pago)}
                        </p>
                      </div>
                      <p className={`shrink-0 text-right text-base font-bold tabular-nums ${c.folio?.startsWith("E-") ? "text-red-700" : "text-emerald-700"}`}>
                        {FMT(c.monto)}
                      </p>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      {badgeEstadoComprobante(c)}
                      <div className="flex shrink-0 items-center gap-1" onClick={e => e.stopPropagation()}>
                        <button onClick={() => abrirEditarComprobante(c)} title="Editar" className={`${UI_ICON_BTN} text-indigo-600 hover:bg-indigo-50`}>
                          <Pencil size={15} />
                        </button>
                        <button onClick={() => eliminarComprobante(c.id)} disabled={eliminandoComprobante} title="Eliminar" className={`${UI_ICON_BTN} text-rose-500 hover:bg-rose-50 disabled:opacity-50`}>
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              {/* Escritorio: tabla */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50">
                    <tr className="text-xs text-slate-500 uppercase">
                      <th className="py-2.5 pl-6 pr-3 text-left font-semibold">Folio</th>
                      <th className="py-2.5 px-3 text-left font-semibold">Fecha</th>
                      <th className="py-2.5 px-3 text-left font-semibold">Miembro</th>
                      <th className="hidden lg:table-cell py-2.5 px-3 text-left font-semibold">Concepto</th>
                      <th className="py-2.5 px-3 text-right font-semibold">Monto</th>
                      <th className="hidden lg:table-cell py-2.5 px-3 text-left font-semibold">Pago</th>
                      <th className="py-2.5 px-3 text-center font-semibold">Estado</th>
                      <th className="py-2.5 pl-3 pr-6 text-right font-semibold"><span className="sr-only">Acciones</span></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {comprobantes.map(c => (
                      <tr
                        key={c.id}
                        className={`cursor-pointer transition ${c.folio?.startsWith("E-") ? "hover:bg-red-50" : "hover:bg-emerald-50"}`}
                        onClick={() => setComprobanteDetalle(c)}
                      >
                        <td className="py-2.5 pl-6 pr-3 whitespace-nowrap">{folioBadge(c)}</td>
                        <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">{fmtFechaCorta(c.fecha)}</td>
                        <td className="py-2.5 px-3 font-medium text-slate-800 min-w-[10rem] break-words">
                          {nombreComprobante(c)}
                          {c.nombre_externo && <span className="ml-1 text-xs text-slate-400 font-normal">(externo)</span>}
                        </td>
                        <td className="hidden lg:table-cell py-2.5 px-3 text-slate-600">
                          {c.concepto === "cuotas_diezmos" ? "Cuotas / Diezmos" : c.concepto}
                        </td>
                        <td className={`py-2.5 px-3 text-right font-semibold tabular-nums whitespace-nowrap ${c.folio?.startsWith("E-") ? "text-red-700" : "text-emerald-700"}`}>
                          {FMT(c.monto)}
                        </td>
                        <td className="hidden lg:table-cell py-2.5 px-3 text-slate-500 text-xs">{tipoPagoCorto(c.tipo_pago)}</td>
                        <td className="py-2.5 px-3 text-center">{badgeEstadoComprobante(c)}</td>
                        <td className="py-1.5 pl-3 pr-6" onClick={e => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => abrirEditarComprobante(c)}
                              className={`${UI_ICON_BTN} text-indigo-600 hover:bg-indigo-50`}
                              title="Editar"
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              onClick={() => eliminarComprobante(c.id)}
                              disabled={eliminandoComprobante}
                              className={`${UI_ICON_BTN} text-rose-500 hover:bg-rose-50 disabled:opacity-50`}
                              title="Eliminar"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </div>

      {modalComprobante && (
        <ModalComprobante
          getToken={getToken}
          onClose={() => setModalComprobante(false)}
          onEnviado={() => cargarComprobantes()}
        />
      )}

      {comprobanteDetalle && (() => {
        const esEgresoComp = comprobanteDetalle.folio?.startsWith("E-");
        return (
        <div
          className={UI_OVERLAY}
          onClick={e => { if (e.target === e.currentTarget) setComprobanteDetalle(null); }}
        >
          <div className={`${UI_DIALOG} sm:max-w-md`}>
            {/* Header */}
            <div className={`${esEgresoComp ? "bg-red-600" : "bg-emerald-600"} px-4 py-3 sm:px-6 sm:py-4 flex items-center justify-between gap-3 shrink-0`}>
              <div className="flex items-center gap-3 min-w-0">
                <Receipt size={18} className="text-white shrink-0" />
                <div className="min-w-0">
                  <p className="text-white font-bold text-base leading-tight">Comprobante digital</p>
                  <div className="flex flex-wrap items-center gap-2">
                    {comprobanteDetalle.folio && (
                      <span className={`font-mono text-xs font-bold ${esEgresoComp ? "text-red-900" : "text-emerald-900"} bg-white/90 px-2 py-0.5 rounded`}>
                        {comprobanteDetalle.folio}
                      </span>
                    )}
                    <p className={`${esEgresoComp ? "text-red-100" : "text-emerald-100"} text-xs`}>
                      {comprobanteDetalle.fecha
                        ? String(comprobanteDetalle.fecha).split("T")[0].split("-").reverse().join("/")
                        : ""}
                    </p>
                  </div>
                </div>
              </div>
              <button
                onClick={() => setComprobanteDetalle(null)}
                title="Cerrar"
                className={`${UI_ICON_BTN} text-white/80 hover:bg-white/10 hover:text-white shrink-0`}
              >
                <X size={20} />
              </button>
            </div>

            {/* Body */}
            <div className="px-4 py-4 sm:px-6 space-y-3 overflow-y-auto flex-1">
              {/* Miembro + monto */}
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs text-slate-500 uppercase tracking-wide">Miembro</p>
                  <p className="font-semibold text-slate-800 break-words">
                    {comprobanteDetalle.nombre_externo
                      ? <>{comprobanteDetalle.nombre_externo} <span className="text-xs text-slate-400 font-normal">(externo)</span></>
                      : `${comprobanteDetalle.miembro_nombre || ""} ${comprobanteDetalle.miembro_apellido || ""}`.trim() || "—"}
                  </p>
                </div>
                <div className="min-[400px]:text-right">
                  <p className="text-xs text-slate-500 uppercase tracking-wide">Monto</p>
                  <p className={`text-2xl font-bold tabular-nums ${esEgresoComp ? "text-red-700" : "text-emerald-700"}`}>{FMT(comprobanteDetalle.monto)}</p>
                </div>
              </div>

              {/* Detalles */}
              <div className="grid grid-cols-2 gap-3">
                {comprobanteDetalle.folio && (
                  <div className={`${esEgresoComp ? "bg-red-50" : "bg-emerald-50"} rounded-xl p-3 col-span-2`}>
                    <p className="text-xs text-slate-400 mb-0.5">Nº Comprobante</p>
                    <p className={`font-mono text-base font-bold ${esEgresoComp ? "text-red-700" : "text-emerald-700"}`}>{comprobanteDetalle.folio}</p>
                  </div>
                )}
                <div className="bg-slate-50 rounded-xl p-3 min-w-0">
                  <p className="text-xs text-slate-400 mb-0.5">Concepto</p>
                  <p className="text-sm font-semibold text-slate-700 break-words">
                    {comprobanteDetalle.concepto === "cuotas_diezmos" ? "Cuotas / Diezmos" : comprobanteDetalle.concepto}
                  </p>
                </div>
                <div className="bg-slate-50 rounded-xl p-3 min-w-0">
                  <p className="text-xs text-slate-400 mb-0.5">Tipo de pago</p>
                  <p className="text-sm font-semibold text-slate-700 capitalize">
                    {tipoPagoCorto(comprobanteDetalle.tipo_pago)}
                  </p>
                </div>
              </div>

              {/* Detalle */}
              {comprobanteDetalle.notas && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5">
                  <p className="text-xs text-slate-500 font-semibold mb-0.5">Detalle</p>
                  <p className="text-sm text-slate-700 break-words">{comprobanteDetalle.notas}</p>
                </div>
              )}

              {/* Mensaje */}
              {comprobanteDetalle.mensaje && (
                <div className={`${esEgresoComp ? "bg-red-50 border-red-100" : "bg-emerald-50 border-emerald-100"} border rounded-xl p-4`}>
                  <p className={`text-xs ${esEgresoComp ? "text-red-600" : "text-emerald-600"} font-semibold mb-1`}>Mensaje enviado al miembro</p>
                  <p className="text-sm text-slate-700 whitespace-pre-wrap break-words leading-relaxed">
                    {comprobanteDetalle.mensaje}
                  </p>
                </div>
              )}

              {/* Firma y Timbre */}
              <div style={{ marginTop: "4px" }} className="flex items-center justify-center gap-4 sm:gap-6 pt-2 border-t border-slate-100">
                <img
                  src="/Timbre%20iglesia%20sin%20fondo.png"
                  alt="Timbre Iglesia"
                  className="h-20 w-20 sm:h-24 sm:w-24 object-contain opacity-85 shrink-0"
                />
                <div className="flex flex-col items-center shrink-0">
                  <img
                    src="/Firma%20Pri.png"
                    alt="Firma Tesorera"
                    className="h-36 w-28 sm:h-48 sm:w-36 object-contain mb-1"
                  />
                  <p className="text-xs font-semibold text-slate-600">Firma Tesorero/a:</p>
                  <p className="text-xs text-slate-700 font-medium">Priscilla Vásquez Núñez</p>
                </div>
              </div>

              {/* Estado */}
              <div className="pt-1">
                {comprobanteDetalle.estado === "revisado" ? (
                  esEgresoComp ? (
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-700 bg-red-50 border border-red-200 px-3 py-1 rounded-full">
                      <CheckCircle size={14} className="shrink-0" /> Revisado y Aceptado por el destinatario
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
                      <CheckCircle size={14} className="shrink-0" /> Revisado por el miembro
                    </span>
                  )
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1 rounded-full">
                    <Clock size={14} className="shrink-0" /> Pendiente de revisión
                  </span>
                )}
                {comprobanteDetalle.revisado_at && (
                  <p className="text-xs text-slate-400 mt-1">
                    Revisado el {String(comprobanteDetalle.revisado_at).split("T")[0].split("-").reverse().join("/")}
                  </p>
                )}
              </div>
            </div>

            {/* Acciones admin/tesorero */}
            <div className="shrink-0 grid grid-cols-2 gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3 sm:flex sm:flex-wrap sm:justify-end sm:px-6">
              <button
                onClick={() => imprimirComprobante(comprobanteDetalle)}
                className={UI_BTN_SECONDARY}
              >
                <Printer size={14} /> Imprimir PDF
              </button>
              <button
                onClick={() => abrirEditarComprobante(comprobanteDetalle)}
                className={UI_BTN_SECONDARY}
              >
                <Pencil size={14} /> Editar
              </button>
              <button
                onClick={() => eliminarComprobante(comprobanteDetalle.id)}
                disabled={eliminandoComprobante}
                className={UI_BTN_DANGER}
              >
                <Trash2 size={14} /> {eliminandoComprobante ? "Eliminando..." : "Eliminar"}
              </button>
              <button
                onClick={() => setComprobanteDetalle(null)}
                className={UI_BTN_SECONDARY}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
        );
      })()}

      {editando && formEdit && (
        <div className={UI_OVERLAY} onClick={e => { if (e.target === e.currentTarget) setEditando(null); }}>
          <div className={UI_DIALOG}>
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 sm:px-6 sm:py-4">
              <div className="flex min-w-0 items-center gap-2">
                <h2 className={UI_H2}>Editar movimiento</h2>
                <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${formEdit.tipo === "ingreso" ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-600"}`}>
                  {formEdit.tipo === "ingreso" ? "↑ Ingreso" : "↓ Egreso"}
                </span>
              </div>
              <button onClick={() => setEditando(null)} title="Cerrar" className={`${UI_ICON_BTN} text-slate-400 hover:bg-slate-100 hover:text-slate-600 shrink-0`}><X size={20} /></button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={UI_LABEL}>Categoría *</label>
                  <select value={formEdit.categoria} onChange={e => handleFormEdit("categoria", e.target.value)} className={UI_INPUT}>
                    <option value="">Seleccionar...</option>
                    {(formEdit.tipo === "ingreso" ? CATEGORIAS_INGRESO : CATEGORIAS_EGRESO).map(c => (
                      <option key={c.value} value={c.value}>{c.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={UI_LABEL}>Monto (CLP) *</label>
                  <input type="number" min="1" inputMode="numeric" value={formEdit.monto} onChange={e => handleFormEdit("monto", e.target.value)} className={UI_INPUT} />
                </div>
                <div>
                  <label className={UI_LABEL}>Fecha *</label>
                  <input type="date" value={formEdit.fecha} onChange={e => handleFormEdit("fecha", e.target.value)} className={UI_INPUT} />
                </div>
                {formEdit.tipo === "ingreso" ? (
                  <div>
                    <label className={UI_LABEL}>Descripción *</label>
                    <select value={formEdit.tipo_culto} onChange={e => handleFormEdit("tipo_culto", e.target.value)} className={UI_INPUT}>
                      <option value="">Seleccionar...</option>
                      <option value="culto_domingo">Culto Domingo</option>
                      <option value="culto_jueves">Culto Jueves</option>
                      <option value="otro">Otro</option>
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className={UI_LABEL}>Descripción (opcional)</label>
                    <input type="text" value={formEdit.descripcion} onChange={e => handleFormEdit("descripcion", e.target.value)} placeholder="Nota adicional..." className={UI_INPUT} />
                  </div>
                )}
              </div>

              {formEdit.tipo === "ingreso" && formEdit.tipo_culto === "otro" && (
                <div>
                  <label className={UI_LABEL}>Detalle (opcional)</label>
                  <input type="text" value={formEdit.descripcion} onChange={e => handleFormEdit("descripcion", e.target.value)} placeholder="Descripción del ingreso..." className={UI_INPUT} />
                </div>
              )}

              <div>
                <label className={UI_LABEL}>Tipo de pago</label>
                <select value={formEdit.tipo_pago} onChange={e => handleFormEdit("tipo_pago", e.target.value)} className={UI_INPUT}>
                  <option value="efectivo">Efectivo</option>
                  <option value="transferencia">Transferencia online</option>
                  <option value="deposito">Depósito en banco</option>
                </select>
              </div>

              <div>
                <label className={UI_LABEL}>Detalle <span className="text-slate-400 font-normal">(opcional)</span></label>
                <textarea rows={2} value={formEdit.notas} onChange={e => handleFormEdit("notas", e.target.value)} placeholder="Escribe una nota..." className={`${UI_INPUT} resize-y`} />
              </div>

              {mensajeEdit && (
                <p className={`text-sm font-medium ${mensajeEdit.tipo === "ok" ? "text-emerald-600" : "text-rose-600"}`}>
                  {mensajeEdit.texto}
                </p>
              )}
            </div>

            <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3 sm:flex-row sm:justify-end sm:px-6">
              <button onClick={() => setEditando(null)} className={UI_BTN_SECONDARY}>
                Cancelar
              </button>
              <button
                onClick={guardarEdit}
                disabled={guardandoEdit}
                className={UI_BTN_PRIMARY}
              >
                {guardandoEdit ? "Guardando..." : "Guardar cambios"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal editar comprobante */}
      {comprobanteEditando && comprobanteEditForm && (
        <div
          className={UI_OVERLAY}
          onClick={e => { if (e.target === e.currentTarget) { setComprobanteEditando(null); setComprobanteEditForm(null); } }}
        >
          <div className={UI_DIALOG}>
            {/* Header */}
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 sm:px-6 sm:py-4">
              <div className="flex items-center gap-2 min-w-0">
                <Pencil size={18} className="text-indigo-600 shrink-0" />
                <h2 className={UI_H2}>Editar comprobante</h2>
              </div>
              <button onClick={() => { setComprobanteEditando(null); setComprobanteEditForm(null); }} title="Cerrar" className={`${UI_ICON_BTN} text-slate-400 hover:bg-slate-100 hover:text-slate-600 shrink-0`}>
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6">
              {/* Miembro (solo lectura) */}
              <div>
                <label className={UI_LABEL}>Miembro</label>
                <p className="text-sm font-medium text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 break-words">
                  {comprobanteEditando.miembro_apellido}, {comprobanteEditando.miembro_nombre}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Concepto */}
                <div>
                  <label className={UI_LABEL}>Concepto *</label>
                  <select
                    value={comprobanteEditForm.concepto}
                    onChange={e => setComprobanteEditForm(p => ({ ...p, concepto: e.target.value }))}
                    className={UI_INPUT}
                  >
                    <option value="cuotas_diezmos">Cuotas / Diezmos</option>
                    <option value="otros">Otros</option>
                  </select>
                </div>

                {/* Tipo de pago */}
                <div>
                  <label className={UI_LABEL}>Tipo de pago *</label>
                  <select
                    value={comprobanteEditForm.tipo_pago}
                    onChange={e => setComprobanteEditForm(p => ({ ...p, tipo_pago: e.target.value }))}
                    className={UI_INPUT}
                  >
                    <option value="efectivo">Efectivo</option>
                    <option value="transferencia">Transferencia online</option>
                    <option value="deposito">Depósito en banco</option>
                  </select>
                </div>

                {/* Monto */}
                <div>
                  <label className={UI_LABEL}>Monto (CLP) *</label>
                  <input
                    type="number"
                    min="1"
                    inputMode="numeric"
                    value={comprobanteEditForm.monto}
                    onChange={e => setComprobanteEditForm(p => ({ ...p, monto: e.target.value }))}
                    className={UI_INPUT}
                  />
                </div>

                {/* Fecha */}
                <div>
                  <label className={UI_LABEL}>Fecha *</label>
                  <input
                    type="date"
                    value={comprobanteEditForm.fecha}
                    onChange={e => setComprobanteEditForm(p => ({ ...p, fecha: e.target.value }))}
                    className={UI_INPUT}
                  />
                </div>
              </div>

              {/* Mensaje */}
              <div>
                <label className={UI_LABEL}>Mensaje al miembro</label>
                <textarea
                  rows={5}
                  value={comprobanteEditForm.mensaje}
                  onChange={e => setComprobanteEditForm(p => ({ ...p, mensaje: e.target.value }))}
                  className={`${UI_INPUT} resize-y`}
                />
              </div>

              {mensajeComprobante && (
                <p className={`text-sm font-medium ${mensajeComprobante.tipo === "error" ? "text-rose-600" : "text-emerald-600"}`}>
                  {mensajeComprobante.texto}
                </p>
              )}
            </div>

            <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3 sm:flex-row sm:justify-end sm:px-6">
              <button
                onClick={() => { setComprobanteEditando(null); setComprobanteEditForm(null); }}
                className={UI_BTN_SECONDARY}
              >
                Cancelar
              </button>
              <button
                onClick={guardarEditarComprobante}
                disabled={guardandoComprobante}
                className={UI_BTN_PRIMARY}
              >
                {guardandoComprobante ? "Guardando..." : "Guardar cambios"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
