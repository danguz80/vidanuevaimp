import React from "react";
import { BrowserRouter as Router, Routes, Route, useLocation } from "react-router-dom";
import { GoogleOAuthProvider } from "@react-oauth/google";
import { AuthProvider } from "./context/AuthContext";
import { MemberAuthProvider } from "./context/MemberAuthContext";
import Header from "./components/Header";
import Footer from "./components/Footer";
import ProtectedRoute from "./components/ProtectedRoute";
import AdminLayout from "./components/AdminLayout";

import Home from "./pages/Home";
import Login from "./pages/Login";
import AdminHero from "./pages/AdminHero"; // ✅ nueva importación
import QuienesSomos from "./pages/QuienesSomos";
import Eventos from "./pages/Eventos";
import Horarios from "./pages/Horarios";
import Sermones from "./pages/Sermones";
import Ministerios from "./pages/Ministerios";
import Contacto from "./pages/Contacto";
import Donacion from "./pages/Donacion";
import NotFound from "./pages/NotFound";

import AdminPanel from "./pages/AdminPanel";
import AdminMensajes from "./pages/AdminMensajes";
import AdminVideos from "./pages/AdminVideos";
import AdminFondos from "./pages/AdminFondos";
import AdminMiembros from "./pages/AdminMiembros";
import AdminCalendario from "./pages/AdminCalendario";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import PerfilMiembro from "./pages/PerfilMiembro";

import SoundCloudPage from "./pages/SoundCloudPage";

import GaleriaFotos from "./pages/GaleriaFotos";
import ProgresoFondos from "./pages/ProgresoFondos";
import LoginMiembro from "./pages/LoginMiembro";
import MiPortal from "./pages/MiPortal";
import DirectorioMiembros from "./pages/DirectorioMiembros";
import PerfilPublicoMiembro from "./pages/PerfilPublicoMiembro";
import BibliotecaMusica from "./pages/BibliotecaMusica";
import AdminMusica from "./pages/AdminMusica";
import AdminChordPro from "./pages/AdminChordPro";
import AdminPlanificacion from "./pages/AdminPlanificacion";
import AdminSecretaria from "./pages/AdminSecretaria";
import AdminTesoreria from "./pages/AdminTesoreria";
import CancionesCifrado from "./pages/CancionesCifrado";
import AdminGaleria from "./pages/AdminGaleria";
import Calendario from "./pages/Calendario";
import BirthdayCelebration from "./components/BirthdayCelebration";

// El panel de administración tiene su propia barra y menú: sin encabezado ni pie del sitio
function ChromeSitio({ children }) {
  const { pathname } = useLocation();
  const esAdmin = pathname === "/admin" || pathname.startsWith("/admin/");
  return esAdmin ? null : children;
}

export default function App() {
  return (
    <GoogleOAuthProvider clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID}>
    <Router>
      <AuthProvider>
        <MemberAuthProvider>
        <BirthdayCelebration />
        <div className="min-h-screen flex flex-col">
          <ChromeSitio><Header /></ChromeSitio>
          <main className="flex-grow">
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/login" element={<Login />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/quienes-somos" element={<QuienesSomos />} />
              <Route path="/eventos" element={<Eventos />} />
              <Route path="/horarios" element={<Horarios />} />
              <Route path="/sermones" element={<Sermones />} />
              <Route path="/ministerios" element={<Ministerios />} />
              <Route path="/contacto" element={<Contacto />} />
              <Route path="/donacion" element={<Donacion />} />
              <Route path="/fondos" element={<ProgresoFondos />} />
              <Route path="/soundcloud" element={<SoundCloudPage />} />
              <Route path="/galeria" element={<GaleriaFotos />} />
              <Route path="/calendario" element={<Calendario />} />
              
              {/* Rutas protegidas: panel de administración con su propio diseño */}
              <Route element={<ProtectedRoute><AdminLayout /></ProtectedRoute>}>
                <Route path="/admin" element={<AdminPanel />} />
                <Route path="/admin/hero" element={<AdminHero />} />
                <Route path="/admin/mensajes" element={<AdminMensajes />} />
                <Route path="/admin/videos" element={<AdminVideos />} />
                <Route path="/admin/fondos" element={<AdminFondos />} />
                <Route path="/admin/miembros" element={<AdminMiembros />} />
                <Route path="/admin/miembros/:id" element={<PerfilMiembro />} />
                <Route path="/admin/calendario" element={<AdminCalendario />} />
                <Route path="/admin/musica" element={<AdminMusica />} />
                <Route path="/admin/canciones" element={<AdminChordPro />} />
                <Route path="/admin/planificacion" element={<AdminPlanificacion />} />
                <Route path="/admin/secretaria" element={<AdminSecretaria />} />
                <Route path="/admin/tesoreria" element={<AdminTesoreria />} />
                <Route path="/admin/galeria" element={<AdminGaleria />} />
              </Route>

              {/* Portal de miembros */}
              <Route path="/portal/login" element={<LoginMiembro />} />
              <Route path="/portal" element={<MiPortal />} />
              <Route path="/portal/directorio" element={<DirectorioMiembros />} />
              <Route path="/portal/miembros/:id" element={<PerfilPublicoMiembro />} />
              <Route path="/portal/musica" element={<BibliotecaMusica />} />
              <Route path="/portal/canciones" element={<CancionesCifrado />} />
              
              <Route path="*" element={<NotFound />} />
            </Routes>
          </main>
          <ChromeSitio><Footer /></ChromeSitio>
        </div>
        </MemberAuthProvider>
      </AuthProvider>
    </Router>
    </GoogleOAuthProvider>
  );
}
