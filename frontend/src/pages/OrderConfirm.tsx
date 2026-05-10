import { useLocation, useNavigate } from "react-router-dom";
import { useEffect, useMemo, useState, useCallback } from "react";
import { BASE, getActiveCartId, setActiveCartId } from "../lib/api";

// Sabit Renkler (Tasarım ve performans için dışarı alındı)
const PVC_RENKLER = [
  { name: "Beyaz (RAL 9016)", value: "#F6F7F7" },
  { name: "Antrasit Gri (RAL 7016)", value: "#4B4F54" },
  { name: "Altın Meşe", value: "#A7743A" },
  { name: "Koyu Meşe", value: "#5E3A1C" },
  { name: "Maun", value: "#4A2C2A" },
  { name: "Ceviz", value: "#6B4A2B" },
];

interface Model {
  ModelId: number;
  ModelAdi: string;
  ModelTuru?: string;
  GorselUrl?: string;
}

interface LocationState {
  model?: Model;
  SiparisId?: number;
  MarkaId?: number;
  markaId?: number;
  ModelId?: number;
  SaticiId?: number;
  saticiId?: number;
  Genislik?: number;
  genislik?: number;
  Yukseklik?: number;
  yukseklik?: number;
  ProfilGenisligi?: number;
  profilGenisligi?: number;
  profilId?: number;
  AcilimTipi?: string;
  acilimTipi?: string;
  CamTipi?: string;
  camTipi?: string;
  RenkName?: string;
  RenkHex?: string;
  Renk?: string;
  Pervaz?: string;
  pervaz?: string;
  Denizlik?: string;
  denizlik?: string;
  Adet?: number;
  adet?: number;
  SiparisNotu?: string;
  siparisNotu?: string;
  birimFiyat?: number;
  toplamFiyat?: number;
  detay?: Detay;
  TeklifId?: number;
}

interface ApiResponse {
  SepetId?: number;
  sepetId?: number;
  id?: number;
  cartId?: number;
  SiparisId?: number;
  birimFiyat?: number;
  toplamFiyat?: number;
  [key: string]: unknown;
}

interface CartItem {
  SepetId: number | null;
  SiparisId: number | null;
  Adet: number;
  t: number;
}

interface Detay {
  alanM2?: number;
  alanM2Fireli?: number;
  metretul: number;
  profilFiyat: number;
  camFiyat: number;
  acilimFiyat: number;
  renkFiyat: number;
  pervazFiyat: number;
  denizlikFiyat: number;
  markaFiyat: number;
  montajTipi?: "adet" | "m2";
  montajBirim?: number;
  montajFiyat?: number;
  fireYuzde?: number;
  karYuzde?: number;
  karTutar?: number;
}

// Fiyatları formatlayan yardımcı fonksiyon
const formatCurrency = (value: number | string) => {
    const num = Number(value);
    return Number.isFinite(num) ? num.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "—";
};

