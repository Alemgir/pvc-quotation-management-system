// src/pages/SellerDashboard.tsx
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../auth/useAuth";
import { BASE } from "../lib/api";

// ---- Types ----
type CountState = {
  marka: number;
  model: number;
  cam: number;
  acilim: number;
  pervaz: number;
  denizlik: number;
  profil: number;
  renk: number;
};

interface JwtPayload {
  role?: string;
  Rol?: string;
  saticiId?: number;
  SaticiId?: number;
  sid?: string | number;
}

// ---- JWT decode helpers (token içinden rol ve SaticiId al) ----
function parseJwt<T = unknown>(token: string | null): T | null {
  try {
    if (!token) return null;
    const [, payload] = token.split(".");
    // base64url'den base64'e çevirme ve decode
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/")); 
    // Escape ve decodeURIComponent, UTF-8 karakterleri için eklenmiş (orijinal koddan korundu)
    return JSON.parse(decodeURIComponent(escape(json))); 
  } catch {
    return null;
  }
}
function getUserFromToken(token: string | null) {
  const p = parseJwt<JwtPayload>(token);
  const role = String(p?.role ?? p?.Rol ?? "guest").toLowerCase();
  const saticiId =
    p?.saticiId ?? p?.SaticiId ?? (Number.isFinite(Number(p?.sid)) ? Number(p?.sid) : null);
  return { role, mySellerId: saticiId != null ? Number(saticiId) : null };
}

// ---- Abort helper ----
function isAbortError(err: unknown): boolean {
  const errObj = err as { name?: string; message?: string };
  const name = errObj?.name ?? "";
  const msg = String(errObj?.message ?? "");
  return (
    name === "AbortError" ||
    /aborted|AbortError|signal is aborted|The user aborted a request/i.test(msg)
  );
}

// ---- Auth ile Fetch Fonksiyonu ----
async function fetchWithAuth(url: string, token?: string, signal?: AbortSignal) {
  const res = await fetch(url, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    signal,
  });

  if (!res.ok) {
    let msg = `İstek başarısız (HTTP ${res.status})`;
    try {
      const data = await res.json();
      if (data?.message) msg = data.message;
    } catch {
      try {
        const t = await res.text();
        if (t) msg = t;
      } catch (error) {
        console.error("Error reading error response text:", error);
      }
    }
    throw new Error(msg);
  }
  return res.json();
}

// ---- Yardımcı UI Bileşenleri ----

// Loading/Yükleniyor İskeleti
function SkeletonCard({ className = "" }: { className?: string }) {
    return (
        <div className={`rounded-xl border bg-gray-50 p-4 shadow-sm ${className}`}>
            <div className="h-4 w-1/2 bg-gray-200 animate-pulse rounded mb-2" />
            <div className="h-8 w-1/3 bg-gray-200 animate-pulse rounded" />
        </div>
    );
}

// Hata Banner'ı
const ErrBanner = ({ text }: { text: string }) => (
  <div className="rounded-xl border border-red-300 bg-red-100 text-red-800 px-4 py-3 text-sm font-medium shadow-sm">
    <span className="font-bold mr-2">⚠️ Hata:</span>
    {text}
  </div>
);

// Stat Kartı (Düzeltildi: isSellerCount tipi alındı)
function StatCard({ title, value, icon, isSellerCount = false }: { title: string; value: number | null; icon: string; isSellerCount?: boolean }) {
    const displayValue = value === null ? '—' : value.toLocaleString('tr-TR');
    const badgeText = isSellerCount ? 'Yetkili Sayısı' : 'Toplam Kayıt';

    return (
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-md transition hover:shadow-lg hover:border-blue-300 cursor-pointer">
            <div className="flex items-center justify-between">
                <div className="text-sm font-semibold text-gray-700">{title}</div>
                <div className="text-base">{icon}</div>
            </div>
            <div className="mt-1 text-3xl font-bold tracking-tight text-gray-900">
                {displayValue}
            </div>
            {value !== null && (
                <div className="mt-1 text-xs text-blue-700">
                    {badgeText}
                </div>
            )}
        </div>
    );
}

// ---- Ana Bileşen ----

