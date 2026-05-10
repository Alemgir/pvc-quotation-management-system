import React, { useEffect, useMemo, useState, Fragment, useCallback, lazy, Suspense } from "react";
import { useParams, useNavigate } from "react-router-dom";

// Lazy load 3D components to avoid SSR issues
const Door3D = lazy(() => import("../components/Door3D"));
const Window3D = lazy(() => import("../components/Window3D"));

import {
  BASE,
  getActiveCartId,
  setActiveCartId,
  compareVendorsSellerAware,
} from "../lib/api";

// Hooks
import { useProductConfig } from "../hooks/useProductConfig";
import { useSellerSearch } from "../hooks/useSellerSearch";
import { useOrientation } from "../hooks/useOrientation";
import { useToast } from "../hooks/useToast";

// UI
import { Skeleton, SellerRowsSkeleton } from "../components/ui";

// Types
import type {
  Model,
  Marka,
  Sehir,
  Ilce,
  Seller,
  CompareRow,
} from "../types/product";
import { PVC_COLORS } from "../types/product";

// Utils
import {
  uniqueBrands,
  getColorName,
  isProductDoor,
} from "../utils/productHelpers";

const pvcRenkler = PVC_COLORS;
type MobileTab = "gorunum" | "ayarlar" | "satici" | "ozet";

