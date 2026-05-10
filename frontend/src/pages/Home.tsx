// src/pages/Home.tsx
import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { useNavigate, Link } from "react-router-dom";
import { AiOutlineHeart, AiFillHeart, AiOutlineSearch } from "react-icons/ai";
import { FaFacebook, FaInstagram, FaLinkedin, FaWhatsapp, FaRuler, FaSlidersH, FaFileDownload, FaTimes, FaCheckCircle, FaChevronRight } from "react-icons/fa"; // FaCheckCircle ve FaChevronRight eklendi
import DemoVideo from "../assets/aaaa.mp4";
import Logo from "../assets/logo.png";
import { BASE } from "../lib/api";

// TYPES
interface Model {
  ModelId: number;
  ModelAdi: string;
  GorselUrl?: string;
  birimFiyat?: number;
  ModelTuru?: string;
  MarkaId?: number;
  MarkaAdi?: string;
}
type Marka = { MarkaId: number; MarkaAdi: string };
type CartItem = {
  ModelId: number;
  ModelAdi: string;
  birimFiyat?: number;
  GorselUrl?: string;
  Adet: number;
};

// UTILS
function tl(n?: number) {
  if (typeof n !== "number") return "";
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" }).format(n);
}

interface NetworkConnection {
  saveData?: boolean;
  effectiveType?: string;
}

function safeParse<T = unknown>(val: string | null): T | null {
  try {
    return val ? (JSON.parse(val) as T) : null;
  } catch {
    return null;
  }
}

function shouldAutoplayVideo(): boolean {
  try {
    if (typeof navigator === "undefined") return true;
    const nav = navigator as Navigator & { connection?: NetworkConnection; mozConnection?: NetworkConnection; webkitConnection?: NetworkConnection };
    const con = nav.connection || nav.mozConnection || nav.webkitConnection;
    if (con?.saveData) return false;
    const et: string | undefined = con?.effectiveType;
    if (et && (/slow-2g|2g/i.test(et))) return false;
  } catch (error) {
    console.error("Error checking connection:", error);
  }
  return true;
}

