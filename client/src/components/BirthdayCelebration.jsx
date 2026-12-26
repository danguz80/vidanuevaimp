import React, { useEffect, useState, useCallback } from "react";
import { useAuth } from "../context/AuthContext";
import { useMemberAuth } from "../context/MemberAuthContext";
import CumpleaniosModal from "./CumpleaniosModal";
import { enviarSaludoCumple } from "./saludosCumple";

const API = import.meta.env.VITE_BACKEND_URL || "https://iglesia-backend.onrender.com";

// Clave local para marcar un cumpleaños como "ya visto" en este año
const seenKey = (id) => {
  const year = new Date().getUTCFullYear();
  return `cumple_visto_${id}_${year}`;
};

export default function BirthdayCelebration() {
  const { user, getToken } = useAuth();
  const { miembro, getToken: getMiembroToken } = useMemberAuth();

  const [cola, setCola] = useState([]); // festejados pendientes de mostrar
  const [actual, setActual] = useState(null); // el que se muestra ahora

  // Función que devuelve el token disponible (admin tiene prioridad)
  const tokenActivo = useCallback(() => {
    if (user) return getToken();
    if (miembro) return getMiembroToken();
    return null;
  }, [user, miembro, getToken, getMiembroToken]);

  useEffect(() => {
    const token = tokenActivo();
    if (!token) return;

    fetch(`${API}/api/cumpleanos/activos`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(r => r.ok ? r.json() : [])
      .then(data => {
        if (!Array.isArray(data)) return;
        // Filtrar los que este navegador ya vio
        const pendientes = data.filter(m => !localStorage.getItem(seenKey(m.id)));
        if (pendientes.length > 0) {
          setCola(pendientes.slice(1));
          setActual(pendientes[0]);
        }
      })
      .catch(() => {});
  }, [user, miembro]); // eslint-disable-line react-hooks/exhaustive-deps

  const cerrar = () => {
    if (actual) localStorage.setItem(seenKey(actual.id), "1");
    if (cola.length > 0) {
      setActual(cola[0]);
      setCola(prev => prev.slice(1));
    } else {
      setActual(null);
    }
  };

  if (!actual) return null;

  return (
    <CumpleaniosModal
      key={actual.id}
      miembro={actual}
      diasDesde={0}
      onClose={cerrar}
      onEnviarSaludo={(texto, deNombre) => enviarSaludoCumple({ paraId: actual.id, mensaje: texto, deNombre })}
    />
  );
}
