// src/lib/api.ts

// ====== Interface Tanımları ======
interface ImportMetaEnv {
  VITE_API_BASE?: string;
  VITE_API?: string;
  VITE_IMG_BASE?: string;
}

interface ImportMeta {
  env: ImportMetaEnv;
}

// ====== Genel ayarlar ======
const V = (typeof import.meta !== "undefined" && (import.meta as ImportMeta).env) || {} as ImportMetaEnv;

const DEFAULT_API = "http://localhost:3000";

export const BASE: string = V.VITE_API_BASE || V.VITE_API || DEFAULT_API;
export const IMG_BASE: string = V.VITE_IMG_BASE || BASE;

console.log("API base:", BASE);

const TOKEN_KEY = "jwt";

// 🔹 Tek sepet için anahtar
export const ACTIVE_CART_KEY = "aktifSepetId";

// 🔹 Aktif SepetId oku/yaz
export function getActiveCartId(): number | null {
  try {
    const raw = localStorage.getItem(ACTIVE_CART_KEY);
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}
export function setActiveCartId(id?: number | null) {
  try {
    if (id && Number.isFinite(id) && id > 0) {
      localStorage.setItem(ACTIVE_CART_KEY, String(id));
    } else {
      localStorage.removeItem(ACTIVE_CART_KEY);
    }
  } catch {
    /* no-op */
  }
}

// ====== Auth yardımcıları ======
export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* no-op */
  }
}

export function logout() {
  setAuthToken(null);
}

// ====== Ortak istek yardımcıları (JSON) ======
type JsonInit = RequestInit & { auth?: boolean };

async function request<T = unknown>(path: string, init: JsonInit = {}): Promise<T> {
  const headers = new Headers(init.headers || {});
  if (!headers.has("Accept")) headers.set("Accept", "application/json");
  if (!headers.has("Content-Type") && init.body && typeof init.body === "string") {
    headers.set("Content-Type", "application/json");
  }

  // Varsayılan: Authorization ekle (init.auth === false ise ekleme)
  if (init.auth !== false) {
    const token = getAuthToken();
    if (token) headers.set("Authorization", `Bearer ${token}`);
  }

  const url = path.startsWith("/") ? `${BASE}${path}` : `${BASE}/${path}`;
  const res = await fetch(url, { ...init, headers });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(text || `HTTP ${res.status} ${res.statusText}`);
  }
  const ct = res.headers.get("content-type") || "";
  if (ct.includes("application/json")) {
    return (await res.json()) as T;
  }
  // JSON dışıysa üst fonksiyon handle eder
  return {} as T;
}

/* ===============================
   Auth
   =============================== */
export async function login(email: string, sifre: string) {
  const data = await request<{ token?: string; message?: string }>(
    "/auth/login",
    {
      method: "POST",
      auth: false,
      body: JSON.stringify({ email, sifre }),
    }
  );
  if (!data?.token) throw new Error("Token alınamadı");
  setAuthToken(data.token);
  return data;
}

/* ===============================
   Sepet — Tek sepet helper (opsiyonel)
   =============================== */

interface AddToCartResponse {
  SepetId?: number;
  sepetId?: number;
  id?: number;
  cartId?: number;
  message?: string;
}

export async function addToCart(payload: Record<string, unknown>) {
  // her zaman mevcut tek sepet ID'yi gönder
  const currentId = getActiveCartId();
  const body = { SepetId: currentId ?? null, ...payload };

  const res = await request<AddToCartResponse>("/sepet", {
    method: "POST",
    body: JSON.stringify(body),
  });

  // backend yeni bir sepet oluşturduysa dönen id'yi yakala ve kalıcı yap
  const returnedId =
    res?.SepetId ?? res?.sepetId ?? res?.id ?? res?.cartId ?? null;
  if (Number.isFinite(Number(returnedId)) && Number(returnedId) > 0) {
    setActiveCartId(Number(returnedId));
  } else if (currentId) {
    setActiveCartId(currentId);
  }

  // canlı sayaçlar için event
  try {
    window.dispatchEvent(new Event("sepet:change"));
  } catch (error) {
    console.error('Event dispatch error:', error);
  }

  return res;
}

/* ===============================
   PDF İndirme (tek sepet uyumlu)
   =============================== */

interface SepetItem {
  SepetId?: number;
  [key: string]: unknown;
}