// MEDIA
function AutoCarousel({ images, interval = 3500 }: { images: string[]; interval?: number }) {
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused || images.length < 2) return;
    const t = setInterval(() => setIdx((i) => (i + 1) % images.length), interval);
    return () => clearInterval(t);
  }, [images.length, interval, paused]);
  return (
    <div
      className="relative w-full h-full rounded-2xl overflow-hidden shadow-lg"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {images.map((src, i) => {
        const active = i === idx;
        return (
          <img
            key={i}
            src={src}
            alt={`slide-${i + 1}`}
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${active ? "opacity-100" : "opacity-0"}`}
            loading={active ? "eager" : "lazy"}
            decoding="async"
            sizes="100vw"
            fetchPriority={active ? "high" : "low"}
          />
        );
      })}
      <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-2">
        {images.map((_, i) => (
          <button
            key={i}
            aria-label={`Slide ${i + 1}`}
            className={`h-2.5 w-2.5 rounded-full ${i === idx ? "bg-white" : "bg-white/50"}`}
            onClick={() => setIdx(i)}
          />
        ))}
      </div>
    </div>
  );
}

/* ====== SHIMMER SKELETONS ====== */
function ShimmerLine({ className = "" }: { className?: string }) {
  return (
    <div className={`relative overflow-hidden bg-gray-200 ${className}`}>
      <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.5s_infinite] bg-gradient-to-r from-transparent via-white/60 to-transparent" />
    </div>
  );
}
function MobileProductSkeleton() {
  const Card = () => (
    <div className="border rounded-xl overflow-hidden bg-white">
      <ShimmerLine className="h-32" />
      <div className="p-2 space-y-2">
        <ShimmerLine className="h-3 rounded" />
        <ShimmerLine className="h-3 rounded w-2/3" />
        <div className="grid grid-cols-2 gap-1">
          <ShimmerLine className="h-7 rounded" />
          <ShimmerLine className="h-7 rounded" />
        </div>
      </div>
    </div>
  );
  return (
    <div className="rounded-2xl border bg-white p-3">
      <ShimmerLine className="h-4 w-24 rounded" />
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Card />
        <Card />
        <Card />
        <Card />
      </div>
      <style>{`@keyframes shimmer{100%{transform:translateX(100%)}}`}</style>
    </div>
  );
}
function DesktopProductsSkeleton() {
  const items = Array.from({ length: 8 });
  return (
    <section className="hidden md:block py-6 px-12 relative">
      <h2 className="text-2xl font-bold text-gray-800 mb-4">çœrç¼nler</h2>
      <div className="flex items-center">
        <div className="flex overflow-x-hidden gap-4 w-full">
          {items.map((_, i) => (
            <div
              key={i}
              className="relative flex-shrink-0 rounded-2xl border bg-white shadow-md overflow-hidden"
              style={{ width: "calc((100% - 3rem)/4)" }}
            >
              <ShimmerLine className="h-48" />
              <div className="p-3 space-y-2">
                <ShimmerLine className="h-4 rounded" />
                <ShimmerLine className="h-3 rounded w-2/3" />
                <div className="grid grid-cols-2 gap-2">
                  <ShimmerLine className="h-8 rounded" />
                  <ShimmerLine className="h-8 rounded" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
      <style>{`@keyframes shimmer{100%{transform:translateX(100%)}}`}</style>
    </section>
  );
}

// MOBILE FILTER + PRODUCTS - İ°yileşŸtirilmişŸ Filtre Tasarİ±mİ± ve YumuşŸatİ±lmİ±şŸ Renkler
function MobileFilterAndProducts({
  selectedTur,
  setSelectedTur,
  markaSelectId,
  setMarkaSelectId,
  visibleTurOptions,
  markalar,
  filtered,
  favoriler,
  setFavoriler,
  addToCart,
  navigate,
}: {
  selectedTur: string;
  setSelectedTur: (v: string) => void;
  markaSelectId: string;
  setMarkaSelectId: (v: string) => void;
  visibleTurOptions: string[];
  markalar: Marka[];
  filtered: Model[];
  favoriler: number[];
  setFavoriler: Dispatch<SetStateAction<number[]>>;
  addToCart: (m: Model) => void;
  navigate: (path: string) => void;
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);

  const display = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? filtered.filter((m) => m.ModelAdi.toLowerCase().includes(s)) : filtered;
  }, [filtered, q]);

  // yatay sayfalar: 2x2 = 4 kart
  const pages = useMemo(() => {
    const out: Model[][] = [];
    for (let i = 0; i < display.length; i += 4) out.push(display.slice(i, i + 4));
    return out;
  }, [display]);

  const pageWrapRef = useRef<HTMLDivElement>(null);
  const [activePage, setActivePage] = useState(0);

  useEffect(() => {
    const el = pageWrapRef.current;
    if (!el) return;
    const onScroll = () => {
      const firstChild = el.firstElementChild as HTMLElement | null;
      const pageW = firstChild ? firstChild.offsetWidth + 12 : el.clientWidth;
      const idx = Math.round(el.scrollLeft / pageW);
      setActivePage(Math.max(0, Math.min(pages.length - 1, idx)));
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      if (el) {
        el.removeEventListener("scroll", onScroll);
      }
    };
  }, [pages.length]);

  const scrollToPage = (i: number) => {
    const el = pageWrapRef.current;
    if (!el) return;
    const firstChild = el.firstElementChild as HTMLElement | null;
    const pageW = firstChild ? firstChild.offsetWidth + 12 : el.clientWidth;
    el.scrollTo({ left: i * pageW, behavior: "smooth" });
  };
  // Mobil filtreler aç§İ±ldİ±ğİ±nda scroll'u engelle
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : 'auto';
    return () => { document.body.style.overflow = 'auto'; };
  }, [open]);


  return (
    <section className="md:hidden px-3 py-4">
      <div className="rounded-2xl border bg-white shadow-sm p-3">
        {/* Filtre ve Arama Alanı± */}
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-gray-900">çœrç¼nler</h2>
          {/* Fİ°LTRE BUTONU - YumuşŸatİ±lmİ±şŸ Renk */}
          <button
            type="button"
            aria-label="Filtreler"
            onClick={() => setOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-700 text-white px-4 py-2.5 text-sm font-semibold shadow-md hover:bg-slate-600 transition active:scale-[.98]"
          >
            <FaSlidersH className="text-[14px]" aria-hidden="true" />
            <span>Filtre</span>
          </button>
        </div>

        <div className="mt-3 relative">
          <AiOutlineSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="çœrç¼n ara"
            className="w-full rounded-xl border pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-300"
          />
        </div>

        <div
          ref={pageWrapRef}
          className="mt-4 flex overflow-x-auto gap-3 snap-x snap-mandatory scrollbar-hide pb-2 touch-auto overscroll-x-contain"
        >
          {pages.map((pg, i) => (
            <div key={i} className="snap-start min-w-[92%]">
              <div className="grid grid-cols-2 gap-3">
                {pg.map((m) => {
                  const isFav = favoriler.includes(m.ModelId);
                  return (
                    <div
                      key={m.ModelId}
                      className="relative border rounded-xl overflow-hidden bg-white shadow-sm"
                      onClick={() => navigate(`/product/${m.ModelId}`)}
                    >
                      <img
                        src={m.GorselUrl || "/images/default.jpg"}
                        alt={m.ModelAdi}
                        className="h-32 w-full object-cover"
                        loading="lazy"
                        decoding="async"
                        sizes="(max-width:768px) 45vw, 220px"
                        fetchPriority="low"
                      />
                      <button
                        aria-label="Favori"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFavoriler((prev) =>
                            prev.includes(m.ModelId) ? prev.filter((id) => id !== m.ModelId) : [...prev, m.ModelId]
                          );
                        }}
                        className="absolute top-1.5 right-1.5 text-lg active:scale-95 transition motion-reduce:transition-none"
                      >
                        {isFav ? <AiFillHeart className="text-red-500" /> : <AiOutlineHeart className="text-gray-700" />}
                      </button>
                      <div className="p-2">
                        <h3 className="text-[13px] font-semibold text-gray-900 line-clamp-1">{m.ModelAdi}</h3>
                        <p className="text-[11px] text-gray-500 line-clamp-1">{m.ModelTuru || "Tç¼r yok"}</p>
                        <div className="mt-1 grid grid-cols-2 gap-1">
                          {/* SEPET BUTONU - YumuşŸatİ±lmİ±şŸ Renk */}
                          <button
                            aria-label="Sepete ekle"
                            className="rounded-md bg-slate-700 text-white px-2 py-2 text-[11px] active:scale-95 transition motion-reduce:transition-none hover:bg-slate-600"
                            onClick={(e) => {
                              e.stopPropagation();
                              addToCart(m);
                            }}
                          >
                            Sepet
                          </button>
                          <button
                            aria-label="Teklif Al"
                            className="rounded-md border border-gray-300 px-2 py-2 text-[11px] font-semibold text-gray-800 active:scale-95 transition motion-reduce:transition-none hover:bg-gray-50"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/product/${m.ModelId}`);
                            }}
                          >
                            Teklif Al
                          </button>
                        </div>
                        {typeof m.birimFiyat === "number" && (
                          <div className="mt-1 text-[12px] font-semibold text-orange-600">{tl(m.birimFiyat)}</div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {pages.length > 1 && (
          <div className="mt-2 flex justify-center gap-1.5">
            {pages.map((_, i) => (
              <button
                key={i}
                aria-label={`Sayfa ${i + 1}`}
                onClick={() => scrollToPage(i)}
                className={`h-1.5 rounded-full transition-all ${activePage === i ? "w-5 bg-gray-900" : "w-2.5 bg-gray-300"}`}
              />
            ))}
          </div>
        )}
      </div>

      {/* Mobile Filtre Paneli (YumuşŸatİ±lmİ±şŸ Renkler ve Basit Kapatma) */}
      {open && (
        <div className="fixed inset-0 z-40 transition-opacity duration-300">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[90vh] rounded-t-3xl bg-white shadow-2xl flex flex-col transform translate-y-0 transition-transform duration-300 ease-out">

            {/* Header */}
            <div className="p-4 border-b flex items-center justify-between">
              <h3 className="text-xl font-bold text-gray-900">çœrç¼n Filtreleri</h3>
              <button
                className="text-gray-500 hover:text-gray-900 p-2 rounded-full active:bg-gray-100 transition"
                onClick={() => setOpen(false)}
                aria-label="Filtreleri Kapat"
              >
                <FaTimes className="text-lg" />
              </button>
            </div>

            {/* Filtre İ°ç§eriği */}
            <div className="p-5 overflow-y-auto space-y-6 flex-1">
              {/* Model  Filtresi */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-3">Model Filtresi</label>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => setSelectedTur("")}
                    className={`whitespace-nowrap rounded-full px-4 py-2 text-sm border font-medium transition ${!selectedTur ? "bg-slate-700 text-white border-slate-700 shadow-md" : "bg-white text-gray-800 border-gray-300 hover:bg-gray-50"
                      }`}
                  >
                    Tç¼mç¼
                  </button>
                  {visibleTurOptions.map((t) => (
                    <button
                      key={t}
                      onClick={() => setSelectedTur(selectedTur === t ? "" : t)}
                      className={`whitespace-nowrap rounded-full px-4 py-2 text-sm border font-medium transition ${selectedTur === t ? "bg-slate-700 text-white border-slate-700 shadow-md" : "bg-white text-gray-800 border-gray-300 hover:bg-gray-50"
                        }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              {/* Marka Filtresi */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-3">Marka Seç§imi</label>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => setMarkaSelectId("")}
                    className={`whitespace-nowrap rounded-full px-4 py-2 text-sm border font-medium transition ${!markaSelectId ? "bg-slate-700 text-white border-slate-700 shadow-md" : "bg-white text-gray-800 border-gray-300 hover:bg-gray-50"
                      }`}
                  >
                    Tç¼mç¼
                  </button>
                  {markalar.slice(0, 50).map((m) => (
                    <button
                      key={m.MarkaId}
                      onClick={() => setMarkaSelectId(String(m.MarkaId))}
                      className={`whitespace-nowrap rounded-full px-4 py-2 text-sm border font-medium transition ${String(m.MarkaId) === markaSelectId ? "bg-slate-700 text-white border-slate-700 shadow-md" : "bg-white text-gray-800 border-gray-300 hover:bg-gray-50"
                        }`}
                    >
                      {m.MarkaAdi}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Uygula Butonu */}
            <div className="p-4 border-t bg-white">
              <button
                onClick={() => setOpen(false)}
                className="w-full rounded-xl bg-slate-700 px-4 py-3 text-base font-semibold text-white shadow-lg hover:bg-slate-600 transition"
              >
                Uygula
              </button>
            </div>

          </div>
        </div>
      )}
    </section>
  );
}

// DESKTOP FILTER BAR - Yeni Filtre Dç¼zeni (setQ hatasİ± dç¼zeltildi)
function DesktopFiltersBar({
  turQuery,
  setTurQuery,
  selectedTur,
  setSelectedTur,
  markaSelectId,
  setMarkaSelectId,
  visibleTurOptions,
  markalar,
}: {
  turQuery: string;
  setTurQuery: (v: string) => void;
  selectedTur: string;
  setSelectedTur: (v: string) => void;
  markaSelectId: string;
  setMarkaSelectId: (v: string) => void;
  visibleTurOptions: string[];
  markalar: Marka[];
}) {
  return (
    <section className="hidden md:block px-8 py-3 bg-gray-50 border-b border-gray-200">
      <div className="flex items-end justify-start gap-4">
        {/* Arama Kutusu (HATA DçœZELTİ°LDİ°: setTurQuery kullanİ±lİ±yor) */}
        <div className="relative w-72">
          <AiOutlineSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-lg" />
          <input
            value={turQuery}
            onChange={(e) => setTurQuery(e.target.value)}
            placeholder="Model adı veya türünü ara..."
            className="w-full rounded-xl border border-gray-300 pl-10 pr-4 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-gray-300"
          />
        </div>

        {/* Filtre Dropdown'ları± */}
        <div className="flex items-center gap-4">
          <div className="flex flex-col">
            <label className="block text-xs font-semibold text-gray-500 mb-1">Model Türü</label>
            <select
              value={selectedTur}
              onChange={(e) => setSelectedTur(e.target.value)}
              className="w-52 rounded-xl border border-gray-300 px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-gray-300 transition"
            >
              <option value="">Tümü</option>
              {visibleTurOptions.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1">Marka</label>
            <select
              value={markaSelectId}
              onChange={(e) => setMarkaSelectId(e.target.value)}
              className="w-52 rounded-xl border border-gray-300 px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-gray-300 transition"
            >
              <option value="">Tümü</option>
              {markalar.map((m) => (
                <option key={m.MarkaId} value={m.MarkaId}>
                  {m.MarkaAdi}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </section>
  );
}

// PAGE
export default function Home() {
  const navigate = useNavigate();

  // DATA
  const [models, setModels] = useState<Model[]>([]);
  const [loading, setLoading] = useState(true);

  // Fİ°LTRE STATE (kalİ±cİ±)
  const [turQuery, setTurQuery] = useState<string>("");
  const [selectedTur, setSelectedTur] = useState<string>(() => localStorage.getItem("flt:selectedTur") || "");
  const [turOptions, setTurOptions] = useState<string[]>([]);
  const [markalar, setMarkalar] = useState<Marka[]>([]);
  const [markaSelectId, setMarkaSelectId] = useState<string>(() => localStorage.getItem("flt:markaId") || "");

  // FAVORİ°LER
  const [favoriler, setFavoriler] = useState<number[]>(() => {
    const stored = safeParse<number[]>(localStorage.getItem("favoriler"));
    return Array.isArray(stored) ? stored : [];
  });

  // SLIDER (desktop)
  const sliderRef = useRef<HTMLDivElement>(null);
  const scrollByPage = (dir: -1 | 1) => {
    const el = sliderRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth, behavior: "smooth" });
  };

  // MODELLER (Veri Cekme - Optimized)
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${BASE}/model`);
        const data = await res.json();
        const list = Array.isArray(data) ? data : [];
        setModels(list);
      } catch {
        setModels([]);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // MARKALAR (Veri ç‡ekme)
  useEffect(() => {
    (async () => {
      try {
        const r = await fetch(`${BASE}/marka`);
        if (!r.ok) throw new Error();
        const arr: Marka[] = await r.json();
        setMarkalar(Array.isArray(arr) ? arr : []);
      } catch {
        setMarkalar([]);
      }
    })();
  }, []);

  // TçœRLER (Veri ç‡ekme)
  useEffect(() => {
    (async () => {
      try {
        const r = await fetch(`${BASE}/model/turler`);
        if (r.ok) {
          const arr: string[] = await r.json();
          setTurOptions(Array.from(new Set((arr || []).filter(Boolean))));
          return;
        }
        throw new Error("turler endpoint yok");
      } catch {
        const setV = new Set<string>();
        models.forEach((m) => m.ModelTuru && setV.add(m.ModelTuru));
        setTurOptions(Array.from(setV));
      }
    })();
  }, [models]);

  // FAVORİ°LER sync
  useEffect(() => {
    localStorage.setItem("favoriler", JSON.stringify(favoriler));
    window.dispatchEvent(new Event("favoriler:change"));
  }, [favoriler]);

  // Fİ°LTRE PERSIST
  useEffect(() => {
    localStorage.setItem("flt:selectedTur", selectedTur);
  }, [selectedTur]);
  useEffect(() => {
    localStorage.setItem("flt:markaId", markaSelectId);
  }, [markaSelectId]);

  // SEPET
  const addToCart = (m: Model) => {
    const cart = safeParse<CartItem[]>(localStorage.getItem("sepet")) || [];
    const idx = cart.findIndex((x) => x.ModelId === m.ModelId);
    if (idx >= 0) cart[idx].Adet = (cart[idx].Adet || 1) + 1;
    else cart.push({ ModelId: m.ModelId, ModelAdi: m.ModelAdi, birimFiyat: m.birimFiyat, GorselUrl: m.GorselUrl, Adet: 1 });
    localStorage.setItem("sepet", JSON.stringify(cart));
    localStorage.setItem("sepetCount", String(cart.length));
    window.dispatchEvent(new Event("sepet:change"));
  };

  // Fİ°LTRELENMİ°ş Lİ°STE
  const filtered = useMemo(() => {
    let list = models;
    if (selectedTur) list = list.filter((m) => (m.ModelTuru || "") === selectedTur);

    if (markaSelectId) {
      const selId = Number(markaSelectId);
      const chosenName = (markalar.find((mk) => mk.MarkaId === selId)?.MarkaAdi || "").toLowerCase();
      list = list.filter((m: Model) => {
        if (Number.isFinite(Number(m.MarkaId))) return Number(m.MarkaId) === selId;
        const mName = String(m.MarkaAdi || "").toLowerCase();
        return chosenName && mName === chosenName;
      });
    }

    const s = turQuery.trim().toLowerCase();
    if (s) list = list.filter((m) => (m.ModelTuru || "").toLowerCase().includes(s) || m.ModelAdi.toLowerCase().includes(s));
    return list;
  }, [models, selectedTur, markaSelectId, markalar, turQuery]);

  // tç¼r opsiyonları±
  const visibleTurOptions = useMemo(() => {
    const s = turQuery.trim().toLowerCase();
    if (!s) return turOptions;
    return turOptions.filter((t) => t.toLowerCase().includes(s));
  }, [turOptions, turQuery]);

  // Tanİ±tİ±m gç¶rselleri
  const promoImages = [
    "https://res.cloudinary.com/dvbbx1kqw/image/upload/v1755986020/istockphoto-2178589902-640x640_njs2qm.jpg",
    "https://res.cloudinary.com/dvbbx1kqw/image/upload/v1755985420/istockphoto-1170037964-612x612_j7nz3k.jpg",
    "https://res.cloudinary.com/dvbbx1kqw/image/upload/v1755983241/istockphoto-1398108919-612x612_qx5bx5.jpg",
  ];

  const autoplayOk = useMemo(() => shouldAutoplayVideo(), []);

  if (loading) {
    return (
      <>
        <div className="md:hidden p-3">
          <MobileProductSkeleton />
        </div>
        <DesktopProductsSkeleton />
      </>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-gray-50 max-w-[100vw] overflow-x-hidden pb-[env(safe-area-inset-bottom)]">
      <div className="bg-slate-700 text-white text-center py-2 text-xs sm:text-sm font-semibold">
        Modelini sec - fiyati hemen hesapla
      </div>

      {/* HERO ALANI */}
      <div
        className="relative h-[260px] sm:h-[320px] md:h-[400px] flex items-center justify-center text-center text-white"
        style={{
          backgroundImage:
            "url('https://res.cloudinary.com/dvbbx1kqw/image/upload/v1755771656/Gorsel7_yvfskw.webp')",
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        <div className="absolute inset-0 bg-black/50" />
        <div className="relative z-10 px-4 sm:px-6">
          <h1 className="text-2xl sm:text-3xl md:text-5xl font-bold drop-shadow-lg">PVC Kapi ve Pencere icin Aninda Teklif</h1>
          <p className="mt-3 text-sm sm:text-base md:text-xl max-w-2xl mx-auto text-gray-200">
            Birden cok markadan fiyati gor, en uygun teklifi olustur ve PDF'e aktar
          </p>
        </div>
      </div>

      {/* MOBİ°L Fİ°LTRE VE ÜRÜNLER (Yeni Filtre Butonları±, Orijinal çœrç¼n Alanı±) */}
      <MobileFilterAndProducts
        selectedTur={selectedTur}
        setSelectedTur={setSelectedTur}
        markaSelectId={markaSelectId}
        setMarkaSelectId={setMarkaSelectId}
        visibleTurOptions={visibleTurOptions}
        markalar={markalar}
        filtered={filtered}
        favoriler={favoriler}
        setFavoriler={setFavoriler}
        addToCart={addToCart}
        navigate={navigate}
      />

      {/* DESKTOP Fİ°LTRE ç‡UBUİU (Yeni Filtre Dç¼zeni) */}
      <DesktopFiltersBar
        turQuery={turQuery}
        setTurQuery={setTurQuery}
        selectedTur={selectedTur}
        setSelectedTur={setSelectedTur}
        markaSelectId={markaSelectId}
        setMarkaSelectId={setMarkaSelectId}
        visibleTurOptions={visibleTurOptions}
        markalar={markalar}
      />

      {/* MODERN DESKTOP PRODUCTS */}
      <section className="hidden md:block py-8 px-12 relative">
        {/* Modern Section Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-amber-600"></span>
            <h2 className="text-2xl font-bold text-slate-800 mt-1">Ürünlerimiz</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => scrollByPage(-1)}
              className="p-2.5 rounded-xl bg-white border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-700 hover:border-slate-300 shadow-sm transition-all"
              aria-label="Onceki"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <button
              onClick={() => scrollByPage(1)}
              className="p-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white hover:from-amber-400 hover:to-orange-400 shadow-md transition-all"
              aria-label="Sonraki"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        </div>
        <div className="flex items-center">
          <div ref={sliderRef} className="flex overflow-x-auto gap-4 scrollbar-hide scroll-smooth pb-2 w-full">
            {filtered.map((m, i) => {
              const isFav = favoriler.includes(m.ModelId);
              const eager = i < 4; // ilk 4 ç¼rç¼n ç¶ncelikli yç¼klensin
              return (
                <div
                  key={m.ModelId}
                  className="relative flex-shrink-0 group border rounded-2xl overflow-hidden shadow-md hover:shadow-xl hover:-translate-y-1 transition cursor-pointer bg-white"
                  style={{ width: "calc((100% - 3rem)/4)" }} // 4 kart gç¶rç¼nç¼r
                  onClick={() => navigate(`/product/${m.ModelId}`)}
                >
                  <img
                    src={m.GorselUrl || "/images/default.jpg"}
                    alt={m.ModelAdi}
                    className="h-48 w-full object-cover group-hover:scale-105 transition duration-300"
                    loading={eager ? "eager" : "lazy"}
                    decoding="async"
                    sizes="(max-width:1024px) 33vw, 300px"
                    fetchPriority={eager ? "high" : "low"}
                  />
                  <div className="absolute top-2 right-2 z-20">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setFavoriler((prev) =>
                          prev.includes(m.ModelId) ? prev.filter((id) => id !== m.ModelId) : [...prev, m.ModelId]
                        );
                      }}
                      className="text-xl"
                      title={isFav ? "Favorilerden ç§İ±kar" : "Favorilere ekle"}
                      aria-label="Favori"
                    >
                      {isFav ? (
                        <AiFillHeart className="text-red-500" />
                      ) : (
                        <AiOutlineHeart className="text-gray-600 hover:text-red-500" />
                      )}
                    </button>
                  </div>
                  <div className="absolute inset-0 bg-black/25 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-2">
                    {/* Sepete Ekle Butonu - Amber with Slate hover accent */}
                    <button
                      className="rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 text-white px-3 py-1.5 text-sm font-semibold hover:from-slate-600 hover:to-slate-700 active:scale-95 transition-all duration-300 shadow-md"
                      onClick={(e) => {
                        e.stopPropagation();
                        addToCart(m);
                      }}
                    >
                      Sepete Ekle
                    </button>
                    <button
                      className="rounded-lg bg-white/90 backdrop-blur-sm text-slate-700 border border-slate-200 px-3 py-1.5 text-sm font-semibold hover:bg-white hover:border-slate-300 hover:shadow-lg active:scale-95 transition-all duration-200 shadow-md"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/product/${m.ModelId}`);
                      }}
                    >
                      Teklif Al
                    </button>
                  </div>
                  <div className="p-3">
                    <h3 className="font-bold text-md text-gray-800 line-clamp-1">{m.ModelAdi}</h3>
                    <div className="flex items-center justify-between">
                      <p className="text-gray-500 text-sm">{m.ModelTuru || "Tç¼r yok"}</p>
                      {typeof m.birimFiyat === "number" && <p className="text-orange-500 font-semibold text-sm">{tl(m.birimFiyat)}</p>}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* TANITIM ALANI - Orijinal Koddan Alİ±ndİ± */}
      <section className="py-8 sm:py-12 px-3 md:px-12 bg-gray-100">
        <div className="flex flex-col md:flex-row items-center gap-5 md:gap-8">
          <div className="md:w-1/2 w-full">
            <div className="aspect-[16/9] w-full">
              <AutoCarousel images={promoImages} interval={4000} />
            </div>
          </div>
          <div className="md:w-1/2 w-full flex flex-col justify-center">
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-gray-800 mb-3 sm:mb-4">PVC Online Teklif Sistemi</h2>
            <p className="text-gray-600 text-sm sm:text-base md:text-lg leading-relaxed font-medium">
              PVC Kapı ve pencere projelerinizi çevrimiçi hesaplayın; ölçülerinizi girin, model/marka ve özellikleri seçin, canlı fiyat ve
              detaylı maliyet kalemlerini anında görün. Teklifinizi dilediğiniz an güncelleyip PDF olarak indirebilirsiniz.
            </p>
            <p className="mt-2 text-gray-600 text-sm sm:text-base md:text-lg leading-relaxed font-medium">
              Sistem; profil, cam, aksesuar, pervaz ve renk fiyatlarını tek ekranda toplar, markalar arasında kıyas yapmanızı sağlar.
              Şeffaf fiyatlandırma, modern arayüz ve hızlı akışla işinizi hatasız ilerletin.
            </p>
          </div>
        </div>
      </section>

      {/* NASIL ç‡ALIşIR & Vİ°DEO - Orijinal Koddan Alİ±ndİ± */}
      <section className="px-3 md:px-12 mt-10 md:mt-12">
        <div className="grid md:grid-cols-2 gap-5 md:gap-6 items-center">
          <div>
            <span className="inline-block text-[11px] font-semibold uppercase tracking-wider text-amber-600">Nasıl Çalışır?</span>
            <h3 className="mt-1 text-xl sm:text-2xl md:text-3xl font-bold text-gray-900">1 dakikada teklif: Ölçünü gir, seç, indir.</h3>
            <ul className="mt-3 space-y-2 text-gray-700 text-sm sm:text-base">
              <li className="flex items-center gap-2">
                <FaRuler className="text-amber-600" />
                Ölçü gir: cm olarak en/boy
              </li>
              <li className="flex items-center gap-2">
                <FaSlidersH className="text-amber-600" />
                Seçenekleri belirle: cam, renk, açılım...
              </li>
              <li className="flex items-center gap-2">
                <FaFileDownload className="text-amber-600" />
                Anında fiyat kırılımı gör, PDF indir.
              </li>
            </ul>
          </div>

          <div className="relative rounded-2xl overflow-hidden shadow-xl ring-1 ring-black/5">
            <video
              className="w-full h-auto"
              autoPlay={autoplayOk}
              muted
              loop
              playsInline
              controls
              preload="metadata"
              poster="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=="
            >
              <source src={DemoVideo} type="video/mp4" />
              Tarayİ±cİ±nİ±z video etiketini desteklemiyor.
            </video>
          </div>
        </div>
      </section>

      {/* BAYİ DAVETİ */}
      <section className="px-3 md:px-12 mt-10 md:mt-12">
        <div className="relative overflow-hidden rounded-3xl bg-slate-700 text-white shadow-xl">
          <div className="pointer-events-none absolute -inset-1 opacity-10 bg-[radial-gradient(1200px_400px_at_10%_-10%,white,transparent)]" />
          <div className="relative p-5 sm:p-8 md:p-10 flex flex-col md:flex-row items-center gap-5 md:gap-10">
            <div className="flex-1">
              <p className="text-[11px] uppercase tracking-widest text-white/80">Bayi / Üretici Daveti</p>
              <h3 className="mt-1 text-xl sm:text-2xl md:text-3xl font-bold leading-tight">
                Talep havuzuna katılın, <span className="font-extrabold">yeni müşterilere ulaşın</span>
              </h3>
              <ul className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs sm:text-sm">
                <li className="flex items-center gap-2">
                  <span className="h-5 w-5 grid place-items-center rounded-full bg-amber-500/30">
                    <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                  </span>
                  Gerçek zamanlı teklif
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-5 w-5 grid place-items-center rounded-full bg-amber-500/30">
                    <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                  </span>
                  Satıcı paneli & raporlar
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-5 w-5 grid place-items-center rounded-full bg-amber-500/30">
                    <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                  </span>
                  Kolay satış & fiyat yönetimi
                </li>
              </ul>
            </div>

            <div className="flex-shrink-0 flex flex-col items-center gap-2">
              <Link
                to="/bayi-basvuru"
                className="group inline-flex items-center gap-2 rounded-xl bg-white text-slate-700 px-5 py-2.5 text-sm sm:text-base font-semibold shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition"
                title="Bayi Başvurusu"
              >
                Bayi Başvurusu
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 transition group-hover:translate-x-0.5" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M13.25 4.5a.75.75 0 0 1 1.5 0v6.19l3.22-3.22a.75.75 0 1 1 1.06 1.06l-4.5 4.5a.75.75 0 0 1-1.06 0l-4.5-4.5a.75.75 0 1 1 1.06-1.06l3.22 3.22V4.5z" />
                  <path d="M4 14.25a.75.75 0 0 0 0 1.5h16a.75.75 0 0 0 0-1.5H4z" />
                </svg>
              </Link>
              <span className="text-xs text-white/85">Ücretsiz kayıt • 1 dk’da başvuru</span>
            </div>
          </div>
        </div>
      </section>

      {/* YENİ°DEN TASARLANMIş FOOTER ç–NCESİ° Bİ°LGİ° VE İ°LETİ°şİ°M BLOİU */}
      <section className="bg-white py-12 px-4 md:px-12 border-t border-gray-100">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-12">
          {/* Logo, Hakkİ±nda ve Sosyal Medya */}
          <div className="flex flex-col items-start md:col-span-1">
            <img src={Logo} alt="PVC Store Logo" className="w-36 h-auto mb-4" loading="lazy" />
            <p className="text-gray-700 text-sm leading-relaxed mb-4">
              Kapı & pencere seçimlerinizi dakikalar içinde netleştirmeniz için tasarlanmış modern bir platform. Gerçek zamanlı fiyatlandırma ve şeffaf teklif sunar.
            </p>
            <div className="flex items-center gap-3 text-2xl">
              <a href="https://facebook.com" target="_blank" rel="noopener noreferrer" aria-label="Facebook" className="text-gray-600 hover:text-blue-600 transition">
                <FaFacebook />
              </a>
              <a href="https://instagram.com" target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="text-gray-600 hover:text-pink-500 transition">
                <FaInstagram />
              </a>
              <a href="https://linkedin.com" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" className="text-gray-600 hover:text-blue-700 transition">
                <FaLinkedin />
              </a>
              <a href="https://wa.me/905526716119" target="_blank" rel="noopener noreferrer" aria-label="Whatsapp" className="text-gray-600 hover:text-green-500 transition">
                <FaWhatsapp />
              </a>
            </div>
          </div>

          {/* Hızlı Erişim Linkleri */}
          <div className="md:col-span-1">
            <h3 className="text-lg font-bold text-gray-900 mb-4">Hızlı Erişim</h3>
            <ul className="space-y-2 text-gray-700 text-sm">
              <li>
                <Link to="/hakkimizda" className="group flex items-center hover:text-blue-600 transition">
                  <FaChevronRight className="mr-2 text-xs group-hover:text-blue-600 transition" /> Hakkımızda
                </Link>
              </li>
              <li>
                <Link to="/iletisim" className="group flex items-center hover:text-blue-600 transition">
                  <FaChevronRight className="mr-2 text-xs group-hover:text-blue-600 transition" /> İletişim
                </Link>
              </li>
              <li>
                <Link to="/sartlar" className="group flex items-center hover:text-blue-600 transition">
                  <FaChevronRight className="mr-2 text-xs group-hover:text-blue-600 transition" /> Kullanım Şartları
                </Link>
              </li>
              <li>
                <Link to="/Gizlilik" className="group flex items-center hover:text-blue-600 transition">
                  <FaChevronRight className="mr-2 text-xs group-hover:text-blue-600 transition" /> Gizlilik Politikasıı
                </Link>
              </li>
            </ul>
          </div>

          {/* İletişim Bilgileri */}
          <div className="md:col-span-1">
            <h3 className="text-lg font-bold text-gray-900 mb-4">Bize Ulaşın</h3>
            <ul className="space-y-3 text-gray-700 text-sm">
              <li className="flex items-start">
                <span className="inline-block flex-shrink-0 mr-3 mt-1 text-emerald-600"><FaCheckCircle /></span>
                <div>
                  <strong className="font-semibold block">Telefon:</strong>
                  <a href="tel:+905526716119" className="text-blue-600 hover:underline">+90 552 671 61 19</a>
                </div>
              </li>
              <li className="flex items-start">
                <span className="inline-block flex-shrink-0 mr-3 mt-1 text-emerald-600"><FaCheckCircle /></span>
                <div>
                  <strong className="font-semibold block">E-posta:</strong>
                  <a href="mailto:alemgirshams@gmail.com" className="text-blue-600 hover:underline">alemgirshams@gmail.com</a>
                </div>
              </li>
              <li className="flex items-start">
                <span className="inline-block flex-shrink-0 mr-3 mt-1 text-emerald-600"><FaCheckCircle /></span>
                <div>
                  <strong className="font-semibold block">Adres:</strong>
                  <span>Tokat/Türkiye</span>
                </div>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-slate-800 text-gray-400 text-center py-4 text-xs sm:text-sm">
        Â© {new Date().getFullYear()} PVC Online System - Tüm hakları saklıdır.
      </footer>
    </div>
  );
}

