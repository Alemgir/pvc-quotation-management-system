import { useState, useEffect, useMemo } from "react";
import { useAuth } from "../auth/useAuth";
import { BASE } from "../lib/api";

type Marka = {
  MarkaId: number;
  MarkaAdi: string;
  EkFiyat: number;
  Assigned?: boolean;
  SaticiMarkaId?: number | null;
  MaxTeslimGunu?: number | null;
  AtamaAktif?: boolean | null;
};

type Satici = {
  SaticiId: number;
  adi: string;
};

/* =========== Utils =========== */
const normalizeBrandKey = (s: string) =>
  String(s || "").trim().replace(/\s+/g, " ").toLocaleUpperCase("tr-TR");

function uniqueBrandsByName(list: Marka[]): Marka[] {
  const map = new Map<string, Marka>();
  for (const m of Array.isArray(list) ? list : []) {
    const key = normalizeBrandKey(m.MarkaAdi);
    if (!map.has(key)) map.set(key, m);
  }
  return [...map.values()].sort((a, b) => a.MarkaAdi.localeCompare(b.MarkaAdi, "tr"));
}

function uniqueSortedStrings(arr: string[]): string[] {
  const map = new Map<string, string>();
  for (const s of Array.isArray(arr) ? arr : []) {
    const key = normalizeBrandKey(s);
    if (!map.has(key)) map.set(key, s.trim().replace(/\s+/g, " "));
  }
  return [...map.values()].sort((a, b) => a.localeCompare(b, "tr"));
}

interface JwtPayload {
  role?: string;
  Rol?: string;
  saticiId?: number;
  SaticiId?: number;
  sid?: number;
}

/** --- JWT decode yardımcıları --- */
function parseJwt<T = JwtPayload>(token: string | null): T | null {
  try {
    if (!token) return null;
    const [, payload] = token.split(".");
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    return JSON.parse(decodeURIComponent(escape(json)));
  } catch {
    return null;
  }
}
function getUserFromToken(token: string | null) {
  const p: JwtPayload | null = parseJwt(token);
  const role = String(p?.role ?? p?.Rol ?? "guest").toLowerCase();
  const saticiId =
    p?.saticiId ?? p?.SaticiId ?? (Number.isFinite(Number(p?.sid)) ? Number(p?.sid) : null);
  return { role, saticiId: saticiId != null ? Number(saticiId) : null };
}

