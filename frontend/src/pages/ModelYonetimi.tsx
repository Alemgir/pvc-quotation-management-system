import { useState, useEffect, useMemo } from "react";
import { useAuth } from "../auth/useAuth";
import { BASE } from "../lib/api";

interface Model {
  id: number;
  ad: string;
  markaId: number;
  turu: string;
  gorselUrl?: string | null;
}

interface Marka {
  MarkaId: number;
  MarkaAdi: string | null;
}

// 🔧 Cloudinary ayarların
const CLOUD_NAME = "dvbbx1kqw";
const UPLOAD_PRESET = "pvc_models";

export default function ModelYonetimi() {
  const { token } = useAuth();
  const [modeller, setModeller] = useState<Model[]>([]);
  const [ad, setAd] = useState("");
  const [markaId, setMarkaId] = useState<number | "">("");
  const [turu, setTuru] = useState("");
  const [gorselUrl, setGorselUrl] = useState<string | null>(null);
  const [mesaj, setMesaj] = useState("");
  const [loading, setLoading] = useState(false);
  const [markalar, setMarkalar] = useState<Marka[]>([]);
  const [uploading, setUploading] = useState(false);

  const [turOnerileri, setTurOnerileri] = useState([
    "Sürmeli",
    "Standart",
    "Katlanır",
    "Pivot",
  ]);

  const headers = useMemo(
    () => ({
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    }),
    [token]
  );

  useEffect(() => {
    if (!token) {
      setMesaj("Oturum bulunamadı. Lütfen tekrar giriş yapın.");
      return;
    }
    fetchMarkalar();
    fetchModeller();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const fetchMarkalar = async () => {
    try {
      const res = await fetch(`${BASE}/marka`, { headers });
      if (!res.ok) throw new Error(`Markalar yüklenemedi (HTTP ${res.status})`);
      const data = await res.json();
      setMarkalar(Array.isArray(data) ? data : []);
    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : "Markalar yüklenirken hata oluştu";
      setMesaj(errorMessage);
    }
  };

interface ApiModel {
  ModelId: number;
  ModelAdi: string;
  MarkaId: number;
  ModelTuru?: string;
  GorselUrl?: string | null;
}

  const fetchModeller = async () => {
    try {
      const res = await fetch(`${BASE}/model`, { headers });
      if (!res.ok) throw new Error(`Modeller yüklenemedi (HTTP ${res.status})`);
      const data = await res.json();
      const mapped = (Array.isArray(data) ? data : []).map((m: ApiModel) => ({
        id: m.ModelId,
        ad: m.ModelAdi,
        markaId: m.MarkaId,
        turu: m.ModelTuru ?? "",
        gorselUrl: m.GorselUrl ?? null,
      }));
      setModeller(mapped);
    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : "Modeller yüklenirken hata oluştu";
      setMesaj(errorMessage);
    }
  };

  // Cloudinary'e resim yükleme
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setMesaj("");

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("upload_preset", UPLOAD_PRESET);

      const res = await fetch(
        `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
        { method: "POST", body: formData }
      );

      const data = await res.json();
      if (!res.ok || !data.secure_url) {
        throw new Error(data?.error?.message || "Cloudinary yükleme hatası");
      }

      setGorselUrl(data.secure_url);
      setMesaj("Görsel başarıyla yüklendi ✅");
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : "Bilinmeyen hata";
      setMesaj(`Görsel yüklenirken hata oluştu ❌ ${errorMsg}`);
      setGorselUrl(null);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ad.trim() || !markaId || !turu.trim()) {
      setMesaj("Lütfen model adı, marka ve tür girin");
      return;
    }

    setLoading(true);
    setMesaj("");

    try {
      const response = await fetch(`${BASE}/model`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          ModelAdi: ad.trim(),
          MarkaId: markaId,
          ModelTuru: turu.trim(),
          GorselUrl: gorselUrl,
        }),
      });

      if (!response.ok) {
        const t = await response.text().catch(() => "");
        throw new Error(t || `Sunucu hatası (HTTP ${response.status})`);
      }

      if (!turOnerileri.includes(turu)) {
        setTurOnerileri((prev) => [...prev, turu]);
      }

      setMesaj(`'${ad}' modeli başarıyla eklendi!`);
      setAd("");
      setMarkaId("");
      setTuru("");
      setGorselUrl(null);
      fetchModeller();
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Model eklenirken hata oluştu.";
      setMesaj(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const silModel = async (id: number) => {
    if (!window.confirm("Silmek istediğine emin misin?")) return;
    try {
      const res = await fetch(`${BASE}/model/${id}`, {
        method: "DELETE",
        headers,
      });
      if (!res.ok) {
        const t = await res.text().catch(() => "");
        throw new Error(t || "Model silinirken hata oluştu");
      }
      fetchModeller();
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Model silinirken hata oluştu";
      setMesaj(errorMessage);
    }
  };

  return (
    <div>
      <h2 className="text-xl font-bold mb-4">Model Yönetimi</h2>

      <form onSubmit={handleSubmit} className="space-y-4 max-w-sm">
        <input
          type="text"
          placeholder="Model adı"
          value={ad}
          onChange={(e) => setAd(e.target.value)}
          className="w-full border border-gray-300 rounded px-3 py-2"
          disabled={loading}
        />

        <select
          value={markaId}
          onChange={(e) => setMarkaId(Number(e.target.value))}
          className="w-full border border-gray-300 rounded px-3 py-2"
          disabled={loading}
        >
          <option value="">Marka seçin</option>
          {markalar.map((m) => (
            <option key={m.MarkaId} value={m.MarkaId}>
              {m.MarkaAdi && m.MarkaAdi.trim() !== "" ? m.MarkaAdi : "(İsimsiz Marka)"}
            </option>
          ))}
        </select>

        <input
          type="text"
          placeholder="Model türü (örn: Sürmeli)"
          value={turu}
          onChange={(e) => setTuru(e.target.value)}
          list="turOnerileri"
          className="w-full border border-gray-300 rounded px-3 py-2"
          disabled={loading}
        />
        <datalist id="turOnerileri">
          {turOnerileri.map((tur) => (
            <option key={tur} value={tur} />
          ))}
        </datalist>

        {/* 📸 Görsel yükleme */}
        <div className="space-y-2">
          <input
            type="file"
            accept="image/*"
            onChange={handleImageUpload}
            className="w-full border border-gray-300 rounded px-3 py-2"
            disabled={loading || uploading}
          />
          {uploading && <p className="text-sm text-gray-500">Görsel yükleniyor...</p>}
          {gorselUrl && (
            <div className="flex items-center gap-3">
              <img src={gorselUrl} alt="Önizleme" className="h-20 w-20 object-cover rounded border" />
              <span className="text-xs break-all text-gray-600">{gorselUrl}</span>
            </div>
          )}
        </div>

        <button
          type="submit"
          className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 disabled:opacity-50"
          disabled={loading || uploading}
        >
          {loading ? "Kaydediliyor..." : "Ekle"}
        </button>
      </form>

      {mesaj && <p className="mt-4 text-green-600">{mesaj}</p>}

      <hr className="my-6" />

      <h3 className="text-lg font-semibold mb-2">Kayıtlı Modeller</h3>
      <ul>
        {modeller.map((model) => {
          const marka = markalar.find((m) => m.MarkaId === model.markaId);
          return (
            <li
              key={model.id}
              className="border p-2 mb-2 rounded flex justify-between items-center gap-3"
            >
              <div className="flex items-center gap-3">
                {model.gorselUrl && (
                  <img
                    src={model.gorselUrl}
                    alt={model.ad}
                    className="w-12 h-12 object-cover rounded"
                  />
                )}
                <span>
                  <strong>{model.ad}</strong> — Marka:{" "}
                  {marka ? marka.MarkaAdi ?? "(İsimsiz Marka)" : "Bilinmeyen Marka"} — Tür:{" "}
                  {model.turu ?? "(Belirtilmemiş)"}
                </span>
              </div>
              <button
                onClick={() => silModel(model.id)}
                className="bg-red-500 hover:bg-red-600 text-white px-3 py-1 rounded"
              >
                Sil
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
