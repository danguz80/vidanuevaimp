import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { jsPDF } from "jspdf";
import { useAuth } from "../context/AuthContext";

const API = import.meta.env.VITE_BACKEND_URL;

const ROLES_SECRETARIA = ["admin", "Pastor", "Obispo", "Secretario"];

const TIPOS_EVENTO = [
  { value: "culto_domingo",   label: "Culto Domingo" },
  { value: "culto_jueves",    label: "Culto Jueves" },
  { value: "estudio_biblico", label: "Estudio bíblico" },
  { value: "dorcas",          label: "Dorcas" },
  { value: "cadena_oracion",  label: "Cadena Oración" },
  { value: "esc_dominical",   label: "Esc. Dominical" },

  { value: "cumpleanos",      label: "Cumpleaños" },
  { value: "presentaciones",  label: "Presentaciones" },
  { value: "defunciones",     label: "Defunciones" },
  { value: "bautizos",        label: "Bautizos" },
  { value: "matrimonios",     label: "Matrimonios" },
  { value: "evento_especial", label: "Evento especial" },
];

const TIPOS_ASISTENCIA = [
  { value: "estudio_biblico", label: "Estudio bíblico" },
  { value: "dorcas",          label: "Dorcas" },
  { value: "culto_jueves",    label: "Culto Jueves" },
  { value: "cadena_oracion",  label: "Cadena Oración" },
  { value: "esc_dominical",   label: "Esc. Dominical" },
  { value: "culto_domingo",   label: "Culto Domingo" },
  { value: "evento_especial", label: "Evento Especial" },
];

const MESES_ES = [
  "Enero","Febrero","Marzo","Abril","Mayo","Junio",
  "Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre",
];

const labelEvento     = (v) => TIPOS_EVENTO.find(t => t.value === v)?.label || v;
const labelAsistencia = (v) => TIPOS_EVENTO.find(t => t.value === v)?.label || v;

// ─── Estilos compartidos (presentación) ──────────────────────────────────────
const CARD = "rounded-xl border border-slate-200 bg-white shadow-sm p-4 sm:p-6";
const INPUT = "w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500";
const LABEL = "block text-sm font-medium text-slate-700 mb-1";
const BTN_PRIMARY = "inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60";
const BTN_SECONDARY = "inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60";
const BTN_BACK = "inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2 -ml-2 text-sm font-semibold text-indigo-600 transition hover:bg-indigo-50 hover:text-indigo-800";
const H2 = "text-lg sm:text-xl font-bold text-slate-800";
const H3_SEC = "text-xs font-bold uppercase tracking-wide text-slate-500";

// ─── Generador PDF Bitácora ───────────────────────────────────────────────────
async function generarBitacoraPDF(mesPicker, getToken, setCargandoPDF) {
  setCargandoPDF(true);
  try {
    const [anio, mes] = mesPicker.split("-");
    const desde = `${anio}-${mes}-01`;
    const diasEnMes = new Date(parseInt(anio), parseInt(mes), 0).getDate();
    const hasta = `${anio}-${mes}-${String(diasEnMes).padStart(2, "0")}`;

    const [res, dashRes] = await Promise.all([
      fetch(`${API}/api/secretaria/bitacora?desde=${desde}&hasta=${hasta}`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      }),
      fetch(`${API}/api/secretaria/dashboard?desde=${desde}&hasta=${hasta}`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      }),
    ]);
    if (!res.ok) throw new Error("Error al obtener datos del servidor");
    const { eventos, asistencias } = await res.json();
    const dashData = dashRes.ok ? await dashRes.json() : {};

    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const PW = doc.internal.pageSize.getWidth();
    const PH = doc.internal.pageSize.getHeight();
    const ML = 14;
    const MR = 14;
    const CW = PW - ML - MR;
    const BOTTOM = PH - 14;
    let y = 16;

    const checkBreak = (needed = 10) => {
      if (y + needed > BOTTOM) {
        doc.addPage();
        y = 16;
      }
    };

    const mesNombre = MESES_ES[parseInt(mes) - 1];

    // ── Encabezado ─────────────────────────────────────────────
    doc.setFontSize(15);
    doc.setFont("helvetica", "bold");
    doc.text("IGLESIA VIDA NUEVA IMP", PW / 2, y, { align: "center" });
    y += 7;
    doc.setFontSize(12);
    doc.text(`BITÁCORA — ${mesNombre.toUpperCase()} ${anio}`, PW / 2, y, { align: "center" });
    y += 5;
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100);
    doc.text(`Generado el ${new Date().toLocaleDateString("es-CL")}`, PW / 2, y, { align: "center" });
    doc.setTextColor(0);
    y += 4;
    doc.setLineWidth(0.5);
    doc.setDrawColor(60);
    doc.line(ML, y, PW - MR, y);
    y += 8;

    // ── Sección: Eventos ────────────────────────────────────────
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.text(`EVENTOS DEL MES (${eventos.length})`, ML, y);
    y += 6;

    if (eventos.length === 0) {
      doc.setFontSize(9);
      doc.setFont("helvetica", "italic");
      doc.setTextColor(130);
      doc.text("Sin eventos registrados en este mes.", ML, y);
      doc.setTextColor(0);
      y += 7;
    } else {
      // Cabecera tabla
      const colTipoX = ML,     colTipoW = 58;
      const colFechaX = ML+58, colFechaW = 22;
      const colDescX  = ML+80, colDescW  = CW - 80;

      doc.setFontSize(8);
      doc.setFont("helvetica", "bold");
      doc.setFillColor(220, 220, 220);
      doc.rect(ML, y - 4, CW, 6.5, "F");
      doc.text("TIPO / NOMBRE",  colTipoX  + 1, y);
      doc.text("FECHA",          colFechaX + 1, y);
      doc.text("DESCRIPCIÓN",    colDescX  + 1, y);
      y += 4;
      doc.setLineWidth(0.3);
      doc.setDrawColor(100);
      doc.line(ML, y, PW - MR, y);
      y += 4;

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      const lineH = 4.5; // interlineado fijo en mm para fontSize 8

      eventos.forEach((ev) => {
        const tipoStr = ev.tipo === "evento_especial" && ev.nombre_evento
          ? `${labelEvento(ev.tipo)}\n(${ev.nombre_evento})`
          : labelEvento(ev.tipo);
        const fechaStr = ev.fecha
          ? ev.fecha.split("T")[0].split("-").reverse().join("/")
          : "";
        const tipoLines = doc.splitTextToSize(tipoStr, colTipoW - 2);
        const descLines = ev.descripcion
          ? doc.splitTextToSize(ev.descripcion, colDescW - 2)
          : [];

        const rowLines = Math.max(tipoLines.length, descLines.length, 1);
        const rowH     = rowLines * lineH + 3; // +3 mm de separación entre filas

        checkBreak(rowH + 2);
        doc.text(tipoLines,           colTipoX  + 1, y);
        doc.text(fechaStr,            colFechaX + 1, y);
        if (descLines.length) doc.text(descLines, colDescX + 1, y);
        y += rowH;
      });
      y += 7;
    }

    // ── Sección: Asistencias ────────────────────────────────────
    checkBreak(16);
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.setDrawColor(60);
    doc.setLineWidth(0.5);
    doc.line(ML, y, PW - MR, y);
    y += 6;
    doc.text(`ASISTENCIAS (${asistencias.length} sesión/es)`, ML, y);
    y += 7;

    if (asistencias.length === 0) {
      doc.setFontSize(9);
      doc.setFont("helvetica", "italic");
      doc.setTextColor(130);
      doc.text("Sin registros de asistencia en este mes.", ML, y);
      doc.setTextColor(0);
      y += 7;
    } else {
      asistencias.forEach((sesion) => {
        const tipoLbl = sesion.tipo_evento === "evento_especial" && sesion.nombre_evento
          ? `${labelAsistencia(sesion.tipo_evento)}: ${sesion.nombre_evento}`
          : labelAsistencia(sesion.tipo_evento);
        const fechaSesion = sesion.fecha
          ? sesion.fecha.split("T")[0].split("-").reverse().join("/")
          : "";
        const registros = sesion.registros || [];
        const presentes = registros.filter(r => r.presente).length;

        checkBreak(16);

        // Cabecera sesión
        doc.setFontSize(9.5);
        doc.setFont("helvetica", "bold");
        doc.setFillColor(235, 240, 255);
        doc.rect(ML, y - 4.5, CW, 7, "F");
        doc.setDrawColor(160, 170, 220);
        doc.setLineWidth(0.3);
        doc.rect(ML, y - 4.5, CW, 7, "S");
        doc.setTextColor(20);
        doc.text(`${tipoLbl}  —  ${fechaSesion}`, ML + 2, y);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.5);
        doc.setTextColor(80);
        doc.text(`Presentes: ${presentes} / ${registros.length}`, PW - MR - 1, y, { align: "right" });
        doc.setTextColor(0);
        y += 4;
        doc.setLineWidth(0.1);
        doc.setDrawColor(200);
        doc.line(ML, y, PW - MR, y);
        y += 4;

        if (registros.length === 0) {
          doc.setFontSize(8);
          doc.setFont("helvetica", "italic");
          doc.setTextColor(150);
          doc.text("Sin registros.", ML + 2, y);
          doc.setTextColor(0);
          y += 5;
        } else {
          // Solo presentes en el PDF
          const sorted = registros.filter(r => r.presente);

          const halfW = (CW - 6) / 2;
          doc.setFontSize(8);

          for (let i = 0; i < sorted.length; i += 2) {
            checkBreak(5);
            const r1 = sorted[i];
            const r2 = i + 1 < sorted.length ? sorted[i + 1] : null;

            const formatNombre = (r) => {
              const n = r.nombre && r.apellido
                ? `${r.nombre} ${r.apellido}`
                : r.nombre_visitante || "(Sin nombre)";
              return `✓  ${n}${!r.nombre ? " (*)" : ""}`;
            };

            doc.setFont("helvetica", "normal");
            doc.setTextColor(0);
            doc.text(formatNombre(r1), ML + 2, y);

            if (r2) {
              doc.text(formatNombre(r2), ML + 4 + halfW, y);
            }
            y += 4.5;
          }
          // Nota visita
          const hayVisitantes = sorted.some(r => !r.nombre);
          if (hayVisitantes) {
            doc.setFontSize(7);
            doc.setFont("helvetica", "italic");
            doc.setTextColor(130);
            doc.text("(*) Visitante externo", ML + 2, y);
            doc.setTextColor(0);
            y += 4;
          }
        }
        y += 5;
      });
    }

    // ── Sección: Resumen del mes (Dashboard) ───────────────────
    const fmtMin = (min) => {
      if (min == null) return "—";
      const h = Math.floor(min / 60);
      const m = min % 60;
      return h > 0 ? `${h}h ${m > 0 ? m + "min" : ""}`.trim() : `${m}min`;
    };
    const fmtDiaMesPDF = (fecha) => {
      if (!fecha) return "";
      const soloFecha = String(fecha).split("T")[0];
      const d = new Date(soloFecha + "T12:00:00");
      if (isNaN(d)) return "";
      return d.toLocaleDateString("es-CL", { day: "numeric", month: "long" });
    };

    const asistNormal   = dashData.asistencia?.filter(r => r.tipo_evento !== "evento_especial") || [];
    const asistEspecial = dashData.asistencia?.filter(r => r.tipo_evento === "evento_especial") || [];
    const horNormal     = dashData.horarios?.filter(r => r.tipo !== "evento_especial") || [];
    const horEspecial   = dashData.horarios?.filter(r => r.tipo === "evento_especial") || [];
    const cumpleaniosMesDash = dashData.cumpleanos || [];
    const anotsDash          = dashData.anotaciones || [];
    const cumpleanosCulto    = anotsDash.filter(a => a.tipo === "cumpleanos");
    const bautizosDash       = anotsDash.filter(a => a.tipo === "bautizo");
    const declaracionesDash  = anotsDash.filter(a => a.tipo === "declaracion_fe");
    const presentacionesDash = anotsDash.filter(a => a.tipo === "presentacion");
    const defuncionesDash    = anotsDash.filter(a => a.tipo === "defuncion");
    const matrimoniosDash    = anotsDash.filter(a => a.tipo === "matrimonio");
    const nuevosMiembrosDash = dashData.nuevosMiembros || [];

    const hayDash = asistNormal.length > 0 || asistEspecial.length > 0
      || horNormal.length > 0 || horEspecial.length > 0
      || cumpleaniosMesDash.length > 0 || cumpleanosCulto.length > 0
      || bautizosDash.length > 0 || declaracionesDash.length > 0
      || presentacionesDash.length > 0 || defuncionesDash.length > 0
      || matrimoniosDash.length > 0 || nuevosMiembrosDash.length > 0;

    if (hayDash) {
      // Separador
      checkBreak(16);
      doc.setLineWidth(0.5);
      doc.setDrawColor(60);
      doc.line(ML, y, PW - MR, y);
      y += 6;
      doc.setFontSize(11);
      doc.setFont("helvetica", "bold");
      doc.text("RESUMEN DEL MES — ESTADÍSTICAS", ML, y);
      y += 8;

      // ── Asistencia por tipo ───────────────────────────────────
      const todaAsist = [...asistNormal, ...asistEspecial];
      if (todaAsist.length > 0) {
        checkBreak(16);
        doc.setFontSize(9);
        doc.setFont("helvetica", "bold");
        doc.text("Asistencia por tipo de evento", ML, y);
        y += 5;

        // Cabecera
        const colAsist = [
          { x: ML,       w: 58, label: "TIPO" },
          { x: ML + 58,  w: 22, label: "SESIONES" },
          { x: ML + 80,  w: 28, label: "PROMEDIO" },
          { x: ML + 108, w: 28, label: "MÁXIMO" },
          { x: ML + 136, w: CW - 136, label: "MÍNIMO" },
        ];
        doc.setFontSize(7.5);
        doc.setFillColor(220, 220, 220);
        doc.rect(ML, y - 3.5, CW, 6, "F");
        colAsist.forEach(c => doc.text(c.label, c.x + 1, y));
        y += 3.5;
        doc.setLineWidth(0.2);
        doc.setDrawColor(130);
        doc.line(ML, y, PW - MR, y);
        y += 3.5;

        doc.setFont("helvetica", "normal");
        let lastWasNormal = asistNormal.length > 0;
        todaAsist.forEach((r, idx) => {
          // Sub-cabecera eventos especiales
          if (idx === asistNormal.length && asistEspecial.length > 0) {
            checkBreak(6);
            doc.setFont("helvetica", "bold");
            doc.setFontSize(7);
            doc.setTextColor(120);
            doc.text("Eventos Especiales", ML + 1, y);
            doc.setTextColor(0);
            y += 4.5;
            doc.setFont("helvetica", "normal");
            lastWasNormal = false;
          }
          const label = r.tipo_evento === "evento_especial"
            ? (r.nombre_evento || "Evento especial")
            : (TIPOS_EVENTO.find(t => t.value === r.tipo_evento)?.label || r.tipo_evento);
          const labelLines = doc.splitTextToSize(label, colAsist[0].w - 2);
          const rowH = labelLines.length * 4.2 + 2;
          checkBreak(rowH + 2);
          doc.setFontSize(7.5);
          doc.text(labelLines,           ML + 1,       y);
          doc.text(String(r.sesiones),   ML + 58 + 1,  y);
          doc.text(String(r.promedio_presentes), ML + 80 + 1, y);
          doc.text(String(r.max_presentes),      ML + 108 + 1, y);
          doc.text(String(r.min_presentes),      ML + 136 + 1, y);
          y += rowH;
        });
        y += 5;
      }

      // ── Horarios ─────────────────────────────────────────────
      const todaHor = [...horNormal, ...horEspecial];
      if (todaHor.length > 0) {
        checkBreak(20);
        doc.setFontSize(9);
        doc.setFont("helvetica", "bold");
        doc.text("Horarios y duración de eventos", ML, y);
        y += 5;

        const colHor = [
          { x: ML,       w: 42, label: "TIPO" },
          { x: ML + 42,  w: 20, label: "H.INICIO" },
          { x: ML + 62,  w: 23, label: "MÁS TEMPRANO" },
          { x: ML + 85,  w: 23, label: "TÉRMINO TARDE" },
          { x: ML + 108, w: 22, label: "DUR. PROM." },
          { x: ML + 130, w: 22, label: "DUR. MAX." },
          { x: ML + 152, w: CW - 152, label: "DUR. MIN." },
        ];
        doc.setFontSize(6.5);
        doc.setFillColor(220, 220, 220);
        doc.rect(ML, y - 3.5, CW, 6, "F");
        colHor.forEach(c => doc.text(c.label, c.x + 1, y));
        y += 3.5;
        doc.setLineWidth(0.2);
        doc.setDrawColor(130);
        doc.line(ML, y, PW - MR, y);
        y += 3.5;

        doc.setFont("helvetica", "normal");
        todaHor.forEach((r, idx) => {
          if (idx === horNormal.length && horEspecial.length > 0) {
            checkBreak(5);
            doc.setFont("helvetica", "bold");
            doc.setFontSize(6.5);
            doc.setTextColor(120);
            doc.text("Eventos Especiales", ML + 1, y);
            doc.setTextColor(0);
            y += 4;
            doc.setFont("helvetica", "normal");
          }
          const label = r.tipo === "evento_especial"
            ? (r.nombre_evento || "Evento especial")
            : (TIPOS_EVENTO.find(t => t.value === r.tipo)?.label || r.tipo);
          const labelLines = doc.splitTextToSize(`${label} (${r.total})`, colHor[0].w - 2);
          const rowH = labelLines.length * 4 + 2;
          checkBreak(rowH + 2);
          doc.setFontSize(6.5);
          const fmtF = (f) => f ? f.split("T")[0].split("-").reverse().slice(0,2).join("/") : "";
          doc.text(labelLines,                     colHor[0].x + 1, y);
          doc.text(r.inicio_promedio || "—",        colHor[1].x + 1, y);
          doc.text((r.inicio_mas_temprano || "—") + (fmtF(r.fecha_inicio_min) ? ` (${fmtF(r.fecha_inicio_min)})` : ""), colHor[2].x + 1, y);
          doc.text((r.termino_mas_tarde || "—") + (fmtF(r.fecha_fin_max) ? ` (${fmtF(r.fecha_fin_max)})` : ""),        colHor[3].x + 1, y);
          doc.text(r.duracion_prom_min != null ? fmtMin(r.duracion_prom_min) : "—", colHor[4].x + 1, y);
          doc.text(r.duracion_max_min != null ? fmtMin(r.duracion_max_min) + (fmtF(r.fecha_dur_max) ? ` (${fmtF(r.fecha_dur_max)})` : "") : "—", colHor[5].x + 1, y);
          doc.text(r.duracion_min_min != null ? fmtMin(r.duracion_min_min) : "—", colHor[6].x + 1, y);
          y += rowH;
        });
        y += 5;
      }

      // ── Anotaciones Especiales ────────────────────────────────
      const seccionesAnot = [
        { lista: cumpleaniosMesDash,  titulo: "Cumpleanos del mes",          fmt: m => `${m.nombre} ${m.apellido} — ${fmtDiaMesPDF(m.fecha_nacimiento_este_anio || m.fecha_nacimiento)}` },
        { lista: cumpleanosCulto,     titulo: "Cumpleanos celebrados en culto", fmt: a => `${a.miembro_nombre ? `${a.miembro_nombre} ${a.miembro_apellido || ""}`.trim() : a.nombre_libre} — ${fmtDiaMesPDF(a.fecha_ocurrencia || a.fecha)}` },
        { lista: presentacionesDash,  titulo: "Presentaciones",              fmt: a => `${a.miembro_nombre ? `${a.miembro_nombre} ${a.miembro_apellido || ""}`.trim() : a.nombre_libre} — ${fmtDiaMesPDF(a.fecha)}` },
        { lista: declaracionesDash,   titulo: "Declaraciones de Fe",         fmt: a => `${a.miembro_nombre ? `${a.miembro_nombre} ${a.miembro_apellido || ""}`.trim() : a.nombre_libre} — ${fmtDiaMesPDF(a.fecha)}` },
        { lista: bautizosDash,        titulo: "Bautizos",                    fmt: a => `${a.miembro_nombre ? `${a.miembro_nombre} ${a.miembro_apellido || ""}`.trim() : a.nombre_libre} — ${fmtDiaMesPDF(a.fecha)}` },
        { lista: matrimoniosDash,     titulo: "Matrimonios",                 fmt: null }, // manejo especial
        { lista: defuncionesDash,     titulo: "Defunciones",                 fmt: a => `${a.miembro_nombre ? `${a.miembro_nombre} ${a.miembro_apellido || ""}`.trim() : a.nombre_libre} — ${fmtDiaMesPDF(a.fecha_ocurrencia || a.fecha)}` },
        { lista: nuevosMiembrosDash,  titulo: "Nuevos miembros",             fmt: m => `${m.nombre} ${m.apellido} — ${fmtDiaMesPDF(m.created_at?.split("T")[0])}` },
      ];

      const hayAlgunAnot = seccionesAnot.some(s => s.lista.length > 0);
      if (hayAlgunAnot) {
        checkBreak(14);
        doc.setFontSize(9);
        doc.setFont("helvetica", "bold");
        doc.text("Anotaciones Especiales", ML, y);
        y += 6;

        seccionesAnot.forEach(({ lista, titulo, fmt }) => {
          if (lista.length === 0) return;
          checkBreak(12);
          doc.setFontSize(8);
          doc.setFont("helvetica", "bold");
          doc.setTextColor(60);
          doc.text(titulo.toUpperCase(), ML + 2, y);
          doc.setTextColor(0);
          y += 4.5;
          doc.setFont("helvetica", "normal");
          doc.setFontSize(7.5);

          if (titulo === "Matrimonios") {
            // Agrupar parejas por evento_id
            const parejas = [];
            const vistos = new Set();
            lista.forEach(a => {
              const key = a.evento_id || a.fecha;
              if (!vistos.has(key)) {
                vistos.add(key);
                parejas.push(lista.filter(x => (x.evento_id || x.fecha) === key));
              }
            });
            parejas.forEach(par => {
              const nombres = par.map(p => p.miembro_nombre ? `${p.miembro_nombre} ${p.miembro_apellido || ""}`.trim() : p.nombre_libre).join(" & ");
              const fecha = fmtDiaMesPDF(par[0].fecha);
              const lineaText = `• ${nombres}${fecha ? ` — ${fecha}` : ""}`;
              const lines = doc.splitTextToSize(lineaText, CW - 6);
              checkBreak(lines.length * 4 + 1);
              doc.text(lines, ML + 4, y);
              y += lines.length * 4 + 1;
            });
          } else {
            lista.forEach(item => {
              const lineaText = `• ${fmt(item)}`;
              const lines = doc.splitTextToSize(lineaText, CW - 6);
              checkBreak(lines.length * 4 + 1);
              doc.text(lines, ML + 4, y);
              y += lines.length * 4 + 1;
            });
          }
          y += 4;
        });
      }
    }

    // ── Pie de página en todas las páginas ─────────────────────
    const totalPags = doc.internal.getNumberOfPages();
    for (let i = 1; i <= totalPags; i++) {
      doc.setPage(i);
      doc.setFontSize(7.5);
      doc.setTextColor(150);
      doc.setFont("helvetica", "normal");
      doc.text(
        `Página ${i} de ${totalPags}`,
        PW - MR, PH - 5, { align: "right" }
      );
      doc.text(
        "Iglesia Vida Nueva IMP — Documento Reservado",
        ML, PH - 5
      );
    }
    doc.setTextColor(0);

    doc.save(`bitacora-${mesNombre.toLowerCase()}-${anio}.pdf`);
  } catch (e) {
    alert("Error al generar PDF: " + e.message);
  } finally {
    setCargandoPDF(false);
  }
}

