import { useState, useEffect, useCallback } from "react";

interface ProductConfig {
  markaId: number | "";
  sehirId: number | "";
  ilceId: number | "";
  genislikCm: number;
  yukseklikCm: number;
  profilGenisligiMm: number;
  acilimTipi: "Sağ" | "Sol" | "Çift Açılım";
  camTipi: string;
  renkHex: string;
  pervaz: "Var" | "Yok";
  denizlik: "Var" | "Yok";
  adet: number;
  selectedSaticiId: number | null;
}

const DEFAULT_CONFIG: ProductConfig = {
  markaId: "",
  sehirId: "",
  ilceId: "",
  genislikCm: 90,
  yukseklikCm: 120,
  profilGenisligiMm: 70,
  acilimTipi: "Sağ",
  camTipi: "Çift Cam",
  renkHex: "#F6F7F7",
  pervaz: "Var",
  denizlik: "Var",
  adet: 1,
  selectedSaticiId: null,
};

function safeJSON<T>(s: string | null): T | null {
  try {
    return s ? (JSON.parse(s) as T) : null;
  } catch {
    return null;
  }
}

export function useProductConfig(modelId: number | undefined) {
  const [config, setConfig] = useState<ProductConfig>(DEFAULT_CONFIG);
  const [isLoading, setIsLoading] = useState(true);

  // Load config from localStorage on mount
  useEffect(() => {
    if (!modelId) return;

    const stash = safeJSON<{
      g?: number;
      y?: number;
      p?: number;
      c?: string;
      a?: string;
      r?: string;
      pv?: string;
      d?: string;
      cam?: string;
      renk?: string;
      pervaz?: string;
      denizlik?: string;
      adet?: number;
    }>(localStorage.getItem(`pd_state_${modelId}`));
    if (stash) {
      setConfig((prev) => ({
        ...prev,
        markaId: "",
        sehirId: "",
        ilceId: "",
        genislikCm: stash.g ?? 90,
        yukseklikCm: stash.y ?? 120,
        profilGenisligiMm: stash.p ?? 70,
        acilimTipi: (stash.a === "Sağ" || stash.a === "Sol" || stash.a === "Çift Açılım") ? stash.a : "Sağ",
        camTipi: stash.cam ?? "Çift Cam",
        renkHex: stash.renk ?? "#F6F7F7",
        pervaz: (stash.pervaz === "Var" || stash.pervaz === "Yok") ? stash.pervaz : "Var",
        denizlik: (stash.denizlik === "Var" || stash.denizlik === "Yok") ? stash.denizlik : "Var",
        adet: stash.adet ?? 1,
      }));
    }
    setIsLoading(false);
  }, [modelId]);

  // Save config to localStorage whenever it changes
  useEffect(() => {
    if (!modelId || isLoading) return;

    const payload = {
      markaId: config.markaId,
      sehirId: config.sehirId,
      ilceId: config.ilceId,
      g: config.genislikCm,
      y: config.yukseklikCm,
      p: config.profilGenisligiMm,
      a: config.acilimTipi,
      cam: config.camTipi,
      renk: config.renkHex,
      pervaz: config.pervaz,
      denizlik: config.denizlik,
      adet: config.adet,
    };

    try {
      localStorage.setItem(`pd_state_${modelId}`, JSON.stringify(payload));
    } catch (e) {
      console.error("Failed to save config to localStorage:", e);
    }
  }, [modelId, config, isLoading]);

  const updateConfig = useCallback(
    (updates: Partial<ProductConfig>) => {
      setConfig((prev) => ({ ...prev, ...updates }));
    },
    []
  );

  const resetConfig = useCallback(() => {
    setConfig(DEFAULT_CONFIG);
    if (modelId) {
      try {
        localStorage.removeItem(`pd_state_${modelId}`);
      } catch (e) {
        console.error("Failed to remove config from localStorage:", e);
      }
    }
  }, [modelId]);

  return {
    config,
    updateConfig,
    resetConfig,
    isLoading,
  };
}