export default function SellerDashboard() {
  const { token } = useAuth();
  const { role, mySellerId } = useMemo(() => getUserFromToken(token), [token]);
  const isSeller = role === "satici";

  const [counts, setCounts] = useState<CountState | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const endpoints = useMemo(
    () => ({
      marka: `${BASE}/marka`,
      model: `${BASE}/model`,
      cam: `${BASE}/camtipi`,
      acilim: `${BASE}/acilimtipi`,
      pervaz: `${BASE}/pervaz`,
      denizlik: `${BASE}/denizlik`,
      profil: `${BASE}/profilgenisligi`,
      renk: `${BASE}/renk`,
    }),
    []
  );

  useEffect(() => {
    const ac = new AbortController();
    let cancelled = false;

    const load = async () => {
      try {
        if (!cancelled) {
          setLoading(true);
          setErr(null);
        }
        if (!token) throw new Error("Oturum bulunamadı. Lütfen tekrar giriş yapın.");

        // SATICI rolde marka/model çağrılarını saticiId ile daralt
        const markaUrl =
          isSeller && mySellerId ? `${endpoints.marka}?saticiId=${mySellerId}` : endpoints.marka;
        const modelUrl =
          isSeller && mySellerId ? `${endpoints.model}?saticiId=${mySellerId}` : endpoints.model;

        const results = await Promise.allSettled([
          fetchWithAuth(markaUrl, token, ac.signal),
          fetchWithAuth(modelUrl, token, ac.signal),
          fetchWithAuth(endpoints.cam, token, ac.signal),
          fetchWithAuth(endpoints.acilim, token, ac.signal),
          fetchWithAuth(endpoints.pervaz, token, ac.signal),
          fetchWithAuth(endpoints.denizlik, token, ac.signal),
          fetchWithAuth(endpoints.profil, token, ac.signal),
          fetchWithAuth(endpoints.renk, token, ac.signal),
        ]);

        // yardımcılar
        const arrOrEmpty = (i: number) =>
          results[i].status === "fulfilled" && Array.isArray(results[i].value)
            ? (results[i].value as unknown[])
            : [];

        // Marka/Model sayımı — Assigned alanı geldiyse yalnızca true olanları say
        const markaArr = arrOrEmpty(0);
        const modelArr = arrOrEmpty(1);

        interface AssignedRow {
          Assigned?: boolean;
        }

        const countAssigned = (rows: unknown[]) => {
          const hasAssigned = rows.some((r) => "Assigned" in (r as object));
          return hasAssigned 
            ? rows.filter((r) => (r as AssignedRow).Assigned).length 
            : rows.length;
        };

        const markaCount = isSeller ? countAssigned(markaArr) : markaArr.length;
        const modelCount = isSeller ? countAssigned(modelArr) : modelArr.length;

        const getLenPlain = (i: number) => arrOrEmpty(i).length;

        if (!cancelled) {
          setCounts({
            marka: markaCount,
            model: modelCount,
            cam: getLenPlain(2),
            acilim: getLenPlain(3),
            pervaz: getLenPlain(4),
            denizlik: getLenPlain(5),
            profil: getLenPlain(6),
            renk: getLenPlain(7),
          });

          const hadReject = results.some((r) => r.status === "rejected");
          if (hadReject) {
            setErr("Bazı veriler alınamadı, eksik sayılar 0 gösterildi. Yeniden deneyebilirsin.");
          }
        }
      } catch (e: unknown) {
        if (isAbortError(e)) return;
        const msg =
          /401|yetki|unauth|forbid/i.test(String((e as Error)?.message))
            ? "Yetkilendirme başarısız. Lütfen oturum açın veya yetkilerinizi kontrol edin."
            : (e as Error)?.message || "Veri yüklenemedi";
        if (!cancelled) setErr(msg);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
      ac.abort();
    };
  }, [token, endpoints, isSeller, mySellerId, reloadKey]);

  // === UI Veri Listesi (Düzeltildi) ===
  const statList = [
    { key: "marka", title: "Marka", icon: "🏷️", isSellerCount: isSeller },
    { key: "model", title: "Model", icon: "🧩", isSellerCount: isSeller },
    { key: "cam", title: "Cam Tipi", icon: "🪟", isSellerCount: false }, // Düzeltildi
    { key: "acilim", title: "Açılım Tipi", icon: "🔁", isSellerCount: false }, // Düzeltildi
    { key: "pervaz", title: "Pervaz", icon: "🧱", isSellerCount: false }, // Düzeltildi
    { key: "denizlik", title: "Denizlik", icon: "📏", isSellerCount: false }, // Düzeltildi
    { key: "profil", title: "Profil Genişliği", icon: "📐", isSellerCount: false }, // Düzeltildi
    { key: "renk", title: "Renk", icon: "🎨", isSellerCount: false }, // Düzeltildi
  ] as const;


  // ==== UI RENDER ====
  return (
    <div className="bg-gray-50 min-h-screen p-4 md:p-10">
      <div className="max-w-6xl mx-auto space-y-6">

        {/* Başlık ve Kontroller */}
        <div className="flex items-center justify-between border-b pb-3 mb-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-gray-900">Satıcı Paneli</h1>
            <p className="text-sm text-gray-500">
                Envanter ve yetkilendirme özetiniz.
            </p>
          </div>
          <button
            onClick={() => setReloadKey((k) => k + 1)}
            className={`rounded-xl px-4 py-2.5 text-sm font-semibold text-white bg-gray-900 hover:bg-black transition disabled:opacity-50`}
            disabled={loading}
          >
            {loading ? 'Yükleniyor...' : 'Verileri Yenile ↻'}
          </button>
        </div>
        
        {/* Hata Mesajı */}
        {err && <ErrBanner text={err} />}

        {/* Rol Bilgilendirme */}
        {isSeller && (
          <div className="rounded-xl bg-blue-800 text-white px-5 py-3 shadow-md">
            <div className="text-xs opacity-80">Aktif Rol:</div>
            <div className="text-lg font-bold tracking-wide">
                SATICI HESABI {mySellerId != null ? `(#${mySellerId})` : ''}
            </div>
          </div>
        )}

        {/* Veri Kartları Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 gap-4">
          
          {loading || !counts ? (
            // Yükleniyor İskeletleri
            Array.from({ length: 8 }).map((_, i) => (
                <SkeletonCard key={i} className="h-28" />
            ))
          ) : (
            // Gerçek Veri Kartları
            statList.map((stat) => (
              <StatCard
                key={stat.key}
                title={stat.title}
                icon={stat.icon}
                value={counts?.[stat.key as keyof CountState] ?? 0}
                isSellerCount={stat.isSellerCount}
              />
            ))
          )}
        </div>

      </div>
    </div>
  );
}