export default function OrderConfirm() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const s = useMemo(() => (state as LocationState) || {}, [state]);

  // normalize
  const model: Model | null = s?.model ?? null;
  const siparisId: number | null = s?.SiparisId ?? null;
  const markaId: number | null = s?.MarkaId ?? s?.markaId ?? null;
  const saticiId: number | null = s?.SaticiId ?? s?.saticiId ?? null; 

  const genislikCm: number = Number(s?.Genislik ?? s?.genislik ?? 0); 
  const yukseklikCm: number = Number(s?.Yukseklik ?? s?.yukseklik ?? 0); 
  const profilGenisligiMm: number = Number(
    s?.ProfilGenisligi ?? s?.profilGenisligi ?? s?.profilId ?? 0
  ); 
  const acilimTipi: string | null = s?.AcilimTipi ?? s?.acilimTipi ?? null;
  const camTipi: string = s?.CamTipi ?? s?.camTipi ?? "Cam Yok";

  // Renk (isim/hex)
  const renkNameFromState: string | null =
    s?.RenkName ??
    (typeof s?.Renk === "string" && !String(s.Renk).startsWith("#") ? s.Renk : null);
  const renkHexFromState: string | null =
    s?.RenkHex ?? (s?.Renk?.startsWith?.("#") ? s.Renk : null);
  const renkRaw: string = renkHexFromState ?? s?.Renk ?? "#F6F7F7";

  const pervaz: string = s?.Pervaz ?? s?.pervaz ?? "Var";
  const denizlik: string = s?.Denizlik ?? s?.denizlik ?? "Var";
  const adet: number = Number(s?.Adet ?? s?.adet ?? 1);
  
  const siparisNotu: string | null = s?.SiparisNotu ?? s?.siparisNotu ?? null; 


  const renkOkunur = useMemo(() => {
    if (renkNameFromState) return renkNameFromState;
    const found = PVC_RENKLER.find(
      (r) => r.value.toLowerCase() === String(renkRaw).toLowerCase()
    );
    if (found) return found.name;
    if (String(renkRaw).startsWith("#")) return renkRaw;
    return `Renk: ${renkRaw}`;
  }, [renkNameFromState, renkRaw]);

  // İlk fiyat/detay state’ten gelsin
  const [fiyat, setFiyat] = useState<{ birimFiyat: number; toplamFiyat: number }>({
    birimFiyat: Number(s?.birimFiyat ?? 0),
    toplamFiyat: Number(s?.toplamFiyat ?? 0),
  });
  const [detay, setDetay] = useState<Detay | null>(s?.detay ?? null);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    if (!s) navigate("/", { replace: true });
  }, [s, navigate]);

  // Alan (gösterim fallback’i; backend’den fire’li alan da geliyor)
  const alanM2 = useMemo(() => {
    const v = (Number(genislikCm) * Number(yukseklikCm)) / 10000;
    return Number.isFinite(v) ? v : 0;
  }, [genislikCm, yukseklikCm]);

  // Güçlü JSON extractor (useCallback ile sarıldı)
  const extractDetay = useCallback(function(d: unknown) {
    const asRecord = d as Record<string, unknown>;
    let incoming: unknown =
      asRecord?.detay ?? asRecord?.Detay ?? asRecord?.detail ?? asRecord?.details ?? 
      (asRecord?.data as Record<string, unknown>)?.detay ?? 
      (asRecord?.data as Record<string, unknown>)?.details ?? 
      (asRecord?.data as Record<string, unknown>)?.breakdown ?? 
      asRecord?.breakdown ?? null;

    if (typeof incoming === "string") {
      try { incoming = JSON.parse(incoming); } catch { /* yut */ }
    }
    return incoming && typeof incoming === "object" ? incoming as Detay : null;
  }, []);

  async function callJSON(url: string, body: unknown) {
    const r = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(body),
    });
    let d: ApiResponse = {};
    try { 
      d = await r.json(); 
    } catch (error) { 
      console.error("Error parsing JSON:", error);
      d = {}; 
    }
    return { ok: r.ok, data: d, status: r.status };
  }

  // Sipariş confirm → önce /siparisler/:id/confirm; detay gelmezse /orderconfirm fallback
  useEffect(() => {
    if (!siparisId) return;

    (async () => {
      setConfirmLoading(true);
      setConfirmError(null);
      try {
        const payload = {
          SiparisId: siparisId,
          MarkaId: markaId ?? undefined,
          SaticiId: saticiId ?? undefined,
        };
        
        // 1) asıl endpoint
        const first = await callJSON(
          `${BASE}/siparisler/${siparisId}/confirm?t=${Date.now()}`,
          payload
        );

        // fiyat güncelle
        if (typeof first.data?.birimFiyat === "number") {
          const bf = Number(first.data.birimFiyat);
          const tf =
            typeof first.data?.toplamFiyat === "number" ? Number(first.data.toplamFiyat) : bf * adet;
          setFiyat({ birimFiyat: bf, toplamFiyat: tf });
        }

        let detayObj = extractDetay(first.data);

        // 2) fallback: halen detay yoksa /orderconfirm
        if (!detayObj) {
          const fallback = await callJSON(
            `${BASE}/orderconfirm?t=${Date.now()}`,
            payload
          );

          if (typeof fallback.data?.birimFiyat === "number") {
            const bf = Number(fallback.data.birimFiyat);
            const tf =
              typeof fallback.data?.toplamFiyat === "number" ? Number(fallback.data.toplamFiyat) : bf * adet;
            setFiyat({ birimFiyat: bf, toplamFiyat: tf }); 
          }

          detayObj = extractDetay(fallback.data);

          if (!detayObj) {
            setConfirmError(
              `Detay verisi alınamadı (status: ${first.status} / fallback: ${fallback.status}).`
            );
          }
        }

        if (detayObj) setDetay(detayObj as Detay);
      } catch (e: unknown) {
        setConfirmError((e as Error)?.message || "Bilinmeyen hata");
      } finally {
        setConfirmLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [siparisId]);

  // Kırılım (fire’i TL olarak ayır)
  const kirilim = useMemo(() => {
    // Null kontrolü yapıldı
    if (!detay) return null;

    // Detay objesine güvenli erişim
    const pf = Number(detay.profilFiyat || 0);
    const cf = Number(detay.camFiyat || 0);
    const aT = Number(detay.acilimFiyat || 0);
    const rT = Number(detay.renkFiyat || 0);
    const perT = Number(detay.pervazFiyat || 0);
    const denT = Number(detay.denizlikFiyat || 0);
    const mT = Number(detay.markaFiyat || 0);
    const karT = Number(detay.karTutar || 0);

    const firePct = Number(detay.fireYuzde || 0);
    const fireK = 1 + (isFinite(firePct) ? firePct : 0) / 100;

    const mtulFire = Number(detay.metretul || 0);
    const mtulBase = fireK > 0 ? mtulFire / fireK : mtulFire;

    const alanBase = Number.isFinite(Number(detay.alanM2))
      ? Number(detay.alanM2)
      : alanM2;
    const alanFire = Number.isFinite(Number(detay.alanM2Fireli))
      ? Number(detay.alanM2Fireli)
      : alanBase * fireK;

    const profilBase = mtulBase * pf;
    const profilFire = mtulFire * pf;

    const camBase = alanBase * cf;
    const camFire = alanFire * cf;

    const montajBirim = Number(detay.montajBirim || 0);
    const montajBase =
      detay.montajTipi === "m2" ? alanBase * montajBirim : montajBirim;
    const montajFire =
      detay.montajTipi === "m2" ? alanFire * montajBirim : montajBirim;

    const fireTutar =
      (profilFire - profilBase) + (camFire - camBase) + (montajFire - montajBase);

    const araToplamBaz =
      profilBase + camBase + aT + rT + perT + denT + mT + montajBase;

    const araToplamGercek = araToplamBaz + fireTutar;
    const birimToplam = araToplamGercek + karT;

    return {
      mtulBase, mtulFire, alanBase, alanFire,
      profilTutarBase: profilBase,
      camTutarBase: camBase,
      montajTutarBase: montajBase,
      fireTutar,
      acilimTutar: aT, renkTutar: rT, pervazTutar: perT, denizlikTutar: denT, markaTutar: mT,
      karTutar: karT,
      birimToplam,
      // Render için detay verilerini de aktar
      fireYuzde: detay.fireYuzde, 
      karYuzde: detay.karYuzde,
      montajTipi: detay.montajTipi,
      montajFiyat: detay.montajFiyat,
      montajBirim: detay.montajBirim,
    };
  }, [detay, alanM2]);

  const handleSepeteEkle = async () => {
    try {
      // Kirilim null kontrolü yapıldı
      if (!kirilim || !detay) {
         alert("Sepete ekleme işlemi için fiyat hesaplamaları bekleniyor. Lütfen sayfa yüklenene kadar bekleyiniz.");
         return;
      }
      
      const renkToSend = renkNameFromState || renkOkunur;

      const rawActive = getActiveCartId();
      const sepetIdToSend =
        Number.isFinite(Number(rawActive)) && Number(rawActive) > 0
          ? Number(rawActive)
          : undefined;

      const res = await fetch(`${BASE}/sepet`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          SepetId: sepetIdToSend,
          SiparisId: siparisId ?? null,
          TeklifId: s?.TeklifId ?? null,
          // detay ve kirilim null kontrolü yapıldı
          KarYuzdesi: typeof detay.karYuzde === "number" ? detay.karYuzde : undefined,
          ModelId: s?.ModelId ?? model?.ModelId,
          MarkaId: markaId,
          Genislik: genislikCm,
          Yukseklik: yukseklikCm,
          ProfilGenisligi: profilGenisligiMm,
          ProfilId: profilGenisligiMm,
          AcilimTipi: acilimTipi,
          Renk: renkToSend,
          RenkHex: renkHexFromState ?? null,
          CamTipi: camTipi,
          Pervaz: pervaz || null, 
          Denizlik: denizlik || null, 
          Adet: adet,
          BirimFiyat: fiyat.birimFiyat,
          // kirilim null kontrolü yapıldı
          ToplamFiyat:
            fiyat.toplamFiyat || (kirilim.birimToplam * adet),
        }),
      });

      if (!res.ok) throw new Error("Sepete eklenemedi!");

      let data: ApiResponse = {};
      try { 
        data = await res.json(); 
      } catch (error) {
        console.error("Error parsing response:", error);
      }

      const yeniIdRaw = data.SepetId ?? data.sepetId ?? data.id ?? data.cartId ?? null;
      const yeni = Number(yeniIdRaw);
      const aktif = getActiveCartId();

      if (Number.isFinite(yeni) && yeni > 0 && aktif !== yeni) {
        setActiveCartId(yeni);
      }

      try {
        const finalSepetId =
          Number.isFinite(yeni) && yeni > 0
            ? yeni
            : (Number.isFinite(Number(aktif)) ? Number(aktif) : null);

        const raw = localStorage.getItem("sepet");
        const arr: CartItem[] = raw ? JSON.parse(raw) : [];
        arr.push({
          SepetId: finalSepetId,
          SiparisId: data.SiparisId ?? siparisId ?? null,
          Adet: adet,
          t: Date.now(),
        });
        localStorage.setItem("sepet", JSON.stringify(arr));
      } catch (error) {
        console.error("Error updating localStorage cart:", error);
      }

      try { 
        window.dispatchEvent(new Event("sepet:change")); 
      } catch (error) {
        console.error("Error dispatching cart change event:", error);
      }

      setAdded(true);
    } catch (err) {
      console.error(err);
      alert("Sepete eklenirken hata oluştu!");
    }
  };

  if (!s) return <div className="p-8 text-center">Geçerli bir sipariş bulunamadı.</div>;

  // Render sırasında kirilim veya detay null ise, sadece güvenli alanları gösteririz.
  const isDataReady = detay !== null && kirilim !== null;

  return (
    <div className="bg-gray-50 min-h-screen p-6 md:p-10 grid grid-cols-1 lg:grid-cols-2 gap-8">
      
      {/* SOL: Görsel */}
      <div className="bg-white rounded-2xl shadow-xl p-4 flex flex-col items-center justify-center lg:sticky lg:top-10 lg:self-start">
        <h2 className="text-xl font-bold text-gray-900 mb-4 border-b pb-2 w-full text-center">
            {model?.ModelAdi || "Sipariş Onayı"}
        </h2>
        {model?.GorselUrl ? (
          <img
            src={model.GorselUrl}
            alt={model.ModelAdi}
            className="max-h-[520px] w-full object-contain rounded-lg"
          />
        ) : (
          <div className="h-[400px] w-full grid place-items-center text-gray-400 border border-dashed rounded-lg bg-gray-100">
            <span className="text-lg">🖼️ Görsel bulunamadı</span>
          </div>
        )}
        
        {/* Sipariş Notu (Stil Güncellendi) */}
        {siparisNotu && (
          <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm w-full">
            <span className="font-semibold text-blue-800">Sipariş Notu:</span> <span className="text-gray-700 italic">{siparisNotu}</span>
          </div>
        )}
        
        {siparisId && (
          <div className="text-xs text-gray-500 mt-2 w-full text-right">
            Sipariş No: <b>{siparisId}</b>
          </div>
        )}
      </div>

      {/* SAĞ: Bilgiler + Fiyat */}
      <div className="space-y-6">
        
        {/* Özellikler */}
        <div className="bg-white rounded-2xl shadow-xl p-5 border border-gray-200">
             <h3 className="text-xl font-bold text-gray-900 mb-4 border-b pb-3">
              Ürün Özellikleri
            </h3>
            <div className="grid grid-cols-2 gap-3 text-sm text-gray-700">
                <div className="py-1">Genişlik: <b className="text-gray-900">{genislikCm} cm</b></div>
                <div className="py-1">Yükseklik: <b className="text-gray-900">{yukseklikCm} cm</b></div>
                {/* Detay/Alan gösterimi */}
                <div className="py-1">Alan: <b className="text-gray-900">{(detay?.alanM2 ?? alanM2).toFixed(3)} m²</b></div> 
                <div className="py-1">Profil: <b className="text-gray-900">{profilGenisligiMm} mm</b></div>
                <div className="py-1">Açılım: <b className="text-gray-900">{acilimTipi ?? "—"}</b></div>
                <div className="py-1">Cam: <b className="text-gray-900">{camTipi}</b></div>
                <div className="py-1">Renk: <b className="text-gray-900">{renkOkunur}</b></div>
                <div className="py-1">Adet: <b className="text-gray-900">{adet}</b></div>
                <div className="py-1">Pervaz: <b className="text-gray-900">{pervaz}</b></div>
                <div className="py-1">Denizlik: <b className="text-gray-900">{denizlik}</b></div>
            </div>
        </div>

        {/* Fiyat Kırılımı */}
        <div className="bg-white rounded-2xl shadow-xl p-5 border border-gray-200">
          <h3 className="text-xl font-bold text-gray-900 mb-4 border-b pb-3">
            Fiyat Kırılımı (1 Adet)
          </h3>

          {confirmLoading && (
            <div className="text-center py-8 text-gray-500">
              <div className="animate-spin inline-block w-6 h-6 border-[3px] border-current border-t-transparent text-blue-800 rounded-full" role="status" />
              <p className="mt-3">Hesaplama detayları getiriliyor...</p>
            </div>
          )}
          
          {confirmError && (
              <div className="p-4 bg-red-100 text-red-800 rounded-lg text-sm font-medium border border-red-300">
                ⚠️ Hata: Detaylar alınamadı. {confirmError}
              </div>
            )}

          {!isDataReady ? (
            // Basit fiyat gösterimi (detaylar yüklenene kadar)
            <div className="space-y-2 text-sm">
              <div className="flex justify-between font-semibold text-base">
                <span>Birim Fiyat</span>
                <b className="text-gray-900">{formatCurrency(fiyat.birimFiyat || 0)} ₺</b>
              </div>
              <div className="flex justify-between font-bold text-xl py-2 border-t mt-2">
                <span>Toplam ({adet} Adet)</span>
                <b className="text-blue-800">{formatCurrency(fiyat.toplamFiyat || fiyat.birimFiyat * adet)} ₺</b>
              </div>
              <div className="text-xs text-gray-500 pt-2">
                Detaylar için sipariş onayı bekleniyor.
              </div>
            </div>
          ) : (
            // Detaylar yüklendiğinde kırılımın gösterimi
            <div className="space-y-2 text-sm">
              
              {/* Kırılım Detayları */}
              <div className="flex justify-between">
                <span className="text-gray-600">
                  Profil ({kirilim!.mtulBase.toFixed(3)} mtül)
                </span>
                <b className="text-gray-900">{formatCurrency(kirilim!.profilTutarBase)} ₺</b>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">
                  Cam ({kirilim!.alanBase.toFixed(3)} m²)
                </span>
                <b className="text-gray-900">{formatCurrency(kirilim!.camTutarBase)} ₺</b>
              </div>
              <div className="flex justify-between"><span>Açılım</span><b className="text-gray-900">{formatCurrency(kirilim!.acilimTutar)} ₺</b></div>
              <div className="flex justify-between"><span>Renk</span><b className="text-gray-900">{formatCurrency(kirilim!.renkTutar)} ₺</b></div>
              <div className="flex justify-between"><span>Pervaz</span><b className="text-gray-900">{formatCurrency(kirilim!.pervazTutar)} ₺</b></div>
              <div className="flex justify-between"><span>Denizlik</span><b className="text-gray-900">{formatCurrency(kirilim!.denizlikTutar)} ₺</b></div>
              <div className="flex justify-between"><span>Marka</span><b className="text-gray-900">{formatCurrency(kirilim!.markaTutar)} ₺</b></div>
              
              {typeof kirilim!.montajFiyat === "number" && (
                <div className="flex justify-between">
                  <span>Montaj ({kirilim!.montajTipi === "m2" ? "m²" : "adet"} bazlı)</span>
                  <b className="text-gray-900">{formatCurrency(kirilim!.montajTutarBase)} ₺</b>
                </div>
              )}
              
              {/* Fire (Normal renge geri döndürüldü) */}
              {Number.isFinite(Number(kirilim!.fireYuzde)) && Number(kirilim!.fireYuzde) !== 0 && (
                <div className="flex justify-between">
                  <span>Fire (%{formatCurrency(Number(kirilim!.fireYuzde))})</span>
                  <b className="text-gray-900">{formatCurrency(kirilim!.fireTutar)} ₺</b>
                </div>
              )}
              
              {/* Kâr (Normal renge geri döndürüldü) */}
              {typeof kirilim!.karTutar === "number" && (
                <div className="flex justify-between">
                  <span>Kâr (%{kirilim!.karYuzde ?? 0})</span>
                  <b className="text-gray-900">{formatCurrency(kirilim!.karTutar)} ₺</b>
                </div>
              )}
              
              <hr className="my-3 border-gray-300" />
              
              <div className="flex justify-between text-lg font-semibold">
                <span>Birim Toplam (1 Adet)</span>
                <b className="text-gray-900">{formatCurrency(kirilim!.birimToplam)} ₺</b>
              </div>
              <div className="flex justify-between text-2xl font-bold py-2">
                <span>Genel Toplam ({adet} Adet)</span>
                {/* Genel Toplam (Lacivert vurgu korundu) */}
                <b className="text-blue-800">{formatCurrency(fiyat.toplamFiyat || kirilim!.birimToplam * adet)} ₺</b>
              </div>
            </div>
          )}
        </div>

        {/* EYLEM BUTONLARI (Stil Güncellendi) */}
        <div className="flex flex-col md:flex-row gap-3 pt-2">
          <button
            type="button"
            onClick={handleSepeteEkle}
            disabled={added}
            // Koyu lacivert/siyah buton
            className={`flex-1 px-6 py-3 rounded-xl text-lg font-bold text-white transition shadow-lg ${added ? "bg-gray-500 cursor-not-allowed" : "bg-gray-900 hover:bg-black"}`}
          >
            {added ? "✅ Sepete Eklendi" : "🛒 Sepete Ekle"}
          </button>
          <button
            type="button"
            onClick={() => navigate('/sepet')}
            // Açık lacivert vurgu butonu
            className={`flex-1 px-6 py-3 rounded-xl text-lg font-bold transition shadow-lg ${added ? "bg-blue-800 text-white hover:bg-blue-900" : "bg-gray-300 text-gray-600 cursor-not-allowed"}`}
            disabled={!added}
          >
            Sepeti Görüntüle
          </button>
        </div>
      </div>
    </div>
  );
}
