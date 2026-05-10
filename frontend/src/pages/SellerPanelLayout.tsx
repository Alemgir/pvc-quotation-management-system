import { useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import {
  HiMenu,
  HiX,
  HiHome,
  HiCollection,
  HiCube,
  HiTemplate,
  HiAdjustments,
  HiSparkles,
  HiViewBoards,
  HiScale,
  HiColorSwatch,
  HiExternalLink,
  HiUserCircle,          // ✅ eklendi
} from "react-icons/hi";

type NavItemDef = {
  to: string;
  label: string;
  icon: React.ReactNode;
};

const NAV_ITEMS: NavItemDef[] = [
  { to: "/panel", label: "Özet", icon: <HiHome className="text-base" /> },
  { to: "/panel/profil", label: "Profilim", icon: <HiUserCircle className="text-base" /> }, 
  { to: "/panel/marka", label: "Markalarım", icon: <HiCollection className="text-base" /> },
  { to: "/panel/model", label: "Modellerim", icon: <HiCube className="text-base" /> },
  { to: "/panel/siparisler", label: "Siparişlerim", icon: <HiCollection className="text-base" /> },
  { to: "/panel/camtipi", label: "Cam Tipleri", icon: <HiTemplate className="text-base" /> },
  { to: "/panel/acilimtipi", label: "Açılım Tipleri", icon: <HiAdjustments className="text-base" /> },
  { to: "/panel/pervaz", label: "Pervaz", icon: <HiSparkles className="text-base" /> },
  { to: "/panel/denizlik", label: "Denizlik", icon: <HiViewBoards className="text-base" /> },
  { to: "/panel/profilgenisligi", label: "Profil Genişliği", icon: <HiScale className="text-base" /> },
  { to: "/panel/renk", label: "Renk", icon: <HiColorSwatch className="text-base" /> },
];

export default function SellerPanelLayout() {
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
          <h2 className="font-semibold text-base">Satıcı Paneli</h2>
        </div>

        {/* Navigasyon */}
        <nav className="flex-1 space-y-1 overflow-y-auto pr-1">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => (isActive ? activeClass : baseClass)}
              onClick={() => setOpen(false)}
            >
              <span className="absolute left-0 top-1/2 -translate-y-1/2 h-4 w-1 rounded bg-transparent" />
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        {/* Footer aksiyonları */}
        <div className="mt-3 border-t pt-3">
          <Link
            to="/"
            className="inline-flex items-center gap-1 text-gray-600 hover:text-gray-800"
            onClick={() => setOpen(false)}
          >
            <HiExternalLink /> <span className="text-sm">Siteye Dön</span>
          </Link>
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
              <span className="font-semibold">Satıcı</span>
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
          <div className="mb-3 flex items-center gap-2 text-sm text-gray-500">
            <Link to="/" className="hover:text-gray-700">Ana Sayfa</Link>
            <span>/</span>
            <span className="text-gray-700 font-medium">Satıcı Paneli</span>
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
