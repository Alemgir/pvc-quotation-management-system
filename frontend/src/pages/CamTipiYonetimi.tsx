import React, { useEffect, useMemo, useState } from "react";
import { useAuth } from "../auth/useAuth";
import { BASE } from "../lib/api";

interface CamTipi {
  CamTipiId: number;
  TipAdi: string;
  EkFiyat: number;
  SaticiId: number;
}

interface Satici {
  SaticiId: number;
  adi: string;
}

const API_URL = `${BASE}/camtipi`;

const CamTipiYonetimi: React.FC = () => {
  const { token, role } = useAuth();
  const [camtipleri, setCamtipleri] = useState<CamTipi[]>([]);
  const [saticilar, setSaticilar] = useState<Satici[]>([]);
  const [seciliSaticiId, setSeciliSaticiId] = useState<number | null>(null);

  const [yeniTipAdi, setYeniTipAdi] = useState("");
  const [yeniEkFiyat, setYeniEkFiyat] = useState("");
  const [duzenlenenId, setDuzenlenenId] = useState<number | null>(null);

  const [mesaj, setMesaj] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [loadingList, setLoadingList] = useState<boolean>(false);

  const headers = useMemo(
    () => ({
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    }),
    [token]
  );

  // Satıcıları getir (admin görünür; satıcı rolünde isteğe bağlı gizlenebilir)
  const fetchSaticilar = async () => {
    try {
      const res = await fetch(`${BASE}/satici`, { headers });
      if (!res.ok) throw new Error(`Satıcılar yüklenemedi (HTTP ${res.status})`);
      const data = (await res.json()) as Satici[];
      setSaticilar(Array.isArray(data) ? data : []);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Satıcı listeleme hatası"; setMesaj(errorMessage);
    }
  };

  // CamTipi getir
  const fetchCamtipleri = async (saticiId?: number | null) => {
    try {
      setLoadingList(true);
      const url = saticiId != null ? `${API_URL}?saticiId=${saticiId}` : API_URL;

      const res = await fetch(url, { headers });
      if (!res.ok) throw new Error(`Cam Tipleri yüklenemedi (HTTP ${res.status})`);
      const data = (await res.json()) as CamTipi[];
      setCamtipleri(Array.isArray(data) ? data : []);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "CamTipi listeleme hatası"; setMesaj(errorMessage);
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    if (!token) {
      setMesaj("Oturum bulunamadı. Lütfen tekrar giriş yapın.");
      return;
    }
    if (role === "admin") fetchSaticilar();
    fetchCamtipleri(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, role]);

  useEffect(() => {
    if (seciliSaticiId != null) fetchCamtipleri(seciliSaticiId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seciliSaticiId]);

  const temizleForm = () => {
    setYeniTipAdi("");
    setYeniEkFiyat("");
    setDuzenlenenId(null);
  };

  const ekleCamTipi = async () => {
    if (!yeniTipAdi.trim() || !yeniEkFiyat.trim()) {
      alert("Lütfen tüm alanları doldurun!");
      return;
    }
    const ekFiyatNum = parseFloat(yeniEkFiyat);
    if (Number.isNaN(ekFiyatNum) || ekFiyatNum < 0) {
      alert("Ek Fiyat geçersiz");
      return;
    }

    setLoading(true);
    setMesaj("");
    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers,
        body: JSON.stringify({
          TipAdi: yeniTipAdi.trim(),
          EkFiyat: ekFiyatNum,
          ...(seciliSaticiId ? { SaticiId: seciliSaticiId } : {}),
        }),
      });
      if (!res.ok) {
        const t = await res.text().catch(() => "");
        throw new Error(t || "Ekleme hatası");
      }
      setMesaj("Cam tipi eklendi");
      temizleForm();
      fetchCamtipleri(seciliSaticiId ?? null);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Cam tipi eklenirken hata oluştu"; setMesaj(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const guncelleCamTipi = async () => {
    if (!duzenlenenId) return;

    if (!yeniTipAdi.trim() || !yeniEkFiyat.trim()) {
      alert("Lütfen tüm alanları doldurun!");
      return;
    }
    const ekFiyatNum = parseFloat(yeniEkFiyat);
    if (Number.isNaN(ekFiyatNum) || ekFiyatNum < 0) {
      alert("Ek Fiyat geçersiz");
      return;
    }

    setLoading(true);
    setMesaj("");
    try {
      const res = await fetch(`${API_URL}/${duzenlenenId}`, {
        method: "PUT",
        headers,
        body: JSON.stringify({
          TipAdi: yeniTipAdi.trim(),
          EkFiyat: ekFiyatNum,
          ...(seciliSaticiId ? { SaticiId: seciliSaticiId } : {}),
        }),
      });
      if (!res.ok) {
        const t = await res.text().catch(() => "");
        throw new Error(t || "Güncelleme hatası");
      }
      setMesaj("Cam tipi güncellendi");
      temizleForm();
      fetchCamtipleri(seciliSaticiId ?? null);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Cam tipi güncellenirken hata oluştu"; setMesaj(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const silCamTipi = async (id: number) => {
    if (!window.confirm("Silmek istediğine emin misin?")) return;
    try {
      const url =
        seciliSaticiId != null ? `${API_URL}/${id}?saticiId=${seciliSaticiId}` : `${API_URL}/${id}`;

      const res = await fetch(url, { method: "DELETE", headers });
      if (!res.ok) {
        const t = await res.text().catch(() => "");
        throw new Error(t || "Silme hatası");
      }
      setMesaj("Cam tipi silindi");
      fetchCamtipleri(seciliSaticiId ?? null);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Cam tipi silinirken hata oluştu"; setMesaj(errorMessage);
    }
  };

  const duzenleMode = (item: CamTipi) => {
    setYeniTipAdi(item.TipAdi);
    setYeniEkFiyat(String(item.EkFiyat));
    setDuzenlenenId(item.CamTipiId);
  };

  return (
    <div className="p-6 bg-gray-100 min-h-screen">
      <div className="bg-white p-6 rounded-lg shadow-md max-w-3xl mx-auto">
        <h2 className="text-2xl font-bold mb-6">Cam Tipi Yönetimi</h2>

        {mesaj && (
          <div className="mb-4 text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded">
            {mesaj}
          </div>
        )}

        <div className="mb-4">
          <label className="block mb-1 font-semibold">Satıcı Seç:</label>
          <select
            className="border rounded px-4 py-2 w-full"
            value={seciliSaticiId ?? ""}
            onChange={(e) => setSeciliSaticiId(e.target.value ? parseInt(e.target.value) : null)}
            disabled={role !== "admin"}
            title={role !== "admin" ? "Satıcı kullanıcılar kendi verileriyle çalışır" : ""}
          >
            <option value="">-- Satıcı Seç --</option>
            {saticilar.map((s) => (
              <option key={s.SaticiId} value={s.SaticiId}>
                {s.adi}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col md:flex-row gap-4 mb-6">
          <input
            type="text"
            placeholder="Tip Adı"
            value={yeniTipAdi}
            onChange={(e) => setYeniTipAdi(e.target.value)}
            className="border rounded-lg px-4 py-2 w-full md:w-1/2"
          />
          <input
            type="number"
            min="0"
            step="0.01"
            placeholder="Ek Fiyat"
            value={yeniEkFiyat}
            onChange={(e) => setYeniEkFiyat(e.target.value)}
            className="border rounded-lg px-4 py-2 w-full md:w-1/2"
          />

          {duzenlenenId ? (
            <button
              onClick={guncelleCamTipi}
              disabled={loading}
              className="bg-yellow-500 hover:bg-yellow-600 disabled:opacity-60 text-white px-4 py-2 rounded-lg"
            >
              {loading ? "Güncelleniyor..." : "Güncelle"}
            </button>
          ) : (
            <button
              onClick={ekleCamTipi}
              disabled={loading}
              className="bg-green-500 hover:bg-green-600 disabled:opacity-60 text-white px-4 py-2 rounded-lg"
            >
              {loading ? "Ekleniyor..." : "Ekle"}
            </button>
          )}
        </div>

        <div className="relative overflow-x-auto">
          {loadingList && (
            <div className="absolute inset-0 bg-white/70 flex items-center justify-center text-sm">
              Yükleniyor…
            </div>
          )}
          <table className="min-w-full bg-white border border-gray-300 rounded-lg overflow-hidden">
            <thead className="bg-gray-200">
              <tr>
                <th className="py-2 px-4 border">ID</th>
                <th className="py-2 px-4 border">Tip Adı</th>
                <th className="py-2 px-4 border">Ek Fiyat</th>
                <th className="py-2 px-4 border">İşlemler</th>
              </tr>
            </thead>
            <tbody>
              {camtipleri.map((item) => (
                <tr key={item.CamTipiId} className="hover:bg-gray-50">
                  <td className="py-2 px-4 border">{item.CamTipiId}</td>
                  <td className="py-2 px-4 border">{item.TipAdi}</td>
                  <td className="py-2 px-4 border">
                    {typeof item.EkFiyat === "number"
                      ? item.EkFiyat.toFixed(2)
                      : String(item.EkFiyat)}
                  </td>
                  <td className="py-2 px-4 border">
                    <div className="flex gap-2">
                      <button
                        onClick={() => duzenleMode(item)}
                        className="bg-blue-500 hover:bg-blue-600 text-white px-3 py-1 rounded-lg"
                      >
                        Düzenle
                      </button>
                      <button
                        onClick={() => silCamTipi(item.CamTipiId)}
                        className="bg-red-500 hover:bg-red-600 text-white px-3 py-1 rounded-lg"
                      >
                        Sil
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!camtipleri.length && (
                <tr>
                  <td className="py-4 px-4 text-center text-gray-500" colSpan={4}>
                    Kayıt bulunamadı
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

      </div>
    </div>
  );
};

export default CamTipiYonetimi;