export async function downloadSepetPdf(items: SepetItem[], sepetId?: number) {
  // ❗ items boş olabilir; backend sepetId ile DB'den çeksin
  const activeId = sepetId ?? getActiveCartId() ?? null;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/pdf",
  };
  const token = getAuthToken();
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${BASE}/pdf`, {
    method: "POST",
    headers,
    body: JSON.stringify({ items, sepetId: activeId }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(text || `PDF üretilemedi (HTTP ${res.status})`);
  }

  const blob = await res.blob();
  if (!blob || blob.size === 0) {
    throw new Error("PDF için sepet boş veya veri oluşturulamadı.");
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const ts = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");

  const firstId =
    activeId ??
    (Array.isArray(items) && items[0]?.SepetId ? items[0].SepetId : "liste");

  a.href = url;
  a.download = `Sepet_${firstId}_${ts}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/* ===============================
   Karşılaştırma + Satıcı-bazlı fiyatlar
   =============================== */

/** Ürün kombinasyonu payload’ı (karşılaştırma & hesap) */
export interface CompareVendorsRequest {
  ModelId: number;
  Genislik: number;                // cm
  Yukseklik: number;               // cm
  ProfilId?: number | null;
  ProfilGenisligi?: number | null; // mm
  CamTipi?: string | null;         // isim veya "Cam Yok"
  AcilimTipi?: string | null;      // kapıda null
  Renk?: string | null;            // isim
  Pervaz?: string | null;          // Var|Yok|İsim
  Denizlik?: string | null;        // Var|Yok|İsim
  Adet?: number;                   // default 1

  // bölge/satıcı opsiyonelleri
  SehirId?: number | null;
  IlceId?: number | null;
  MarkaId?: number | null;         // sadece /hesapla için zorunlu
  SaticiId?: number | null;        // sadece /hesapla için zorunlu
}

export interface CompareVendorsItem {
  MarkaId: number;
  MarkaAdi: string;
  birimFiyat: number;
  toplamFiyat: number;
  teslimGun: number | null; // backend null döndürebilir
}

export interface CompareVendorsItemSellerAware extends CompareVendorsItem {
  bestSellerId?: number | null;
  bestSellerAdi?: string | null;
  bestSellerMaxGun?: number | null;
  sellerCount?: number;
  onlySellerNote?: string | null;
  sellers?: {
    saticiId: number;
    saticiAdi: string;
    birimFiyat: number;
    toplamFiyat: number;
    maxTeslimGun: number | null;
  }[];
}

export interface CompareVendorsResponseSellerAware {
  count: number;
  items: CompareVendorsItemSellerAware[];
  best: CompareVendorsItemSellerAware | null;
}

/**
 * ✅ Satıcı-bazlı karşılaştırma
 * Backend: POST /fiyat/karsilastir-saticili
 */
export async function compareVendorsSellerAware(
  payload: CompareVendorsRequest
): Promise<CompareVendorsResponseSellerAware> {
  return await request<CompareVendorsResponseSellerAware>(
    "/fiyat/karsilastir-saticili",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }
  );
}

/* ====== (İsteğe bağlı) Eski genel karşılaştırma – Artık kullanılmıyor ====== */
/** @deprecated: Artık /fiyat/karsilastir-saticili kullan */
export async function compareVendorsDeprecated(
  payload: CompareVendorsRequest
): Promise<{ count: number; items: CompareVendorsItem[]; best: CompareVendorsItem | null }> {
  return await request("/teklif/karsilastir", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

/* ===============================
   Satıcı-bazlı net fiyat API
   =============================== */

export interface PriceForSellerRequest extends CompareVendorsRequest {
  MarkaId: number;
  SaticiId: number;
}
export interface PriceForSellerResponse {
  birimFiyat: number;
  toplamFiyat: number;
  detay?: Record<string, unknown>;
}

/** Tek satıcı için net hesap — Backend: POST /teklif/hesapla */
export async function priceForSeller(
  payload: PriceForSellerRequest
): Promise<PriceForSellerResponse> {
  const res = await request<PriceForSellerResponse>("/teklif/hesapla", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (
    !Number.isFinite(Number(res?.birimFiyat)) ||
    !Number.isFinite(Number(res?.toplamFiyat))
  ) {
    throw new Error("Hesaplama çıktısı hatalı (birim/toplam).");
  }

  return {
    birimFiyat: Number(res.birimFiyat),
    toplamFiyat: Number(res.toplamFiyat),
    detay: res.detay,
  };
}
