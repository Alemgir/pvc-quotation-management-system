import React, { useEffect, useMemo, useState } from "react";
import { useAuth } from "../auth/useAuth";
import { BASE } from "../lib/api";

interface Pervaz {
  PervazId: number;
  PervazAdi: string;
  EkFiyat: number;
  SaticiId: number;
}

interface Satici {
  SaticiId: number;
  adi: string;
}

const API_URL = `${BASE}/pervaz`;

const PervazYonetimi: React.FC = () => {
  const { token, role } = useAuth();
  const [pervazlar, setPervazlar] = useState<Pervaz[]>([]);
  const [saticilar, setSaticilar] = useState<Satici[]>([]);
  const [seciliSaticiId, setSeciliSaticiId] = useState<number | null>(null);

  const [yeniAdi, setYeniAdi] = useState("");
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

  const fetchSaticilar = async () => {
    try {
      const res = await fetch(`${BASE}/satici`, { headers });
      if (!res.ok) throw new Error(`Satıcı listesi yüklenemedi (HTTP ${res.status})`);
      const data = (await res.json()) as Satici[];
      setSaticilar(Array.isArray(data) ? data : []);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Satıcı listeleme hatası"; setMesaj(errorMessage);
    }
  };

  const fetchPervazlar = async (saticiId?: number | null) => {
    try {
      setLoadingList(true);
      const url = saticiId != null ? `${API_URL}?saticiId=${saticiId}` : API_URL;
      const res = await fetch(url, { headers });
      if (!res.ok) throw new Error(`Pervazlar yüklenemedi (HTTP ${res.status})`);
      const data = (await res.json()) as Pervaz[];
      setPervazlar(Array.isArray(data) ? data : []);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Pervaz listeleme hatası"; setMesaj(errorMessage);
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
    fetchPervazlar(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, role]);

  useEffect(() => {
    if (seciliSaticiId != null) fetchPervazlar(seciliSaticiId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seciliSaticiId]);

  const temizleForm = () => {
    setYeniAdi("");
    setYeniEkFiyat("");
    setDuzenlenenId(null);
  };

  const ekle = async () => {
    if (!yeniAdi.trim() || !yeniEkFiyat.trim()) {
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
          PervazAdi: yeniAdi.trim(),
          EkFiyat: ekFiyatNum,
          ...(seciliSaticiId ? { SaticiId: seciliSaticiId } : {}),
        }),
      });
      if (!res.ok) {
        const t = await res.text().catch(() => "");
        throw new Error(t || "Pervaz ekleme hatası");
      }
      setMesaj("Pervaz eklendi");
      temizleForm();
      fetchPervazlar(seciliSaticiId ?? null);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Pervaz eklenirken hata oluştu"; setMesaj(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const guncelle = async () => {
    if (!duzenlenenId) return;

    if (!yeniAdi.trim() || !yeniEkFiyat.trim()) {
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
          PervazAdi: yeniAdi.trim(),
          EkFiyat: ekFiyatNum,
          ...(seciliSaticiId ? { SaticiId: seciliSaticiId } : {}),
        }),
      });
      if (!res.ok) {
        const t = await res.text().catch(() => "");
        throw new Error(t || "Pervaz güncelleme hatası");
      }
      setMesaj("Pervaz güncellendi");
      temizleForm();
      fetchPervazlar(seciliSaticiId ?? null);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Pervaz güncellenirken hata oluştu"; setMesaj(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const silPervaz = async (id: number) => {
    if (!window.confirm("Silmek istediğine emin misin?")) return;
    try {
      const url = seciliSaticiId != null ? `${API_URL}/${id}?saticiId=${seciliSaticiId}` : `${API_URL}/${id}`;
      const res = await fetch(url, { method: "DELETE", headers });
      if (!res.ok) {
        const t = await res.text().catch(() => "");
        throw new Error(t || "Pervaz silme hatası");
      }
      setMesaj("Pervaz silindi");
      fetchPervazlar(seciliSaticiId ?? null);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Pervaz silinirken hata oluştu"; setMesaj(errorMessage);
    }
  };

  const duzenleMode = (item: Pervaz) => {
    setYeniAdi(item.PervazAdi);
    setYeniEkFiyat(String(item.EkFiyat));
    setDuzenlenenId(item.PervazId);
  };

  return (
    <div className="p-6 bg-gray-100 min-h-screen">
      <div className="bg-white p-6 rounded-lg shadow-md max-w-3xl mx-auto">
        <h2 className="text-2xl font-bold mb-6">Pervaz Yönetimi</h2>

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
            placeholder="Adı"
            value={yeniAdi}
            onChange={(e) => setYeniAdi(e.target.value)}
            className="border rounded-lg px-4 py-2 w-full md:w-1/3"
          />
          <input
            type="number"
            min="0"
            step="0.01"
            placeholder="Ek Fiyat"
            value={yeniEkFiyat}
            onChange={(e) => setYeniEkFiyat(e.target.value)}
            className="border rounded-lg px-4 py-2 w-full md:w-1/3"
          />
          {duzenlenenId ? (
            <button
              onClick={guncelle}
              disabled={loading}
              className="bg-yellow-500 hover:bg-yellow-600 disabled:opacity-60 text-white px-4 py-2 rounded-lg"
            >
              {loading ? "Güncelleniyor..." : "Güncelle"}
            </button>
          ) : (
            <button
              onClick={ekle}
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
                <th className="py-2 px-4 border">Adı</th>
                <th className="py-2 px-4 border">Ek Fiyat</th>
                <th className="py-2 px-4 border">Satıcı</th>
                <th className="py-2 px-4 border">İşlemler</th>
              </tr>
            </thead>
            <tbody>
              {pervazlar.map((item) => {
                const satici = saticilar.find((s) => s.SaticiId === item.SaticiId);
                return (
                  <tr key={item.PervazId} className="hover:bg-gray-50">
                    <td className="py-2 px-4 border">{item.PervazId}</td>
                    <td className="py-2 px-4 border">{item.PervazAdi}</td>
                    <td className="py-2 px-4 border">
                      {typeof item.EkFiyat === "number" ? item.EkFiyat.toFixed(2) : String(item.EkFiyat)}
                    </td>
                    <td className="py-2 px-4 border">{satici ? satici.adi : "Bilinmiyor"}</td>
                    <td className="py-2 px-4 border">
                      <div className="flex gap-2">
                        <button
                          onClick={() => duzenleMode(item)}
                          className="bg-blue-500 hover:bg-blue-600 text-white px-3 py-1 rounded-lg"
                        >
                          Düzenle
                        </button>
                        <button
                          onClick={() => silPervaz(item.PervazId)}
                          className="bg-red-500 hover:bg-red-600 text-white px-3 py-1 rounded-lg"
                        >
                          Sil
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!pervazlar.length && (
                <tr>
                  <td className="py-4 px-4 text-center text-gray-500" colSpan={5}>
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

export default PervazYonetimi;
