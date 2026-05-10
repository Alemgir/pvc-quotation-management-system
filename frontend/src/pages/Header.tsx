import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  HiOutlineHeart,
  HiMenu,
  HiX,
  HiUser,
  HiShoppingCart,
  HiLogout,
  HiExternalLink,
} from "react-icons/hi";
import Logo from "../assets/logo.png";
import { useAuth } from "../auth/useAuth";

function safeParse<T = unknown>(val: string | null): T | null {
  try {
    return val ? (JSON.parse(val) as T) : null;
  } catch {
    return null;
  }
}

// Favori sayısını hesapla (localStorage "favoriler" dizisi)
function calcFavCount(): number {
  const list = safeParse<number[]>(localStorage.getItem("favoriler")) || [];
  return Array.isArray(list) ? list.length : 0;
}

// Sepet sayısını oku (önce sepetCount, yoksa sepet array'inden hesapla)
function readCartCount(): number {
  // Önce sepetCount'a bak
  const raw = localStorage.getItem("sepetCount");
  if (raw) {
    const n = Number(raw);
    if (Number.isFinite(n) && n >= 0) return n;
  }
  // Fallback: sepet array'inden hesapla
  try {
    const sepet = JSON.parse(localStorage.getItem("sepet") || "[]");
    return Array.isArray(sepet) ? sepet.length : 0;
  } catch {
    return 0;
  }
}

