import { useState, useEffect } from "react";
import { BASE } from "../lib/api";

interface Seller {
  SaticiId: number;
  adi: string;
  Email?: string;
  SehirId: number;
  SehirAdi?: string;
  IlceId: number | null;
  IlceAdi?: string | null;
  MarkaId?: number | null;
  MarkaAdi?: string | null;
  MaxTeslimGun?: number | null;
}

type SellerBuckets = {
  exact: Seller[];
  sameBrandCity: Seller[];
  sameAreaOtherBrands: Seller[];
  cityOnly: Seller[];
};

function coerceNumber(v: unknown): number | null {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

interface RawSellerResponse {
  exact?: Seller[];
  sameBrandCity?: Seller[];
  sameAreaOtherBrands?: Seller[];
  cityOnly?: Seller[];
}

function normalizeBuckets(
  raw: unknown,
  markaId: number | "",
  sehirId: number | "",
  ilceId: number | ""
): SellerBuckets {
  const selMarkaId = typeof markaId === "number" ? markaId : null;
  const selSehirId = typeof sehirId === "number" ? sehirId : null;
  const selIlceId = typeof ilceId === "number" ? ilceId : null;

  let flat: Seller[] = [];
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const data = raw as RawSellerResponse;
    if (
      Array.isArray(data.exact) ||
      Array.isArray(data.sameBrandCity) ||
      Array.isArray(data.sameAreaOtherBrands) ||
      Array.isArray(data.cityOnly)
    ) {
      flat = [
        ...(data.exact ?? []),
        ...(data.sameBrandCity ?? []),
        ...(data.sameAreaOtherBrands ?? []),
        ...(data.cityOnly ?? []),
      ];
    }
  } else if (Array.isArray(raw)) {
    flat = raw;
  }

  const exact: Seller[] = [];
  const sameBrandCity: Seller[] = [];

  for (const s of flat) {
    const sMarkaId = coerceNumber(s.MarkaId);
    const sSehirId = coerceNumber(s.SehirId);
    const sIlceId = s.IlceId === null ? null : coerceNumber(s.IlceId);

    if (selMarkaId === null || selSehirId === null) continue;
    if (sMarkaId !== selMarkaId) continue;
    if (sSehirId !== selSehirId) continue;

    const ilceMatch =
      selIlceId !== null && sIlceId !== null && sIlceId === selIlceId;
    if (selIlceId !== null && ilceMatch) {
      exact.push(s);
    } else {
      sameBrandCity.push(s);
    }
  }

  const dedupe = (arr: Seller[]) => {
    const seen = new Set<number>();
    return arr.filter((s) => {
      const id = Number(s?.SaticiId);
      if (!Number.isFinite(id) || seen.has(id)) return false;
      seen.add(id);
      return true;
    });
  };

  return {
    exact: dedupe(exact),
    sameBrandCity: dedupe(sameBrandCity),
    sameAreaOtherBrands: [],
    cityOnly: [],
  };
}

export function useSellerSearch(
  markaId: number | "",
  sehirId: number | "",
  ilceId: number | "",
  debounceMs: number = 350
) {
  const [sellers, setSellers] = useState<SellerBuckets>({
    exact: [],
    sameBrandCity: [],
    sameAreaOtherBrands: [],
    cityOnly: [],
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [queryKey, setQueryKey] = useState<string>("");

  useEffect(() => {
    let aborted = false;

    const searchSellers = async () => {
      const newKey = `${markaId || ""}|${sehirId || ""}|${ilceId || ""}`;

      // Query değiştiğinde key'i güncelle
      if (newKey !== queryKey) {
        setQueryKey(newKey);
      }

      // Marka veya Şehir yoksa yükleme yapma
      if (markaId === "" || sehirId === "") {
        setSellers(normalizeBuckets(null, "", "", ""));
        setIsLoading(false);
        setError(null);
        return;
      }

      setIsLoading(true);
      setError(null);

      try {
        const params = new URLSearchParams();
        params.append("markaId", String(markaId));
        params.append("sehirId", String(sehirId));
        if (ilceId !== "") params.append("ilceId", String(ilceId));

        const res = await fetch(`${BASE}/satici/ara?${params.toString()}`);
        if (!res.ok) throw new Error("Satıcı önerileri alınamadı");

        const raw = await res.json();
        if (aborted) return;

        const buckets = normalizeBuckets(raw, markaId, sehirId, ilceId);
        setSellers(buckets);
      } catch (e: unknown) {
        console.error("Seller search error:", e);
        if (!aborted) {
          const errorMessage = e instanceof Error ? e.message : "Satıcı arama hatası";
          setError(errorMessage);
          setSellers({
            exact: [],
            sameBrandCity: [],
            sameAreaOtherBrands: [],
            cityOnly: [],
          });
        }
      } finally {
        if (!aborted) setIsLoading(false);
      }
    };

    // Debounce
    const timeoutId = setTimeout(() => {
      searchSellers();
    }, debounceMs);

    return () => {
      aborted = true;
      clearTimeout(timeoutId);
    };
  }, [markaId, sehirId, ilceId, debounceMs, queryKey]);

  const hasResults = sellers.exact.length > 0 || sellers.sameBrandCity.length > 0;

  return {
    sellers,
    isLoading,
    error,
    hasResults,
  };
}