// ─── Sección: Ver todos los eventos ──────────────────────────────────────────
function VerEventos({ getToken }) {
  const ahora = new Date();
  const mesActual = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, "0")}`;
  const [mesPicker, setMesPicker] = useState(mesActual);
  const [eventos, setEventos] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [buscado, setBuscado] = useState(false);
  const [eventoDetalle, setEventoDetalle] = useState(null);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);

  const buscar = useCallback(async (picker) => {
    const [anio, mes] = (picker || mesPicker).split("-");
    const desde = `${anio}-${mes}-01`;
    const diasEnMes = new Date(parseInt(anio), parseInt(mes), 0).getDate();
    const hasta = `${anio}-${mes}-${diasEnMes}`;
    setCargando(true);
    setBuscado(true);
    setEventoDetalle(null);
    try {
      const res = await fetch(`${API}/api/secretaria/eventos?desde=${desde}&hasta=${hasta}`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      const data = await res.json();
      setEventos(Array.isArray(data) ? data : []);
    } catch {
      setEventos([]);
    } finally {
      setCargando(false);
    }
  }, [mesPicker, getToken]);

  useEffect(() => { buscar(mesActual); }, []); // eslint-disable-line

  const abrirDetalle = async (ev) => {
    setCargandoDetalle(true);
    setEventoDetalle({ ...ev, asistencias: null }); // muestra skeleton
    try {
      const res = await fetch(`${API}/api/secretaria/eventos/${ev.id}`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      const data = await res.json();
      setEventoDetalle(data);
    } catch {
      setEventoDetalle({ ...ev, asistencias: [] });
    } finally {
      setCargandoDetalle(false);
    }
  };

  const labelTipoEv = (ev) => {
    const base = labelEvento(ev.tipo);
    return ev.tipo === "evento_especial" && ev.nombre_evento
      ? `${base}: ${ev.nombre_evento}`
      : base;
  };

  const formatFecha = (f) =>
    f ? f.split("T")[0].split("-").reverse().join("/") : "—";

  // ── Vista detalle ──────────────────────────────────────────────────────────
  if (eventoDetalle) {
    const totalAsistencias = eventoDetalle.asistencias
      ? eventoDetalle.asistencias.reduce((acc, s) => acc + (s.registros || []).filter(r => r.presente).length, 0)
      : 0;

    return (
      <div className={`${CARD} space-y-5`}>
        <button
          onClick={() => setEventoDetalle(null)}
          className={BTN_BACK}
        >
          ← Atrás
        </button>

        {/* Cabecera evento */}
        <div className="border-b pb-4 space-y-1">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 break-words">{labelTipoEv(eventoDetalle)}</h2>
          <p className="text-sm text-gray-500">
            Fecha: <span className="font-medium text-gray-700">{formatFecha(eventoDetalle.fecha)}</span>
          </p>
          {eventoDetalle.creado_por && (
            <p className="text-sm text-gray-500">
              Ingresado por: <span className="font-medium text-gray-700">{eventoDetalle.creado_por}</span>
            </p>
          )}
          {eventoDetalle.updated_at && eventoDetalle.updated_at !== eventoDetalle.created_at && (
            <p className="text-xs text-gray-400">
              Última modificación: {new Date(eventoDetalle.updated_at).toLocaleString("es-CL")}
            </p>
          )}
        </div>

        {/* Descripción */}
        <div>
          <h3 className="text-sm font-semibold text-gray-600 uppercase tracking-wide mb-2">
            Descripción
          </h3>
          {eventoDetalle.descripcion ? (
            <p className="text-gray-800 whitespace-pre-wrap break-words leading-relaxed">
              {eventoDetalle.descripcion}
            </p>
          ) : (
            <p className="text-gray-400 italic">Sin descripción registrada.</p>
          )}
        </div>

        {/* Personas del evento (defunciones, bautizos, matrimonios, etc.) */}
        {(() => {
          const anots = eventoDetalle.anotaciones || [];
          if (anots.length === 0) return null;
          const ICONS = {
            defuncion:      { icon: "🕊️", label: "Fallecido/a",      color: "bg-gray-100 border-gray-200 text-gray-700" },
            cumpleanos:     { icon: "🎂", label: "Festejado/a",       color: "bg-yellow-50 border-yellow-100 text-yellow-800" },
            bautizo:        { icon: "💧", label: "Bautizado/a",       color: "bg-blue-50 border-blue-100 text-blue-800" },
            presentacion:   { icon: "👶", label: "Presentado/a",      color: "bg-sky-50 border-sky-100 text-sky-800" },
            matrimonio:     { icon: "💍", label: "Contrayente",       color: "bg-rose-50 border-rose-100 text-rose-800" },
            declaracion_fe: { icon: "✝️", label: "Declaración de Fe", color: "bg-emerald-50 border-emerald-100 text-emerald-800" },
          };
          // Agrupar por tipo
          const porTipo = {};
          anots.forEach(a => {
            if (!porTipo[a.tipo]) porTipo[a.tipo] = [];
            porTipo[a.tipo].push(a);
          });
          const fmtFechaOcurr = (a) => {
            const f = a.fecha_ocurrencia || a.fecha;
            if (!f) return "";
            const d = new Date(String(f).split("T")[0] + "T12:00:00");
            if (isNaN(d)) return "";
            return d.toLocaleDateString("es-CL", { day: "numeric", month: "long", year: "numeric" });
          };
          return (
            <div className="border-t pt-5 space-y-3">
              <h3 className="text-sm font-semibold text-gray-600 uppercase tracking-wide">
                Personas registradas en este evento
              </h3>
              {Object.entries(porTipo).map(([tipo, lista]) => {
                const cfg = ICONS[tipo] || { icon: "📌", label: tipo, color: "bg-gray-50 border-gray-200 text-gray-700" };
                return (
                  <div key={tipo}>
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                      {cfg.icon} {cfg.label}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {lista.map((a, i) => {
                        const nombre = a.miembro_nombre
                          ? `${a.miembro_nombre} ${a.miembro_apellido || ""}`.trim()
                          : a.nombre_libre;
                        return (
                          <div key={i} className={`flex max-w-full items-center gap-2 border rounded-xl px-3 py-2 ${cfg.color}`}>
                            {a.foto_url
                              ? <img src={a.foto_url} alt="" className="w-8 h-8 shrink-0 rounded-full object-cover" />
                              : <div className="w-8 h-8 shrink-0 rounded-full bg-white/60 flex items-center justify-center text-sm font-bold">{nombre?.[0] || "?"}</div>
                            }
                            <div className="min-w-0">
                              <p className="text-sm font-semibold break-words">{nombre}</p>
                              {(a.fecha_ocurrencia || (tipo === "defuncion" || tipo === "cumpleanos")) && (
                                <p className="text-xs opacity-70">{fmtFechaOcurr(a)}</p>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })()}

        {/* Tesorería vinculada */}
        {eventoDetalle.tesoreria && eventoDetalle.tesoreria.length > 0 && (() => {
          const CAT = { ofrendas: "Ofrendas", cuotas_diezmos: "Cuotas / Diezmos", cumpleanos: "Cumpleaños", otros: "Otros" };
          const total = eventoDetalle.tesoreria.reduce((s, t) => s + parseFloat(t.monto), 0);
          return (
            <div className="border-t pt-5">
              <h3 className="text-sm font-semibold text-gray-600 uppercase tracking-wide mb-3">
                💰 Ingresos — Tesorería
              </h3>
              <div className="space-y-2">
                {eventoDetalle.tesoreria.map(t => (
                  <div key={t.id} className="flex items-center justify-between gap-3 bg-emerald-50 rounded-lg px-3 sm:px-4 py-2 text-sm">
                    <div className="min-w-0 break-words">
                      <span className="font-medium text-gray-700">{CAT[t.categoria] || t.categoria}</span>
                      {t.descripcion && <span className="ml-2 text-gray-400 italic">— {t.descripcion}</span>}
                    </div>
                    <span className="shrink-0 font-bold text-emerald-700">${Math.round(parseFloat(t.monto)).toLocaleString("es-CL")}</span>
                  </div>
                ))}
                <div className="flex items-center justify-between border-t border-emerald-100 pt-2 mt-1">
                  <span className="text-sm font-semibold text-gray-700">Total ofrendas del culto</span>
                  <span className="font-bold text-emerald-800">${Math.round(total).toLocaleString("es-CL")}</span>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Asistencia vinculada */}
        <div className="border-t pt-5">
          <h3 className="text-sm font-semibold text-gray-600 uppercase tracking-wide mb-3">
            Asistencia vinculada
          </h3>

          {cargandoDetalle ? (
            <div className="flex items-center gap-2 text-gray-400 text-sm">
              <span className="animate-spin inline-block w-4 h-4 border-2 border-gray-300 border-t-gray-600 rounded-full" />
              Cargando asistencia...
            </div>
          ) : !eventoDetalle.asistencias || eventoDetalle.asistencias.length === 0 ? (
            <p className="text-gray-400 text-sm italic">
              No hay registros de asistencia vinculados a este evento.
            </p>
          ) : (
            eventoDetalle.asistencias.map((sesion) => {
              const sortApellido = (a, b) =>
                (a.apellido || a.nombre_visitante || "").localeCompare(b.apellido || b.nombre_visitante || "", "es");
              const presentes  = (sesion.registros || []).filter(r => r.presente).sort(sortApellido);
              const ausentes   = (sesion.registros || []).filter(r => !r.presente).sort(sortApellido);
              const visitantes = presentes.filter(r => !r.nombre);

              const nombrePersona = (r) =>
                r.nombre && r.apellido
                  ? `${r.nombre} ${r.apellido}`
                  : r.nombre_visitante || "(Sin nombre)";

              return (
                <div key={sesion.id} className="mb-5">
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between mb-2">
                    <p className="min-w-0 break-words text-sm font-medium text-gray-700">
                      {formatFecha(sesion.fecha)}
                      {sesion.nombre_evento && (
                        <span className="ml-1 text-gray-500">— {sesion.nombre_evento}</span>
                      )}
                    </p>
                    <span className="self-start sm:self-auto shrink-0 text-sm bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-semibold">
                      {presentes.length} presente{presentes.length !== 1 ? "s" : ""}
                      {" / "}
                      {(sesion.registros || []).length} total
                    </span>
                  </div>

                  {/* Presentes */}
                  {presentes.length > 0 && (
                    <div className="mb-2">
                      <p className="text-xs text-green-600 font-semibold uppercase tracking-wide mb-1">
                        Presentes ({presentes.length})
                      </p>
                      <div className="grid grid-cols-1 min-[400px]:grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-0.5">
                        {presentes.map((r, i) => (
                          <p key={i} className="min-w-0 break-words text-sm text-gray-800">
                            {nombrePersona(r)}
                            {!r.nombre && (
                              <span className="ml-1 text-xs text-blue-500">(visitante)</span>
                            )}
                          </p>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Ausentes */}
                  {ausentes.length > 0 && (
                    <div>
                      <p className="text-xs text-gray-400 font-semibold uppercase tracking-wide mb-1">
                        Ausentes ({ausentes.length})
                      </p>
                      <div className="grid grid-cols-1 min-[400px]:grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-0.5">
                        {ausentes.map((r, i) => (
                          <p key={i} className="min-w-0 break-words text-sm text-gray-400">{nombrePersona(r)}</p>
                        ))}
                      </div>
                    </div>
                  )}

                  {visitantes.length > 0 && (
                    <p className="text-xs text-gray-400 mt-1 italic">
                      * Incluye {visitantes.length} visitante(s) externo(s)
                    </p>
                  )}
                </div>
              );
            })
          )}
        </div>

        <button
          onClick={() => setEventoDetalle(null)}
          className={`${BTN_SECONDARY} w-full sm:w-auto`}
        >
          ← Volver a la lista
        </button>
      </div>
    );
  }

  // ── Vista tabla ────────────────────────────────────────────────────────────
  return (
    <div className={`${CARD} space-y-5`}>
      <h2 className={H2}>Todos los eventos registrados</h2>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,14rem)_auto] sm:items-end">
        <div>
          <label className={LABEL}>Mes</label>
          <input
            type="month"
            value={mesPicker}
            onChange={e => setMesPicker(e.target.value)}
            className={INPUT}
          />
        </div>
        <button
          onClick={() => buscar(mesPicker)}
          disabled={cargando}
          className={BTN_PRIMARY}
        >
          {cargando ? "Cargando..." : "Buscar"}
        </button>
      </div>

      {buscado && !cargando && (
        eventos.length === 0 ? (
          <p className="text-gray-500 text-sm">No hay eventos registrados en ese mes.</p>
        ) : (
          <div>
            {/* Móvil: tarjetas */}
            <ul className="md:hidden space-y-2">
              {eventos.map((ev, idx) => (
                <li key={ev.id}>
                  <button
                    onClick={() => abrirDetalle(ev)}
                    className="w-full text-left rounded-lg border border-slate-200 p-3 transition hover:border-indigo-300 hover:bg-indigo-50/40"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 break-words font-semibold text-indigo-700">
                        <span className="mr-1.5 text-xs font-normal text-slate-400">{idx + 1}.</span>
                        {labelTipoEv(ev)}
                      </p>
                      <span className="shrink-0 text-xs font-medium text-slate-500">{formatFecha(ev.fecha)}</span>
                    </div>
                    {ev.descripcion
                      ? <p className="mt-1 text-sm text-slate-600 line-clamp-2 break-words">{ev.descripcion}</p>
                      : <p className="mt-1 text-sm text-slate-300 italic">Sin descripción</p>
                    }
                    <p className="mt-1 text-xs text-slate-400 break-words">Ingresado por: {ev.creado_por || "—"}</p>
                  </button>
                </li>
              ))}
            </ul>
            {/* Escritorio: tabla */}
            <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-gray-100 text-gray-600 text-xs uppercase">
                  <th className="text-left px-3 py-2 w-10">#</th>
                  <th className="text-left px-3 py-2">Fecha</th>
                  <th className="text-left px-3 py-2">Tipo / Nombre</th>
                  <th className="text-left px-3 py-2">Descripción</th>
                  <th className="text-left px-3 py-2">Ingresado por</th>
                </tr>
              </thead>
              <tbody>
                {eventos.map((ev, idx) => (
                  <tr
                    key={ev.id}
                    onClick={() => abrirDetalle(ev)}
                    className={`cursor-pointer transition-colors ${
                      idx % 2 === 0 ? "bg-white" : "bg-gray-50"
                    } hover:bg-indigo-50`}
                  >
                    <td className="px-3 py-2 text-gray-400">{idx + 1}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{formatFecha(ev.fecha)}</td>
                    <td className="px-3 py-2 font-medium text-indigo-700 hover:underline underline-offset-2">
                      {labelTipoEv(ev)}
                    </td>
                    <td className="px-3 py-2 text-gray-600 max-w-xs break-words">
                      {ev.descripcion
                        ? <span className="line-clamp-2">{ev.descripcion}</span>
                        : <span className="text-gray-300 italic">Sin descripción</span>
                      }
                    </td>
                    <td className="px-3 py-2 text-gray-400 text-xs">{ev.creado_por || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
            <p className="text-xs text-slate-400 mt-2">
              {eventos.length} evento(s) — toca un evento para ver el detalle completo
            </p>
          </div>
        )
      )}
    </div>
  );
}

// Mapa de tipo de evento → tipo de anotación + etiqueta para el input
const TIPOS_CON_PERSONA = {
  cumpleanos:    { tipoAnot: "cumpleanos",  label: "Festejado/a" },
  presentaciones:{ tipoAnot: "presentacion",label: "Presentado/a" },
  bautizos:      { tipoAnot: "bautizo",     label: "Bautizado/a" },
  defunciones:   { tipoAnot: "defuncion",   label: "Fallecido/a" },
  matrimonios:   { tipoAnot: "matrimonio",  label: null }, // 2 personas
};

// ─── Sub-componente: Selector de persona(s) para eventos específicos ─────────
function PersonaEventoSelector({ tipoEvento, personas, setPersonas, getToken, miembros, setMiembros }) {
  const cfg = TIPOS_CON_PERSONA[tipoEvento];
  if (!cfg) return null;

  // Solo defunciones y cumpleaños necesitan fecha propia
  const necesitaFecha = tipoEvento === "defunciones" || tipoEvento === "cumpleanos";

  const slots = tipoEvento === "matrimonios" ? ["Cónyuge 1", "Cónyuge 2"] : [cfg.label];
  const [busqueda, setBusqueda]           = useState(slots.map(() => ""));
  const [sugerencias, setSugerencias]     = useState(slots.map(() => []));
  const [fechas, setFechas]               = useState(() => slots.map((_, idx) => personas.find(p => p.idx === idx)?.fecha_ocurrencia || ""));
  const [crearIdx, setCrearIdx]           = useState(null); // índice del slot con mini-form abierto
  const [nuevoNombre, setNuevoNombre]     = useState("");
  const [nuevoApellido, setNuevoApellido] = useState("");
  const [creando, setCreando]             = useState(false);

  // Sincronizar fechas cuando personas cambian desde fetch async
  useEffect(() => {
    setFechas(slots.map((_, idx) => personas.find(p => p.idx === idx)?.fecha_ocurrencia || ""));
  }, [personas.length]); // eslint-disable-line

  const buscar = (idx, texto) => {
    const next = [...busqueda]; next[idx] = texto; setBusqueda(next);
    if (!texto.trim()) { const s = [...sugerencias]; s[idx] = []; setSugerencias(s); return; }
    const q = texto.toLowerCase();
    const found = miembros.filter(m => `${m.nombre} ${m.apellido}`.toLowerCase().includes(q)).slice(0, 6);
    const s = [...sugerencias]; s[idx] = found; setSugerencias(s);
  };

  const seleccionar = (idx, m) => {
    // No duplicar
    if (personas.some(p => p.idx === idx && p.miembro_id === m.id)) return;
    const filtered = personas.filter(p => p.idx !== idx);
    setPersonas([...filtered, { idx, tipoAnot: cfg.tipoAnot, miembro_id: m.id, nombre: `${m.nombre} ${m.apellido}`, foto_url: m.foto_url, fecha_ocurrencia: fechas[idx] || null }]);
    const b = [...busqueda]; b[idx] = ""; setBusqueda(b);
    const s = [...sugerencias]; s[idx] = []; setSugerencias(s);
  };

  const agregarLibre = (idx) => {
    const texto = busqueda[idx].trim();
    if (!texto) return;
    const filtered = personas.filter(p => p.idx !== idx);
    setPersonas([...filtered, { idx, tipoAnot: cfg.tipoAnot, miembro_id: null, nombre: texto, fecha_ocurrencia: fechas[idx] || null }]);
    const b = [...busqueda]; b[idx] = ""; setBusqueda(b);
    const s = [...sugerencias]; s[idx] = []; setSugerencias(s);
  };

  const crearMiembro = async (idx) => {
    if (!nuevoNombre.trim() || !nuevoApellido.trim()) return;
    setCreando(true);
    try {
      const res = await fetch(`${API}/api/miembros`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` },
        body: JSON.stringify({ nombre: nuevoNombre.trim(), apellido: nuevoApellido.trim(), estado: "activo" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al crear miembro");
      setMiembros(prev => [...prev, data]);
      const filtered = personas.filter(p => p.idx !== idx);
      setPersonas([...filtered, { idx, tipoAnot: cfg.tipoAnot, miembro_id: data.id, nombre: `${data.nombre} ${data.apellido}`, foto_url: null, fecha_ocurrencia: fechas[idx] || null }]);
      setCrearIdx(null); setNuevoNombre(""); setNuevoApellido("");
    } catch (e) { alert(e.message); }
    finally { setCreando(false); }
  };

  const quitar = (idx) => {
    setPersonas(personas.filter(p => p.idx !== idx));
    const f = [...fechas]; f[idx] = ""; setFechas(f);
  };

  const setFecha = (idx, val) => {
    const f = [...fechas]; f[idx] = val; setFechas(f);
    // Si ya hay una persona en ese slot, actualizar su fecha_ocurrencia
    setPersonas(prev => prev.map(p => p.idx === idx ? { ...p, fecha_ocurrencia: val || null } : p));
  };

  return (
    <div className="border border-rose-100 rounded-xl p-3 sm:p-4 space-y-4 bg-rose-50/30">
      <p className="text-sm font-semibold text-rose-700">
        {tipoEvento === "matrimonios" ? "Contrayentes" : cfg.label}
      </p>

      {slots.map((slotLabel, idx) => {
        const persona = personas.find(p => p.idx === idx);
        return (
          <div key={idx} className="space-y-2">
            <p className="text-xs font-medium text-gray-500">{slotLabel}</p>

            {persona ? (
              <div className="space-y-1.5">
                <div className="flex max-w-full items-center gap-2 bg-rose-100 text-rose-800 text-sm px-3 py-1.5 rounded-full w-fit break-words">
                  {persona.foto_url && <img src={persona.foto_url} alt="" className="w-5 h-5 rounded-full object-cover" />}
                  {persona.nombre}
                  {!persona.miembro_id && <span className="text-xs text-rose-400 italic ml-1">(no registrado)</span>}
                  <button onClick={() => quitar(idx)} aria-label="Quitar" className="ml-1 -mr-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-rose-400 hover:bg-rose-200 hover:text-red-600 font-bold">×</button>
                </div>
                {necesitaFecha && (
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
                    <label className="text-xs text-gray-500">
                      {tipoEvento === "defunciones" ? "Fecha de fallecimiento:" : "Fecha del cumpleaños:"}
                    </label>
                    <input
                      type="date"
                      value={fechas[idx]}
                      onChange={e => setFecha(idx, e.target.value)}
                      className="w-full sm:w-auto border border-gray-300 rounded-lg px-2 py-1.5 text-base sm:text-xs focus:outline-none focus:ring-1 focus:ring-rose-400"
                    />
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                {necesitaFecha && (
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
                    <label className="text-xs text-gray-500 sm:whitespace-nowrap">
                      {tipoEvento === "defunciones" ? "Fecha de fallecimiento:" : "Fecha del cumpleaños:"}
                    </label>
                    <input
                      type="date"
                      value={fechas[idx]}
                      onChange={e => setFecha(idx, e.target.value)}
                      className="w-full sm:w-auto border border-gray-300 rounded-lg px-2 py-1.5 text-base sm:text-xs focus:outline-none focus:ring-1 focus:ring-rose-400"
                    />
                  </div>
                )}
                <div className="relative">
                <input
                  type="text"
                  value={busqueda[idx]}
                  onChange={e => buscar(idx, e.target.value)}
                  placeholder="Buscar miembro..."
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-rose-400"
                />
                {sugerencias[idx].length > 0 && (
                  <ul className="absolute z-10 left-0 right-0 bg-white border border-gray-200 rounded-lg shadow-lg mt-1 max-h-40 overflow-y-auto">
                    {sugerencias[idx].map(m => (
                      <li key={m.id} onClick={() => seleccionar(idx, m)}
                        className="flex items-center gap-2 px-3 py-2 hover:bg-rose-50 cursor-pointer text-sm">
                        {m.foto_url
                          ? <img src={m.foto_url} alt="" className="w-6 h-6 rounded-full object-cover" />
                          : <div className="w-6 h-6 rounded-full bg-gray-200 flex items-center justify-center text-xs font-bold text-gray-500">{m.nombre[0]}</div>
                        }
                        {m.nombre} {m.apellido}
                      </li>
                    ))}
                  </ul>
                )}
                {busqueda[idx].trim() && sugerencias[idx].length === 0 && crearIdx !== idx && (
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    <button type="button" onClick={() => agregarLibre(idx)}
                      className="text-xs text-yellow-700 underline py-1 text-left break-words">
                      ＋ Guardar "{busqueda[idx].trim()}" sin registrar
                    </button>
                    <button type="button" onClick={() => { setCrearIdx(idx); setNuevoNombre(busqueda[idx].trim().split(" ")[0]); setNuevoApellido(busqueda[idx].trim().split(" ").slice(1).join(" ")); }}
                      className="text-xs text-blue-700 underline py-1 text-left">
                      ➕ Crear como nuevo miembro
                    </button>
                  </div>
                )}
                {crearIdx === idx && (
                  <div className="mt-2 border border-blue-200 rounded-lg p-3 bg-blue-50 space-y-2">
                    <p className="text-xs font-semibold text-blue-700">Nuevo miembro</p>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input value={nuevoNombre} onChange={e => setNuevoNombre(e.target.value)}
                        placeholder="Nombre" className="min-w-0 flex-1 border rounded-lg px-2 py-1.5 text-base sm:text-xs focus:outline-none focus:ring-1 focus:ring-blue-400" />
                      <input value={nuevoApellido} onChange={e => setNuevoApellido(e.target.value)}
                        placeholder="Apellido" className="min-w-0 flex-1 border rounded-lg px-2 py-1.5 text-base sm:text-xs focus:outline-none focus:ring-1 focus:ring-blue-400" />
                    </div>
                    <div className="flex gap-2">
                      <button type="button" disabled={creando} onClick={() => crearMiembro(idx)}
                        className="text-sm bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg font-semibold disabled:opacity-50">
                        {creando ? "Creando..." : "Crear"}
                      </button>
                      <button type="button" onClick={() => { setCrearIdx(null); setNuevoNombre(""); setNuevoApellido(""); }}
                        className="text-sm text-gray-500 underline px-2 py-2">Cancelar</button>
                    </div>
                  </div>
                )}
              </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── Sub-componente: Selector de anotaciones (cumpleaños, presentaciones, declaración de fe) ──
function AnotacionesSelector({ anotaciones, setAnotaciones, getToken, miembros }) {
  const TIPOS_ANOT = [
    { value: "cumpleanos",      label: "Cumpleaños" },
    { value: "presentacion",    label: "Presentación" },
    { value: "declaracion_fe",  label: "Declaración de Fe" },
  ];

  const [activos, setActivos] = useState({ cumpleanos: false, presentacion: false, declaracion_fe: false });
  const [busqueda, setBusqueda] = useState({ cumpleanos: "", presentacion: "", declaracion_fe: "" });
  const [sugerencias, setSugerencias] = useState({ cumpleanos: [], presentacion: [], declaracion_fe: [] });

  const buscarMiembro = (tipo, texto) => {
    setBusqueda(b => ({ ...b, [tipo]: texto }));
    if (!texto.trim()) { setSugerencias(s => ({ ...s, [tipo]: [] })); return; }
    const q = texto.toLowerCase();
    const found = miembros.filter(m =>
      `${m.nombre} ${m.apellido}`.toLowerCase().includes(q)
    ).slice(0, 6);
    setSugerencias(s => ({ ...s, [tipo]: found }));
  };

  const agregarMiembro = (tipo, m) => {
    // Evitar duplicados
    if (anotaciones.some(a => a.tipo === tipo && a.miembro_id === m.id)) return;
    setAnotaciones(prev => [...prev, { tipo, miembro_id: m.id, nombre: `${m.nombre} ${m.apellido}`, foto_url: m.foto_url }]);
    setBusqueda(b => ({ ...b, [tipo]: "" }));
    setSugerencias(s => ({ ...s, [tipo]: [] }));
  };

  const agregarLibre = (tipo, nombre) => {
    if (!nombre.trim()) return;
    setAnotaciones(prev => [...prev, { tipo, miembro_id: null, nombre: nombre.trim() }]);
    setBusqueda(b => ({ ...b, [tipo]: "" }));
    setSugerencias(s => ({ ...s, [tipo]: [] }));
  };

  const quitar = (idx) => setAnotaciones(prev => prev.filter((_, i) => i !== idx));

  return (
    <div className="border border-indigo-100 rounded-xl p-3 sm:p-4 space-y-4 bg-indigo-50/40">
      <p className="text-sm font-semibold text-indigo-700">Anotaciones del culto</p>

      {TIPOS_ANOT.map(({ value, label }) => (
        <div key={value} className="space-y-2">
          <label className="flex min-h-[36px] items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={activos[value]}
              onChange={e => setActivos(a => ({ ...a, [value]: e.target.checked }))}
              className="rounded accent-indigo-600"
            />
            <span className="text-sm font-medium text-gray-700">{label}</span>
          </label>

          {activos[value] && (
            <div className="ml-2 sm:ml-6 space-y-2">
              {/* Chips agregados */}
              {anotaciones.filter(a => a.tipo === value).length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {anotaciones.filter(a => a.tipo === value).map((a, idx) => {
                    const realIdx = anotaciones.indexOf(a);
                    return (
                      <span key={idx} className="flex max-w-full items-center gap-1 bg-indigo-100 text-indigo-800 text-xs px-2 py-1 rounded-full break-words">
                        {a.foto_url && (
                          <img src={a.foto_url} alt="" className="w-4 h-4 rounded-full object-cover" />
                        )}
                        {a.nombre}
                        {!a.miembro_id && <span className="text-indigo-400 italic">(nuevo)</span>}
                        <button onClick={() => quitar(realIdx)} aria-label="Quitar" className="ml-1 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-indigo-400 hover:bg-indigo-200 hover:text-red-500 font-bold">×</button>
                      </span>
                    );
                  })}
                </div>
              )}
              {/* Input búsqueda */}
              <div className="relative">
                <input
                  type="text"
                  value={busqueda[value]}
                  onChange={e => buscarMiembro(value, e.target.value)}
                  placeholder="Buscar miembro o escribir nombre..."
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
                />
                {sugerencias[value].length > 0 && (
                  <ul className="absolute z-10 left-0 right-0 bg-white border border-gray-200 rounded-lg shadow-lg mt-1 max-h-40 overflow-y-auto">
                    {sugerencias[value].map(m => (
                      <li
                        key={m.id}
                        onClick={() => agregarMiembro(value, m)}
                        className="flex items-center gap-2 px-3 py-2 hover:bg-indigo-50 cursor-pointer text-sm"
                      >
                        {m.foto_url
                          ? <img src={m.foto_url} alt="" className="w-6 h-6 rounded-full object-cover" />
                          : <div className="w-6 h-6 rounded-full bg-gray-200 flex items-center justify-center text-xs font-bold text-gray-500">{m.nombre[0]}</div>
                        }
                        {m.nombre} {m.apellido}
                      </li>
                    ))}
                    {/* Opción agregar como nuevo */}
                    {busqueda[value].trim() && (
                      <li
                        onClick={() => agregarLibre(value, busqueda[value])}
                        className="px-3 py-2 hover:bg-yellow-50 cursor-pointer text-sm text-yellow-700 border-t border-gray-100"
                      >
                        ＋ Agregar "{busqueda[value].trim()}" como nuevo miembro (editar después)
                      </li>
                    )}
                  </ul>
                )}
                {busqueda[value].trim() && sugerencias[value].length === 0 && (
                  <button
                    type="button"
                    onClick={() => agregarLibre(value, busqueda[value])}
                    className="mt-1 py-1 text-left text-xs text-yellow-700 underline break-words"
                  >
                    ＋ Agregar "{busqueda[value].trim()}" como nombre libre (nuevo miembro)
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// ─── Sección: Ingresar nuevo evento ───────────────────────────────────────────
function IngresoEvento({ getToken }) {
  const [tipo, setTipo] = useState("");
  const [nombreEvento, setNombreEvento] = useState("");
  const [fecha, setFecha] = useState("");
  const [horaInicio, setHoraInicio] = useState("");
  const [horaFin, setHoraFin] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [anotaciones, setAnotaciones] = useState([]);
  const [personas, setPersonas] = useState([]);
  const [miembros, setMiembros] = useState([]);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState(null);

  const hoy = new Date().toISOString().split("T")[0];
  const mostrarAnotaciones = tipo === "culto_jueves" || tipo === "culto_domingo";
  const mostrarPersona = !!TIPOS_CON_PERSONA[tipo];

  // Cargar miembros cuando se selecciona culto o evento con persona
  useEffect(() => {
    if (!mostrarAnotaciones && !mostrarPersona) { setAnotaciones([]); setPersonas([]); return; }
    if (miembros.length > 0) return;
    fetch(`${API}/api/miembros`, { headers: { Authorization: `Bearer ${getToken()}` } })
      .then(r => r.json())
      .then(data => setMiembros(Array.isArray(data) ? data.filter(m => m.estado === "activo") : []))
      .catch(() => {});
  }, [mostrarAnotaciones, mostrarPersona, getToken]); // eslint-disable-line

  const guardar = async () => {
    if (!tipo || !fecha) {
      setMensaje({ tipo: "error", texto: "Selecciona el tipo de evento y la fecha." });
      return;
    }
    if (tipo === "evento_especial" && !nombreEvento.trim()) {
      setMensaje({ tipo: "error", texto: "Ingresa el nombre del evento especial." });
      return;
    }
    setGuardando(true);
    setMensaje(null);
    try {
      const res = await fetch(`${API}/api/secretaria/eventos`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({
          tipo,
          nombre_evento: tipo === "evento_especial" ? nombreEvento.trim() : null,
          fecha,
          descripcion,
          hora_inicio: horaInicio || null,
          hora_fin: horaFin || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al guardar");

      // Guardar anotaciones vinculadas al evento creado
      const todasAnotaciones = [
        ...anotaciones,
        ...personas.map(p => ({ tipo: p.tipoAnot, miembro_id: p.miembro_id, nombre: p.nombre, fecha_ocurrencia: p.fecha_ocurrencia || null })),
      ];
      if (todasAnotaciones.length > 0) {
        await Promise.all(todasAnotaciones.map(a =>
          fetch(`${API}/api/secretaria/anotaciones`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` },
            body: JSON.stringify({
              evento_id: data.id,
              fecha,
              tipo: a.tipo,
              miembro_id: a.miembro_id || null,
              nombre_libre: a.miembro_id ? null : a.nombre,
              fecha_ocurrencia: a.fecha_ocurrencia || null,
            }),
          })
        ));
      }

      setMensaje({ tipo: "ok", texto: "Evento ingresado correctamente." });
      setTipo("");
      setNombreEvento("");
      setFecha("");
      setHoraInicio("");
      setHoraFin("");
      setDescripcion("");
      setAnotaciones([]);
      setPersonas([]);
    } catch (e) {
      setMensaje({ tipo: "error", texto: e.message });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className={`${CARD} space-y-5`}>
      <h2 className={H2}>Ingresar nuevo evento</h2>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div>
        <label className={LABEL}>Tipo de evento</label>
        <select
          value={tipo}
          onChange={e => { setTipo(e.target.value); setNombreEvento(""); }}
          className={INPUT}
        >
          <option value="">— Selecciona —</option>
          {TIPOS_EVENTO.map(t => (
            <option key={t.value} value={t.value}>{t.label}</option>
          ))}
        </select>
      </div>

      <div>
        <label className={LABEL}>Fecha</label>
        <input
          type="date"
          value={fecha}
          max={hoy}
          onChange={e => setFecha(e.target.value)}
          className={INPUT}
        />
      </div>
      </div>

      {tipo === "evento_especial" && (
        <div>
          <label className={LABEL}>Nombre del evento</label>
          <input
            type="text"
            value={nombreEvento}
            onChange={e => setNombreEvento(e.target.value)}
            placeholder="Ej: Aniversario de la iglesia"
            className={INPUT}
          />
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <div>
          <label className={LABEL}>Hora inicio <span className="text-gray-400 font-normal">(opcional)</span></label>
          <input
            type="time"
            value={horaInicio}
            onChange={e => setHoraInicio(e.target.value)}
            className={INPUT}
          />
        </div>
        <div>
          <label className={LABEL}>Hora fin <span className="text-gray-400 font-normal">(opcional)</span></label>
          <input
            type="time"
            value={horaFin}
            onChange={e => setHoraFin(e.target.value)}
            className={INPUT}
          />
        </div>
      </div>

      <div>
        <label className={LABEL}>Descripción</label>
        <textarea
          value={descripcion}
          onChange={e => setDescripcion(e.target.value)}
          rows={4}
          placeholder="Describe el evento..."
          className={`${INPUT} resize-none`}
        />
      </div>

      {mostrarPersona && (
        <PersonaEventoSelector
          tipoEvento={tipo}
          personas={personas}
          setPersonas={setPersonas}
          getToken={getToken}
          miembros={miembros}
          setMiembros={setMiembros}
        />
      )}

      {mostrarAnotaciones && (
        <AnotacionesSelector
          anotaciones={anotaciones}
          setAnotaciones={setAnotaciones}
          getToken={getToken}
          miembros={miembros}
        />
      )}

      {mensaje && (
        <p className={`text-sm font-medium ${mensaje.tipo === "ok" ? "text-green-600" : "text-red-600"}`}>
          {mensaje.texto}
        </p>
      )}

      <button
        onClick={guardar}
        disabled={guardando}
        className={`${BTN_PRIMARY} w-full sm:w-auto`}
      >
        {guardando ? "Guardando..." : "Guardar evento"}
      </button>
    </div>
  );
}

// ─── Sección: Modificar evento ────────────────────────────────────────────────
function ModificarEvento({ getToken }) {
  const hoy = new Date().toISOString().split("T")[0];
  const unMesAtras = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

  const [desde, setDesde] = useState(unMesAtras);
  const [hasta, setHasta] = useState(hoy);
  const [eventos, setEventos] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [editando, setEditando] = useState(null);
  const [form, setForm] = useState({ tipo: "", nombre_evento: "", fecha: "", hora_inicio: "", hora_fin: "", descripcion: "" });
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState(null);
  const [buscado, setBuscado] = useState(false);
  const [anotaciones, setAnotaciones] = useState([]);
  const [anotacionesOriginales, setAnotacionesOriginales] = useState([]);
  const [personas, setPersonas] = useState([]);
  const [personasOriginales, setPersonasOriginales] = useState([]);
  const [miembros, setMiembros] = useState([]);

  const buscar = async () => {
    if (!desde || !hasta) return;
    setCargando(true);
    setBuscado(true);
    setEditando(null);
    setMensaje(null);
    try {
      const res = await fetch(`${API}/api/secretaria/eventos?desde=${desde}&hasta=${hasta}`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      const data = await res.json();
      setEventos(Array.isArray(data) ? data : []);
    } catch {
      setEventos([]);
    } finally {
      setCargando(false);
    }
  };

  const abrirEditar = (ev) => {
    setEditando(ev.id);
    setForm({
      tipo: ev.tipo,
      nombre_evento: ev.nombre_evento || "",
      fecha: ev.fecha.split("T")[0],
      hora_inicio: ev.hora_inicio ? ev.hora_inicio.slice(0, 5) : "",
      hora_fin: ev.hora_fin ? ev.hora_fin.slice(0, 5) : "",
      descripcion: ev.descripcion || "",
    });
    setMensaje(null);
    setAnotaciones([]);
    setAnotacionesOriginales([]);
    setPersonas([]);
    setPersonasOriginales([]);
    // Cargar anotaciones y miembros si es culto
    if (ev.tipo === "culto_domingo" || ev.tipo === "culto_jueves") {
      fetch(`${API}/api/secretaria/anotaciones/evento/${ev.id}`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      })
        .then(r => r.json())
        .then(data => {
          if (Array.isArray(data)) {
            const mapped = data.map(a => ({
              id: a.id,
              tipo: a.tipo,
              miembro_id: a.miembro_id,
              nombre: a.miembro_id
                ? `${a.miembro_nombre || ""} ${a.miembro_apellido || ""}`.trim()
                : a.nombre_libre,
              foto_url: a.foto_url || null,
            }));
            setAnotaciones(mapped);
            setAnotacionesOriginales(mapped);
          }
        })
        .catch(() => {});
      if (miembros.length === 0) {
        fetch(`${API}/api/miembros`, { headers: { Authorization: `Bearer ${getToken()}` } })
          .then(r => r.json())
          .then(data => setMiembros(Array.isArray(data) ? data.filter(m => m.estado === "activo") : []))
          .catch(() => {});
      }
    }
    // Cargar personas para tipos de evento especiales
    if (TIPOS_CON_PERSONA[ev.tipo]) {
      fetch(`${API}/api/secretaria/anotaciones/evento/${ev.id}`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      })
        .then(r => r.json())
        .then(data => {
          if (Array.isArray(data)) {
            const mapped = data.map((a, idx) => ({
              id: a.id,
              idx,
              tipoAnot: a.tipo,
              miembro_id: a.miembro_id,
              nombre: a.miembro_id
                ? `${a.miembro_nombre || ""} ${a.miembro_apellido || ""}`.trim()
                : a.nombre_libre,
              foto_url: a.foto_url || null,
              fecha_ocurrencia: a.fecha_ocurrencia ? a.fecha_ocurrencia.split("T")[0] : null,
            }));
            setPersonas(mapped);
            setPersonasOriginales(mapped);
          }
        })
        .catch(() => {});
      if (miembros.length === 0) {
        fetch(`${API}/api/miembros`, { headers: { Authorization: `Bearer ${getToken()}` } })
          .then(r => r.json())
          .then(data => setMiembros(Array.isArray(data) ? data.filter(m => m.estado === "activo") : []))
          .catch(() => {});
      }
    }
  };

  const guardar = async () => {
    if (!form.tipo || !form.fecha) {
      setMensaje({ tipo: "error", texto: "Tipo y fecha son requeridos." });
      return;
    }
    if (form.tipo === "evento_especial" && !form.nombre_evento.trim()) {
      setMensaje({ tipo: "error", texto: "Ingresa el nombre del evento especial." });
      return;
    }
    setGuardando(true);
    setMensaje(null);
    try {
      const res = await fetch(`${API}/api/secretaria/eventos/${editando}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({
          ...form,
          nombre_evento: form.tipo === "evento_especial" ? form.nombre_evento.trim() : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al actualizar");

      // Sincronizar anotaciones: eliminar las removidas, agregar las nuevas
      const eliminar_ids = anotacionesOriginales
        .filter(o => !anotaciones.some(a => a.id === o.id))
        .map(o => o.id);
      const nuevas = anotaciones.filter(a => !a.id);

      // Sincronizar personas (para eventos tipo defunciones, bautizos, etc.)
      const eliminar_personas_ids = personasOriginales
        .filter(o => !personas.some(p => p.id === o.id))
        .map(o => o.id);
      const nuevasPersonas = personas.filter(p => !p.id && p.nombre);
      // Personas existentes cuya fecha_ocurrencia cambió → re-crear
      const personasConFechaCambiada = personas.filter(p => {
        if (!p.id) return false;
        const original = personasOriginales.find(o => o.id === p.id);
        if (!original) return false;
        const fechaOrig = original.fecha_ocurrencia ? String(original.fecha_ocurrencia).split("T")[0] : null;
        const fechaNueva = p.fecha_ocurrencia || null;
        return fechaOrig !== fechaNueva;
      });

      await Promise.all([
        ...eliminar_ids.map(id =>
          fetch(`${API}/api/secretaria/anotaciones/${id}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${getToken()}` },
          })
        ),
        ...nuevas.map(a =>
          fetch(`${API}/api/secretaria/anotaciones`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` },
            body: JSON.stringify({
              evento_id: editando,
              fecha: form.fecha,
              tipo: a.tipo,
              miembro_id: a.miembro_id || null,
              nombre_libre: a.miembro_id ? null : a.nombre,
            }),
          })
        ),
        ...eliminar_personas_ids.map(id =>
          fetch(`${API}/api/secretaria/anotaciones/${id}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${getToken()}` },
          })
        ),
        ...nuevasPersonas.map(p =>
          fetch(`${API}/api/secretaria/anotaciones`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` },
            body: JSON.stringify({
              evento_id: editando,
              fecha: form.fecha,
              tipo: p.tipoAnot,
              miembro_id: p.miembro_id || null,
              nombre_libre: p.miembro_id ? null : p.nombre,
              fecha_ocurrencia: p.fecha_ocurrencia || null,
            }),
          })
        ),
        // Re-crear personas existentes cuya fecha_ocurrencia cambió (DELETE secuencial primero)
        ...personasConFechaCambiada.map(p =>
          fetch(`${API}/api/secretaria/anotaciones/${p.id}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${getToken()}` },
          })
        ),
      ]);

      // POSTs de personas con fecha cambiada (después de q sus DELETEs terminaron)
      if (personasConFechaCambiada.length > 0) {
        await Promise.all(personasConFechaCambiada.map(p =>
          fetch(`${API}/api/secretaria/anotaciones`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` },
            body: JSON.stringify({
              evento_id: editando,
              fecha: form.fecha,
              tipo: p.tipoAnot,
              miembro_id: p.miembro_id || null,
              nombre_libre: p.miembro_id ? null : p.nombre,
              fecha_ocurrencia: p.fecha_ocurrencia || null,
            }),
          })
        ));
      }

      setMensaje({ tipo: "ok", texto: "✓ Evento actualizado correctamente." });
      buscar();
    } catch (e) {
      setMensaje({ tipo: "error", texto: e.message });
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = async (id) => {
    if (!window.confirm("¿Eliminar este evento?")) return;
    try {
      await fetch(`${API}/api/secretaria/eventos/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      setEventos(prev => prev.filter(e => e.id !== id));
      if (editando === id) setEditando(null);
    } catch {
      alert("Error al eliminar");
    }
  };

  const labelTipo = (v) => TIPOS_EVENTO.find(t => t.value === v)?.label || v;

  return (
    <div className={`${CARD} space-y-5`}>
      <h2 className={H2}>Modificar evento</h2>

      {/* Rango de fechas */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div>
          <label className={LABEL}>Desde</label>
          <input
            type="date"
            value={desde}
            onChange={e => setDesde(e.target.value)}
            className={INPUT}
          />
        </div>
        <div>
          <label className={LABEL}>Hasta</label>
          <input
            type="date"
            value={hasta}
            onChange={e => setHasta(e.target.value)}
            className={INPUT}
          />
        </div>
        <button
          onClick={buscar}
          disabled={cargando}
          className={BTN_PRIMARY}
        >
          {cargando ? "Buscando..." : "Buscar"}
        </button>
      </div>

      {/* Lista */}
      {buscado && !cargando && (
        <div className="space-y-2">
          {eventos.length === 0 ? (
            <p className="text-gray-500 text-sm">No hay eventos en ese rango.</p>
          ) : (
            eventos.map(ev => (
              <div
                key={ev.id}
                className={`border rounded-lg p-3 cursor-pointer transition ${
                  editando === ev.id ? "border-indigo-500 bg-indigo-50 ring-1 ring-indigo-500" : "border-slate-200 hover:border-indigo-300"
                }`}
                onClick={() => abrirEditar(ev)}
              >
                <div className="flex justify-between items-start gap-3">
                  <div className="min-w-0 flex flex-col sm:flex-row sm:items-baseline sm:gap-3">
                    <span className="font-medium text-slate-800 break-words">
                      {labelTipo(ev.tipo)}
                      {ev.tipo === "evento_especial" && ev.nombre_evento && (
                        <span className="text-gray-500 font-normal"> — {ev.nombre_evento}</span>
                      )}
                    </span>
                    <span className="text-slate-500 text-sm">{ev.fecha.split("T")[0]}</span>
                  </div>
                  <button
                    onClick={e => { e.stopPropagation(); eliminar(ev.id); }}
                    className="shrink-0 inline-flex min-h-[36px] items-center rounded-lg border border-rose-200 bg-white px-3 text-xs font-semibold text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                  >
                    Eliminar
                  </button>
                </div>
                {ev.descripcion && (
                  <p className="text-slate-500 text-xs mt-1 line-clamp-2 break-words">{ev.descripcion}</p>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Formulario de edición */}
      {editando && (
        <div className="border-t border-slate-200 pt-5 space-y-4">
          <h3 className="text-base font-semibold text-slate-800">Editando evento</h3>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className={LABEL}>Tipo</label>
            <select
              value={form.tipo}
              onChange={e => setForm(f => ({ ...f, tipo: e.target.value }))}
              className={INPUT}
            >
              {TIPOS_EVENTO.map(t => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className={LABEL}>Fecha</label>
            <input
              type="date"
              value={form.fecha}
              onChange={e => setForm(f => ({ ...f, fecha: e.target.value }))}
              className={INPUT}
            />
          </div>
          </div>

          {form.tipo === "evento_especial" && (
            <div>
              <label className={LABEL}>Nombre del evento</label>
              <input
                type="text"
                value={form.nombre_evento}
                onChange={e => setForm(f => ({ ...f, nombre_evento: e.target.value }))}
                placeholder="Ej: Aniversario de la iglesia"
                className={INPUT}
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            <div>
              <label className={LABEL}>Hora inicio <span className="text-gray-400 font-normal">(opcional)</span></label>
              <input
                type="time"
                value={form.hora_inicio}
                onChange={e => setForm(f => ({ ...f, hora_inicio: e.target.value }))}
                className={INPUT}
              />
            </div>
            <div>
              <label className={LABEL}>Hora fin <span className="text-gray-400 font-normal">(opcional)</span></label>
              <input
                type="time"
                value={form.hora_fin}
                onChange={e => setForm(f => ({ ...f, hora_fin: e.target.value }))}
                className={INPUT}
              />
            </div>
          </div>

          <div>
            <label className={LABEL}>Descripción</label>
            <textarea
              value={form.descripcion}
              onChange={e => setForm(f => ({ ...f, descripcion: e.target.value }))}
              rows={4}
              className={`${INPUT} resize-none`}
            />
          </div>

          {(form.tipo === "culto_domingo" || form.tipo === "culto_jueves") && (
            <AnotacionesSelector
              anotaciones={anotaciones}
              setAnotaciones={setAnotaciones}
              getToken={getToken}
              miembros={miembros}
            />
          )}

          {!!TIPOS_CON_PERSONA[form.tipo] && (
            <PersonaEventoSelector
              tipoEvento={form.tipo}
              personas={personas}
              setPersonas={setPersonas}
              getToken={getToken}
              miembros={miembros}
              setMiembros={setMiembros}
            />
          )}

          {mensaje && (
            <p className={`text-sm font-medium ${mensaje.tipo === "ok" ? "text-green-600" : "text-red-600"}`}>
              {mensaje.texto}
            </p>
          )}

          <div className="flex flex-col gap-2 sm:flex-row sm:gap-3">
            <button
              onClick={guardar}
              disabled={guardando}
              className={BTN_PRIMARY}
            >
              {guardando ? "Guardando..." : "Guardar cambios"}
            </button>
            <button
              onClick={() => { setEditando(null); setMensaje(null); }}
              className={BTN_SECONDARY}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Sección: Asistencia ──────────────────────────────────────────────────────
function RegistroAsistencia({ getToken }) {
  const hoy = new Date().toISOString().split("T")[0];

  const [vistaModificar, setVistaModificar] = useState(false);

  // Paso 1: configuración
  const [fecha, setFecha] = useState(hoy);
  const [tipoEvento, setTipoEvento] = useState("");
  const [nombreEvento, setNombreEvento] = useState("");
  const [paso, setPaso] = useState(1); // 1 = configurar, 2 = marcar asistencia

  // Paso 2: miembros y asistencia
  const [miembros, setMiembros] = useState([]);
  const [cargandoMiembros, setCargandoMiembros] = useState(false);
  const [presentes, setPresentes] = useState(new Set()); // Set de miembro_id (numbers)

  // Visitantes adicionales
  const [visitantes, setVisitantes] = useState([]);
  const [nuevoVisitante, setNuevoVisitante] = useState("");
  const [registrarComoMiembro, setRegistrarComoMiembro] = useState(false);

  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState(null);

  const cargarMiembros = useCallback(async () => {
    setCargandoMiembros(true);
    try {
      const res = await fetch(`${API}/api/miembros`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      const data = await res.json();
      const activos = Array.isArray(data)
        ? data.filter(m => m.estado === "activo")
        : [];
      setMiembros(activos);
    } catch {
      setMiembros([]);
    } finally {
      setCargandoMiembros(false);
    }
  }, [getToken]);

  const irAPaso2 = () => {
    if (!fecha || !tipoEvento) {
      setMensaje({ tipo: "error", texto: "Selecciona fecha y tipo de evento." });
      return;
    }
    if (tipoEvento === "evento_especial" && !nombreEvento.trim()) {
      setMensaje({ tipo: "error", texto: "Ingresa el nombre del evento especial." });
      return;
    }
    setMensaje(null);
    setPaso(2);
    cargarMiembros();
  };

  const togglePresente = (id) => {
    setPresentes(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const agregarVisitante = () => {
    if (!nuevoVisitante.trim()) return;
    setVisitantes(prev => [
      ...prev,
      { nombre: nuevoVisitante.trim(), registrar_como_miembro: registrarComoMiembro },
    ]);
    setNuevoVisitante("");
    setRegistrarComoMiembro(false);
  };

  const quitarVisitante = (idx) => {
    setVisitantes(prev => prev.filter((_, i) => i !== idx));
  };

  const guardar = async () => {
    setGuardando(true);
    setMensaje(null);

    const registrosMiembros = miembros.map(m => ({
      miembro_id: m.id,
      presente: presentes.has(m.id),
    }));

    const registrosVisitantes = visitantes.map(v => ({
      nombre_visitante: v.nombre,
      registrar_como_miembro: v.registrar_como_miembro,
      presente: true,
    }));

    try {
      const res = await fetch(`${API}/api/secretaria/asistencia`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({
          fecha,
          tipo_evento: tipoEvento,
          nombre_evento: tipoEvento === "evento_especial" ? nombreEvento.trim() : null,
          registros: [...registrosMiembros, ...registrosVisitantes],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al guardar");
      setMensaje({ tipo: "ok", texto: `Asistencia guardada. Presentes: ${presentes.size} miembros + ${visitantes.length} visitante(s).` });
      // Resetear
      setPresentes(new Set());
      setVisitantes([]);
      setPaso(1);
      setTipoEvento("");
      setNombreEvento("");
      setFecha(hoy);
    } catch (e) {
      setMensaje({ tipo: "error", texto: e.message });
    } finally {
      setGuardando(false);
    }
  };

  // ── Vista modificar ─────────────────────────────────────────────────────
  if (vistaModificar) {
    return (
      <div className="space-y-4">
        <button
          onClick={() => setVistaModificar(false)}
          className={BTN_BACK}
        >
          ← Volver a Registro de Asistencia
        </button>
        <ModificarAsistencia getToken={getToken} />
      </div>
    );
  }

  // ── Paso 1: Configuración ─────────────────────────────────────────────────
  if (paso === 1) {
    return (
      <div className={`${CARD} space-y-5`}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className={H2}>Registro de Asistencia</h2>
          <button
            onClick={() => setVistaModificar(true)}
            className={BTN_SECONDARY}
          >
            ✏️ Modificar asistencia registrada
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className={LABEL}>Fecha</label>
          <input
            type="date"
            value={fecha}
            onChange={e => setFecha(e.target.value)}
            className={INPUT}
          />
        </div>

        <div>
          <label className={LABEL}>Tipo de evento</label>
          <select
            value={tipoEvento}
            onChange={e => { setTipoEvento(e.target.value); setNombreEvento(""); }}
            className={INPUT}
          >
            <option value="">— Selecciona —</option>
            {TIPOS_EVENTO.map(t => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
        </div>
        </div>

        {tipoEvento === "evento_especial" && (
          <div>
            <label className={LABEL}>Nombre del evento</label>
            <input
              type="text"
              value={nombreEvento}
              onChange={e => setNombreEvento(e.target.value)}
              placeholder="Ej: Aniversario de la iglesia"
              className={INPUT}
            />
          </div>
        )}

        {mensaje && (
          <p className={`text-sm font-medium ${mensaje.tipo === "ok" ? "text-green-600" : "text-red-600"}`}>
            {mensaje.texto}
          </p>
        )}

        <button
          onClick={irAPaso2}
          className={`${BTN_PRIMARY} w-full sm:w-auto`}
        >
          Continuar →
        </button>
      </div>
    );
  }

  // ── Paso 2: Marcar asistencia ──────────────────────────────────────────────
  const labelTipoAsist = TIPOS_EVENTO.find(t => t.value === tipoEvento)?.label || tipoEvento;
  const tituloEvento = tipoEvento === "evento_especial" ? nombreEvento : labelTipoAsist;
  const totalPresentes = presentes.size;

  return (
    <div className={`${CARD} space-y-6`}>
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        <div className="min-w-0">
          <h2 className={H2}>Asistencia</h2>
          <p className="text-sm text-slate-500 break-words">
            {tituloEvento} — {fecha} &nbsp;·&nbsp;
            <span className="text-green-600 font-semibold">{totalPresentes} presente(s)</span>
          </p>
        </div>
        <button
          onClick={() => { setPaso(1); setMensaje(null); }}
          className={`${BTN_SECONDARY} self-start sm:self-auto`}
        >
          ← Cambiar configuración
        </button>
      </div>

      {/* Grid miembros */}
      {cargandoMiembros ? (
        <div className="flex justify-center py-8">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600" />
        </div>
      ) : (
        <div className="grid grid-cols-3 min-[400px]:grid-cols-4 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-7 xl:grid-cols-8 gap-2 sm:gap-3">
          {miembros.map(m => {
            const presente = presentes.has(m.id);
            return (
              <button
                key={m.id}
                onClick={() => togglePresente(m.id)}
                title={`${m.nombre} ${m.apellido}`}
                className={`flex min-w-0 flex-col items-center gap-1 p-2 rounded-xl transition-transform hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                  presente ? "ring-2 ring-offset-1 ring-[#00ff44]" : ""
                }`}
              >
                <div
                  className={`w-14 h-14 rounded-full overflow-hidden flex-shrink-0 transition-all duration-200 ${
                    presente ? "" : "grayscale"
                  }`}
                  style={presente ? { boxShadow: "0 0 0 3px #00ff44" } : {}}
                >
                  {m.foto_url ? (
                    <img
                      src={m.foto_url}
                      alt={`${m.nombre} ${m.apellido}`}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gray-300 flex items-center justify-center text-gray-500 text-lg font-bold">
                      {(m.nombre?.[0] || "?").toUpperCase()}
                    </div>
                  )}
                </div>
                <span className={`w-full text-xs text-center leading-tight line-clamp-2 break-words ${presente ? "text-green-700 font-semibold" : "text-gray-500"}`}>
                  {m.nombre} {m.apellido}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Agregar visitante */}
      <div className="border-t pt-5 space-y-3">
        <h3 className="font-semibold text-slate-700">Agregar asistente externo (visitante)</h3>
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
          <div className="min-w-0 sm:flex-1 sm:min-w-[200px]">
            <label className={LABEL}>Nombre completo</label>
            <input
              type="text"
              value={nuevoVisitante}
              onChange={e => setNuevoVisitante(e.target.value)}
              onKeyDown={e => e.key === "Enter" && agregarVisitante()}
              placeholder="Ej: Juan Pérez"
              className={INPUT}
            />
          </div>
          <label className="flex min-h-[40px] items-center gap-2 text-sm text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={registrarComoMiembro}
              onChange={e => setRegistrarComoMiembro(e.target.checked)}
              className="rounded"
            />
            Registrar como nuevo miembro
          </label>
          <button
            onClick={agregarVisitante}
            disabled={!nuevoVisitante.trim()}
            className={BTN_SECONDARY}
          >
            + Agregar
          </button>
        </div>

        {visitantes.length > 0 && (
          <ul className="space-y-1">
            {visitantes.map((v, idx) => (
              <li key={idx} className="flex items-center justify-between gap-2 bg-slate-50 rounded-lg px-3 py-2 text-sm">
                <span className="min-w-0 break-words text-slate-800">
                  {v.nombre}
                  {v.registrar_como_miembro && (
                    <span className="ml-2 text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
                      Nuevo miembro
                    </span>
                  )}
                </span>
                <button
                  onClick={() => quitarVisitante(idx)}
                  className="shrink-0 inline-flex h-9 w-9 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-50 hover:text-rose-700 text-sm"
                  aria-label="Quitar visitante"
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Guardar */}
      <div className="border-t pt-5 space-y-3">
        {mensaje && (
          <p className={`text-sm font-medium ${mensaje.tipo === "ok" ? "text-green-600" : "text-red-600"}`}>
            {mensaje.texto}
          </p>
        )}
        <button
          onClick={guardar}
          disabled={guardando}
          className={`${BTN_PRIMARY} w-full sm:w-auto text-center`}
        >
          {guardando ? "Guardando..." : `Guardar asistencia (${totalPresentes} presentes + ${visitantes.length} visitante(s))`}
        </button>
      </div>
    </div>
  );
}

// ─── Sección: Modificar asistencia ────────────────────────────────────────────
function ModificarAsistencia({ getToken }) {
  const hoy = new Date().toISOString().split("T")[0];
  const unMesAtras = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

  const [desde, setDesde] = useState(unMesAtras);
  const [hasta, setHasta] = useState(hoy);
  const [sesiones, setSesiones] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [buscado, setBuscado] = useState(false);

  // Edición
  const [editando, setEditando] = useState(null); // sesión completa cargada
  const [form, setForm] = useState({ fecha: "", tipo_evento: "", nombre_evento: "" });
  const [miembros, setMiembros] = useState([]);
  const [presentes, setPresentes] = useState(new Set());
  const [visitantes, setVisitantes] = useState([]); // {id?, nombre, presente, nombre_visitante}
  const [nuevoVisitante, setNuevoVisitante] = useState("");
  const [cargandoEdicion, setCargandoEdicion] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState(null);

  const buscar = async () => {
    if (!desde || !hasta) return;
    setCargando(true);
    setBuscado(true);
    setEditando(null);
    setMensaje(null);
    try {
      const res = await fetch(`${API}/api/secretaria/asistencia?desde=${desde}&hasta=${hasta}`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      const data = await res.json();
      setSesiones(Array.isArray(data) ? data : []);
    } catch {
      setSesiones([]);
    } finally {
      setCargando(false);
    }
  };

  const abrirEditar = async (sesion) => {
    setCargandoEdicion(true);
    setMensaje(null);
    setEditando(sesion);
    setForm({
      fecha: sesion.fecha.split("T")[0],
      tipo_evento: sesion.tipo_evento,
      nombre_evento: sesion.nombre_evento || "",
    });
    try {
      // Cargar detalle con registros
      const [resSesion, resMiembros] = await Promise.all([
        fetch(`${API}/api/secretaria/asistencia/${sesion.id}`, {
          headers: { Authorization: `Bearer ${getToken()}` },
        }),
        fetch(`${API}/api/miembros`, {
          headers: { Authorization: `Bearer ${getToken()}` },
        }),
      ]);
      const detalle = await resSesion.json();
      const todosM = await resMiembros.json();
      const activos = Array.isArray(todosM) ? todosM.filter(m => m.estado === "activo") : [];
      setMiembros(activos);

      const registros = detalle.registros || [];
      const presentesSet = new Set(
        registros.filter(r => r.miembro_id && r.presente).map(r => r.miembro_id)
      );
      setPresentes(presentesSet);

      const visitas = registros
        .filter(r => !r.miembro_id)
        .map(r => ({ nombre: r.nombre_visitante || "", presente: r.presente }));
      setVisitantes(visitas);
    } catch {
      setMensaje({ tipo: "error", texto: "Error al cargar detalle de la sesión." });
    } finally {
      setCargandoEdicion(false);
    }
  };

  const togglePresente = (id) => {
    setPresentes(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const agregarVisitante = () => {
    if (!nuevoVisitante.trim()) return;
    setVisitantes(prev => [...prev, { nombre: nuevoVisitante.trim(), presente: true }]);
    setNuevoVisitante("");
  };

  const quitarVisitante = (idx) => setVisitantes(prev => prev.filter((_, i) => i !== idx));

  const guardar = async () => {
    if (!form.fecha || !form.tipo_evento) {
      setMensaje({ tipo: "error", texto: "Fecha y tipo de evento son requeridos." });
      return;
    }
    if (form.tipo_evento === "evento_especial" && !form.nombre_evento.trim()) {
      setMensaje({ tipo: "error", texto: "Ingresa el nombre del evento especial." });
      return;
    }
    setGuardando(true);
    setMensaje(null);
    const registrosMiembros = miembros.map(m => ({
      miembro_id: m.id,
      presente: presentes.has(m.id),
    }));
    const registrosVisitantes = visitantes.map(v => ({
      nombre_visitante: v.nombre,
      presente: true,
    }));
    try {
      const res = await fetch(`${API}/api/secretaria/asistencia/${editando.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({
          fecha: form.fecha,
          tipo_evento: form.tipo_evento,
          nombre_evento: form.tipo_evento === "evento_especial" ? form.nombre_evento.trim() : null,
          registros: [...registrosMiembros, ...registrosVisitantes],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al guardar");
      setMensaje({ tipo: "ok", texto: "Asistencia actualizada correctamente." });
      setEditando(null);
      buscar();
    } catch (e) {
      setMensaje({ tipo: "error", texto: e.message });
    } finally {
      setGuardando(false);
    }
  };

  const labelSesion = (s) => {
    const base = TIPOS_EVENTO.find(t => t.value === s.tipo_evento)?.label || s.tipo_evento;
    return s.tipo_evento === "evento_especial" && s.nombre_evento
      ? `${base}: ${s.nombre_evento}`
      : base;
  };

  // ── Vista detalle / edición ──────────────────────────────────────────────
  if (editando) {
    return (
      <div className={`${CARD} space-y-5`}>
        <button
          onClick={() => { setEditando(null); setMensaje(null); }}
          className={BTN_BACK}
        >
          ← Volver al listado
        </button>
        <h2 className={H2}>Editar asistencia</h2>

        {cargandoEdicion ? (
          <div className="flex justify-center py-10">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600" />
          </div>
        ) : (
          <>
            {/* Fecha y tipo */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={LABEL}>Fecha</label>
                <input
                  type="date"
                  value={form.fecha}
                  onChange={e => setForm(f => ({ ...f, fecha: e.target.value }))}
                  className={INPUT}
                />
              </div>
              <div>
                <label className={LABEL}>Tipo de evento</label>
                <select
                  value={form.tipo_evento}
                  onChange={e => setForm(f => ({ ...f, tipo_evento: e.target.value, nombre_evento: "" }))}
                  className={INPUT}
                >
                  <option value="">— Selecciona —</option>
                  {TIPOS_EVENTO.map(t => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </div>
            </div>

            {form.tipo_evento === "evento_especial" && (
              <div>
                <label className={LABEL}>Nombre del evento</label>
                <input
                  type="text"
                  value={form.nombre_evento}
                  onChange={e => setForm(f => ({ ...f, nombre_evento: e.target.value }))}
                  placeholder="Ej: Aniversario de la iglesia"
                  className={INPUT}
                />
              </div>
            )}

            {/* Grid miembros */}
            <div>
              <p className="text-sm font-semibold text-gray-600 mb-3">
                Miembros — <span className="text-green-600">{presentes.size} presentes</span>
              </p>
              <div className="grid grid-cols-3 min-[400px]:grid-cols-4 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-7 xl:grid-cols-8 gap-2 sm:gap-3">
                {miembros.map(m => {
                  const presente = presentes.has(m.id);
                  return (
                    <button
                      key={m.id}
                      onClick={() => togglePresente(m.id)}
                      title={`${m.nombre} ${m.apellido}`}
                      className={`flex min-w-0 flex-col items-center gap-1 p-2 rounded-xl transition-transform hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                        presente ? "ring-2 ring-offset-1 ring-[#00ff44]" : ""
                      }`}
                    >
                      <div
                        className={`w-14 h-14 rounded-full overflow-hidden flex-shrink-0 transition-all duration-200 ${
                          presente ? "" : "grayscale"
                        }`}
                        style={presente ? { boxShadow: "0 0 0 3px #00ff44" } : {}}
                      >
                        {m.foto_url ? (
                          <img
                            src={m.foto_url}
                            alt={`${m.nombre} ${m.apellido}`}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full bg-gray-300 flex items-center justify-center text-gray-500 text-lg font-bold">
                            {(m.nombre?.[0] || "?").toUpperCase()}
                          </div>
                        )}
                      </div>
                      <span className={`w-full text-xs text-center leading-tight line-clamp-2 break-words ${presente ? "text-green-700 font-semibold" : "text-gray-500"}`}>
                        {m.nombre} {m.apellido}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Visitantes */}
            <div className="border-t pt-4 space-y-3">
              <h3 className="font-semibold text-slate-700 text-sm">Visitantes externos</h3>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={nuevoVisitante}
                  onChange={e => setNuevoVisitante(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && agregarVisitante()}
                  placeholder="Nombre del visitante"
                  className={`${INPUT} flex-1`}
                />
                <button
                  onClick={agregarVisitante}
                  disabled={!nuevoVisitante.trim()}
                  className={BTN_SECONDARY}
                >
                  + Agregar
                </button>
              </div>
              {visitantes.length > 0 && (
                <ul className="space-y-1">
                  {visitantes.map((v, idx) => (
                    <li key={idx} className="flex items-center justify-between gap-2 bg-slate-50 rounded-lg px-3 py-2 text-sm">
                      <span className="min-w-0 break-words text-slate-800">{v.nombre}</span>
                      <button
                        onClick={() => quitarVisitante(idx)}
                        className="shrink-0 inline-flex h-9 w-9 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-50 hover:text-rose-700 text-sm"
                        aria-label="Quitar visitante"
                      >
                        ✕
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Guardar */}
            <div className="border-t pt-4 space-y-3">
              {mensaje && (
                <p className={`text-sm font-medium ${mensaje.tipo === "ok" ? "text-green-600" : "text-red-600"}`}>
                  {mensaje.texto}
                </p>
              )}
              <button
                onClick={guardar}
                disabled={guardando}
                className={BTN_PRIMARY}
              >
                {guardando ? "Guardando..." : "Guardar cambios"}
              </button>
            </div>
          </>
        )}
      </div>
    );
  }

  // ── Vista listado ────────────────────────────────────────────────────────
  return (
    <div className={`${CARD} space-y-5`}>
      <h2 className={H2}>Modificar asistencia</h2>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div>
          <label className={LABEL}>Desde</label>
          <input
            type="date"
            value={desde}
            onChange={e => setDesde(e.target.value)}
            className={INPUT}
          />
        </div>
        <div>
          <label className={LABEL}>Hasta</label>
          <input
            type="date"
            value={hasta}
            onChange={e => setHasta(e.target.value)}
            className={INPUT}
          />
        </div>
        <button
          onClick={buscar}
          disabled={cargando}
          className={BTN_PRIMARY}
        >
          {cargando ? "Buscando..." : "Buscar"}
        </button>
      </div>

      {buscado && !cargando && (
        <div className="space-y-2">
          {sesiones.length === 0 ? (
            <p className="text-gray-500 text-sm">No hay sesiones de asistencia en ese rango.</p>
          ) : (
            sesiones.map(s => (
              <div
                key={s.id}
                className="border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/40 rounded-lg p-3 flex justify-between items-center gap-3 cursor-pointer transition"
                onClick={() => abrirEditar(s)}
              >
                <div className="min-w-0 flex flex-col sm:flex-row sm:items-baseline sm:gap-3">
                  <span className="font-medium text-slate-800 break-words">{labelSesion(s)}</span>
                  <span className="text-slate-500 text-sm">
                    {s.fecha.split("T")[0].split("-").reverse().join("/")}
                  </span>
                </div>
                <span className="shrink-0 text-xs text-indigo-600 font-semibold">Editar →</span>
              </div>
            ))
          )}
        </div>
      )}

      {mensaje && (
        <p className={`text-sm font-medium ${mensaje.tipo === "ok" ? "text-green-600" : "text-red-600"}`}>
          {mensaje.texto}
        </p>
      )}
    </div>
  );
}

// ─── Dashboard Secretaría ─────────────────────────────────────────────────────
function DashboardSecretaria({ getToken }) {
  const ahora = new Date();
  const mesActual = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, "0")}`;
  const [mes, setMes] = useState(mesActual);
  const [data, setData] = useState(null);
  const [cargando, setCargando] = useState(false);

  const cargar = useCallback(async (mesVal) => {
    setCargando(true);
    setData(null);
    const [anio, m] = mesVal.split("-");
    const desde = `${anio}-${m}-01`;
    const diasEnMes = new Date(parseInt(anio), parseInt(m), 0).getDate();
    const hasta = `${anio}-${m}-${String(diasEnMes).padStart(2, "0")}`;
    try {
      const res = await fetch(`${API}/api/secretaria/dashboard?desde=${desde}&hasta=${hasta}`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      const json = await res.json();
      setData(json);
    } catch {
      setData({ asistencia: [], horarios: [] });
    } finally {
      setCargando(false);
    }
  }, [getToken]);

  useEffect(() => { cargar(mesActual); }, []); // eslint-disable-line

  const mesNombre = MESES_ES[parseInt(mes.split("-")[1]) - 1];
  const anio = mes.split("-")[0];

  const fmtMin = (min) => {
    if (min == null) return "—";
    const h = Math.floor(min / 60);
    const m = min % 60;
    return h > 0 ? `${h}h ${m > 0 ? m + "min" : ""}`.trim() : `${m}min`;
  };

  // Separar eventos_especiales del resto
  const asistNormal   = data?.asistencia.filter(r => r.tipo_evento !== "evento_especial") || [];
  const asistEspecial = data?.asistencia.filter(r => r.tipo_evento === "evento_especial") || [];
  const horNormal     = data?.horarios.filter(r => r.tipo !== "evento_especial") || [];
  const horEspecial   = data?.horarios.filter(r => r.tipo === "evento_especial") || [];

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Cabecera con selector de mes */}
      <div className={`${CARD} flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between`}>
        <div className="min-w-0">
          <h2 className={H2}>Resumen — {mesNombre} {anio}</h2>
          <p className="text-xs text-slate-500 mt-0.5">Estadísticas de asistencia y horarios del mes</p>
        </div>
        <div className="w-full sm:w-48">
          <input
            type="month"
            value={mes}
            onChange={e => { setMes(e.target.value); cargar(e.target.value); }}
            className={INPUT}
          />
        </div>
      </div>

      {cargando && (
        <div className="flex justify-center py-16">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600" />
        </div>
      )}

      {!cargando && data && (
        <>
          {/* ── Asistencia por tipo de evento ─────────────────────────── */}
          <div className={CARD}>
            <h3 className={`${H3_SEC} mb-4`}>
              Asistencia por tipo de evento
            </h3>
            {asistNormal.length === 0 && asistEspecial.length === 0 ? (
              <p className="text-gray-400 text-sm italic">Sin registros de asistencia en este mes.</p>
            ) : (
              <>
              {/* Móvil: tarjetas */}
              <div className="md:hidden space-y-2">
                {[...asistNormal, ...(asistEspecial.length > 0 ? [{ _separador: true }, ...asistEspecial] : [])].map((r, i) => r._separador ? (
                  <p key="sep" className="pt-2 text-xs font-bold text-slate-400 uppercase tracking-wide">Eventos Especiales</p>
                ) : (
                  <div key={i} className="rounded-lg border border-slate-200 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 break-words font-semibold text-slate-800">
                        {r.tipo_evento === "evento_especial"
                          ? (r.nombre_evento || "Evento especial")
                          : (TIPOS_EVENTO.find(t => t.value === r.tipo_evento)?.label || r.tipo_evento)}
                      </p>
                      <span className="shrink-0 text-xs text-slate-500">{r.sesiones} sesión(es)</span>
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-md bg-indigo-50 py-1.5">
                        <p className="text-[11px] uppercase text-indigo-500">Promedio</p>
                        <p className="font-bold text-indigo-800">{r.promedio_presentes}</p>
                      </div>
                      <div className="rounded-md bg-green-50 py-1.5">
                        <p className="text-[11px] uppercase text-green-600">Máximo</p>
                        <p className="font-bold text-green-700">{r.max_presentes}</p>
                      </div>
                      <div className="rounded-md bg-red-50 py-1.5">
                        <p className="text-[11px] uppercase text-red-500">Mínimo</p>
                        <p className="font-bold text-red-700">{r.min_presentes}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              {/* Escritorio: tabla */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-xs text-gray-500 uppercase border-b">
                      <th className="text-left pb-2 pr-4">Tipo</th>
                      <th className="text-center pb-2 px-3">Sesiones</th>
                      <th className="text-center pb-2 px-3">Promedio</th>
                      <th className="text-center pb-2 px-3">Máximo</th>
                      <th className="text-center pb-2 px-3">Mínimo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {asistNormal.map((r, i) => (
                      <tr key={i} className="hover:bg-gray-50">
                        <td className="py-2 pr-4 font-medium text-gray-800">
                          {TIPOS_EVENTO.find(t => t.value === r.tipo_evento)?.label || r.tipo_evento}
                        </td>
                        <td className="text-center py-2 px-3 text-gray-600">{r.sesiones}</td>
                        <td className="text-center py-2 px-3">
                          <span className="bg-indigo-100 text-indigo-800 font-semibold px-2 py-0.5 rounded-full">
                            {r.promedio_presentes}
                          </span>
                        </td>
                        <td className="text-center py-2 px-3">
                          <span className="bg-green-100 text-green-700 font-semibold px-2 py-0.5 rounded-full">
                            {r.max_presentes}
                          </span>
                        </td>
                        <td className="text-center py-2 px-3">
                          <span className="bg-red-100 text-red-700 font-semibold px-2 py-0.5 rounded-full">
                            {r.min_presentes}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {asistEspecial.length > 0 && (
                      <>
                        <tr>
                          <td colSpan={5} className="pt-4 pb-1 text-xs font-bold text-gray-400 uppercase tracking-wide">
                            Eventos Especiales
                          </td>
                        </tr>
                        {asistEspecial.map((r, i) => (
                          <tr key={`esp-${i}`} className="hover:bg-gray-50">
                            <td className="py-2 pr-4 font-medium text-gray-800">
                              {r.nombre_evento || "Evento especial"}
                            </td>
                            <td className="text-center py-2 px-3 text-gray-600">{r.sesiones}</td>
                            <td className="text-center py-2 px-3">
                              <span className="bg-indigo-100 text-indigo-800 font-semibold px-2 py-0.5 rounded-full">
                                {r.promedio_presentes}
                              </span>
                            </td>
                            <td className="text-center py-2 px-3">
                              <span className="bg-green-100 text-green-700 font-semibold px-2 py-0.5 rounded-full">
                                {r.max_presentes}
                              </span>
                            </td>
                            <td className="text-center py-2 px-3">
                              <span className="bg-red-100 text-red-700 font-semibold px-2 py-0.5 rounded-full">
                                {r.min_presentes}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </>
                    )}
                  </tbody>
                </table>
              </div>
              </>
            )}
          </div>

          {/* ── Horarios por tipo de evento ───────────────────────────── */}
          <div className={CARD}>
            <h3 className={`${H3_SEC} mb-1`}>
              Horarios y duración de eventos
            </h3>
            <p className="text-xs text-gray-400 mb-4">Solo eventos con hora de inicio registrada</p>
            {horNormal.length === 0 && horEspecial.length === 0 ? (
              <p className="text-gray-400 text-sm italic">Sin eventos con hora registrada en este mes.</p>
            ) : (
              <>
              {/* Móvil: tarjetas */}
              <div className="md:hidden space-y-2">
                {[...horNormal, ...(horEspecial.length > 0 ? [{ _separador: true }, ...horEspecial] : [])].map((r, i) => {
                  if (r._separador) return (
                    <p key="sep" className="pt-2 text-xs font-bold text-slate-400 uppercase tracking-wide">Eventos Especiales</p>
                  );
                  const fmtFecha = (f) => f ? f.split("T")[0].split("-").reverse().slice(0, 2).join("/") : null;
                  const Dato = ({ etiqueta, valor, fecha, color = "text-slate-700" }) => (
                    <div className="min-w-0">
                      <p className="text-[11px] uppercase tracking-wide text-slate-400">{etiqueta}</p>
                      <p className={`font-semibold ${color}`}>
                        {valor}
                        {fecha && <span className="ml-1 text-xs font-normal italic text-slate-400">{fecha}</span>}
                      </p>
                    </div>
                  );
                  return (
                    <div key={i} className="rounded-lg border border-slate-200 p-3">
                      <div className="flex items-start justify-between gap-2">
                        <p className="min-w-0 break-words font-semibold text-slate-800">
                          {r.tipo === "evento_especial"
                            ? (r.nombre_evento || "Evento especial")
                            : (TIPOS_EVENTO.find(t => t.value === r.tipo)?.label || r.tipo)}
                        </p>
                        <span className="shrink-0 text-xs text-slate-500">{r.total} evento(s)</span>
                      </div>
                      <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                        <Dato etiqueta="Inicio promedio" valor={r.inicio_promedio || "—"} />
                        <Dato etiqueta="Inicio más temprano" valor={r.inicio_mas_temprano || "—"} fecha={fmtFecha(r.fecha_inicio_min)} />
                        <Dato etiqueta="Término más tarde" valor={r.termino_mas_tarde || "—"} fecha={fmtFecha(r.fecha_fin_max)} />
                        <Dato etiqueta="Duración promedio" valor={r.duracion_prom_min != null ? fmtMin(r.duracion_prom_min) : "Sin hora fin"} color={r.duracion_prom_min != null ? "text-purple-700" : "text-slate-400"} />
                        <Dato etiqueta="Mayor duración" valor={r.duracion_max_min != null ? fmtMin(r.duracion_max_min) : "—"} fecha={r.duracion_max_min != null ? fmtFecha(r.fecha_dur_max) : null} color="text-green-700" />
                        <Dato etiqueta="Menor duración" valor={r.duracion_min_min != null ? fmtMin(r.duracion_min_min) : "—"} fecha={r.duracion_min_min != null ? fmtFecha(r.fecha_dur_min) : null} color="text-red-600" />
                      </div>
                    </div>
                  );
                })}
              </div>
              {/* Escritorio: tabla */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-xs text-gray-500 border-b">
                      <th className="text-left pb-2 pr-4 font-semibold uppercase tracking-wide">Tipo</th>
                      <th className="text-center pb-2 px-2 font-semibold uppercase tracking-wide">Hora inicio<br/>promedio</th>
                      <th className="text-center pb-2 px-2 font-semibold uppercase tracking-wide">Inicio más<br/>temprano</th>
                      <th className="text-center pb-2 px-2 font-semibold uppercase tracking-wide">Término<br/>más tarde</th>
                      <th className="text-center pb-2 px-2 font-semibold uppercase tracking-wide">Duración<br/>promedio</th>
                      <th className="text-center pb-2 px-2 font-semibold uppercase tracking-wide">Mayor<br/>duración</th>
                      <th className="text-center pb-2 px-2 font-semibold uppercase tracking-wide">Menor<br/>duración</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {[...horNormal, ...(horEspecial.length > 0 ? [{ _separador: true }, ...horEspecial] : [])].map((r, i) => {
                      if (r._separador) return (
                        <tr key="sep">
                          <td colSpan={7} className="pt-4 pb-1 text-xs font-bold text-gray-400 uppercase tracking-wide">
                            Eventos Especiales
                          </td>
                        </tr>
                      );
                      const fmtFecha = (f) => f ? f.split("T")[0].split("-").reverse().slice(0, 2).join("/") : null;
                      return (
                        <tr key={i} className="hover:bg-gray-50">
                          <td className="py-3 pr-4 font-medium text-gray-800">
                            {r.tipo === "evento_especial"
                              ? (r.nombre_evento || "Evento especial")
                              : (TIPOS_EVENTO.find(t => t.value === r.tipo)?.label || r.tipo)}
                            <span className="block text-xs text-gray-400">{r.total} evento(s)</span>
                          </td>
                          {/* Hora inicio promedio */}
                          <td className="text-center py-3 px-2 font-semibold text-gray-700">
                            {r.inicio_promedio || "—"}
                          </td>
                          {/* Inicio más temprano */}
                          <td className="text-center py-3 px-2">
                            <span className="font-semibold text-gray-700">{r.inicio_mas_temprano || "—"}</span>
                            {fmtFecha(r.fecha_inicio_min) && (
                              <span className="block text-xs italic text-gray-400">{fmtFecha(r.fecha_inicio_min)}</span>
                            )}
                          </td>
                          {/* Término más tarde */}
                          <td className="text-center py-3 px-2">
                            <span className="font-semibold text-gray-700">{r.termino_mas_tarde || "—"}</span>
                            {fmtFecha(r.fecha_fin_max) && (
                              <span className="block text-xs italic text-gray-400">{fmtFecha(r.fecha_fin_max)}</span>
                            )}
                          </td>
                          {/* Duración promedio */}
                          <td className="text-center py-3 px-2">
                            {r.duracion_prom_min != null
                              ? <span className="font-semibold text-purple-700">{fmtMin(r.duracion_prom_min)}</span>
                              : <span className="text-gray-400 text-xs">Sin hora fin</span>}
                          </td>
                          {/* Mayor duración */}
                          <td className="text-center py-3 px-2">
                            {r.duracion_max_min != null ? (
                              <>
                                <span className="font-semibold text-green-700">{fmtMin(r.duracion_max_min)}</span>
                                {fmtFecha(r.fecha_dur_max) && (
                                  <span className="block text-xs italic text-gray-400">{fmtFecha(r.fecha_dur_max)}</span>
                                )}
                              </>
                            ) : <span className="text-gray-400 text-xs">—</span>}
                          </td>
                          {/* Menor duración */}
                          <td className="text-center py-3 px-2">
                            {r.duracion_min_min != null ? (
                              <>
                                <span className="font-semibold text-red-600">{fmtMin(r.duracion_min_min)}</span>
                                {fmtFecha(r.fecha_dur_min) && (
                                  <span className="block text-xs italic text-gray-400">{fmtFecha(r.fecha_dur_min)}</span>
                                )}
                              </>
                            ) : <span className="text-gray-400 text-xs">—</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              </>
            )}
          </div>

          {/* ── Anotaciones Especiales ────────────────────────────────── */}
          {(() => {
            const cumpleaniosMes   = data?.cumpleanos || [];
            const cumpleanosCulto  = (data?.anotaciones || []).filter(a => a.tipo === "cumpleanos");
            const bautizos         = (data?.anotaciones || []).filter(a => a.tipo === "bautizo");
            const declaraciones    = (data?.anotaciones || []).filter(a => a.tipo === "declaracion_fe");
            const presentaciones   = (data?.anotaciones || []).filter(a => a.tipo === "presentacion");
            const defunciones      = (data?.anotaciones || []).filter(a => a.tipo === "defuncion");
            const matrimoniosMes   = (data?.anotaciones || []).filter(a => a.tipo === "matrimonio");
            const nuevosMiembros   = data?.nuevosMiembros || [];

            const hayAlgo = cumpleaniosMes.length > 0 || cumpleanosCulto.length > 0
              || bautizos.length > 0 || declaraciones.length > 0
              || presentaciones.length > 0 || defunciones.length > 0
              || matrimoniosMes.length > 0 || nuevosMiembros.length > 0;

            if (!hayAlgo) return null;

            const fmtDiaMes = (fecha) => {
              if (!fecha) return "";
              const soloFecha = String(fecha).split("T")[0];
              const d = new Date(soloFecha + "T12:00:00");
              if (isNaN(d)) return "";
              return d.toLocaleDateString("es-CL", { day: "numeric", month: "long" });
            };

            return (
              <div className={`${CARD} space-y-6`}>
                <h3 className={H3_SEC}>
                  Anotaciones Especiales — {mesNombre} {anio}
                </h3>

                {/* Cumpleaños del mes (por fecha_nacimiento) */}
                {cumpleaniosMes.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-yellow-700 uppercase tracking-wide mb-3">
                      🎂 Cumpleaños del mes
                    </p>
                    <div className="flex flex-wrap gap-3">
                      {cumpleaniosMes.map(m => (
                        <div key={m.id} className="flex max-w-full items-center gap-2 bg-yellow-50 border border-yellow-100 rounded-xl px-3 py-2">
                          {m.foto_url
                            ? <img src={m.foto_url} alt="" className="w-9 h-9 shrink-0 rounded-full object-cover" />
                            : <div className="w-9 h-9 shrink-0 rounded-full bg-yellow-200 flex items-center justify-center text-sm font-bold text-yellow-700">{m.nombre[0]}</div>
                          }
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-gray-800 break-words">{m.nombre} {m.apellido}</p>
                            <p className="text-xs text-yellow-600">{fmtDiaMes(m.fecha_nacimiento_este_anio || m.fecha_nacimiento)}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Cumpleaños celebrados en cultos */}
                {cumpleanosCulto.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-orange-700 uppercase tracking-wide mb-3">
                      🎉 Cumpleaños celebrados en culto
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {cumpleanosCulto.map((a, i) => (
                        <span key={i} className="flex items-center gap-1.5 bg-orange-50 border border-orange-100 text-sm text-gray-800 px-3 py-1.5 rounded-2xl max-w-full break-words">
                          {a.foto_url && <img src={a.foto_url} alt="" className="w-5 h-5 rounded-full object-cover" />}
                          {a.miembro_nombre
                            ? `${a.miembro_nombre} ${a.miembro_apellido || ""}`.trim()
                            : a.nombre_libre}
                          <span className="text-xs text-orange-400 italic ml-1">{fmtDiaMes(a.fecha_ocurrencia || a.fecha)}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Presentaciones */}
                {presentaciones.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-sky-700 uppercase tracking-wide mb-3">
                      👶 Presentaciones
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {presentaciones.map((a, i) => (
                        <span key={i} className="flex items-center gap-1.5 bg-sky-50 border border-sky-100 text-sm text-gray-800 px-3 py-1.5 rounded-2xl max-w-full break-words">
                          {a.foto_url && <img src={a.foto_url} alt="" className="w-5 h-5 rounded-full object-cover" />}
                          {a.miembro_nombre
                            ? `${a.miembro_nombre} ${a.miembro_apellido || ""}`.trim()
                            : a.nombre_libre}
                          <span className="text-xs text-sky-400 italic ml-1">{fmtDiaMes(a.fecha)}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Declaraciones de Fe */}
                {declaraciones.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-emerald-700 uppercase tracking-wide mb-3">
                      ✝️ Declaraciones de Fe
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {declaraciones.map((a, i) => (
                        <span key={i} className="flex items-center gap-1.5 bg-emerald-50 border border-emerald-100 text-sm text-gray-800 px-3 py-1.5 rounded-2xl max-w-full break-words">
                          {a.foto_url && <img src={a.foto_url} alt="" className="w-5 h-5 rounded-full object-cover" />}
                          {a.miembro_nombre
                            ? `${a.miembro_nombre} ${a.miembro_apellido || ""}`.trim()
                            : a.nombre_libre}
                          <span className="text-xs text-emerald-400 italic ml-1">{fmtDiaMes(a.fecha)}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Bautizos */}
                {bautizos.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-blue-700 uppercase tracking-wide mb-3">
                      💧 Bautizos
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {bautizos.map((a, i) => (
                        <span key={i} className="flex items-center gap-1.5 bg-blue-50 border border-blue-100 text-sm text-gray-800 px-3 py-1.5 rounded-2xl max-w-full break-words">
                          {a.foto_url && <img src={a.foto_url} alt="" className="w-5 h-5 rounded-full object-cover" />}
                          {a.miembro_nombre
                            ? `${a.miembro_nombre} ${a.miembro_apellido || ""}`.trim()
                            : a.nombre_libre}
                          <span className="text-xs text-blue-400 italic ml-1">{fmtDiaMes(a.fecha)}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Matrimonios */}
                {matrimoniosMes.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-rose-700 uppercase tracking-wide mb-3">
                      💍 Matrimonios
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {/* Agrupar parejas por evento (fecha + orden de aparición) */}
                      {(() => {
                        const parejas = [];
                        const vistos = new Set();
                        matrimoniosMes.forEach(a => {
                          const key = a.evento_id || a.fecha;
                          if (!vistos.has(key)) {
                            vistos.add(key);
                            parejas.push(matrimoniosMes.filter(x => (x.evento_id || x.fecha) === key));
                          }
                        });
                        return parejas.map((par, i) => (
                          <span key={i} className="flex items-center gap-1.5 bg-rose-50 border border-rose-100 text-sm text-gray-800 px-3 py-1.5 rounded-2xl max-w-full break-words">
                            {par.map((p, j) => (
                              <span key={j} className="flex items-center gap-1">
                                {j > 0 && <span className="text-rose-300 mx-1">&amp;</span>}
                                {p.foto_url && <img src={p.foto_url} alt="" className="w-5 h-5 rounded-full object-cover" />}
                                {p.miembro_nombre
                                  ? `${p.miembro_nombre} ${p.miembro_apellido || ""}`.trim()
                                  : p.nombre_libre}
                              </span>
                            ))}
                            <span className="text-xs text-rose-400 italic ml-1">{fmtDiaMes(par[0].fecha)}</span>
                          </span>
                        ));
                      })()}
                    </div>
                  </div>
                )}

                {/* Defunciones */}
                {defunciones.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-3">
                      🕊️ Defunciones
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {defunciones.map((a, i) => (
                        <span key={i} className="flex items-center gap-1.5 bg-gray-100 border border-gray-200 text-sm text-gray-700 px-3 py-1.5 rounded-2xl max-w-full break-words">
                          {a.foto_url && <img src={a.foto_url} alt="" className="w-5 h-5 rounded-full object-cover" />}
                          {a.miembro_nombre
                            ? `${a.miembro_nombre} ${a.miembro_apellido || ""}`.trim()
                            : a.nombre_libre}
                          <span className="text-xs text-gray-400 italic ml-1">{fmtDiaMes(a.fecha_ocurrencia || a.fecha)}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Nuevos miembros */}
                {nuevosMiembros.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-violet-700 uppercase tracking-wide mb-3">
                      🌱 Nuevos miembros
                    </p>
                    <div className="flex flex-wrap gap-3">
                      {nuevosMiembros.map(m => (
                        <div key={m.id} className="flex max-w-full items-center gap-2 bg-violet-50 border border-violet-100 rounded-xl px-3 py-2">
                          {m.foto_url
                            ? <img src={m.foto_url} alt="" className="w-9 h-9 shrink-0 rounded-full object-cover" />
                            : <div className="w-9 h-9 shrink-0 rounded-full bg-violet-200 flex items-center justify-center text-sm font-bold text-violet-700">{m.nombre[0]}</div>
                          }
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-gray-800 break-words">{m.nombre} {m.apellido}</p>
                            <p className="text-xs text-violet-500">Ingresó el {fmtDiaMes(m.created_at?.split("T")[0])}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </>
      )}
    </div>
  );
}

// ─── Página principal ─────────────────────────────────────────────────────────
export default function AdminSecretaria() {
  const { roles, getToken } = useAuth();
  const navigate = useNavigate();
  const [accion, setAccion] = useState("");

  const ahora = new Date();
  const mesActual = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, "0")}`;
  const [mesPDF, setMesPDF] = useState(mesActual);
  const [cargandoPDF, setCargandoPDF] = useState(false);

  // Control de acceso por rol
  useEffect(() => {
    if (roles.length > 0 && !roles.some(r => ROLES_SECRETARIA.includes(r))) {
      navigate("/admin");
    }
  }, [roles, navigate]);

  const ACCIONES = [
    { value: "",            label: "Resumen" },
    { value: "ver_eventos", label: "Ver todos los eventos" },
    { value: "ingresar",    label: "Ingresar nuevo evento" },
    { value: "modificar",   label: "Modificar evento" },
    { value: "asistencia",  label: "Asistencia" },
  ];

  return (
    <>
      <div className="mx-auto w-full max-w-6xl px-3 py-4 sm:px-6 sm:py-6 space-y-4 sm:space-y-6">
        {/* Barra de controles */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Selector de acción (pestañas) */}
          <div className="-mx-3 px-3 sm:mx-0 sm:px-0 overflow-x-auto">
            <div role="tablist" aria-label="Acciones de secretaría" className="inline-flex gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
              {ACCIONES.map(a => {
                const activo = accion === a.value;
                return (
                  <button
                    key={a.value || "resumen"}
                    role="tab"
                    aria-selected={activo}
                    onClick={() => setAccion(a.value)}
                    className={`whitespace-nowrap rounded-lg px-3.5 py-2 min-h-[40px] text-sm font-semibold transition ${
                      activo ? "bg-indigo-600 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    {a.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bitácora PDF */}
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:self-start lg:self-auto lg:shrink-0">
            <div className="min-w-0 sm:w-44">
              <label className="block text-xs font-medium text-slate-600 mb-1">Bitácora PDF — mes</label>
              <input
                type="month"
                value={mesPDF}
                onChange={e => setMesPDF(e.target.value)}
                className={INPUT}
              />
            </div>
            <button
              onClick={() => generarBitacoraPDF(mesPDF, getToken, setCargandoPDF)}
              disabled={cargandoPDF}
              className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-slate-800 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-900 disabled:opacity-60"
            >
              {cargandoPDF
                ? <><span className="animate-spin inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full" /> Generando...</>
                : <>📄 <span className="hidden min-[380px]:inline">Descargar</span> PDF</>
              }
            </button>
          </div>
        </div>

        {accion === "ver_eventos" && <VerEventos getToken={getToken} />}
        {accion === "ingresar"    && <IngresoEvento getToken={getToken} />}
        {accion === "modificar"   && <ModificarEvento getToken={getToken} />}
        {accion === "asistencia"  && <RegistroAsistencia getToken={getToken} />}

        {!accion && <DashboardSecretaria getToken={getToken} />}
      </div>
    </>
  );
}