/* =========== Component =========== */
export default function MarkaYonetimi() {
  const { token } = useAuth();
  const { role, saticiId: mySellerId } = useMemo(() => getUserFromToken(token), [token]);
  const isSeller = role === "satici";
  const isAdmin = role === "admin";

  const [markaAdi, setMarkaAdi] = useState("");
  const [ekFiyat, setEkFiyat] = useState("");
  const [saticiId, setSaticiId] = useState<number | "">("");
  const [mesaj, setMesaj] = useState("");
  const [loading, setLoading] = useState(false);

  const [markalar, setMarkalar] = useState<Marka[]>([]);
  const [saticilar, setSaticilar] = useState<Satici[]>([]);
  const [brandHints, setBrandHints] = useState<string[]>([]);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editEkFiyat, setEditEkFiyat] = useState<string>("");

  useEffect(() => {
    if (!token) {
      setMesaj("Oturum bulunamadı. Lütfen tekrar giriş yapın.");
      return;
    }
    fetchSaticilar();
    fetchBrandHints();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    if (!token) return;
    fetchMarkalar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, isSeller, mySellerId, saticiId]);

  useEffect(() => {
    if (isSeller && mySellerId && saticiId === "") {
      setSaticiId(Number(mySellerId));
    }
  }, [isSeller, mySellerId, saticiId]);

  const apiHeaders = (): HeadersInit => {
    const h: Record<string, string> = { "Content-Type": "application/json", Accept: "application/json" };
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  };

  const fetchMarkalar = async () => {
    try {
      const qs =
        isSeller && mySellerId
          ? ""
          : isAdmin && saticiId
          ? `?saticiId=${saticiId}`
          : "";

      const res = await fetch(`${BASE}/marka${qs}`, { headers: apiHeaders() });
      if (!res.ok) {
        const t = await res.text().catch(() => "");
        throw new Error(t || `Markalar yüklenemedi (HTTP ${res.status})`);
      }
      const data: Marka[] = await res.json();
      setMarkalar(uniqueBrandsByName(Array.isArray(data) ? data : []));
    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : "Markalar yüklenirken hata oluştu"; setMesaj(errorMessage);
    }
  };

  const fetchSaticilar = async () => {
    try {
      const res = await fetch(`${BASE}/satici`, { headers: apiHeaders() });
      if (!res.ok) {
        const t = await res.text().catch(() => "");
        throw new Error(t || `Satıcılar yüklenemedi (HTTP ${res.status})`);
      }
      const data: Satici[] = await res.json();
      setSaticilar(
        (Array.isArray(data) ? data : []).sort((a, b) =>
          String(a.adi || "").localeCompare(String(b.adi || ""), "tr")
        )
      );
    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : "Satıcılar yüklenirken hata oluştu"; setMesaj(errorMessage);
    }
  };

  /** Global marka önerileri — Authorization GÖNDERMİYORUZ */
  const fetchBrandHints = async () => {
    try {
      const res = await fetch(`${BASE}/marka`, { headers: { Accept: "application/json" } });
      if (!res.ok) return;
      const data: Marka[] = await res.json();
      setBrandHints(uniqueSortedStrings((data || []).map((m) => String(m.MarkaAdi || ""))));
    } catch {
      /* no-op */
    }
  };

  const selectedSellerName = useMemo(() => {
    const targetId = isSeller ? mySellerId : saticiId || null;
    if (!targetId) return undefined;
    return saticilar.find((s) => s.SaticiId === targetId)?.adi;
  }, [saticilar, isSeller, mySellerId, saticiId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = markaAdi.trim().replace(/\s+/g, " ");
    if (!trimmed) {
      setMesaj("Lütfen marka adı girin (veya listeden seçin).");
      return;
    }
    if (isAdmin && !saticiId) {
      setMesaj("Lütfen bir satıcı seçin (markayı oluşturup atayacağız).");
      return;
    }

    const ekFiyatNum = ekFiyat ? parseFloat(ekFiyat) : 0;
    if (Number.isNaN(ekFiyatNum) || ekFiyatNum < 0) {
      setMesaj("Ek fiyat geçersiz");
      return;
    }

    setLoading(true);
    setMesaj("");

    try {
      // 1) Marka oluştur veya mevcut olanı döndür
      const res = await fetch(`${BASE}/marka`, {
        method: "POST",
        headers: apiHeaders(),
        body: JSON.stringify({ MarkaAdi: trimmed, EkFiyat: ekFiyatNum }),
      });

      const text = await res.text();
interface ApiResponse {
  message?: string;
  MarkaId?: number;
  record?: {
    MarkaId?: number;
  };
}

      let payload: ApiResponse = {};
      try {
        payload = JSON.parse(text) as ApiResponse;
      } catch (parseError) {
        console.error('JSON parse error:', parseError);
      }

      if (!res.ok) throw new Error(payload?.message || text || "Sunucu hatası");

      const rec = payload?.record || payload;
      const markaId: number | undefined =
        rec?.MarkaId ?? payload?.MarkaId ?? payload?.record?.MarkaId;

      // 2) Admin ise ve hedef satıcı seçiliyse → assign
      if (isAdmin && saticiId && markaId) {
        const r2 = await fetch(`${BASE}/marka/assign`, {
          method: "POST",
          headers: apiHeaders(),
          body: JSON.stringify({
            SaticiId: Number(saticiId),
            MarkaId: Number(markaId),
            AktifMi: true,
          }),
        });
        if (!r2.ok) {
          const t2 = await r2.text().catch(() => "");
          throw new Error(t2 || "Atama sırasında hata oluştu");
        }
      }

      setMesaj(`'${trimmed}' markası kaydedildi${isAdmin && saticiId ? " ve atandı" : ""}.`);
      setMarkaAdi("");
      setEkFiyat("");
      if (isAdmin) setSaticiId(saticiId);

      await fetchMarkalar();
      await fetchBrandHints();
    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : "Marka eklenirken hata oluştu."; setMesaj(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleSil = async (id: number) => {
    if (!window.confirm("Bu markayı silmek istediğine emin misin?")) return;
    try {
      const res = await fetch(`${BASE}/marka/${id}`, {
        method: "DELETE",
        headers: apiHeaders(),
      });
      const t = await res.text();
      if (!res.ok) throw new Error(t || "Silme hatası");
      await fetchMarkalar();
      setMesaj("Marka başarıyla silindi");
    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : "Marka silinirken hata oluştu"; setMesaj(errorMessage);
    }
  };

  // ===== Inline Edit (EkFiyat) =====
  const startEdit = (m: Marka) => {
    setEditingId(m.MarkaId);
    setEditEkFiyat(
      typeof m.EkFiyat === "number" ? m.EkFiyat.toString() : String(Number(m.EkFiyat || 0))
    );
  };
  const cancelEdit = () => {
    setEditingId(null);
    setEditEkFiyat("");
  };
  const saveEdit = async (id: number) => {
    const val = parseFloat(editEkFiyat || "0");
    if (Number.isNaN(val) || val < 0) {
      setMesaj("Geçerli bir EkFiyat girin.");
      return;
    }
    try {
      const res = await fetch(`${BASE}/marka/${id}`, {
        method: "PUT",
        headers: apiHeaders(),
        body: JSON.stringify({ EkFiyat: val }),
      });
      const t = await res.text();
      if (!res.ok) throw new Error(t || "Güncelleme hatası");
      await fetchMarkalar();
      setMesaj("Ek fiyat güncellendi.");
      cancelEdit();
    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : "Güncelleme sırasında hata oluştu."; setMesaj(errorMessage);
    }
  };

  // ===== Assign / Unassign =====
  const isSellerCtx = isSeller ? !!mySellerId : !!saticiId;
  const targetSellerId = isSeller ? mySellerId : (saticiId || null);

  const handleAssign = async (markaId: number) => {
    if (!isSellerCtx || !targetSellerId) {
      setMesaj("Atama için satıcı seçmelisin.");
      return;
    }
    try {
      const res = await fetch(`${BASE}/marka/assign`, {
        method: "POST",
        headers: apiHeaders(),
        body: JSON.stringify({
          SaticiId: Number(targetSellerId),
          MarkaId: Number(markaId),
          AktifMi: true,
        }),
      });
      const t = await res.text();
      if (!res.ok) throw new Error(t || "Atama hatası");
      await fetchMarkalar();
      setMesaj("Marka atandı.");
    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : "Atama sırasında hata oluştu."; setMesaj(errorMessage);
    }
  };

  const handleUnassign = async (markaId: number) => {
    if (!isSellerCtx || !targetSellerId) {
      setMesaj("Bağlantı kaldırmak için satıcı seçmelisin.");
      return;
    }
    try {
      const url = `${BASE}/marka/assign?SaticiId=${targetSellerId}&MarkaId=${markaId}`;
      const res = await fetch(url, {
        method: "DELETE",
        headers: apiHeaders(),
      });
      const t = await res.text();
      if (!res.ok) throw new Error(t || "Bağlantı kaldırma hatası");
      await fetchMarkalar();
      setMesaj("Marka bağlantısı kaldırıldı.");
    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : "Bağlantı kaldırma sırasında hata oluştu."; setMesaj(errorMessage);
    }
  };

  const displayMarkalar = useMemo(() => {
    if (isSeller) return markalar.filter((m) => m.Assigned);
    return markalar;
  }, [markalar, isSeller]);

  return (
    <div>
      <h2 className="text-xl font-bold mb-4">Marka Yönetimi</h2>

      {/* ============ Ekleme Formu ============ */}
      <form onSubmit={handleSubmit} className="space-y-4 max-w-sm">
        <div>
          <label className="block text-sm font-medium text-gray-800 mb-1">
            Marka adı (listeden seçebilir veya yazabilirsin)
          </label>
          <input
            list="brand-hints"
            type="text"
            placeholder="Örn: Egepen"
            value={markaAdi}
            onChange={(e) => setMarkaAdi(e.target.value)}
            className="w-full border border-gray-300 rounded px-3 py-2"
            disabled={loading}
          />
          <datalist id="brand-hints">
            {brandHints.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-800 mb-1">Ek fiyat (₺)</label>
          <input
            type="number"
            placeholder="Ek fiyat"
            value={ekFiyat}
            onChange={(e) => setEkFiyat(e.target.value)}
            className="w-full border border-gray-300 rounded px-3 py-2"
            disabled={loading}
            step="0.01"
            min="0"
          />
        </div>

        {isSeller ? (
          <div>
            <label className="block text-sm font-medium text-gray-800 mb-1">Satıcı</label>
            <div className="w-full border rounded px-3 py-2 bg-gray-50 text-gray-700">
              Bu hesap: <b>#{mySellerId}</b>
              {selectedSellerName ? ` • ${selectedSellerName}` : ""}
            </div>
            <p className="mt-1 text-xs text-gray-500">
              Satıcı hesabındasın; işlem kendi satıcı ID’n ile yapılır.
            </p>
          </div>
        ) : (
          <div>
            <label className="block text-sm font-medium text-gray-800 mb-1">Satıcı (atama için)</label>
            <select
              value={saticiId}
              onChange={(e) => setSaticiId(e.target.value === "" ? "" : Number(e.target.value))}
              className="w-full border border-gray-300 rounded px-3 py-2"
              disabled={loading}
            >
              <option value="">-- Satıcı Seç --</option>
              {saticilar.map((s) => (
                <option key={s.SaticiId} value={s.SaticiId}>
                  {s.adi}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-gray-500">
              Admin isen marka oluşturduktan sonra seçilen satıcıya otomatik bağlarız.
            </p>
          </div>
        )}

        <button
          type="submit"
          className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 disabled:opacity-50"
          disabled={loading}
        >
          {loading ? "Kaydediliyor..." : "Ekle"}
        </button>
      </form>

      {mesaj && <p className="mt-4 text-green-600">{mesaj}</p>}

      <hr className="my-6" />

      {/* ============ Kayıtlı Markalar ============ */}
      <h3 className="text-lg font-semibold mb-2">Kayıtlı Markalar</h3>
      <ul>
        {displayMarkalar.map((m) => (
          <li
            key={m.MarkaId}
            className="border p-2 mb-2 rounded flex flex-wrap gap-3 items-center justify-between"
          >
            <div className="flex-1 min-w-[200px]">
              <div className="font-medium">{m.MarkaAdi}</div>
              <div className="text-sm text-gray-600">
                Ek Fiyat:{" "}
                <b>
                  {typeof m.EkFiyat === "number"
                    ? m.EkFiyat.toFixed(2)
                    : Number(m.EkFiyat || 0).toFixed(2)}{" "}
                  ₺
                </b>
              </div>

              {isSellerCtx && (
                <div className="text-xs text-gray-700 mt-1">
                  Bu satıcıya atanmış mı? <b>{m.Assigned ? "Evet" : "Hayır"}</b>
                  {typeof m.MaxTeslimGunu === "number" && (
                    <> • Max teslim: <b>{m.MaxTeslimGunu} gün</b></>
                  )}
                  {m.AtamaAktif === false && <span className="ml-2 text-amber-600">(pasif)</span>}
                </div>
              )}
            </div>

            {editingId === m.MarkaId ? (
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={editEkFiyat}
                  onChange={(e) => setEditEkFiyat(e.target.value)}
                  className="w-28 border rounded px-2 py-1"
                />
                <button
                  onClick={() => saveEdit(m.MarkaId)}
                  className="bg-green-600 hover:bg-green-700 text-white px-3 py-1 rounded"
                >
                  Kaydet
                </button>
                <button
                  onClick={cancelEdit}
                  className="bg-gray-200 hover:bg-gray-300 text-gray-800 px-3 py-1 rounded"
                >
                  İptal
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => startEdit(m)}
                  className="bg-amber-500 hover:bg-amber-600 text-white px-3 py-1 rounded"
                >
                  Ek Fiyatı Düzenle
                </button>
              </div>
            )}

            {isSellerCtx && (
              <div className="flex items-center gap-2">
                {m.Assigned ? (
                  <button
                    onClick={() => handleUnassign(m.MarkaId)}
                    className="bg-red-500 hover:bg-red-600 text-white px-3 py-1 rounded"
                  >
                    Bağlantıyı Kaldır
                  </button>
                ) : (
                  <button
                    onClick={() => handleAssign(m.MarkaId)}
                    className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded"
                  >
                    Ata
                  </button>
                )}

                <button
                  onClick={() => handleSil(m.MarkaId)}
                  className="bg-gray-700 hover:bg-gray-800 text-white px-3 py-1 rounded"
                >
                  Markayı Sil
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