export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const { toasts, success, error: errorToast } = useToast();
  const landscape = useOrientation();

  const [model, setModel] = useState<Model | null>(null);
  const [loading, setLoading] = useState(true);

  const { config, updateConfig } = useProductConfig(model?.ModelId);

  const [markalar, setMarkalar] = useState<Marka[]>([]);
  const [sehirler, setSehirler] = useState<Sehir[]>([]);
  const [ilceler, setIlceler] = useState<Ilce[]>([]);

  const { sellers, isLoading: sellersLoading } = useSellerSearch(
    config.markaId,
    config.sehirId,
    config.ilceId
  );

  const [mobileTab, setMobileTab] = useState<MobileTab>("gorunum");
  const [fsOpen, setFsOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [adetText, setAdetText] = useState<string>("1");
  const [siparisNotu, setSiparisNotu] = useState<string>("");

  const [cmpOpen, setCmpOpen] = useState(false);
  const [cmpLoading, setCmpLoading] = useState(false);
  const [cmpRows, setCmpRows] = useState<CompareRow[]>([]);
  const [cmpError, setCmpError] = useState<string | null>(null);

  const isDoor = useMemo(() => isProductDoor(model), [model]);
  const isWindow = !isDoor;
  const selectedMarka = useMemo(
    () =>
      typeof config.markaId === "number"
        ? markalar.find((m) => m.MarkaId === config.markaId)
        : undefined,
    [markalar, config.markaId]
  );
  const renkName = useMemo(
    () => getColorName(config.renkHex, PVC_COLORS),
    [config.renkHex]
  );
  const mobile3DHeight = landscape ? "70vh" : "40vh";
  const canSubmit =
    config.markaId !== "" && config.sehirId !== "" && config.ilceId !== "";
  const noSellers =
    sellers.exact.length === 0 && sellers.sameBrandCity.length === 0;

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const [mRes, mkRes, sehirRes] = await Promise.all([
          fetch(`${BASE}/model/${id}`),
          fetch(`${BASE}/marka`),
          fetch(`${BASE}/lokasyon/sehirler`),
        ]);

        if (!mRes.ok) throw new Error("Model alınamadı");
        const m = await mRes.json();
        setModel(m);

        if (!mkRes.ok) throw new Error("Markalar alınamadı");
        const mk = await mkRes.json();
        setMarkalar(uniqueBrands(mk));

        setSehirler(await (sehirRes.ok ? sehirRes.json() : []));
      } catch (e) {
        console.error(e);
        errorToast("Sayfa yüklenemedi");
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    (async () => {
      updateConfig({ selectedSaticiId: null });
      if (config.sehirId !== "") {
        const ilceRes = await fetch(
          `${BASE}/lokasyon/ilceler?sehirId=${config.sehirId}`
        );
        setIlceler(await (ilceRes.ok ? ilceRes.json() : []));
        updateConfig({ ilceId: "" });
      } else {
        setIlceler([]);
        updateConfig({ ilceId: "" });
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.sehirId]);

  const handleCompare = useCallback(async () => {
    try {
      setCmpError(null);
      setCmpLoading(true);
      if (config.sehirId === "") {
        setCmpError("Fiyat karşılaştırma için önce şehir seçiniz.");
        setCmpOpen(true);
        return;
      }
      const payload = {
        ModelId: model!.ModelId,
        Genislik: config.genislikCm,
        Yukseklik: config.yukseklikCm,
        ProfilGenisligi: isWindow ? Number(config.profilGenisligiMm) : null,
        CamTipi: isWindow ? config.camTipi : "Cam Yok",
        AcilimTipi: isWindow ? config.acilimTipi : null,
        Renk: renkName.trim(),
        Pervaz: config.pervaz,
        Denizlik: config.denizlik,
        Adet: config.adet,
        SehirId: typeof config.sehirId === "number" ? config.sehirId : null,
        IlceId: typeof config.ilceId === "number" ? config.ilceId : null,
      };

      const data = await compareVendorsSellerAware(payload);
      setCmpRows((data.items || []) as CompareRow[]);
      setCmpOpen(true);
    } catch (e: unknown) {
      console.error(e);
      const errorMessage = e instanceof Error ? e.message : "Karşılaştırma alınamadı";
      setCmpError(errorMessage);
      setCmpOpen(true);
    } finally {
      setCmpLoading(false);
    }
  }, [config, model, isWindow, renkName]);

  const shareConfig = useCallback(async () => {
    try {
      const url = new URL(window.location.href);
      const p = url.searchParams;
      p.set("mk", String(config.markaId || ""));
      p.set("s", String(config.sehirId || ""));
      p.set("i", String(config.ilceId || ""));
      p.set("g", String(config.genislikCm));
      p.set("y", String(config.yukseklikCm));
      if (!isDoor) {
        p.set("pg", String(config.profilGenisligiMm));
        p.set("a", config.acilimTipi);
        p.set("cam", config.camTipi);
      }
      p.set("r", config.renkHex);
      p.set("pv", config.pervaz);
      p.set("dz", config.denizlik);
      p.set("ad", String(config.adet));
      const target = url.toString();

      interface NavigatorWithShare {
        share?: (data: { title?: string; text?: string; url?: string }) => Promise<void>;
      }

      const nav = navigator as unknown as NavigatorWithShare;
      if (nav.share && typeof nav.share === "function") {
        await nav.share({
          title: model?.ModelAdi ?? "PVC Teklif",
          text: "Konfigürasyon",
          url: target,
        });
        return;
      }
      const wa = `https://wa.me/?text=${encodeURIComponent(target)}`;
      const w = window.open(wa, "_blank", "noopener,noreferrer");
      if (w) return;

      await navigator.clipboard.writeText(target);
      success("Bağlantı kopyalandı");
    } catch {
      errorToast("Paylaşım açılamadı");
    }
  }, [config, isDoor, model?.ModelAdi, success, errorToast]);

  const handleSiparisTamamla = useCallback(async () => {
    try {
      if (config.markaId === "") return errorToast("Lütfen marka seçiniz.");
      if (!config.sehirId) return errorToast("Lütfen şehir seçiniz.");
      if (!config.ilceId) return errorToast("Lütfen ilçe seçiniz.");
      if (
        !config.genislikCm ||
        !config.yukseklikCm ||
        (isWindow && !config.profilGenisligiMm)
      )
        return errorToast("Lütfen ölçüleri doldurun.");

      const finalAdet = Number(adetText) > 0 ? Number(adetText) : 1;
      updateConfig({ adet: finalAdet });
      if (finalAdet < 1) return errorToast("Adet en az 1 olmalı.");

      const rawActive = getActiveCartId();
      const aktifSepetId = Number(rawActive);
      const sepetIdToSend =
        Number.isFinite(aktifSepetId) && aktifSepetId > 0
          ? aktifSepetId
          : undefined;

      const body: unknown = {
        SepetId: sepetIdToSend,
        ModelId: model!.ModelId,
        MarkaId: config.markaId,
        SaticiId: config.selectedSaticiId ?? undefined,
        SehirId: config.sehirId,
        IlceId: config.ilceId,
        Genislik: config.genislikCm,
        Yukseklik: config.yukseklikCm,
        ProfilId: null,
        ProfilGenisligi: isWindow ? Number(config.profilGenisligiMm) : null,
        AcilimTipi: isDoor ? null : config.acilimTipi,
        CamTipi: isDoor ? "Cam Yok" : config.camTipi,
        Renk: renkName.trim(),
        Pervaz: config.pervaz,
        Denizlik: config.denizlik,
        Adet: finalAdet,
        SiparisNotu: siparisNotu?.trim() ? siparisNotu.trim() : null,
      };

      const r = await fetch(`${BASE}/siparisler`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!r.ok) {
        const err = await r.json().catch(() => ({}));
        throw new Error(err?.message || "Sipariş oluşturulamadı");
      }

      const d = await r.json();
      const returnedSepetId = Number(
        d?.SepetId ?? d?.sepetId ?? d?.CartId ?? d?.cartId ?? NaN
      );
      if (Number.isFinite(returnedSepetId) && returnedSepetId > 0)
        setActiveCartId(returnedSepetId);

      const { SiparisId, birimFiyat, toplamFiyat, detay } = d;
      navigate("/orderconfirm", {
        state: {
          SiparisId,
          ModelId: model!.ModelId,
          MarkaId: config.markaId,
          SaticiId: config.selectedSaticiId ?? null,
          SehirId: config.sehirId,
          IlceId: config.ilceId,
          Genislik: config.genislikCm,
          Yukseklik: config.yukseklikCm,
          ProfilGenisligi: isDoor ? null : config.profilGenisligiMm,
          AcilimTipi: isDoor ? null : config.acilimTipi,
          CamTipi: isDoor ? "Cam Yok" : config.camTipi,
          RenkName: renkName.trim(),
          RenkHex: config.renkHex,
          Renk: renkName.trim(),
          Pervaz: config.pervaz,
          Denizlik: config.denizlik,
          Adet: finalAdet,
          birimFiyat,
          toplamFiyat,
          detay,
          isDoor,
          model,
          SiparisNotu: siparisNotu?.trim() || null,
        },
      });
    } catch (e: unknown) {
      console.error(e);
      const errorMessage = e instanceof Error ? e.message : "Sipariş gönderilirken hata oluştu!";
      errorToast(errorMessage);
    }
  }, [
    config,
    isWindow,
    isDoor,
    adetText,
    siparisNotu,
    model,
    renkName,
    updateConfig,
    errorToast,
    navigate,
  ]);

  if (loading) {
    return (
      <div className="p-4 space-y-6 md:p-10 md:space-y-8 bg-gray-50 min-h-screen">
        <Skeleton h={32} className="w-2/3 max-w-lg" />
        <div className="grid md:grid-cols-2 gap-6">
          <Skeleton h={400} className="w-full" />
          <div className="space-y-4">
            <Skeleton h={48} />
            <Skeleton h={48} />
            <Skeleton h={48} />
            <Skeleton h={48} />
          </div>
        </div>
        <Skeleton h={32} className="w-1/4 max-w-sm" />
        <SellerRowsSkeleton rows={3} />
      </div>
    );
  }
  if (!model)
    return (
      <div className="p-6 text-center text-xl text-red-500">
        Model bulunamadı.
      </div>
    );

  return (
    <>
      {/* ===== MOBILE ===== */}
      <section className="md:hidden min-h-screen flex flex-col bg-white">
        <div className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b shadow-sm">
          <div className="px-4 pt-4 pb-2 flex items-center justify-between gap-2">
            <button
              onClick={() => navigate(-1)}
              aria-label="Geri"
              className="p-2 text-gray-500 hover:text-gray-900 transition"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-6 w-6"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M10 19l-7-7m0 0l7-7m-7 7h18"
                />
              </svg>
            </button>
            <div className="flex-1 min-w-0 text-center">
              <h1 className="text-lg font-bold text-gray-900 line-clamp-1">
                {model.ModelAdi}
              </h1>
              {model.ModelTuru && (
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-blue-50 text-blue-800 font-medium">
                  {model.ModelTuru}
                </span>
              )}
            </div>
            <button
              onClick={() => setSheetOpen(true)}
              className="rounded-full bg-gray-100 text-gray-700 p-2 hover:bg-gray-200 transition"
              aria-label="Filtreler"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-6 w-6"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2a1 1 0 01-.293.707L16 11.414V15a1 1 0 01-.293.707l-3 3A1 1 0 0112 19H9a1 1 0 01-1-1v-4.586L3.293 6.707A1 1 0 013 6V4z"
                />
              </svg>
            </button>
          </div>

          <div className="px-4 pb-3 pt-1">
            <div className="grid grid-cols-4 gap-1 rounded-xl bg-gray-100 p-1">
              {(
                [
                  { key: "gorunum", label: "Görünüm" },
                  { key: "ayarlar", label: "Ayarlar" },
                  { key: "satici", label: "Satıcılar" },
                  { key: "ozet", label: "Özet" },
                ] as const
              ).map((t) => (
                <button
                  key={t.key}
                  onClick={() => setMobileTab(t.key)}
                  className={`px-1 py-2 text-[13px] rounded-lg transition-all duration-200 ${mobileTab === t.key
                    ? "bg-white shadow-md text-gray-900 font-semibold"
                    : "text-gray-600"
                    }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {mobileTab === "gorunum" && (
            <div className="p-4 space-y-4">
              <div className="rounded-2xl bg-gray-100 border shadow-lg overflow-hidden relative">
                <div
                  className="grid place-items-center bg-gray-100/70"
                  style={{ height: mobile3DHeight }}
                >
                  <Suspense fallback={<div className="text-center py-8">3D Model Yükleniyor...</div>}>
                    {isDoor ? (
                      <Door3D
                        key={`door-m-${model.ModelId}-${config.renkHex}-${config.genislikCm}-${config.yukseklikCm}-${config.pervaz}`}
                        widthMm={(Number(config.genislikCm) || 110) * 10}
                        heightMm={(Number(config.yukseklikCm) || 230) * 10}
                        colorHex={config.renkHex}
                        openRatio={0.35}
                        hinge="Sağ"
                        handleHeightRatio={0.5}
                        showPervaz={config.pervaz === "Var"}
                      />
                    ) : (
                      <Window3D
                        key={`window-m-${model.ModelId}-${config.renkHex}-${config.genislikCm}-${config.yukseklikCm}-${config.camTipi}-${config.acilimTipi}-${config.pervaz}-${config.denizlik}`}
                        widthMm={(Number(config.genislikCm) || 120) * 10}
                        heightMm={(Number(config.yukseklikCm) || 150) * 10}
                        colorHex={config.renkHex}
                        glassVisible={config.camTipi !== "Cam Yok"}
                        glassTint={(() => {
                          const t = (config.camTipi || "").toLocaleLowerCase(
                            "tr-TR"
                          );
                          if (t.includes("yok")) return "#a8d5ff";
                          if (t.includes("çift") || t.includes("cift"))
                            return "#bfe7ff";
                          if (t.includes("sinerji")) return "#a1d2ff";
                          if (t.includes("konfor")) return "#9ed0f8";
                          if (t.includes("üç") || t.includes("uc"))
                            return "#cbeaff";
                          return "#bfe7ff";
                        })()}
                        acilimTipi={config.acilimTipi}
                        openRatio={0.45}
                        showPervaz={config.pervaz === "Var"}
                        showDenizlik={config.denizlik === "Var"}
                      />
                    )}
                  </Suspense>
                </div>

                <button
                  onClick={() => setFsOpen(true)}
                  className="absolute top-3 right-3 rounded-full bg-black/50 text-white p-2 text-xs hover:bg-black/70 transition"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-5 w-5"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                  >
                    <path
                      fillRule="evenodd"
                      d="M3 4a1 1 0 011-1h3a1 1 0 010 2H5v2a1 1 0 01-2 0V4zm14 0a1 1 0 011 1v3a1 1 0 11-2 0V5h-2a1 1 0 110-2h3zm-4 13a1 1 0 01-1 1h-3a1 1 0 110-2h2v-2a1 1 0 112 0v3zM5 13a1 1 0 011 1v2h2a1 1 0 110 2H4a1 1 0 01-1-1v-3a1 1 0 012 0z"
                      clipRule="evenodd"
                    />
                  </svg>
                </button>
              </div>

              <div className="bg-white border rounded-xl p-4 shadow-sm space-y-3">
                <h3 className="text-sm font-semibold text-gray-900">
                  Seçili Özellikler
                </h3>
                <div className="flex flex-wrap gap-2 text-[12px]">
                  <span className="px-2 py-1 rounded-full border bg-gray-50">
                    Marka: <b>{selectedMarka?.MarkaAdi || "Seçiniz"}</b>
                  </span>
                  <span className="px-2 py-1 rounded-full border bg-gray-50">
                    Lokasyon:{" "}
                    <b>
                      {sehirler.find((s) => s.SehirId === config.sehirId)
                        ?.SehirAdi || "Seçiniz"}
                      {config.ilceId
                        ? " / " +
                        ilceler.find((i) => i.IlceId === config.ilceId)
                          ?.IlceAdi
                        : ""}
                    </b>
                  </span>
                  <span className="px-2 py-1 rounded-full border bg-gray-50">
                    Ölçü:{" "}
                    <b>
                      {config.genislikCm}×{config.yukseklikCm} cm
                    </b>
                  </span>
                  <span
                    className="px-2 py-1 rounded-full border bg-gray-50"
                    style={{
                      backgroundColor: config.renkHex,
                      color:
                        config.renkHex.toLowerCase() === "#f6f7f7"
                          ? "#333"
                          : "#fff",
                      borderColor:
                        config.renkHex.toLowerCase() === "#f6f7f7"
                          ? "#ccc"
                          : config.renkHex,
                    }}
                  >
                    Renk: <b>{renkName}</b>
                  </span>
                  {!isDoor && (
                    <span className="px-2 py-1 rounded-full border bg-gray-50">
                      Profil: <b>{config.profilGenisligiMm} mm</b>
                    </span>
                  )}
                  {!isDoor && (
                    <span className="px-2 py-1 rounded-full border bg-gray-50">
                      Cam: <b>{config.camTipi}</b>
                    </span>
                  )}
                  <span className="px-2 py-1 rounded-full border bg-gray-50">
                    Adet: <b>{adetText || "—"}</b>
                  </span>
                </div>
              </div>
            </div>
          )}

          {mobileTab === "ayarlar" && (
            <div className="p-4 space-y-4">
              <SectionCard
                title="Ölçüler & Profil"
                subtitle="Kapı/pencere boyutlarını ve profil kalınlığını ayarlayın."
              >
                <div className="grid grid-cols-1 gap-4">
                  <StepperRange
                    label="Genişlik (cm)"
                    min={20}
                    max={300}
                    value={config.genislikCm}
                    setValue={(v) => updateConfig({ genislikCm: v })}
                    activeColor="blue"
                  />
                  <StepperRange
                    label="Yükseklik (cm)"
                    min={20}
                    max={300}
                    value={config.yukseklikCm}
                    setValue={(v) => updateConfig({ yukseklikCm: v })}
                    activeColor="blue"
                  />
                  {!isDoor && (
                    <StepperRange
                      label="Profil Genişliği (mm)"
                      min={50}
                      max={100}
                      value={config.profilGenisligiMm}
                      setValue={(v) =>
                        updateConfig({ profilGenisligiMm: v })
                      }
                      activeColor="blue"
                    />
                  )}
                </div>
              </SectionCard>

              <SectionCard
                title="Malzeme & Aksesuar"
                subtitle="Renk, cam ve diğer detayları belirleyin."
              >
                <div className="space-y-4">
                  <ChipSelect
                    label="Renk"
                    value={config.renkHex}
                    onChange={(v) => updateConfig({ renkHex: v })}
                    options={pvcRenkler.map((r) => r.value)}
                    renderOpt={(v) => (
                      <div
                        style={{ backgroundColor: v }}
                        className={`w-3 h-3 rounded-full border border-gray-300 inline-block`}
                        title={pvcRenkler.find((r) => r.value === v)?.name}
                      />
                    )}
                    renderLabel={(v) =>
                      pvcRenkler.find((r) => r.value === v)?.name || "Renk"
                    }
                    activeClass="bg-gray-900 text-white border-gray-900 shadow-md"
                  />

                  {!isDoor && (
                    <>
                      <ChipSelect
                        label="Açılım Tipi"
                        value={config.acilimTipi}
                        onChange={(v) =>
                          updateConfig({ acilimTipi: v as "Sağ" | "Sol" | "Çift Açılım" })
                        }
                        options={["Sağ", "Sol", "Çift Açılım"]}
                        activeClass="bg-blue-800 text-white border-blue-800 shadow-md"
                      />
                      <ChipSelect
                        label="Cam Tipi"
                        value={config.camTipi}
                        onChange={(v) => updateConfig({ camTipi: v })}
                        options={[
                          "Cam Yok",
                          "Çift Cam",
                          "Sinerji Cam",
                          "Konfor Cam",
                          "Klasik Üç Cam",
                        ]}
                        activeClass="bg-blue-800 text-white border-blue-800 shadow-md"
                      />
                    </>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    <ChipSelect
                      label="Pervaz"
                      value={config.pervaz}
                      onChange={(v) => updateConfig({ pervaz: v as "Var" | "Yok" })}
                      options={["Var", "Yok"]}
                      activeClass="bg-blue-800 text-white border-blue-800 shadow-md"
                    />
                    <ChipSelect
                      label="Denizlik"
                      value={config.denizlik}
                      onChange={(v) => updateConfig({ denizlik: v as "Var" | "Yok" })}
                      options={["Var", "Yok"]}
                      activeClass="bg-blue-800 text-white border-blue-800 shadow-md"
                    />
                  </div>
                </div>
              </SectionCard>

              <SectionCard title="Adet & Not" subtitle="Sipariş adedini ve özel notlarınızı girin.">
                <Field label="Adet">
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="\d*"
                    value={adetText}
                    onChange={(e) => {
                      const v = e.target.value.replace(/[^\d]/g, "");
                      setAdetText(v);
                      if (/^\d+$/.test(v))
                        updateConfig({ adet: Math.max(1, Number(v)) });
                    }}
                    onBlur={() => {
                      const n = Number(adetText);
                      const safe = Number.isFinite(n) && n > 0 ? n : 1;
                      updateConfig({ adet: safe });
                      setAdetText(String(safe));
                    }}
                    className="w-full rounded-lg border px-3 py-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Adet"
                  />
                </Field>
                <div className="mt-4">
                  <Field label="Sipariş Notu">
                    <textarea
                      value={siparisNotu}
                      onChange={(e) =>
                        setSiparisNotu(e.target.value.slice(0, 1000))
                      }
                      rows={3}
                      className="w-full rounded-lg border px-3 py-2 text-sm focus:ring-blue-500 focus:border-blue-500"
                      placeholder="Örn: Montajda sağdan 2 cm pay..."
                    />
                    <div className="mt-1 text-[11px] text-gray-500">
                      {siparisNotu.length}/1000
                    </div>
                  </Field>
                </div>
              </SectionCard>
            </div>
          )}

          {mobileTab === "satici" && (
            <div className="p-4 space-y-4">
              <SectionCard
                title="Satıcı Önerileri"
                subtitle="Seçtiğiniz lokasyonda hizmet veren satıcıları inceleyin."
              >
                {config.markaId === "" || config.sehirId === "" ? (
                  <Banner
                    type="info"
                    text="Satıcı önerileri için 'Filtre' butonundan marka ve şehir seçmelisiniz."
                  />
                ) : sellersLoading &&
                  sellers.exact.length === 0 &&
                  sellers.sameBrandCity.length === 0 ? (
                  <SellerRowsSkeleton rows={3} />
                ) : (
                  <div className="space-y-4">
                    <div className="text-sm p-3 bg-blue-50 border border-blue-200 rounded-xl text-blue-800 font-medium">
                      Satıcı seçimi yaptıktan sonra, otomatik olarak
                      <b> Ayarlar </b>sekmesine yönlendirileceksiniz.
                    </div>
                    {sellers.exact.length > 0 && (
                      <SellerBlock
                        title={`İlçenizdeki Yetkili ${selectedMarka?.MarkaAdi ?? "Marka"
                          } Satıcıları (Öncelikli)`}
                      >
                        <SellerList
                          items={sellers.exact}
                          selectedId={config.selectedSaticiId}
                          onSelect={(id) => {
                            updateConfig({ selectedSaticiId: id });
                            setMobileTab("ayarlar");
                          }}
                          activeColor="blue"
                        />
                      </SellerBlock>
                    )}
                    {sellers.sameBrandCity.length > 0 && (
                      <SellerBlock
                        title={`Aynı Markanın Şehirdeki Diğer Satıcıları`}
                      >
                        <SellerList
                          items={sellers.sameBrandCity}
                          selectedId={config.selectedSaticiId}
                          onSelect={(id) => {
                            updateConfig({ selectedSaticiId: id });
                            setMobileTab("ayarlar");
                          }}
                          activeColor="blue"
                        />
                      </SellerBlock>
                    )}
                    {noSellers && !sellersLoading && (
                      <EmptyState
                        title="Satıcı bulunamadı"
                        text={
                          config.ilceId !== ""
                            ? `Seçtiğiniz şehir ve ilçede ${selectedMarka?.MarkaAdi ?? "seçili marka"
                            } için satıcı bulunamadı.`
                            : `Seçtiğiniz şehirde ${selectedMarka?.MarkaAdi ?? "seçili marka"
                            } için satıcı bulunamadı.`
                        }
                      />
                    )}
                  </div>
                )}
              </SectionCard>
              <div className="text-center text-xs text-gray-500 pt-2">
                Satıcı seçimi opsiyoneldir.
              </div>
            </div>
          )}

          {mobileTab === "ozet" && (
            <div className="p-4 space-y-4">
              <SectionCard title="Sipariş Özeti" subtitle="Detayları kontrol edin.">
                <div className="grid grid-cols-2 gap-3 text-[13px]">
                  <SummaryRow k="Model" v={model.ModelAdi} />
                  <SummaryRow k="Marka" v={selectedMarka?.MarkaAdi || "-"} />
                  <SummaryRow
                    k="Lokasyon"
                    v={`${sehirler.find((s) => s.SehirId === config.sehirId)
                      ?.SehirAdi || "-"
                      } ${ilceler.find((i) => i.IlceId === config.ilceId)?.IlceAdi
                        ? "(" +
                        ilceler.find((i) => i.IlceId === config.ilceId)
                          ?.IlceAdi +
                        ")"
                        : ""
                      }`}
                  />
                  <SummaryRow
                    k="Ölçü"
                    v={`${config.genislikCm}×${config.yukseklikCm} cm`}
                  />
                  <SummaryRow k="Renk" v={renkName} />
                  <SummaryRow k="Adet" v={adetText || "—"} />
                  {!isDoor && (
                    <SummaryRow
                      k="Profil"
                      v={`${config.profilGenisligiMm} mm`}
                    />
                  )}
                  {!isDoor && (
                    <SummaryRow k="Açılım" v={config.acilimTipi} />
                  )}
                  {!isDoor && <SummaryRow k="Cam" v={config.camTipi} />}
                  <SummaryRow k="Pervaz" v={config.pervaz} />
                  <SummaryRow k="Denizlik" v={config.denizlik} />
                  <SummaryRow
                    k="Satıcı"
                    v={
                      config.selectedSaticiId
                        ? sellers.exact.find(
                          (s) => s.SaticiId === config.selectedSaticiId
                        )?.adi ||
                        sellers.sameBrandCity.find(
                          (s) => s.SaticiId === config.selectedSaticiId
                        )?.adi ||
                        "Seçildi"
                        : "Seçilmedi"
                    }
                  />
                </div>
                {siparisNotu && (
                  <div className="mt-4 p-3 bg-gray-50 rounded-lg text-sm text-gray-700">
                    <b>Sipariş Notu:</b> {siparisNotu}
                  </div>
                )}

                <div className="mt-5 grid grid-cols-2 gap-3">
                  <button
                    onClick={shareConfig}
                    className="w-full border rounded-xl px-4 py-3 text-gray-700 hover:bg-gray-100 transition"
                  >
                    🔗 Paylaş
                  </button>
                  <button
                    onClick={handleCompare}
                    disabled={cmpLoading || config.sehirId === ""}
                    className="w-full border border-blue-800 bg-blue-50 text-blue-800 rounded-xl px-4 py-3 hover:bg-blue-100 transition disabled:opacity-60"
                  >
                    {cmpLoading ? "Hesaplanıyor..." : "📊 Fiyat Karşılaştır"}
                  </button>
                </div>
              </SectionCard>
            </div>
          )}
        </div>

        <div className="sticky bottom-0 z-40 bg-white border-t shadow-2xl">
          <div className="px-4 pt-3 text-center text-sm text-amber-700">
            {!canSubmit && (
              <span>
                Siparişi tamamlamak için <b>Marka</b>, <b>Şehir</b> ve{" "}
                <b>İlçe</b> seçin.
              </span>
            )}
            {canSubmit && (
              <span className="text-gray-700">
                Hazırsınız. <b>Siparişi Tamamla</b>.
              </span>
            )}
          </div>
          <div className="px-4 py-3 flex items-center gap-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <button
              onClick={() => setMobileTab("ozet")}
              className="flex-1 border border-gray-300 rounded-xl px-3 py-3 font-semibold text-gray-700 hover:bg-gray-50 transition"
            >
              Özeti Gör
            </button>
            <button
              onClick={handleSiparisTamamla}
              disabled={!canSubmit}
              className="flex-[2] bg-gray-900 text-white rounded-xl px-3 py-3 font-bold hover:bg-black transition disabled:opacity-50 disabled:hover:bg-gray-900"
            >
              Siparişi Tamamla
            </button>
          </div>
        </div>

        {sheetOpen && (
          <BottomSheet
            title="Marka ve Lokasyon Filtrele"
            onClose={() => setSheetOpen(false)}
          >
            <div className="grid grid-cols-1 gap-4">
              <Field label="Marka">
                <select
                  value={config.markaId}
                  onChange={(e) => {
                    const v =
                      e.target.value === "" ? "" : Number(e.target.value);
                    updateConfig({ markaId: v, selectedSaticiId: null });
                  }}
                  className="w-full rounded-lg border border-gray-300 px-4 py-3 text-base focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">Marka seçiniz</option>
                  {markalar.map((m) => (
                    <option key={m.MarkaId} value={m.MarkaId}>
                      {m.MarkaAdi}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Şehir">
                  <select
                    value={config.sehirId}
                    onChange={(e) =>
                      updateConfig({
                        sehirId:
                          e.target.value === "" ? "" : Number(e.target.value),
                      })
                    }
                    className="w-full rounded-lg border border-gray-300 px-4 py-3 text-base focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="">Şehir</option>
                    {sehirler.map((s) => (
                      <option key={s.SehirId} value={s.SehirId}>
                        {s.SehirAdi}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="İlçe">
                  <select
                    value={config.ilceId}
                    onChange={(e) =>
                      updateConfig({
                        ilceId:
                          e.target.value === "" ? "" : Number(e.target.value),
                      })
                    }
                    className="w-full rounded-lg border border-gray-300 px-4 py-3 text-base focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100"
                    disabled={!config.sehirId}
                  >
                    <option value="">İlçe</option>
                    {ilceler.map((il) => (
                      <option key={il.IlceId} value={il.IlceId}>
                        {il.IlceAdi}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <button
                onClick={() => {
                  if (config.markaId === "" || config.sehirId === "") {
                    errorToast("Lütfen marka ve şehir seçiniz.");
                    return;
                  }
                  setSheetOpen(false);
                  setMobileTab("satici");
                }}
                className="mt-2 bg-gray-900 text-white rounded-xl px-4 py-3 font-semibold hover:bg-black transition disabled:opacity-50"
                disabled={config.markaId === "" || config.sehirId === ""}
              >
                Seçimi Uygula & Satıcılara Geç
              </button>
            </div>
          </BottomSheet>
        )}

        {fsOpen && (
          <Modal title="3D Önizleme" onClose={() => setFsOpen(false)}>
            <div className="w-full h-full flex flex-col">
              <div className="h-[70%] grid place-items-center bg-gray-100 flex-shrink-0">
                <Suspense fallback={<div className="text-center py-8">3D Model Yükleniyor...</div>}>
                  {isDoor ? (
                    <Door3D
                      key={`door-fs-${model!.ModelId}-${config.renkHex}-${config.genislikCm}-${config.yukseklikCm}-${config.pervaz}`}
                      widthMm={(Number(config.genislikCm) || 110) * 10}
                      heightMm={(Number(config.yukseklikCm) || 230) * 10}
                      colorHex={config.renkHex}
                      openRatio={0.35}
                      hinge="Sağ"
                      handleHeightRatio={0.5}
                      showPervaz={config.pervaz === "Var"}
                    />
                  ) : (
                    <Window3D
                      key={`window-fs-${model!.ModelId}-${config.renkHex}-${config.genislikCm}-${config.yukseklikCm}-${config.camTipi}-${config.acilimTipi}-${config.pervaz}-${config.denizlik}`}
                      widthMm={(Number(config.genislikCm) || 120) * 10}
                      heightMm={(Number(config.yukseklikCm) || 150) * 10}
                      colorHex={config.renkHex}
                      glassVisible={config.camTipi !== "Cam Yok"}
                      glassTint={(() => {
                        const t = (config.camTipi || "").toLocaleLowerCase(
                          "tr-TR"
                        );
                        if (t.includes("yok")) return "#a8d5ff";
                        if (t.includes("çift") || t.includes("cift"))
                          return "#bfe7ff";
                        if (t.includes("sinerji")) return "#a1d2ff";
                        if (t.includes("konfor")) return "#9ed0f8";
                        if (t.includes("üç") || t.includes("uc"))
                          return "#cbeaff";
                        return "#bfe7ff";
                      })()}
                      acilimTipi={config.acilimTipi}
                      openRatio={0.45}
                      showPervaz={config.pervaz === "Var"}
                      showDenizlik={config.denizlik === "Var"}
                    />
                  )}
                </Suspense>
              </div>
              <div className="h-[30%] p-4 space-y-4 overflow-y-auto bg-blue-100 flex-1">
                <ChipSelect
                  label="Renk"
                  value={config.renkHex}
                  onChange={(v) => updateConfig({ renkHex: v })}
                  options={pvcRenkler.map((r) => r.value)}
                  renderOpt={(v) => (
                    <div
                      style={{ backgroundColor: v }}
                      className={`w-3 h-3 rounded-full border border-gray-300 inline-block`}
                      title={pvcRenkler.find((r) => r.value === v)?.name}
                    />
                  )}
                  renderLabel={(v) =>
                    pvcRenkler.find((r) => r.value === v)?.name || "Renk"
                  }
                  activeClass="bg-gray-900 text-white border-gray-900 shadow-md"
                />
                {!isDoor && (
                  <ChipSelect
                    label="Açılım Tipi"
                    value={config.acilimTipi}
                    onChange={(v) => updateConfig({ acilimTipi: v as "Sağ" | "Sol" | "Çift Açılım" })}
                    options={["Sağ", "Sol", "Çift Açılım"]}
                    activeClass="bg-blue-800 text-white border-blue-800 shadow-md"
                  />
                )}
              </div>
            </div>
          </Modal>
        )}

        <div className="fixed inset-x-0 bottom-24 z-[60] flex flex-col items-center gap-2 pointer-events-none">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`pointer-events-auto rounded-xl px-4 py-3 text-sm shadow-lg border backdrop-blur-sm ${t.type === "success"
                ? "bg-green-100 text-green-800 border-green-300"
                : t.type === "error"
                  ? "bg-red-100 text-red-800 border-red-300"
                  : "bg-blue-100 text-blue-800 border-blue-300"
                }`}
            >
              {t.message}
            </div>
          ))}
        </div>
      </section>

      {/* ===== DESKTOP 50/50 ===== */}
      <section className="hidden md:grid md:grid-cols-2 gap-0 bg-white min-h-screen">
        {/* Left 50%: 3D */}
        <div className="border-r border-gray-200 md:sticky md:top-0 md:h-screen md:self-start flex flex-col bg-gray-50">
          <div className="p-6 flex-1 flex flex-col">
            <header className="mb-4">
              <h1 className="text-2xl font-bold text-gray-900">
                {model.ModelAdi}
              </h1>
              {model.ModelTuru && (
                <span className="px-3 py-1 mt-1 text-xs rounded-full bg-blue-100 text-blue-800 font-medium inline-block">
                  {model.ModelTuru} ({isDoor ? "KAPI" : "PENCERE"})
                </span>
              )}
            </header>

            <div className="bg-white rounded-2xl shadow-lg p-6 flex-1 min-h-[520px] h-full flex flex-col">
              <div className="w-full h-full grid place-items-center bg-gradient-to-b from-gray-50 to-gray-100 rounded-xl overflow-hidden">
                <Suspense fallback={<div className="text-center py-8">3D Model Yükleniyor...</div>}>
                  {isDoor ? (
                    <Door3D
                      key={`door-${model?.ModelId ?? "x"}-${config.renkHex}-${config.genislikCm}-${config.yukseklikCm}-${config.pervaz}`}
                      widthMm={(Number(config.genislikCm) || 120) * 10}
                      heightMm={(Number(config.yukseklikCm) || 240) * 10}
                      colorHex={config.renkHex}
                      openRatio={0.35}
                      hinge="Sağ"
                      handleHeightRatio={0.5}
                      showPervaz={config.pervaz === "Var"}
                    />
                  ) : (
                    <Window3D
                      key={`window-${model?.ModelId ?? "x"}-${config.renkHex}-${config.genislikCm}-${config.yukseklikCm}-${config.camTipi}-${config.acilimTipi}-${config.pervaz}-${config.denizlik}`}
                      widthMm={(Number(config.genislikCm) || 140) * 10}
                      heightMm={(Number(config.yukseklikCm) || 160) * 10}
                      colorHex={config.renkHex}
                      glassVisible={config.camTipi !== "Cam Yok"}
                      glassTint={(() => {
                        const t = (config.camTipi || "").toLocaleLowerCase(
                          "tr-TR"
                        );
                        if (t.includes("yok")) return "#a8d5ff";
                        if (t.includes("çift") || t.includes("cift"))
                          return "#bfe7ff";
                        if (t.includes("sinerji")) return "#a1d2ff";
                        if (t.includes("konfor")) return "#9ed0f8";
                        if (t.includes("üç") || t.includes("uc"))
                          return "#cbeaff";
                        return "#bfe7ff";
                      })()}
                      acilimTipi={config.acilimTipi}
                      openRatio={0.45}
                      showPervaz={config.pervaz === "Var"}
                      showDenizlik={config.denizlik === "Var"}
                    />
                  )}
                </Suspense>
              </div>
            </div>
          </div>
        </div>

        {/* Right 50%: Özellikler + Satıcı */}
        <div className="flex flex-col bg-white h-screen overflow-y-auto">
          {/* İlk satırda Marka üstte, altında Şehir+İlçe yan yana */}
          <div className="p-8 grid gap-6 lg:grid-cols-2">
            <SectionCard
              title="1. Marka ve Lokasyon Seçimi"
              subtitle="Üretici markayı ve hizmet almak istediğiniz bölgeyi belirleyin."
            >
              {/* Marka: tam genişlik */}
              <div className="mb-4">
                <Field label="Marka" help="Üretici/markayı seçin.">
                  <select
                    value={config.markaId}
                    onChange={(e) => {
                      const val =
                        e.target.value === "" ? "" : Number(e.target.value);
                      updateConfig({ markaId: val, selectedSaticiId: null });
                    }}
                    className="w-full rounded-lg border border-slate-300 px-4 py-3 focus:ring-amber-500 focus:border-amber-500 transition-colors"
                  >
                    <option value="">Marka seçiniz</option>
                    {markalar.map((m) => (
                      <option key={m.MarkaId} value={m.MarkaId}>
                        {m.MarkaAdi}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>

              {/* Alt satır: Şehir + İlçe yan yana */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Şehir" help="Şehri seçin.">
                  <select
                    value={config.sehirId}
                    onChange={(e) =>
                      updateConfig({
                        sehirId:
                          e.target.value === ""
                            ? ""
                            : Number(e.target.value),
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-4 py-3 focus:ring-amber-500 focus:border-amber-500 transition-colors"
                  >
                    <option value="">Şehir seçiniz</option>
                    {sehirler.map((s) => (
                      <option key={s.SehirId} value={s.SehirId}>
                        {s.SehirAdi}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label="İlçe" help="Şehir seçimine göre dolar.">
                  <select
                    value={config.ilceId}
                    onChange={(e) =>
                      updateConfig({
                        ilceId:
                          e.target.value === ""
                            ? ""
                            : Number(e.target.value),
                      })
                    }
                    className="w-full rounded-lg border border-gray-300 px-4 py-3 disabled:bg-gray-100 focus:ring-blue-500 focus:border-blue-500"
                    disabled={!config.sehirId}
                  >
                    <option value="">İlçe seçiniz</option>
                    {ilceler.map((il) => (
                      <option key={il.IlceId} value={il.IlceId}>
                        {il.IlceAdi}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
            </SectionCard>

            <SectionCard
              title="2. Satıcı Seçimi (Opsiyonel)"
              subtitle="Bölgenizdeki markaya özel satıcıları inceleyin."
            >
              {config.markaId === "" || config.sehirId === "" ? (
                <Banner
                  type="info"
                  text="Satıcı listelemek ve fiyat karşılaştırmak için Marka ve Şehir seçiniz."
                />
              ) : sellersLoading &&
                sellers.exact.length === 0 &&
                sellers.sameBrandCity.length === 0 ? (
                <SellerRowsSkeleton rows={3} />
              ) : (
                <div className="space-y-4 max-h-[300px] overflow-y-auto pr-2">
                  <div className="text-sm p-3 bg-blue-50 border border-blue-200 rounded-xl text-blue-800 font-medium">
                    Satıcı seçimi yaparak teklifinizi o satıcı üzerinden
                    alabilirsiniz.
                  </div>
                  {sellers.exact.length > 0 && (
                    <SellerBlock
                      title={`İlçenizdeki ${selectedMarka?.MarkaAdi ?? "Marka"
                        } Satıcıları`}
                    >
                      <SellerList
                        items={sellers.exact}
                        selectedId={config.selectedSaticiId}
                        onSelect={(id) => updateConfig({ selectedSaticiId: id })}
                        activeColor="blue"
                      />
                    </SellerBlock>
                  )}
                  {sellers.sameBrandCity.length > 0 && (
                    <SellerBlock
                      title={`Şehirdeki Diğer ${selectedMarka?.MarkaAdi ?? "Marka"
                        } Satıcıları`}
                    >
                      <SellerList
                        items={sellers.sameBrandCity}
                        selectedId={config.selectedSaticiId}
                        onSelect={(id) => updateConfig({ selectedSaticiId: id })}
                        activeColor="blue"
                      />
                    </SellerBlock>
                  )}
                  {noSellers && (
                    <EmptyState
                      title="Satıcı bulunamadı"
                      text={
                        config.ilceId !== ""
                          ? `Seçtiğiniz şehir ve ilçede ${selectedMarka?.MarkaAdi ?? "seçili marka"
                          } için kayıtlı satıcı bulunamadı.`
                          : `Seçtiğiniz şehirde ${selectedMarka?.MarkaAdi ?? "seçili marka"
                          } için kayıtlı satıcı bulunamadı.`
                      }
                    />
                  )}
                </div>
              )}
            </SectionCard>

            {/* Alt sırada özellikler ve işlemler tam genişlik */}
            <div className="lg:col-span-2">
              <SectionCard
                title="3. Teknik Özellikler ve Adet"
                subtitle="Ölçüleri, renk ve aksesuar tercihlerini girin."
              >
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-6 gap-y-4">
                  <Field label="Genişlik (cm)" help="20–300">
                    <input
                      type="number"
                      min={20}
                      max={300}
                      className="w-full rounded-lg border border-slate-300 px-4 py-3 focus:ring-amber-500 focus:border-amber-500 transition-colors"
                      value={config.genislikCm}
                      onChange={(e) =>
                        updateConfig({ genislikCm: Number(e.target.value) })
                      }
                      placeholder="örn. 110"
                    />
                  </Field>
                  <Field label="Yükseklik (cm)" help="20–300">
                    <input
                      type="number"
                      min={20}
                      max={300}
                      className="w-full rounded-lg border border-slate-300 px-4 py-3 focus:ring-amber-500 focus:border-amber-500 transition-colors"
                      value={config.yukseklikCm}
                      onChange={(e) =>
                        updateConfig({ yukseklikCm: Number(e.target.value) })
                      }
                      placeholder="örn. 140"
                    />
                  </Field>

                  <div className="lg:col-span-2">
                    <ChipSelect
                      label="Renk"
                      value={config.renkHex}
                      onChange={(v) => updateConfig({ renkHex: v })}
                      options={pvcRenkler.map((r) => r.value)}
                      renderOpt={(v) => (
                        <div
                          style={{ backgroundColor: v }}
                          className={`w-3 h-3 rounded-full border border-gray-300 inline-block`}
                          title={pvcRenkler.find((r) => r.value === v)?.name}
                        />
                      )}
                      renderLabel={(v) =>
                        pvcRenkler.find((r) => r.value === v)?.name || "Renk"
                      }
                      activeClass="bg-gray-900 text-white border-gray-900 shadow-md"
                    />
                  </div>

                  <Field label="Pervaz" help="Kasa etrafı pervaz.">
                    <select
                      value={config.pervaz}
                      onChange={(e) =>
                        updateConfig({ pervaz: e.target.value as "Var" | "Yok" })
                      }
                      className="w-full rounded-lg border border-slate-300 px-4 py-3 focus:ring-amber-500 focus:border-amber-500 transition-colors"
                    >
                      <option>Var</option>
                      <option>Yok</option>
                    </select>
                  </Field>

                  <Field label="Denizlik" help="Pencere alt denizlik.">
                    <select
                      value={config.denizlik}
                      onChange={(e) =>
                        updateConfig({ denizlik: e.target.value as "Var" | "Yok" })
                      }
                      className="w-full rounded-lg border border-slate-300 px-4 py-3 focus:ring-amber-500 focus:border-amber-500 transition-colors"
                    >
                      <option>Var</option>
                      <option>Yok</option>
                    </select>
                  </Field>

                  {!isDoor && (
                    <>
                      <Field label="Profil Genişliği (mm)" help="70–90 yaygın.">
                        <input
                          type="number"
                          min={50}
                          max={100}
                          className="w-full rounded-lg border border-slate-300 px-4 py-3 focus:ring-amber-500 focus:border-amber-500 transition-colors"
                          value={config.profilGenisligiMm}
                          onChange={(e) =>
                            updateConfig({
                              profilGenisligiMm: Number(e.target.value),
                            })
                          }
                          placeholder="örn. 80"
                        />
                      </Field>

                      <ChipSelect
                        label="Açılım Tipi"
                        value={config.acilimTipi}
                        onChange={(v) => updateConfig({ acilimTipi: v as "Sağ" | "Sol" | "Çift Açılım" })}
                        options={["Sağ", "Sol", "Çift Açılım"]}
                        activeClass="bg-blue-800 text-white border-blue-800 shadow-md"
                      />

                      <Field label="Cam Tipi" help="Isı/ses yalıtımı.">
                        <select
                          value={config.camTipi}
                          onChange={(e) =>
                            updateConfig({ camTipi: e.target.value })
                          }
                          className="w-full rounded-lg border border-slate-300 px-4 py-3 focus:ring-amber-500 focus:border-amber-500 transition-colors"
                        >
                          <option>Cam Yok</option>
                          <option>Çift Cam</option>
                          <option>Sinerji Cam</option>
                          <option>Konfor Cam</option>
                          <option>Klasik Üç Cam</option>
                        </select>
                      </Field>
                    </>
                  )}

                  <Field label="Adet" help="Min 1.">
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="\d*"
                      value={adetText}
                      onChange={(e) => {
                        const v = e.target.value.replace(/[^\d]/g, "");
                        setAdetText(v);
                        if (/^\d+$/.test(v))
                          updateConfig({ adet: Math.max(1, Number(v)) });
                      }}
                      onBlur={() => {
                        const n = Number(adetText);
                        const safe = Number.isFinite(n) && n > 0 ? n : 1;
                        updateConfig({ adet: safe });
                        setAdetText(String(safe));
                      }}
                      className="w-full rounded-lg border border-slate-300 px-4 py-3 focus:ring-amber-500 focus:border-amber-500 transition-colors"
                      placeholder="Adet"
                    />
                  </Field>

                  <div className="lg:col-span-2">
                    <Field
                      label="Sipariş Notu"
                      help="Opsiyonel. Satıcıya iletilecek not."
                    >
                      <textarea
                        id="siparis-notu"
                        value={siparisNotu}
                        onChange={(e) =>
                          setSiparisNotu(e.target.value.slice(0, 1000))
                        }
                        maxLength={1000}
                        rows={3}
                        placeholder="Örn: Montajda sağdan 2 cm pay..."
                        className="mt-1 w-full rounded-lg border border-gray-300 px-4 py-3 text-sm focus:ring-blue-500 focus:border-blue-500"
                      />
                      <div className="mt-1 text-xs text-gray-500">
                        {siparisNotu.length}/1000
                      </div>
                    </Field>
                  </div>
                </div>
              </SectionCard>
            </div>

            <div className="lg:col-span-2">
              <SectionCard title="4. Siparişi Tamamla veya Karşılaştır">
                <div className="flex flex-wrap gap-4">
                  <button
                    type="button"
                    onClick={handleSiparisTamamla}
                    className="inline-flex items-center justify-center gap-3 bg-gray-900 text-white px-6 py-3 rounded-xl text-lg font-bold shadow-lg hover:bg-black transition disabled:opacity-50 disabled:cursor-not-allowed"
                    disabled={
                      config.markaId === "" ||
                      config.sehirId === "" ||
                      config.ilceId === ""
                    }
                    title={
                      !canSubmit
                        ? "Marka, şehir ve ilçe seçiminizi kontrol edin."
                        : "Siparişe devam et"
                    }
                  >
                    <span>🚀</span>
                    <span>Siparişi Tamamla</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCompare}
                    className="inline-flex items-center justify-center gap-3 bg-white border border-blue-800 text-blue-800 px-6 py-3 rounded-xl text-lg font-semibold hover:bg-blue-50 transition disabled:opacity-50 disabled:cursor-not-allowed"
                    disabled={cmpLoading || config.sehirId === ""}
                    title="Aynı kombinasyon için diğer markaların fiyatlarını karşılaştır"
                  >
                    <span>📊</span>
                    <span>{cmpLoading ? "Hesaplanıyor..." : "Fiyat Karşılaştır"}</span>
                  </button>
                </div>
                <p className="mt-3 text-xs text-gray-500">
                  Siparişiniz sepete eklenir ve onay için satıcıya iletilir.
                </p>
              </SectionCard>
            </div>
          </div>
        </div>
      </section>

      {cmpOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-[min(1100px,100%)] max-h-[90vh] overflow-y-auto p-6 animate-[fadeIn_.3s_ease]">
            <div className="flex items-center justify-between border-b pb-3 mb-4">
              <h3 className="text-2xl font-bold text-gray-900">
                Çoklu Marka Fiyat Karşılaştırması
              </h3>
              <button
                onClick={() => setCmpOpen(false)}
                className="text-gray-500 hover:text-gray-900 p-2 transition"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-6 w-6"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            {cmpError && <Banner type="error" text={cmpError} />}

            {(() => {
              const rowsBase: CompareRow[] = (cmpRows || []).slice();
              const withSellers = rowsBase.filter(
                (r) => Array.isArray(r.sellers) && r.sellers.length > 0
              );

              if (!cmpError && withSellers.length === 0) {
                return (
                  <EmptyState
                    title="Karşılaştırma Sonucu Yok"
                    text="Seçtiğiniz şehir/ilçede bu kombinasyonu satan satıcı bulunamadı. Lütfen lokasyon veya özellikleri değiştirip tekrar deneyin."
                  />
                );
              }

              const rowsToShow = [...withSellers].sort(
                (a, b) =>
                  (Number(a.toplamFiyat) || 0) -
                  (Number(b.toplamFiyat) || 0)
              );
              const bestToplam = Number(rowsToShow[0]?.toplamFiyat) || 0;
              const bestRow = rowsToShow[0];
              const bestLabel = bestRow
                ? `${bestRow.MarkaAdi}${bestRow.bestSellerAdi ? " • " + bestRow.bestSellerAdi : ""
                }`
                : "en düşük fiyat";

              return (
                <>
                  <div className="mb-4 text-sm text-gray-600 p-3 bg-blue-50 rounded-xl border border-blue-200">
                    En düşük fiyata göre farklar **{bestLabel}** baz alınarak
                    hesaplanmıştır.
                  </div>

                  <div className="overflow-x-auto rounded-xl border">
                    <table className="min-w-full text-sm">
                      <thead className="bg-gray-100 text-gray-700 sticky top-0">
                        <tr>
                          <th className="px-4 py-3 text-left">Marka</th>
                          <th className="px-4 py-3 text-right">Birim Fiyat</th>
                          <th className="px-4 py-3 text-right">Toplam Fiyat</th>
                          <th className="px-4 py-3 text-left">
                            En Uygun Satıcı
                          </th>
                          <th className="px-4 py-3 text-center">Teslim (Gün)</th>
                          <th className="px-4 py-3 text-right">Fark</th>
                          <th className="px-4 py-3"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {rowsToShow.map((r, i) => {
                          const diff =
                            (Number(r.toplamFiyat) || 0) - bestToplam;
                          const fark =
                            diff === 0
                              ? "—"
                              : `${diff > 0 ? "+" : "−"}${Math.abs(
                                diff
                              ).toLocaleString("tr-TR")} ₺`;
                          const isBest = i === 0;

                          return (
                            <Fragment
                              key={`cmp-${r.MarkaId}-${r.bestSellerId ?? "x"}-${i}`}
                            >
                              <tr
                                className={`border-t align-middle hover:bg-gray-50 ${isBest ? "bg-green-50/50" : "bg-white"
                                  }`}
                              >
                                <td className="px-4 py-3">
                                  <div className="font-semibold text-base">
                                    {r.MarkaAdi}
                                  </div>
                                  {isBest && (
                                    <span className="text-xs text-green-700 bg-green-100 rounded-full px-2 py-0.5 mt-1 inline-block font-medium">
                                      ✨ En İyi Fiyat
                                    </span>
                                  )}
                                </td>
                                <td className="px-4 py-3 text-right">
                                  {Number(r.birimFiyat).toLocaleString("tr-TR")}{" "}
                                  ₺
                                </td>
                                <td className="px-4 py-3 text-right font-bold text-base">
                                  {Number(r.toplamFiyat).toLocaleString("tr-TR")}{" "}
                                  ₺
                                </td>
                                <td className="px-4 py-3">
                                  {r.bestSellerAdi ?? (
                                    <span className="text-gray-500 italic">
                                      — Satıcı Belirsiz —
                                    </span>
                                  )}
                                </td>
                                <td className="px-4 py-3 text-center font-medium">
                                  {r.teslimGun == null
                                    ? "Belirsiz"
                                    : `${r.teslimGun} gün`}
                                </td>
                                <td className="px-4 py-3 text-right font-medium text-red-600">
                                  {fark}
                                </td>
                                <td className="px-4 py-3 text-right">
                                  <button
                                    className="bg-gray-900 text-white text-sm px-4 py-2 rounded-lg hover:bg-black transition whitespace-nowrap"
                                    onClick={() => {
                                      updateConfig({
                                        markaId: r.MarkaId,
                                        selectedSaticiId: r.bestSellerId
                                          ? Number(r.bestSellerId)
                                          : null,
                                      });
                                      setCmpOpen(false);
                                    }}
                                  >
                                    Bu Teklifi Seç
                                  </button>
                                </td>
                              </tr>
                              <tr className="border-b bg-gray-50">
                                <td
                                  className="px-4 py-2 text-xs text-gray-700"
                                  colSpan={7}
                                >
                                  <span className="font-semibold">
                                    Bölgedeki Diğer Satıcılar:
                                  </span>
                                  <div className="flex flex-wrap gap-2 mt-1">
                                    {r.sellers!.map((s) => (
                                      <span
                                        key={s.saticiId}
                                        className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs ${s.saticiId === r.bestSellerId
                                          ? "bg-green-200 text-green-800"
                                          : "bg-white border text-gray-700"
                                          }`}
                                      >
                                        <span className="font-medium">
                                          {s.saticiAdi}
                                        </span>
                                        <span className="text-gray-500 text-xs">
                                          (
                                          {s.maxTeslimGun == null
                                            ? "Teslim: —"
                                            : `${s.maxTeslimGun} gün`}
                                          )
                                        </span>
                                      </span>
                                    ))}
                                  </div>
                                </td>
                              </tr>
                            </Fragment>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </>
  );
}

/* ---- Small components ---- */
function SectionCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="bg-white border border-slate-100 rounded-2xl p-5 shadow-lg hover:shadow-xl transition-shadow duration-300 relative overflow-hidden">
      {/* Amber accent line */}
      <div className="absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b from-amber-400 to-orange-500" />
      <div className="mb-4 pl-2">
        <h3 className="text-lg font-bold text-slate-800">{title}</h3>
        {subtitle && <p className="text-sm text-slate-500 mt-1">{subtitle}</p>}
      </div>
      <div className="pl-2">{children}</div>
    </section>
  );
}
function Field({
  label,
  help,
  children,
}: {
  label: string;
  help?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="block text-sm font-semibold text-slate-700 mb-2">
        {label}
      </label>
      {children}
      {help && <p className="mt-1 text-xs text-slate-500">{help}</p>}
    </div>
  );
}
function SellerBlock({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="border border-slate-200 rounded-xl p-4 bg-gradient-to-br from-slate-50 to-white">
      <div className="font-semibold text-sm mb-3 text-amber-700 flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-amber-500"></span>
        {title}
      </div>
      {children}
    </div>
  );
}
function Banner({
  type,
  text,
}: {
  type: "info" | "warn" | "error";
  text: string;
}) {
  const map = {
    info: "bg-blue-50 text-blue-800 border-blue-200",
    warn: "bg-amber-50 text-amber-800 border-amber-200",
    error: "bg-red-50 text-red-800 border-red-200",
  } as const;
  return (
    <div
      className={`mt-3 border rounded-xl px-4 py-3 text-sm font-medium ${map[type]}`}
    >
      {text}
    </div>
  );
}
function SellerList({
  items,
  selectedId,
  onSelect,
  activeColor = "gray",
}: {
  items: Seller[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  activeColor?: "blue" | "gray";
}) {
  if (!items || items.length === 0) return null;
  const ringClass =
    activeColor === "blue" ? "ring-2 ring-blue-800" : "ring-2 ring-gray-900";
  const bgClass =
    activeColor === "blue"
      ? "bg-blue-800 text-white"
      : "bg-gray-900 text-white";

  return (
    <div className="grid gap-3">
      {items.map((s) => {
        const active = selectedId === s.SaticiId;
        return (
          <button
            key={s.SaticiId}
            type="button"
            onClick={() => onSelect(s.SaticiId)}
            className={`flex items-center justify-between border rounded-xl px-4 py-3 text-left hover:bg-white transition ${active ? `${ringClass} bg-white shadow` : "bg-white"
              }`}
            title={s.Email || ""}
          >
            <div>
              <div className="font-semibold text-gray-900">{s.adi}</div>
              <div className="text-xs text-gray-600 mt-0.5">
                {s.MarkaAdi ? `${s.MarkaAdi} • ` : ""}
                {s.SehirAdi || "-"}
                {s.IlceId ? ` / ${s.IlceAdi}` : ""}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-500 hidden md:inline">
                {s.MaxTeslimGun == null
                  ? "Teslim: —"
                  : `${s.MaxTeslimGun} gün`}
              </span>
              <span
                className={`text-sm px-3 py-1 rounded-full font-medium ${active ? bgClass : "border text-gray-600 bg-gray-50"
                  }`}
              >
                {active ? "Seçili" : "Seç"}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
function EmptyState({ title, text }: { title: string; text?: string }) {
  return (
    <div className="border border-dashed border-gray-300 rounded-xl p-4 bg-gray-50 text-center">
      <div className="text-3xl mb-2">🤷‍♂️</div>
      <div className="font-bold text-lg text-gray-800">{title}</div>
      {text && <p className="text-sm text-gray-600 mt-1">{text}</p>}
    </div>
  );
}
function SummaryRow({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-center justify-between border border-gray-200 rounded-lg px-3 py-2 bg-white shadow-sm">
      <span className="text-gray-500 text-sm">{k}:</span>
      <span className="font-semibold text-gray-900 text-sm">{v}</span>
    </div>
  );
}
function StepperRange({
  label,
  min,
  max,
  value,
  setValue,
  activeColor = "gray",
}: {
  label: string;
  min: number;
  max: number;
  value: number;
  setValue: (n: number) => void;
  activeColor?: "blue" | "gray";
}) {
  const ringClass =
    activeColor === "blue" ? "focus:ring-blue-500" : "focus:ring-gray-500";
  const accentClass =
    activeColor === "blue" ? "accent-blue-800" : "accent-gray-800";

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <div className="text-sm font-semibold text-gray-700">{label}:</div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setValue(Math.max(min, value - 1))}
            className="w-8 h-8 border rounded-full text-lg text-gray-700 hover:bg-gray-100 transition"
            disabled={value <= min}
          >
            −
          </button>
          <input
            type="number"
            value={value}
            min={min}
            max={max}
            onChange={(e) =>
              setValue(Math.min(max, Math.max(min, Number(e.target.value || min))))
            }
            className={`w-16 text-center border rounded-lg py-1 text-sm ${ringClass}`}
          />
          <button
            onClick={() => setValue(Math.min(max, value + 1))}
            className="w-8 h-8 border rounded-full text-lg text-gray-700 hover:bg-gray-100 transition"
            disabled={value >= max}
          >
            +
          </button>
        </div>
      </div>
      <input
        type="range"
        className={`w-full h-1 bg-gray-200 rounded-lg appearance-none cursor-pointer range-sm ${accentClass}`}
        min={min}
        max={max}
        value={value}
        onChange={(e) => setValue(Number(e.target.value))}
      />
    </div>
  );
}
function ChipSelect<T extends string>({
  label,
  value,
  onChange,
  options,
  renderOpt,
  renderLabel,
  activeClass,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: T[];
  renderOpt?: (v: T) => React.ReactNode;
  renderLabel?: (v: T) => string;
  activeClass?: string;
}) {
  const activeCls =
    activeClass || "bg-gray-900 text-white border-gray-900 shadow-md";

  return (
    <div>
      <div className="text-sm font-semibold text-gray-700 mb-2">{label}</div>
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-2 px-2">
        {options.map((opt) => {
          const active = String(value) === String(opt);
          const displayLabel = renderLabel ? renderLabel(opt) : String(opt);

          return (
            <button
              key={String(opt)}
              onClick={() => onChange(opt)}
              className={`min-w-fit flex-shrink-0 px-3 py-2 text-sm rounded-full border transition-all ${active ? activeCls : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                }`}
              title={String(opt)}
            >
              {renderOpt && (
                <span className="mr-1 align-middle">{renderOpt(opt)}</span>
              )}
              <span className="align-middle">{displayLabel}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
function BottomSheet({
  title,
  children,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="absolute inset-x-0 bottom-0 bg-white rounded-t-2xl shadow-2xl p-4 max-h-[80vh] overflow-y-auto pb-[env(safe-area-inset-bottom)] animate-[slideUp_.3s_ease]">
        <div className="flex items-center justify-between mb-4 border-b pb-3 sticky top-0 bg-white z-10">
          <h3 className="text-lg font-bold text-gray-900">{title}</h3>
          <button
            onClick={onClose}
            className="rounded-full bg-gray-100 text-gray-700 p-2 text-sm hover:bg-gray-200 transition"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-5 w-5"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path
                fillRule="evenodd"
                d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                clipRule="evenodd"
              />
            </svg>
          </button>
        </div>
        {children}
      </div>
      <style>{`@keyframes slideUp{from{transform:translateY(100%);opacity:.8}to{transform:translateY(0);opacity:1}}`}</style>
    </div>
  );
}
function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="absolute inset-3 bg-white rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between p-4 border-b sticky top-0 bg-white z-10">
          <h3 className="text-lg font-bold text-gray-900">{title}</h3>
          <button
            onClick={onClose}
            className="rounded-full bg-gray-100 text-gray-700 p-2 text-sm hover:bg-gray-200 transition"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-5 w-5"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path
                fillRule="evenodd"
                d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                clipRule="evenodd"
              />
            </svg>
          </button>
        </div>
        <div className="w-full h-[calc(100%-60px)] overflow-auto">{children}</div>
      </div>
    </div>
  );
}
