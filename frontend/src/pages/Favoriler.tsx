import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BASE } from "../lib/api";

interface Model {
  ModelId: number;
  ModelAdi: string;
  GorselUrl?: string;
  ModelTuru?: string;
  birimFiyat?: number;
}

function tl(n?: number) {
  if (typeof n !== "number") return "";
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" }).format(n);
}

function safeParse<T = unknown>(val: string | null): T | null {
  try {
    return val ? (JSON.parse(val) as T) : null;
  } catch {
    return null;
  }
}

export default function Favoriler() {
  const navigate = useNavigate();
  const [favoriler, setFavoriler] = useState<Model[]>([]);
  const [loading, setLoading] = useState(true);

  const loadFavorites = async () => {
    const ids = safeParse<number[]>(localStorage.getItem("favoriler")) || [];
    if (!ids?.length) {
      setFavoriler([]);
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const res = await fetch(`${BASE}/model`);
      const allModels: Model[] = await res.json();
      const idSet = new Set(ids);
      const favModels = allModels.filter((m) => idSet.has(m.ModelId));
      setFavoriler(favModels);
    } catch {
      setFavoriler([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFavorites();
    const onStorage = (e: StorageEvent) => {
      if (e.key === "favoriler") loadFavorites();
    };
    const onFavChange = () => loadFavorites();
    window.addEventListener("storage", onStorage);
    window.addEventListener("favoriler:change", onFavChange as EventListener);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("favoriler:change", onFavChange as EventListener);
    };
  }, []);

  const removeFavorite = (id: number) => {
    const ids = safeParse<number[]>(localStorage.getItem("favoriler")) || [];
    const newIds = (ids || []).filter((x) => x !== id);
    localStorage.setItem("favoriler", JSON.stringify(newIds));
    setFavoriler((prev) => prev.filter((f) => f.ModelId !== id));
    window.dispatchEvent(new Event("favoriler:change"));
  };

  const clearAll = () => {
    localStorage.setItem("favoriler", JSON.stringify([]));
    setFavoriler([]);
    window.dispatchEvent(new Event("favoriler:change"));
  };

  if (loading) {
    return (
      <div className="p-4 md:p-6">
        <div className="sticky top-0 z-10 mb-3 rounded-xl border bg-white/80 backdrop-blur px-3 py-2 flex items-center justify-between">
          <div className="h-5 w-36 rounded bg-gray-200 animate-pulse" />
          <div className="h-8 w-24 rounded bg-gray-200 animate-pulse" />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 md:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="rounded-xl border bg-white overflow-hidden shadow-sm">
              <div className="aspect-[4/3] w-full bg-gray-200 animate-pulse" />
              <div className="p-2 space-y-2">
                <div className="h-3 w-3/4 bg-gray-200 rounded animate-pulse" />
                <div className="h-3 w-1/3 bg-gray-200 rounded animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!favoriler.length) {
    return (
      <div className="p-4 md:p-8">
        <div className="sticky top-0 z-10 mb-4 rounded-xl border bg-white/80 backdrop-blur px-3 py-2 flex items-center justify-between">
          <h1 className="text-base font-bold text-gray-900">Favoriler</h1>
          <button
            onClick={() => navigate("/")}
            className="rounded-lg border px-3 py-1.5 text-xs font-semibold text-gray-700 active:scale-95"
          >
            Keşfet
          </button>
        </div>

        <div className="mx-auto max-w-md rounded-2xl border bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-3 h-12 w-12 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 text-xl">
            ♥
          </div>
          <h2 className="text-lg font-semibold text-gray-800">Favori ürün yok</h2>
          <p className="mt-1 text-sm text-gray-500">
            Beğendiğin modelleri kalp ikonuna dokunarak ekleyebilirsin.
          </p>
          <button
            onClick={() => navigate("/")}
            className="mt-4 inline-flex items-center rounded-lg bg-gray-900 px-4 py-2 text-sm font-semibold text-white active:scale-95"
          >
            Ana Sayfaya Dön
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6">
      {/* Mobil üst bar */}
      <div className="sticky top-0 z-10 mb-4 flex items-center justify-between rounded-xl border bg-white/80 px-3 py-2 backdrop-blur md:static md:bg-transparent md:border-0">
        <div>
          <h1 className="text-base md:text-2xl font-bold text-gray-900">
            Favoriler <span className="text-gray-500">({favoriler.length})</span>
          </h1>
          <p className="hidden md:block text-sm text-gray-500">Beğendiğin modellerin hızlı görünümü</p>
        </div>
        <button
          onClick={clearAll}
          className="inline-flex items-center rounded-full border px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 active:scale-95"
          aria-label="Tüm favorileri temizle"
        >
          Tümünü Temizle
        </button>
      </div>

      {/* Kart Grid - mobil 2 sütun */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 md:grid-cols-3">
        {favoriler.map((f) => (
          <div
            key={f.ModelId}
            className="group rounded-xl border bg-white overflow-hidden shadow-sm active:scale-[0.99] transition"
            onClick={() => navigate(`/product/${f.ModelId}`)}
            role="button"
            tabIndex={0}
          >
            <div className="relative aspect-[4/3] w-full">
              <img
                src={f.GorselUrl || "/images/default.jpg"}
                alt={f.ModelAdi}
                className="absolute inset-0 h-full w-full object-cover"
                loading="lazy"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-black/5 to-transparent opacity-70 group-hover:opacity-80 transition" />
              {typeof f.birimFiyat === "number" && (
                <span className="absolute left-2 top-2 rounded-md bg-white/95 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-700 shadow">
                  {tl(f.birimFiyat)}
                </span>
              )}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  removeFavorite(f.ModelId);
                }}
                className="absolute right-2 top-2 rounded-full bg-red-500/95 px-2 py-1 text-[11px] font-semibold text-white shadow active:scale-95"
                title="Favorilerden çıkar"
                aria-label="Favorilerden çıkar"
              >
                Kaldır
              </button>
            </div>

            <div className="p-2">
              <h3 className="text-[13px] font-semibold text-gray-900 line-clamp-1">{f.ModelAdi}</h3>
              <div className="mt-0.5 flex items-center justify-between">
                {f.ModelTuru ? (
                  <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] text-gray-600">{f.ModelTuru}</span>
                ) : (
                  <span className="text-[11px] text-gray-400">Tür yok</span>
                )}
                <span className="text-[11px] text-blue-600 group-hover:underline">Detay</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
