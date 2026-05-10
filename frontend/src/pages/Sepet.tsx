import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { downloadSepetPdf, BASE, getActiveCartId } from "../lib/api";

// Lacivert Vurgu Rengi
const PRIMARY_COLOR = "bg-blue-800 hover:bg-blue-900";
const TEXT_PRIMARY_COLOR = "text-blue-800";



// YARDIMCI BİLEŞENLER


function ConfirmModal({
  open,
  title,
  desc,
  confirmText = "Onayla",
  cancelText = "Vazgeç",
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  desc?: string;
  confirmText?: string;
  cancelText?: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="w-[min(440px,92vw)] rounded-2xl bg-white p-6 shadow-2xl">
        <div className="text-xl font-bold text-gray-900">{title}</div>
        {desc && <div className="mt-2 text-sm text-gray-600">{desc}</div>}
        <div className="mt-6 flex justify-end gap-3">
          <button className="rounded-xl border border-gray-300 px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition" onClick={onClose}>
            {cancelText}
          </button>
          <button
            className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-red-700 transition"
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}

function Toast({
  open,
  type = "success",
  message,
  onClose,
}: {
  open: boolean;
  type?: "success" | "error";
  message: string;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed bottom-4 right-4 z-[110] animate-[slideIn_.3s_ease]">
      <div
        className={`rounded-xl px-5 py-3 text-sm text-white shadow-xl flex items-center ${
          type === "success" ? "bg-emerald-600" : "bg-red-600"
        }`}
      >
        <span>{message}</span>
        <button className="ml-4 opacity-80 hover:opacity-100 font-bold" onClick={onClose}>
          ✕
        </button>
      </div>
      <style>{`@keyframes slideIn{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:translateY(0)}}`}</style>
    </div>
  );
}

type Siparis = {
  SiparisId: number;
  SepetId: number;
  ModelId: number;
  MarkaId: number;
  CamTipiId: number | null;
  AcilimTipiId: number | null;
  RenkId: number | null;
  ProfilId: number | null;
  Genislik: number;
  Yukseklik: number;
  Adet: number;
  BirimFiyat: number | string | null;
  ToplamFiyat: number | string | null;

  CamTipi?: string | null;
  Renk?: string | null;
  AcilimTipi?: string | null;
  ProfilFiyat?: number | string | null;
  MarkaFiyat?: number | string | null;

  ModelAdi?: string | null;
  MarkaAdi?: string | null;
};


// ANA BİLEŞEN


export default function Sepet() {
  const navigate = useNavigate();

  const [items, setItems] = useState<Siparis[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const [sepetId, setSepetId] = useState<number | null>(() => getActiveCartId() ?? null);

  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);
  
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(t);
  }, [toast]);

  const [modelMap, setModelMap] = useState<Record<number, string>>({});
  const [modelMeta, setModelMeta] = useState<Record<number, { name: string; img?: string }>>({});
  const [markaMap, setMarkaMap] = useState<Record<number, string>>({});

  useEffect(() => {
    const syncActiveCart = () => {
      const next = getActiveCartId() ?? null;
      setSepetId(next);
    };
    window.addEventListener("sepet:change", syncActiveCart);
    window.addEventListener("storage", syncActiveCart);
    return () => {
      window.removeEventListener("sepet:change", syncActiveCart);
      window.removeEventListener("storage", syncActiveCart);
    };
  }, []);

  // Modelleri çek
  useEffect(() => {
    (async () => {
      try {
        const r = await fetch(`${BASE}/model`);
        if (!r.ok) return;
        const arr = await r.json();
        const map: Record<number, string> = {};
        const meta: Record<number, { name: string; img?: string }> = {};
        arr.forEach((m: unknown) => {
          const id = Number((m as Record<string, unknown>)?.ModelId ?? (m as Record<string, unknown>)?.id);
          const ad = String((m as Record<string, unknown>)?.ModelAdi ?? (m as Record<string, unknown>)?.Adi ?? (m as Record<string, unknown>)?.ad ?? (m as Record<string, unknown>)?.name ?? "").trim();
          const img = String((m as Record<string, unknown>)?.GorselUrl ?? (m as Record<string, unknown>)?.image ?? "").trim() || "/images/default.jpg";
          if (Number.isFinite(id) && ad) {
            map[id] = ad;
            meta[id] = { name: ad, img };
          }
        });
        setModelMap(map);
        setModelMeta(meta);
      } catch (error) {
        console.error('Model loading error:', error);
      }
    })();
  }, []);

  // Markaları çek
  useEffect(() => {
    (async () => {
      try {
        const r = await fetch(`${BASE}/marka`);
        if (!r.ok) return;
        const arr = await r.json();
        const map: Record<number, string> = {};
        arr.forEach((m: unknown) => {
          const id = Number((m as Record<string, unknown>)?.MarkaId ?? (m as Record<string, unknown>)?.id);
          const ad = String((m as Record<string, unknown>)?.MarkaAdi ?? (m as Record<string, unknown>)?.Adi ?? (m as Record<string, unknown>)?.ad ?? (m as Record<string, unknown>)?.name ?? "").trim();
          if (Number.isFinite(id) && ad) map[id] = ad;
        });
        setMarkaMap(map);
      } catch (error) {
        console.error('Marka loading error:', error);
      }
    })();
  }, []);

  // Sepet verilerini çek
  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        // Sepet ID varsa sadece o sepetin siparişlerini çekmek için (API'nizin davranışına göre)
        const url = sepetId ? `${BASE}/siparisler?sepetId=${sepetId}` : `${BASE}/siparisler`;
        const res = await fetch(url);
        if (!res.ok) {
          const t = await res.text().catch(() => "");
          throw new Error(`Sunucu hatası (${res.status}): ${t}`);
        }
        const data: Siparis[] = await res.json();
        
        // Eğer sepet ID varsa sadece ilgili sepeti filtrele
        const list = sepetId ? data.filter((d) => d.SepetId === sepetId) : data;
        
        list.sort((a, b) => Number(b.SiparisId) - Number(a.SiparisId));
        setItems(list);
      } catch (err: unknown) {
        console.error("Sepet/sipariş yüklenemedi:", err);
        setItems([]);
        setErrorMsg((err as Error)?.message || "Sepet/sipariş yüklenemedi");
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [sepetId]);

  // Hesaplamalar
  const toplamTutar = useMemo(
    () => items.reduce((acc, it) => acc + (Number(it.ToplamFiyat) || 0), 0),
    [items]
  );
  const adetToplam = useMemo(
    () => items.reduce((acc, it) => acc + (Number(it.Adet) || 0), 0),
    [items]
  );
  
  // Fiyat formatlama
  const formatTutar = (t: number) => t.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });


  const updateCartCount = (nextList: Siparis[]) => {
    try {
      if (!sepetId) {
        localStorage.setItem("sepetCount", "0");
      } else {
        const count = nextList
          .filter((i) => i.SepetId === sepetId)
          .reduce((sum, it) => sum + (Number(it.Adet) || 0), 0);
        localStorage.setItem("sepetCount", String(count));
      }
      window.dispatchEvent(new Event("sepet:change"));
    } catch (error) {
      console.error('Cart count update error:', error);
    }
  };

  useEffect(() => {
    updateCartCount(items);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, sepetId]);

  const safeDeleteItem = async (siparisId: number, sepetIdMaybe?: number | null) => {
    const usedCartId =
      typeof sepetIdMaybe === "number" && Number.isFinite(sepetIdMaybe)
        ? sepetIdMaybe
        : (items.find((x) => x.SiparisId === siparisId)?.SepetId ?? null);

    if (usedCartId) {
      try {
        const res = await fetch(`${BASE}/sepet/${usedCartId}/item/${siparisId}`, { method: "DELETE" });
        if (res.ok) return true;
      } catch (error) {
        console.error("Error deleting from cart:", error);
      }
    }
    try {
      const res2 = await fetch(`${BASE}/siparisler/${siparisId}`, { method: "DELETE" });
      if (res2.ok) return true;
    } catch (error) {
      console.error("Error deleting order:", error);
    }
    return false;
  };

  const handleRemove = async (siparisId: number) => {
    try {
      const ok = confirm("Bu ürünü sepetten kaldırmak istiyor musun?");
      if (!ok) return;
      
      const success = await safeDeleteItem(siparisId, sepetId);
      if (!success) throw new Error("Silme işlemi başarısız!");
      
      const next = items.filter((i) => i.SiparisId !== siparisId);
      setItems(next);
      
      // Sepet sayacını güncelle (hata yoksa)
      updateCartCount(next);
      
      setToast({ msg: "Ürün sepetten kaldırıldı.", type: "success" });
    } catch (err) {
      console.error(err);
      setToast({ msg: "Silinirken hata oluştu!", type: "error" });
    }
  };

  const handlePdfIndir = async () => {
    try {
      setPdfError(null);
      setPdfLoading(true);
      const visibleSepetId = items.length > 0 ? items[0].SepetId : null;
      const usedSepetId = visibleSepetId ?? sepetId ?? null;
      
      if (!usedSepetId) {
        setToast({ msg: "PDF için sepet bulunamadı.", type: "error" });
        return;
      }
      const pdfItems = items.filter((it) => it.SepetId === usedSepetId);
      if (pdfItems.length === 0) {
        setToast({ msg: `Sepet #${usedSepetId} için sipariş bulunamadı.`, type: "error" });
        return;
      }
      
      await downloadSepetPdf(pdfItems, usedSepetId);
      
    } catch (err: unknown) {
      console.error("PDF indirme hatası:", err);
      setPdfError((err as Error)?.message || "PDF indirme hatası");
      setToast({ msg: (err as Error)?.message || "PDF indirme hatası", type: "error" });
    } finally {
      setPdfLoading(false);
    }
  };

  const handleClearCart = async () => {
    if (!sepetId) {
      setToast({ msg: "Aktif sepet bulunamadı.", type: "error" });
      return;
    }
    const idsInCart = items.filter((i) => i.SepetId === sepetId).map((i) => i.SiparisId);

    // 1. Clear API'sini dene
    try {
      const res = await fetch(`${BASE}/sepet/${sepetId}/clear`, { method: "POST" });
      if (res.ok) {
        const next = items.filter((i) => i.SepetId !== sepetId);
        setItems(next);
        updateCartCount(next);
        try {
          localStorage.removeItem("activeCartId");
          localStorage.setItem("sepetCount", "0");
          setSepetId(null);
          window.dispatchEvent(new Event("sepet:change"));
        } catch (error) {
          console.error("Error updating localStorage:", error);
        }
        setToast({ msg: `Sepet #${sepetId} temizlendi.`, type: "success" });
        return;
      }
    } catch (error) {
      console.error("Error clearing cart:", error);
    }

    // 2. Toplu silme API'sini dene (Fallback)
    try {
      if (idsInCart.length > 0) {
        const res2 = await fetch(`${BASE}/sepet/${sepetId}/items/delete`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids: idsInCart }),
        });
        if (res2.ok) {
          const next = items.filter((i) => i.SepetId !== sepetId);
          setItems(next);
          updateCartCount(next);
          setToast({ msg: `Sepet #${sepetId} temizlendi.`, type: "success" });
          return;
        }
      }
    } catch (error) {
      console.error("Error clearing cart items:", error);
    }

    // 3. Tek tek silme (Nihai Fallback)
    try {
      const results = await Promise.all(
        idsInCart.map(async (id) => {
          const ok = await safeDeleteItem(id, sepetId);
          return { id, ok };
        })
      );
      const failed = results.filter((x) => !x.ok).map((x) => x.id);
      const next = items.filter((i) => i.SepetId !== sepetId || failed.includes(i.SiparisId));
      setItems(next);
      updateCartCount(next);
      if (failed.length === 0) {
        setToast({ msg: `Sepet #${sepetId} temizlendi.`, type: "success" });
      } else {
        setToast({
          msg: `Bazı kalemler silinemedi (IDs: ${failed.join(", ")}).`,
          type: "error",
        });
      }
    } catch (e) {
      console.error(e);
      setToast({ msg: "Sepet temizlenirken hata oluştu.", type: "error" });
    }
  };

  if (loading) return <div className="p-6 text-center text-lg text-gray-700">Sepet yükleniyor...</div>;

  /* ====== MOBILE VIEW (Stil Güncellendi - Kalsın) ====== */
  const MobileView = () => (
    <div className="md:hidden min-h-screen flex flex-col bg-gray-50">
      <div className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b shadow-sm">
        <div className="px-4 py-4">
          <h1 className="text-xl font-bold text-gray-900">Sepetim</h1>
          <div className="mt-2 flex items-center justify-between text-sm">
            {sepetId ? (
              <span className="text-xs px-2 py-0.5 rounded-full border border-blue-200 bg-blue-50 text-blue-800 font-semibold">Aktif Sepet: #{sepetId}</span>
            ) : (
              <span className="text-xs text-gray-500">Aktif sepet yok</span>
            )}
            <div className="flex items-center gap-3 text-sm">
              <span className="text-gray-600">Ürün: <b className="text-gray-900">{items.length}</b></span>
              <span className="text-gray-600">Adet: <b className="text-gray-900">{adetToplam}</b></span>
            </div>
          </div>
        </div>
      </div>

      {errorMsg && <div className="m-4 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800 text-sm font-medium">{errorMsg}</div>}
      {pdfError && <div className="m-4 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800 text-sm font-medium">{pdfError}</div>}

      {items.length === 0 ? (
        <div className="m-4 rounded-2xl border border-dashed border-gray-300 bg-white p-6 text-center shadow-md">
          <div className="text-4xl mb-2">🛒</div>
          <div className="text-gray-800 font-bold mb-1">Sepetiniz şu anda boş.</div>
          <div className="text-gray-500 text-sm mb-4">Harika PVC çözümlerini keşfetmek için alışverişe başlayın.</div>
          <button onClick={() => navigate("/")} className={`w-full rounded-xl ${PRIMARY_COLOR} text-white py-3 font-semibold transition`}>Alışverişe Başla</button>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {items.map((it) => {
            const birim = Number(it.BirimFiyat) || 0;
            const toplam = Number(it.ToplamFiyat) || 0;
            const modelAd = it.ModelAdi || modelMap[it.ModelId] || `Model #${it.ModelId}`;
            const markaAd = it.MarkaAdi || markaMap[it.MarkaId] || `Marka #${it.MarkaId}`;
            const img = modelMeta[it.ModelId]?.img || "/images/default.jpg";
            
            return (
              <div key={it.SiparisId} className="rounded-2xl border bg-white shadow-md overflow-hidden">
                <div className="flex gap-4 p-4">
                  <div className="w-20 h-20 flex-shrink-0 rounded-xl overflow-hidden bg-gray-100 border">
                    <img src={img} alt={modelAd} className="w-full h-full object-cover" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-base font-bold text-gray-900 line-clamp-1">{modelAd}</div>
                    <div className="text-xs text-gray-600">{markaAd}</div>
                    <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] text-gray-700">
                      <span className="px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200">
                        {it.Genislik}×{it.Yukseklik} cm
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-gray-100 border">
                        {it.Adet} adet
                      </span>
                      {it.CamTipi && <span className="px-2 py-0.5 rounded-full bg-gray-100 border">Cam: {it.CamTipi}</span>}
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between border-t border-dashed px-4 py-3 bg-gray-50">
                  <div className="text-sm text-gray-600">
                    Birim: <b className="text-gray-900">{formatTutar(birim)} ₺</b>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-lg font-extrabold text-gray-900">{formatTutar(toplam)} ₺</div>
                    <button
                      onClick={() => handleRemove(it.SiparisId)}
                      className="text-red-600 text-sm px-3 py-1.5 rounded-xl border border-red-300 bg-white hover:bg-red-50 transition font-medium"
                    >
                      Kaldır
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
          <div className="h-24" />
        </div>
      )}

      {items.length > 0 && (
        <div className="sticky bottom-0 z-30 border-t bg-white shadow-2xl px-4 py-3 pb-[env(safe-area-inset-bottom)]">
          <div className="flex items-center justify-between mb-3">
            <div className="text-base text-gray-600">Genel Toplam ({adetToplam} adet)</div>
            <div className={`text-xl font-extrabold ${TEXT_PRIMARY_COLOR}`}>{formatTutar(toplamTutar)} ₺</div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <button
              onClick={() => setConfirmClearOpen(true)}
              disabled={!sepetId}
              className="col-span-1 rounded-xl border border-gray-300 px-3 py-3 text-sm font-semibold disabled:opacity-50 hover:bg-gray-50 transition"
              title="Tümünü sil"
            >
              Temizle
            </button>
            <button
              onClick={handlePdfIndir}
              disabled={pdfLoading || items.length === 0}
              className={`col-span-2 rounded-xl border border-blue-800 bg-blue-50 ${TEXT_PRIMARY_COLOR} px-3 py-3 text-sm font-semibold disabled:opacity-50 hover:bg-blue-100 transition`}
              title="Sepeti PDF olarak indir"
            >
              {pdfLoading ? "PDF Hazırlanıyor..." : "Teklif (PDF) İndir"}
            </button>
            <button
              onClick={() => alert("Ödeme Yok Ücretsiz Dua Edin Yeter 🤪")}
              className={`col-span-3 rounded-xl bg-gray-900 text-white px-3 py-3 text-lg font-bold transition`}
            >
              Ödemeye Geç
            </button>
          </div>
        </div>
      )}
    </div>
  );

  /* ====== DESKTOP VIEW (Eski Klasik Tablo Yapısı Korundu) ====== */
  const DesktopView = () => (
    <div className="hidden md:block bg-gray-50 min-h-screen">
      <div className="p-10 max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between border-b pb-3">
          <h1 className="text-3xl font-bold text-gray-900">Sepetim</h1>
          <div className="flex items-center gap-3 text-lg font-semibold">
            {sepetId ? (
              <span className={`px-3 py-1 rounded-full ${TEXT_PRIMARY_COLOR} border border-blue-200 bg-blue-50 text-base`}>
                Sepet No: <b>{sepetId}</b>
              </span>
            ) : (
              <span className="italic text-gray-500 text-base">Aktif sepet seçili değil</span>
            )}
          </div>
        </div>

        {errorMsg && <div className="bg-red-50 border border-red-200 text-red-800 p-4 rounded-xl text-sm">{errorMsg}</div>}
        {pdfError && <div className="bg-red-50 border border-red-200 text-red-800 p-4 rounded-xl text-sm">{pdfError}</div>}

        {items.length === 0 ? (
          <div className="bg-white border border-dashed border-gray-300 text-gray-700 p-8 rounded-xl text-center shadow-md">
            <div className="text-4xl mb-2">🤷‍♂️</div>
            <div className="font-bold mb-3">Sepetiniz boş!</div>
            <button onClick={() => navigate("/")} className={`px-6 py-3 rounded-xl ${PRIMARY_COLOR} text-white font-semibold transition`}>
              Alışverişe Başla
            </button>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto bg-white rounded-2xl shadow-xl border">
              <table className="min-w-full text-sm">
                <thead className="bg-gray-100 text-gray-700">
                  <tr>
                    <th className="text-left px-4 py-3">Sipariş #</th>
                    <th className="text-left px-4 py-3">Sepet #</th>
                    <th className="text-left px-4 py-3">Özet</th>
                    <th className="text-right px-4 py-3">Adet</th>
                    <th className="text-right px-4 py-3">Birim Fiyat</th>
                    <th className="text-right px-4 py-3">Toplam</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((it) => {
                    const birim = Number(it.BirimFiyat) || 0;
                    const toplam = Number(it.ToplamFiyat) || 0;
                    const modelAd = it.ModelAdi || modelMap[it.ModelId] || `Model #${it.ModelId}`;
                    const markaAd = it.MarkaAdi || markaMap[it.MarkaId] || `Marka #${it.MarkaId}`;
                    return (
                      <tr key={it.SiparisId} className="border-t hover:bg-gray-50 transition">
                        <td className="px-4 py-3 text-gray-700">{it.SiparisId}</td>
                        <td className="px-4 py-3 text-gray-700">{it.SepetId}</td>
                        <td className="px-4 py-3">
                          <div className="text-gray-900 font-bold">
                            {modelAd} • {markaAd}
                          </div>
                          <div className="text-gray-600 text-xs">
                            {it.Genislik}×{it.Yukseklik} cm | {it.Adet} adet
                          </div>
                          <div className="text-gray-500 text-xs">
                            {it.CamTipi ? `Cam: ${it.CamTipi} • ` : ""}
                            {it.Renk ? `Renk: ${it.Renk} • ` : ""}
                            {it.AcilimTipi ? `Açılım: ${it.AcilimTipi}` : ""}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-medium text-gray-700">{it.Adet}</td>
                        <td className="px-4 py-3 text-right text-gray-700">{formatTutar(birim)} ₺</td>
                        <td className="px-4 py-3 text-right font-bold text-gray-900">
                          {formatTutar(toplam)} ₺
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button onClick={() => handleRemove(it.SiparisId)} className="text-red-600 hover:text-red-800 text-sm font-medium">
                            Kaldır
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="bg-gray-100 border-t-2 border-gray-300">
                  <tr>
                    <td colSpan={3} className="px-4 py-3 text-gray-700 font-semibold">
                      Toplam Ürün: <b className="text-gray-900">{items.length}</b>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-gray-900">
                      <b>{adetToplam}</b>
                    </td>
                    <td className="px-4 py-3"></td>
                    <td className="px-4 py-3 text-right text-xl font-extrabold">
                      <span className={TEXT_PRIMARY_COLOR}>{formatTutar(toplamTutar)} ₺</span>
                    </td>
                    <td className="px-4 py-3"></td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Alt İşlem Butonları */}
            <div className="flex flex-col md:flex-row gap-3 justify-end">
              <button onClick={() => navigate("/")} className="w-full md:w-auto bg-gray-900 text-white px-6 py-3 rounded-xl hover:bg-gray-500 font-semibold transition">
                Alışverişe Devam Et
              </button>
              <button
                onClick={handlePdfIndir}
                disabled={pdfLoading || items.length === 0}
                className="w-full md:w-auto bg-gray-900 text-white px-6 py-3 rounded-xl hover:bg-gray-500 disabled:opacity-50 font-semibold transition"
                title="Sepeti PDF olarak indir"
              >
                {pdfLoading ? "Hazırlanıyor..." : "Teklif (PDF) İndir"}
              </button>
              <button
                onClick={() => setConfirmClearOpen(true)}
                disabled={!sepetId || items.length === 0}
                className="w-full md:w-auto border bg-gray-900 text-white px-6 py-3 rounded-xl hover:bg-gray-500 disabled:opacity-50 font-semibold transition"
                title="Aktif sepetin tüm kalemlerini sil"
              >
                Sepeti Temizle
              </button>  
              <button onClick={() => alert("Ödeme Yok Dua Edin Yeter 🤪")} className={`w-full md:w-auto bg-gray-900 text-white px-6 py-3 rounded-xl hover:bg-gray-500 disabled:opacity-50 font-semibold transition`}>
                Ödemeye Geç
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );

  return (
    <>
      <MobileView />
      <DesktopView />
      <ConfirmModal
        open={confirmClearOpen}
        title="Sepeti Temizle"
        desc={sepetId ? `Aktif sepet (#${sepetId}) içindeki tüm siparişler silinsin mi? Bu işlem geri alınamaz!` : "Aktif sepet bulunamadı."}
        confirmText="Evet, sil"
        onConfirm={handleClearCart}
        onClose={() => setConfirmClearOpen(false)}
      />
      <Toast open={!!toast} type={toast?.type} message={toast?.msg || ""} onClose={() => setToast(null)} />
    </>
  );
}
