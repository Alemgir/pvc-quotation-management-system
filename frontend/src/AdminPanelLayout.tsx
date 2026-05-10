import { useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { useAuth } from "./auth/useAuth";
import {
  HiMenu,
  HiX,
  HiHome,
  HiCollection,
  HiCube,
  HiUserGroup,
  HiTemplate,
  HiViewBoards,
  HiScale,
  HiAdjustments,
  HiSparkles,
  HiColorSwatch,
  HiLogout,
  HiExternalLink,
} from "react-icons/hi";

export interface Props {
  onLogout: () => void;
}

type NavItemDef = {
  to: string;
  label: string;
  icon: React.ReactNode;
};

const NAV_ITEMS: NavItemDef[] = [
  { to: "/admin/marka", label: "Markalar", icon: <HiCollection className="text-base" /> },
  { to: "/admin/model", label: "Modeller", icon: <HiCube className="text-base" /> },
  { to: "/admin/satici", label: "Satıcılar", icon: <HiUserGroup className="text-base" /> },
  { to: "/admin/basvurular", label: "Başvurular", icon: <HiTemplate className="text-base" /> },
  { to: "/admin/siparisler", label: "siparisler", icon: <HiCollection className="text-base" /> },
   { to: "/admin/camtipi", label: "Cam Tipi", icon: <HiTemplate className="text-base" /> },
  { to: "/admin/denizlik", label: "Denizlik", icon: <HiViewBoards className="text-base" /> },
  { to: "/admin/profilgenisligi", label: "Profil Genişliği", icon: <HiScale className="text-base" /> },
  { to: "/admin/acilimtipi", label: "Açılım Tipi", icon: <HiAdjustments className="text-base" /> },
  { to: "/admin/pervaz", label: "Pervaz", icon: <HiSparkles className="text-base" /> },
  { to: "/admin/renk", label: "Renk", icon: <HiColorSwatch className="text-base" /> },
];

export default function AdminPanelLayout({ onLogout }: Props) {
  const { user, role } = useAuth();
  const [open, setOpen] = useState(false);

  const activeClass =
    "relative flex items-center gap-2 px-3 py-1.5 rounded-md bg-blue-50 text-blue-700 font-medium ring-1 ring-blue-100";
  const baseClass =
    "relative flex items-center gap-2 px-3 py-1.5 rounded-md text-gray-700 hover:text-blue-700 hover:bg-blue-50/70 transition";

  function SideNav() {
    return (
      <div className="flex h-full flex-col text-sm">
        {/* Logo & Başlık (kompakt) */}
        <div className="flex items-center gap-2 mb-3">
          <div className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-indigo-500 text-white shadow">
            <HiHome />
          </div>
          <h2 className="font-semibold text-base">Admin Panel</h2>
        </div>

        {/* Navigasyon (daha sıkı boşluklar) */}
        <nav className="flex-1 space-y-1 overflow-y-auto pr-1">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => (isActive ? activeClass : baseClass)}
              onClick={() => setOpen(false)}
            >
              <span className="absolute left-0 top-1/2 -translate-y-1/2 h-4 w-1 rounded bg-transparent group-[:where(.active)]:bg-blue-600" />
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        {/* Kullanıcı & Aksiyonlar (kompakt) */}
        <div className="mt-3 space-y-1.5 border-t pt-3">
          <div className="text-gray-500">
            <span className="text-[11px] uppercase">Giriş</span>{" "}
            <span className="font-medium text-gray-700 break-all">{user?.email ?? "-"}</span>
          </div>
          <div className="text-gray-500">
            <span className="text-[11px] uppercase">Rol</span>{" "}
            <span
              className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                role === "admin"
                  ? "bg-purple-100 text-purple-700"
                  : role === "satici"
                  ? "bg-emerald-100 text-emerald-700"
                  : "bg-gray-100 text-gray-600"
              }`}
            >
              {role}
            </span>
          </div>
          <div className="flex items-center gap-2 pt-1.5">
            <Link
              to="/"
              className="inline-flex items-center gap-1 text-gray-600 hover:text-gray-800"
              onClick={() => setOpen(false)}
            >
              <HiExternalLink /> <span className="text-sm">Siteye Dön</span>
            </Link>
            <button
              onClick={onLogout}
              className="ml-auto inline-flex items-center gap-1 rounded-md bg-gray-900 px-3 py-1.5 text-sm text-white hover:bg-gray-800"
            >
              <HiLogout /> Çıkış
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-gray-50 to-white">
      {/* Üst Bar */}
      <header className="sticky top-0 z-30 border-b bg-white/80 backdrop-blur supports-[backdrop-filter]:bg-white/60">
        <div className="flex items-center justify-between px-3 py-2 md:px-4">
          <div className="flex items-center gap-3">
            <button
              className="md:hidden inline-flex h-9 w-9 items-center justify-center rounded-md border bg-white hover:bg-gray-50"
              onClick={() => setOpen((s) => !s)}
              aria-label={open ? "Menüyü kapat" : "Menüyü aç"}
            >
              {open ? <HiX /> : <HiMenu />}
            </button>
            <div className="hidden md:flex items-center gap-2 text-gray-700">
              <span className="font-semibold">Yönetim</span>
              <span className="text-gray-400">/</span>
              <span className="text-gray-500 text-sm">Kontrol Paneli</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/"
              className="hidden md:inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
              title="Siteye Dön"
            >
              <HiExternalLink /> Siteye Dön
            </Link>
          </div>
        </div>
      </header>

      {/* Tam genişlik grid, daraltılmış sidebar */}
      <div className="grid grid-cols-1 md:grid-cols-[200px_minmax(0,1fr)]">
        {/* Sidebar (desktop) */}
        <aside className="hidden md:block sticky top-[49px] h-[calc(100vh-49px)] border-r bg-white px-3 py-4">
          <SideNav />
        </aside>

        {/* Sidebar Drawer (mobil) */}
        {open && (
          <div className="md:hidden border-b bg-white px-3 py-3">
            <SideNav />
          </div>
        )}

        {/* İçerik */}
        <main className="px-3 py-4 md:px-5 md:py-6">
          {/* Breadcrumb/başlık bloğu (kompakt) */}
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <Link to="/" className="hover:text-gray-700">Ana Sayfa</Link>
              <span>/</span>
              <span className="text-gray-700 font-medium">Admin</span>
            </div>
          </div>

          {/* İçerik kartı */}
          <div className="rounded-xl border bg-white p-4 md:p-5 shadow-sm">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
