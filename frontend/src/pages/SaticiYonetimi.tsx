import { useState, useEffect } from "react";
import { useAuth } from "../auth/useAuth";
import { BASE } from "../lib/api";

/** Tipler */
interface Satici {
  SaticiId: number;
  adi: string;
  Email: string;
  Sifre: string;
  KayitTarihi: string;
  SehirId: number | null;
  IlceId: number | null;
  SehirAdi?: string;
  IlceAdi?: string;
  Rol: string;
  MarkaAdi?: string;
}

interface Sehir {
  SehirId: number;
  SehirAdi: string;
}

interface Ilce {
  IlceId: number;
  IlceAdi: string;
  SehirId: number;
}

type MarkaRow = {
  MarkaId: number;
  MarkaAdi: string;
  Assigned?: boolean;
};

export default function SaticiYonetimi() {
  const { token } = useAuth();

  const [saticilar, setSaticilar] = useState<Satici[]>([]);

  // Form state
  const [adi, setAdi] = useState("");
  const [email, setEmail] = useState("");
  const [sifre, setSifre] = useState("");
  const [kayitTarihi, setKayitTarihi] = useState("");
  const [rol, setRol] = useState("satici");

  // Seçim / metin hibritleri
  const [sehirler, setSehirler] = useState<Sehir[]>([]);
  const [ilceler, setIlceler] = useState<Ilce[]>([]);
  const [sehirId, setSehirId] = useState<number | "">("");
  const [ilceId, setIlceId] = useState<number | "">("");
  const [useFreeCity, setUseFreeCity] = useState(false);
  const [useFreeDistrict, setUseFreeDistrict] = useState(false);
  const [sehirText, setSehirText] = useState("");
  const [ilceText, setIlceText] = useState("");

  // UI
  const [duzenlenenId, setDuzenlenenId] = useState<number | null>(null);
  const [mesaj, setMesaj] = useState("");
  const [hata, setHata] = useState("");

  const API_URL = `${BASE}/satici`;
  const LOKASYON_URL = `${BASE}/lokasyon`;

  const apiHeaders = () => ({
    "Content-Type": "application/json",
    Accept: "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  });

  /** İlk açılışta satıcıları ve şehirleri çek */
  useEffect(() => {
    fetchSaticilar();
    fetchSehirler();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  /** Şehir seçimi değişince ilçeleri getir; metin modunda ilçe listesini sıfırla */
  useEffect(() => {
    if (useFreeCity) {
      setIlceler([]);
      setIlceId("");
      setUseFreeDistrict(true);
      return;
    }
    if (sehirId) {
      fetchIlceler(Number(sehirId));
      setIlceId("");
      setUseFreeDistrict(false);
    } else {
      setIlceler([]);
      setIlceId("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sehirId, useFreeCity]);

  const fetchSaticilar = async () => {
    try {
      setHata("");
      const res = await fetch(API_URL, { headers: apiHeaders() });
      if (!res.ok) throw new Error(`Satıcılar yüklenemedi (HTTP ${res.status})`);
      const base: Satici[] = await res.json();

      const needsEnrich =
        Array.isArray(base) &&
        base.length > 0 &&
        base.some((s) => s.MarkaAdi == null || s.MarkaAdi === "");

      if (!needsEnrich) {
        setSaticilar(base);
        return;
      }

      const enriched = await Promise.all(
        base.map(async (s) => {
          try {
            const r = await fetch(`${BASE}/marka?saticiId=${s.SaticiId}`, {
              headers: apiHeaders(),
            });
            if (!r.ok) return s;

            const rows: MarkaRow[] = await r.json();
            const names = Array.from(
              new Set(
                (rows || [])
                  .filter((m) => (typeof m.Assigned === "boolean" ? m.Assigned : true))
                  .map((m) => String(m.MarkaAdi || "").trim())
                  .filter(Boolean)
              )
            );
            return { ...s, MarkaAdi: names.join(", ") || "-" };
          } catch {
            return s;
          }
        })
      );

      setSaticilar(enriched);
    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : "Satıcılar yüklenirken hata oluştu";
      setHata(errorMessage);
    }
  };

  const fetchSehirler = async () => {
    try {
      setHata("");
      const res = await fetch(`${LOKASYON_URL}/sehirler`, { headers: apiHeaders() });
      if (!res.ok) throw new Error(`Şehirler yüklenemedi (HTTP ${res.status})`);
      const data: Sehir[] = await res.json();
      setSehirler(data);
    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : "Şehirler yüklenirken hata oluştu";
      setHata(errorMessage);
    }
  };

  const fetchIlceler = async (sid: number) => {
    try {
      setHata("");
      const res = await fetch(`${LOKASYON_URL}/ilceler?sehirId=${sid}`, {
        headers: apiHeaders(),
      });
      if (!res.ok) throw new Error(`İlçeler yüklenemedi (HTTP ${res.status})`);
      const data: Ilce[] = await res.json();
      setIlceler(data);
    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : "İlçeler yüklenirken hata oluştu";
      setHata(errorMessage);
    }
  };

  const temizleForm = () => {
    setAdi("");
    setEmail("");
    setSifre("");
    setKayitTarihi("");
    setRol("satici");
    setDuzenlenenId(null);

    setSehirId("");
    setIlceId("");
    setSehirText("");
    setIlceText("");
    setUseFreeCity(false);
    setUseFreeDistrict(false);
    setIlceler([]);
  };

  const ekleVeyaGuncelle = async () => {
    setMesaj("");
    setHata("");

    const sehirValid = useFreeCity ? !!sehirText.trim() : !!sehirId;
    const ilceValid = useFreeDistrict ? !!ilceText.trim() : !!ilceId;

    if (!adi || !email || !sifre || !kayitTarihi || !rol || !sehirValid || !ilceValid) {
      setHata("Lütfen tüm alanları doldurun!");
      return;
    }

    interface SellerPayload {
      adi: string;
      Email: string;
      Sifre: string;
      KayitTarihi: string;
      Rol: string;
      SehirAdi?: string;
      SehirId?: number;
      IlceAdi?: string;
      IlceId?: number;
    }

    const payload: SellerPayload = {
      adi,
      Email: email,
      Sifre: sifre,
      KayitTarihi: kayitTarihi,
      Rol: rol,
    };

    if (useFreeCity) payload.SehirAdi = sehirText.trim();
    else payload.SehirId = Number(sehirId);

    if (useFreeDistrict) payload.IlceAdi = ilceText.trim();
    else payload.IlceId = Number(ilceId);

    try {
      if (duzenlenenId) {
        const r = await fetch(`${API_URL}/${duzenlenenId}`, {
          method: "PUT",
          headers: apiHeaders(),
          body: JSON.stringify(payload),
        });
        if (!r.ok) throw new Error(`Güncelleme hatası (HTTP ${r.status})`);
        setMesaj("Satıcı güncellendi");
      } else {
        const r = await fetch(API_URL, {
          method: "POST",
          headers: apiHeaders(),
          body: JSON.stringify(payload),
        });
        if (!r.ok) throw new Error(`Ekleme hatası (HTTP ${r.status})`);
        setMesaj("Satıcı eklendi");
      }
      temizleForm();
      fetchSaticilar();
    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : "İşlem sırasında hata oluştu";
      setHata(errorMessage);
    }
  };

  const duzenle = async (s: Satici) => {
    setMesaj("");
    setHata("");

    setAdi(s.adi);
    setEmail(s.Email);
    setSifre(s.Sifre);
    setKayitTarihi(s.KayitTarihi ? s.KayitTarihi.slice(0, 10) : "");
    setRol(s.Rol || "satici");
    setDuzenlenenId(s.SaticiId);

    if (s.SehirId) {
      setUseFreeCity(false);
      setSehirId(s.SehirId);
      await fetchIlceler(s.SehirId);
    } else {
      setUseFreeCity(true);
      setSehirText(s.SehirAdi || "");
      setSehirId("");
      setIlceler([]);
    }

    if (s.IlceId) {
      setUseFreeDistrict(false);
      setIlceId(s.IlceId);
    } else {
      setUseFreeDistrict(true);
      setIlceText(s.IlceAdi || "");
      setIlceId("");
    }
  };

  const sil = async (id: number) => {
    setMesaj("");
    setHata("");
    if (!window.confirm("Bu satıcıyı silmek istediğine emin misin?")) return;
    try {
      const r = await fetch(`${API_URL}/${id}`, { method: "DELETE", headers: apiHeaders() });
      if (!r.ok) throw new Error(`Silme hatası (HTTP ${r.status})`);
      setMesaj("Satıcı silindi");
      fetchSaticilar();
    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : "Silme sırasında hata oluştu";
      setHata(errorMessage);
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto bg-white rounded shadow">
      <h2 className="text-2xl font-bold mb-4">Satıcı Yönetimi</h2>

      {mesaj && <p className="mb-4 text-green-600">{mesaj}</p>}
      {hata && <p className="mb-4 text-red-600">{hata}</p>}

      {/* Form */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <input
          type="text"
          placeholder="Adı"
          value={adi}
          onChange={(e) => setAdi(e.target.value)}
          className="border rounded px-3 py-2 w-full"
        />
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="border rounded px-3 py-2 w-full"
        />
        <input
          type="password"
          placeholder="Şifre"
          value={sifre}
          onChange={(e) => setSifre(e.target.value)}
          className="border rounded px-3 py-2 w-full"
        />
        <input
          type="date"
          placeholder="Kayıt Tarihi"
          value={kayitTarihi}
          onChange={(e) => setKayitTarihi(e.target.value)}
          className="border rounded px-3 py-2 w-full"
        />

        {/* Şehir field */}
        <div className="col-span-1">
          <label className="block text-sm text-gray-700 mb-1">Şehir</label>

          {!useFreeCity ? (
            <select
              value={sehirId}
              onChange={(e) => setSehirId(e.target.value === "" ? "" : Number(e.target.value))}
              className="w-full border rounded p-2"
            >
              <option value="">Seçiniz</option>
              {sehirler.map((s) => (
                <option key={s.SehirId} value={s.SehirId}>
                  {s.SehirAdi}
                </option>
              ))}
            </select>
          ) : (
            <input
              type="text"
              value={sehirText}
              onChange={(e) => setSehirText(e.target.value)}
              placeholder="Şehir adı yazın"
              className="w-full border rounded p-2"
            />
          )}

          <label className="mt-2 inline-flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={useFreeCity}
              onChange={(e) => setUseFreeCity(e.target.checked)}
            />
            Listede yok, elle yazacağım
          </label>
        </div>

        {/* İlçe field */}
        <div className="col-span-1">
          <label className="block text-sm text-gray-700 mb-1">İlçe</label>

          {!useFreeDistrict ? (
            <select
              value={ilceId}
              onChange={(e) => setIlceId(e.target.value === "" ? "" : Number(e.target.value))}
              className="w-full border rounded p-2"
              disabled={useFreeCity || !sehirId}
              title={useFreeCity ? "Şehri elle yazıyorsunuz" : ""}
            >
              <option value="">Seçiniz</option>
              {ilceler.map((il) => (
                <option key={il.IlceId} value={il.IlceId}>
                  {il.IlceAdi}
                </option>
              ))}
            </select>
          ) : (
            <input
              type="text"
              value={ilceText}
              onChange={(e) => setIlceText(e.target.value)}
              placeholder="İlçe adı yazın"
              className="w-full border rounded p-2"
            />
          )}

          <label className="mt-2 inline-flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={useFreeDistrict}
              onChange={(e) => setUseFreeDistrict(e.target.checked)}
              disabled={useFreeCity}
              title={useFreeCity ? "Şehir serbest modda" : ""}
            />
            Listede yok, elle yazacağım
          </label>
        </div>

        {/* Rol */}
        <div className="col-span-1">
          <label className="block text-sm text-gray-700 mb-1">Rol</label>
          <select
            value={rol}
            onChange={(e) => setRol(e.target.value)}
            className="w-full border rounded p-2"
          >
            <option value="satici">satici</option>
            <option value="admin">admin</option>
          </select>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={ekleVeyaGuncelle}
          className={`px-4 py-2 rounded text-white ${
            duzenlenenId ? "bg-yellow-500 hover:bg-yellow-600" : "bg-green-500 hover:bg-green-600"
          }`}
        >
          {duzenlenenId ? "Güncelle" : "Ekle"}
        </button>
        <button
          onClick={temizleForm}
          className="px-4 py-2 rounded border border-gray-300 hover:bg-gray-50"
        >
          Temizle
        </button>
      </div>

      <hr className="my-6" />

      {/* Liste */}
      <h3 className="text-xl font-semibold mb-2">Kayıtlı Satıcılar</h3>
      <div className="overflow-x-auto">
        <table className="min-w-full border border-gray-300 rounded-lg overflow-hidden">
          <thead className="bg-gray-200">
            <tr>
              <th className="py-2 px-4 border">ID</th>
              <th className="py-2 px-4 border">Adı</th>
              <th className="py-2 px-4 border">Email</th>
              <th className="py-2 px-4 border">Kayıt Tarihi</th>
              <th className="py-2 px-4 border">Şehir</th>
              <th className="py-2 px-4 border">İlçe</th>
              <th className="py-2 px-4 border">Rol</th>
              <th className="py-2 px-4 border">Markalar</th>
              <th className="py-2 px-4 border">İşlemler</th>
            </tr>
          </thead>
          <tbody>
            {saticilar.map((s) => (
              <tr key={s.SaticiId} className="hover:bg-gray-50">
                <td className="py-2 px-4 border">{s.SaticiId}</td>
                <td className="py-2 px-4 border">{s.adi}</td>
                <td className="py-2 px-4 border">{s.Email}</td>
                <td className="py-2 px-4 border">
                  {s.KayitTarihi ? s.KayitTarihi.slice(0, 10) : "-"}
                </td>
                <td className="py-2 px-4 border">{s.SehirAdi ?? "-"}</td>
                <td className="py-2 px-4 border">{s.IlceAdi ?? "-"}</td>
                <td className="py-2 px-4 border">{s.Rol}</td>
                <td className="py-2 px-4 border">
                  {s.MarkaAdi && s.MarkaAdi.trim() !== "" ? s.MarkaAdi : "-"}
                </td>
                <td className="py-2 px-4 border">
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => duzenle(s)}
                      className="bg-blue-500 hover:bg-blue-600 text-white px-3 py-1 rounded"
                    >
                      Düzenle
                    </button>
                    <button
                      onClick={() => sil(s.SaticiId)}
                      className="bg-red-500 hover:bg-red-600 text-white px-3 py-1 rounded"
                    >
                      Sil
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {saticilar.length === 0 && (
              <tr>
                <td className="py-3 px-4 border text-center" colSpan={9}>
                  Kayıt bulunamadı.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