export default function Header() {
  const navigate = useNavigate();
  const { isAuthenticated, role, user, logout } = useAuth();

  const [favoriSayisi, setFavoriSayisi] = useState(0);
  const [cartCount, setCartCount] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    // İlk yükleme
    setFavoriSayisi(calcFavCount());
    setCartCount(readCartCount());

    // Sekmeler arası senkron (storage)
    const onStorage = (e: StorageEvent) => {
      if (e.key === "favoriler") setFavoriSayisi(calcFavCount());
      if (e.key === "sepetCount") setCartCount(readCartCount());
    };

    // Aynı sekmede canlı güncelleme (özel event’ler)
    const onFavChange = () => setFavoriSayisi(calcFavCount());
    const onCartChange = () => setCartCount(readCartCount());

    window.addEventListener("storage", onStorage);
    window.addEventListener("favoriler:change", onFavChange as EventListener);
    window.addEventListener("sepet:change", onCartChange as EventListener);

    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("favoriler:change", onFavChange as EventListener);
      window.removeEventListener("sepet:change", onCartChange as EventListener);
    };
  }, []);

  const goLogin = () => navigate("/login");
  const goAdmin = () => navigate("/admin");
  const goPanel = () => navigate("/panel");

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <header className="sticky top-0 z-50 border-b bg-white/80 backdrop-blur supports-[backdrop-filter]:bg-white/60">
      {/* Üst bar — geniş */}
      <div className="flex h-23 items-center justify-between px-3 md:px-4">
        {/* Sol: Logo + marka */}
        <div
          className="flex items-center gap-3 cursor-pointer select-none"
          onClick={() => navigate("/")}
        >
          <img src={Logo} alt="PVC Logo" className="h-19 w-auto" />
          <span className="text-xl md:text-2xl font-bold text-gray-800 tracking-tight">
            Online System
          </span>
        </div>

        {/* Sağ: aksiyonlar (desktop) */}
        <div className="hidden md:flex items-center gap-2">
          {/* Sepet */}
          <button
            className="relative inline-flex items-center justify-center h-10 w-10 rounded-md border bg-white hover:bg-gray-50"
            onClick={() => navigate("/sepet")}
            title="Sepet"
            aria-label="Sepet"
          >
            <HiShoppingCart className="h-5 w-5 text-gray-700" />
            {cartCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-500 px-1 text-[11px] font-bold leading-none text-white">
                {cartCount}
              </span>
            )}
          </button>

          {/* Favoriler */}
          <button
            className="relative inline-flex items-center justify-center h-10 w-10 rounded-md border bg-white hover:bg-gray-50"
            onClick={() => navigate("/favoriler")}
            title="Favoriler"
            aria-label="Favoriler"
          >
            <HiOutlineHeart className="h-5 w-5 text-gray-700" />
            {favoriSayisi > 0 && (
              <span className="absolute -top-1.5 -right-1.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-500 px-1 text-[11px] font-bold leading-none text-white">
                {favoriSayisi}
              </span>
            )}
          </button>

          {/* Auth */}
          {!isAuthenticated ? (
            <button
              className="inline-flex items-center gap-2 rounded-md bg-gray-900 px-3 py-2 text-sm text-white hover:bg-gray-800"
              onClick={goLogin}
              title="Giriş"
            >
              <HiUser className="h-5 w-5" />
              Giriş
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="hidden lg:inline text-sm text-gray-600 max-w-[220px] truncate">
                {user?.email ?? ""}
              </span>

              {role === "admin" ? (
                <button
                  className="inline-flex items-center gap-2 rounded-md bg-purple-600 px-3 py-2 text-sm text-white hover:bg-purple-700"
                  onClick={goAdmin}
                >
                  <HiExternalLink className="h-5 w-5" />
                  Admin Panel
                </button>
              ) : (
                <button
                  className="inline-flex items-center gap-2 rounded-md bg-emerald-600 px-3 py-2 text-sm text-white hover:bg-emerald-700"
                  onClick={goPanel}
                >
                  <HiExternalLink className="h-5 w-5" />
                  Satıcı Paneli
                </button>
              )}

              <button
                className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
                onClick={handleLogout}
              >
                <HiLogout className="h-5 w-5" />
                Çıkış
              </button>
            </div>
          )}
        </div>

        {/* Mobil menü butonu */}
        <button
          className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-md border bg-white hover:bg-gray-50"
          onClick={() => setMenuOpen((s) => !s)}
          aria-label={menuOpen ? "Menüyü kapat" : "Menüyü aç"}
        >
          {menuOpen ? <HiX className="w-6 h-6" /> : <HiMenu className="w-6 h-6" />}
        </button>
      </div>

      {/* Mobil menü */}
      {menuOpen && (
        <div className="md:hidden border-t bg-white px-3 py-3 space-y-1">
          <button
            className="w-full rounded-md px-3 py-2 text-left hover:bg-gray-50"
            onClick={() => {
              navigate("/");
              setMenuOpen(false);
            }}
          >
            Anasayfa
          </button>

          <button
            className="relative w-full rounded-md px-3 py-2 text-left hover:bg-gray-50"
            onClick={() => {
              navigate("/sepet");
              setMenuOpen(false);
            }}
          >
            <span className="inline-flex items-center gap-2">
              <HiShoppingCart className="h-5 w-5" />
              Sepet
            </span>
            {cartCount > 0 && (
              <span className="ml-2 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-500 px-1 text-[11px] font-bold leading-none text-white">
                {cartCount}
              </span>
            )}
          </button>

          <button
            className="relative w-full rounded-md px-3 py-2 text-left hover:bg-gray-50"
            onClick={() => {
              navigate("/favoriler");
              setMenuOpen(false);
            }}
          >
            <span className="inline-flex items-center gap-2">
              <HiOutlineHeart className="h-5 w-5" />
              Favoriler
            </span>
            {favoriSayisi > 0 && (
              <span className="ml-2 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-500 px-1 text-[11px] font-bold leading-none text-white">
                {favoriSayisi}
              </span>
            )}
          </button>

          {!isAuthenticated ? (
            <button
              className="mt-1 w-full rounded-md bg-gray-900 px-3 py-2 text-left text-white hover:bg-gray-800"
              onClick={() => {
                goLogin();
                setMenuOpen(false);
              }}
            >
              <span className="inline-flex items-center gap-2">
                <HiUser className="h-5 w-5" />
                Giriş
              </span>
            </button>
          ) : (
            <>
              {role === "admin" ? (
                <button
                  className="w-full rounded-md px-3 py-2 text-left text-purple-700 hover:bg-purple-50"
                  onClick={() => {
                    goAdmin();
                    setMenuOpen(false);
                  }}
                >
                  Admin Panel
                </button>
              ) : (
                <button
                  className="w-full rounded-md px-3 py-2 text-left text-emerald-700 hover:bg-emerald-50"
                  onClick={() => {
                    goPanel();
                    setMenuOpen(false);
                  }}
                >
                  Satıcı Paneli
                </button>
              )}

              <div className="px-3 pt-1 text-xs text-gray-500 truncate">
                {user?.email ?? ""}
              </div>

              <button
                className="mt-1 w-full rounded-md border px-3 py-2 text-left text-gray-700 hover:bg-gray-50"
                onClick={() => {
                  handleLogout();
                  setMenuOpen(false);
                }}
              >
                <span className="inline-flex items-center gap-2">
                  <HiLogout className="h-5 w-5" />
                  Çıkış
                </span>
              </button>
            </>
          )}
        </div>
      )}
    </header>
  );
}
