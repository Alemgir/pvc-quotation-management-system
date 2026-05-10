import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../auth/useAuth";
import { BASE } from "../lib/api";

type Nullable<T> = T | null;

interface ModelData {
  ModelId?: number;
  id?: number;
  ModelAdi?: string;
  Adi?: string;
  name?: string;
}

interface MarkaData {
  MarkaId?: number;
  id?: number;
  MarkaAdi?: string;
  Adi?: string;
  name?: string;
}

interface SaticiData {
  SaticiId: number;
  Adi?: string;
  SaticiAdi?: string;
}

interface Siparis {
  SiparisId: number;
  SepetId: Nullable<number>;
  ModelId: number;
  MarkaId: number;
  CamTipiId: Nullable<number>;
  AcilimTipiId: Nullable<number>;
  RenkId: Nullable<number>;
  ProfilId: Nullable<number>;
  Genislik: number;
  Yukseklik: number;
  Adet: number;
  BirimFiyat: number;
  ToplamFiyat: number;
  PervazId: Nullable<number>;
  DenizlikId: Nullable<number>;
  SiparisNotu: Nullable<string>;
  CamTipi?: Nullable<string>;
  Renk?: Nullable<string>;
  AcilimTipi?: Nullable<string>;
  ProfilFiyat?: Nullable<number>;
  MarkaFiyat?: Nullable<number>;
  SaticiId?: Nullable<number>;
  OlusturmaTarihi?: Nullable<string>;
}

interface Satici {
  SaticiId: number;
  Adi: string;
}

