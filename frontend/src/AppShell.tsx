import { Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./auth/useAuth";
import ProtectedRoute from "./auth/ProtectedRoute";

// Admin Pages
import AdminPanelLayout from "./AdminPanelLayout";
import MarkaYonetimi from "./pages/MarkaYonetimi";
import ModelYonetimi from "./pages/ModelYonetimi";
import SaticiYonetimi from "./pages/SaticiYonetimi";
import BasvuruYonetimi from "./pages/BasvuruYonetimi";
import CamTipiYonetimi from "./pages/CamTipiYonetimi";
import DenizlikYonetimi from "./pages/DenizlikYonetimi";
import ProfilGenisligiYonetimi from "./pages/ProfilGenisligiYonetimi";
import AcilimTipiYonetimi from "./pages/AcilimTipiYonetimi";
import PervazYonetimi from "./pages/PervazYonetimi";
import RenkYonetimi from "./pages/RenkYonetimi";
import SiparisYonetimi from "./pages/SiparisYonetimi";

// Seller Panel Pages (Lazy)
import { lazy } from "react";
const SellerPanelLayout = lazy(() => import("./pages/SellerPanelLayout"));
const SellerDashboard = lazy(() => import("./pages/SellerDashboard"));
const SellerProfile = lazy(() => import("./pages/SellerProfile"));

// Public Pages
import Home from "./pages/Home";
import Favoriler from "./pages/Favoriler";
import ProductDetail from "./pages/ProductDetail";
import OrderConfirm from "./pages/OrderConfirm";
import Sepet from "./pages/Sepet";
import BayiBasvuru from "./pages/BayiBasvuru";
import Login from "./pages/Login";
import Header from "./pages/Header";

// Loading fallback
const LoadingFallback = () => (
  <div className="flex justify-center items-center min-h-screen">Yükleniyor...</div>
);

function AdminShell() {
  const { logout } = useAuth();
  return (
    <AdminPanelLayout
      onLogout={() => {
        logout();
        window.location.replace("/admin/login");
      }}
    />
  );
}

export function AppShell() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <Header />
      <Routes>
        {/* --- KULLANICI --- */}
        <Route path="/" element={<Home />} />
        <Route path="/favoriler" element={<Favoriler />} />
        <Route path="/product/:id" element={<ProductDetail />} />
        <Route path="/orderconfirm" element={<OrderConfirm />} />
        <Route path="/sepet" element={<Sepet />} />
        <Route path="/bayi-basvuru" element={<BayiBasvuru />} />

        {/* --- LOGIN (tek ekran) --- */}
        <Route path="/admin/login" element={<Login />} />
        <Route path="/login" element={<Login />} />

        {/* --- ADMIN PANEL (sadece admin) --- */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute roles={["admin"]} redirect="/login">
              <Suspense fallback={<LoadingFallback />}>
                <AdminShell />
              </Suspense>
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="marka" replace />} />
          <Route path="marka" element={<MarkaYonetimi />} />
          <Route path="model" element={<ModelYonetimi />} />
          <Route path="satici" element={<SaticiYonetimi />} />
          <Route path="basvurular" element={<BasvuruYonetimi />} />
          <Route path="camtipi" element={<CamTipiYonetimi />} />
          <Route path="denizlik" element={<DenizlikYonetimi />} />
          <Route path="profilgenisligi" element={<ProfilGenisligiYonetimi />} />
          <Route path="acilimtipi" element={<AcilimTipiYonetimi />} />
          <Route path="pervaz" element={<PervazYonetimi />} />
          <Route path="renk" element={<RenkYonetimi />} />
          <Route path="siparisler" element={<SiparisYonetimi />} />
        </Route>

        {/* --- SATICI PANEL (satici veya admin) --- */}
        <Route
          path="/panel"
          element={
            <ProtectedRoute roles={["satici", "admin"]} redirect="/login">
              <Suspense fallback={<LoadingFallback />}>
                <SellerPanelLayout />
              </Suspense>
            </ProtectedRoute>
          }
        >
          <Route index element={<SellerDashboard />} />
          <Route path="profil" element={<SellerProfile />} />
          <Route path="marka" element={<MarkaYonetimi />} />
          <Route path="model" element={<ModelYonetimi />} />
          <Route path="camtipi" element={<CamTipiYonetimi />} />
          <Route path="acilimtipi" element={<AcilimTipiYonetimi />} />
          <Route path="pervaz" element={<PervazYonetimi />} />
          <Route path="denizlik" element={<DenizlikYonetimi />} />
          <Route path="profilgenisligi" element={<ProfilGenisligiYonetimi />} />
          <Route path="renk" element={<RenkYonetimi />} />
          <Route path="siparisler" element={<SiparisYonetimi />} />
        </Route>

        {/* --- DEFAULT --- */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