export default function SiparisYonetimi() {
  const { token, role } = useAuth() as { token?: string; role?: string };
  const [siparisler, setSiparisler] = useState<Siparis[]>([]);
  const [mesaj, setMesaj] = useState("");
  const [loading, setLoading] = useState(false);

  // Admin’e özel: satıcı filtresi
  const [saticilar, setSaticilar] = useState<Satici[]>([]);
  const [seciliSaticiId, setSeciliSaticiId] = useState<number | "">("");

  // Detay görüntüleme
  const [detayAcikId, setDetayAcikId] = useState<number | null>(null);

  // İsim map'leri (Model/Marka)
  const [modelMap, setModelMap] = useState<Record<number, string>>({});
  const [markaMap, setMarkaMap] = useState<Record<number, string>>({});

  const headers = useMemo(
    () => ({
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    }),
    [token]
  );

  const isAdmin = (role || "").toLowerCase() === "admin";

  useEffect(() => {
    if (!token) {
      setMesaj("Oturum bulunamadı. Lütfen tekrar giriş yapın.");
      return;
    }
    if (isAdmin) fetchSaticilar();
    fetchModelMarkaMaps();
    fetchSiparisler();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, isAdmin, seciliSaticiId]);

  const fetchModelMarkaMaps = async () => {
    try {
      // Modeller
      const mRes = await fetch(`${BASE}/model`, { headers });
      if (mRes.ok) {
        const arr = await mRes.json();
        const map: Record<number, string> = {};
        (Array.isArray(arr) ? arr : []).forEach((m: unknown) => {
          const modelData = m as ModelData;
          const id = Number(modelData.ModelId ?? modelData.id);
          const ad = String(modelData.ModelAdi ?? modelData.Adi ?? modelData.name ?? "").trim();
          if (Number.isFinite(id) && ad) map[id] = ad;
        });
        setModelMap(map);
      }
      // Markalar
      const kRes = await fetch(`${BASE}/marka`, { headers });
      if (kRes.ok) {
        const arr = await kRes.json();
        const map: Record<number, string> = {};
        (Array.isArray(arr) ? arr : []).forEach((m: unknown) => {
          const markaData = m as MarkaData;
          const id = Number(markaData.MarkaId ?? markaData.id);
          const ad = String(markaData.MarkaAdi ?? markaData.Adi ?? markaData.name ?? "").trim();
          if (Number.isFinite(id) && ad) map[id] = ad;
        });
        setMarkaMap(map);
      }
    } catch {
      /* opsiyonel */
    }
  };

  const fetchSaticilar = async () => {
    try {
      const res = await fetch(`${BASE}/satici`, { headers });
      if (!res.ok) throw new Error(`Satıcılar yüklenemedi (HTTP ${res.status})`);
      const data = await res.json();
      const mapped: Satici[] = (Array.isArray(data) ? data : []).map((x: unknown) => {
        const saticiData = x as SaticiData;
        return {
          SaticiId: saticiData.SaticiId,
          Adi: saticiData.Adi || saticiData.SaticiAdi || `Satıcı #${saticiData.SaticiId}`,
        };
      });
      setSaticilar(mapped);
    } catch (e: unknown) {
      setMesaj((e as Error)?.message || "Satıcılar yüklenirken hata oluştu");
    }
  };

  const fetchSiparisler = async () => {
    setLoading(true);
    setMesaj("");
    try {
      const url =
        isAdmin && seciliSaticiId
          ? `${BASE}/siparisler?saticiId=${seciliSaticiId}`
          : `${BASE}/siparisler`;

      const res = await fetch(url, { headers });
      if (!res.ok) throw new Error(`Siparişler yüklenemedi (HTTP ${res.status})`);

      const data = await res.json();
      const arr = Array.isArray(data) ? data : [];

      setSiparisler(arr.map((s: unknown) => s as Siparis));
    } catch (e: unknown) {
      setMesaj((e as Error)?.message || "Siparişler yüklenirken hata oluştu");
    } finally {
      setLoading(false);
    }
  };

  const kisaNot = (t?: string | null, n = 60) => {
    if (!t) return "—";
    const tt = t.trim();
    if (tt.length <= n) return tt;
    return tt.slice(0, n) + "…";
  };

  const formatTutar = (x?: number | null) =>
    typeof x === "number" ? x.toLocaleString("tr-TR", { style: "currency", currency: "TRY" }) : "—";

  const varYok = (val: Nullable<number>) =>
    typeof val === "number" && val > 0 ? "Var" : "Yok";

  return (
    <div>
      <h2 className="text-xl font-bold mb-4">Siparişler</h2>

      {/* Admin için satıcı filtresi */}
      {isAdmin && (
        <div className="mb-4 flex items-center gap-3">
          <label className="text-sm text-gray-700">Satıcı filtre:</label>
          <select
            value={seciliSaticiId}
            onChange={(e) => setSeciliSaticiId(e.target.value ? Number(e.target.value) : "")}
            className="border rounded px-3 py-2"
          >
            <option value="">Hepsi</option>
            {saticilar.map((s) => (
              <option key={s.SaticiId} value={s.SaticiId}>
                {s.Adi} (#{s.SaticiId})
              </option>
            ))}
          </select>
          <button
            onClick={fetchSiparisler}
            className="ml-2 bg-gray-100 hover:bg-gray-200 text-gray-800 px-3 py-2 rounded"
            disabled={loading}
          >
            Yenile
          </button>
        </div>
      )}

      {mesaj && <p className="mb-3 text-red-600">{mesaj}</p>}
      {loading && <p className="mb-3 text-gray-600">Yükleniyor…</p>}

      {/* Liste */}
      <ul>
        {siparisler.map((s) => {
          const satıcıEtiket =
            isAdmin && s.SaticiId ? (
              <span className="text-xs text-gray-500 ml-2">Satıcı #{s.SaticiId}</span>
            ) : null;

          const modelAdi = modelMap[s.ModelId] ?? `Model #${s.ModelId}`;
          const markaAdi = markaMap[s.MarkaId] ?? `Marka #${s.MarkaId}`;

          return (
            <li key={s.SiparisId} className="border p-3 mb-2 rounded flex flex-col gap-2">
              <div className="flex justify-between items-start gap-3">
                <div className="flex flex-col">
                  <div className="font-semibold">
                    #{s.SiparisId} — {s.Adet ?? 1} adet {satıcıEtiket}
                  </div>
                  <div className="text-sm text-gray-700">
                    {s.CamTipi ? `${s.CamTipi} cam` : "Cam tipi: —"} •{" "}
                    {s.AcilimTipi ? `${s.AcilimTipi}` : "Açılım: —"} •{" "}
                    {s.Renk ? `Renk: ${s.Renk}` : "Renk: —"} •{" "}
                    {s.Genislik && s.Yukseklik ? `${s.Genislik}×${s.Yukseklik} cm` : "Ölçü: —"}
                  </div>
                  <div className="text-sm text-gray-600">Not: {kisaNot(s.SiparisNotu, 80)}</div>
                </div>

                <div className="text-right">
                  <div className="text-sm text-gray-500">Tutar</div>
                  <div className="text-lg font-semibold">
                    {formatTutar(s.ToplamFiyat ?? s.BirimFiyat)}
                  </div>
                  <button
                    className="mt-2 text-sm text-blue-600 hover:underline"
                    onClick={() =>
                      setDetayAcikId(detayAcikId === s.SiparisId ? null : s.SiparisId)
                    }
                  >
                    {detayAcikId === s.SiparisId ? "Detayı Gizle" : "Detayı Gör"}
                  </button>
                </div>
              </div>

              {detayAcikId === s.SiparisId && (
                <div className="mt-2 border-t pt-2 text-sm text-gray-700 grid grid-cols-1 sm:grid-cols-2 gap-y-1 gap-x-6">
                  <div><span className="text-gray-500">Marka:</span> {markaAdi}</div>
                  <div><span className="text-gray-500">Model:</span> {modelAdi}</div>
                  <div><span className="text-gray-500">SepetId:</span> {s.SepetId ?? "—"}</div>
                  <div>
                    <span className="text-gray-500">Ölçü:</span>{" "}
                    {s.Genislik && s.Yukseklik ? `${s.Genislik}×${s.Yukseklik} cm` : "—"}
                  </div>
                  <div><span className="text-gray-500">Cam:</span> {s.CamTipi ?? "—"}</div>
                  <div><span className="text-gray-500">Açılım:</span> {s.AcilimTipi ?? "—"}</div>
                  <div><span className="text-gray-500">Renk:</span> {s.Renk ?? "—"}</div>
                  <div><span className="text-gray-500">ProfilId:</span> {s.ProfilId ?? "—"}</div>
                  <div><span className="text-gray-500">Pervaz:</span> {varYok(s.PervazId)}</div>
                  <div><span className="text-gray-500">Denizlik:</span> {varYok(s.DenizlikId)}</div>
                  <div><span className="text-gray-500">Birim Fiyat:</span> {formatTutar(s.BirimFiyat)}</div>
                  <div><span className="text-gray-500">Toplam Fiyat:</span> {formatTutar(s.ToplamFiyat)}</div>
                  <div className="sm:col-span-2">
                    <span className="text-gray-500">Sipariş Notu:</span>{" "}
                    {s.SiparisNotu ? s.SiparisNotu : "—"}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {siparisler.length === 0 && !loading && (
        <p className="text-sm text-gray-600">Kayıtlı sipariş bulunamadı.</p>
      )}
    </div>
  );
}
