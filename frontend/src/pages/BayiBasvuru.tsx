import { useState } from "react";
import { BASE } from "../lib/api";

export default function BayiBasvuru() {
  const [form, setForm] = useState({
    FirmaAdi: "",
    YetkiliAdSoyad: "",
    Email: "",
    Telefon: "",
    Sehir: "",
    Ilce: "",
    Urunler: "Kapı;Pencere",
    Notlar: "",
  });
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const onChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setForm((p) => ({ ...p, [name]: value }));
  };

  const resetForm = () =>
    setForm({
      FirmaAdi: "",
      YetkiliAdSoyad: "",
      Email: "",
      Telefon: "",
      Sehir: "",
      Ilce: "",
      Urunler: "Kapı;Pencere",
      Notlar: "",
    });

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetch(`${BASE}/bayi/basvuru`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // 🔸 Kapasite / min-max gönderilmiyor (kaldırıldı)
        body: JSON.stringify({ ...form }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d?.message || "Başvuru gönderilemedi");
      setMsg(d?.message || "Başvurunuz alındı. Teşekkürler!");
      resetForm();
    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : "Hata oluştu";
      setErr(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[70vh] bg-gradient-to-b from-white to-gray-50">
      {/* Üst başlık */}
      <div className="px-6 md:px-10 pt-8">
        <h1 className="text-2xl md:text-3xl font-bold text-gray-900">Bayi Başvurusu</h1>
        <p className="text-gray-600 mt-1">
          Aşağıdaki formu doldurun; ekibimiz en kısa sürede sizinle iletişime geçsin.
        </p>
      </div>

      {/* İçerik kartı */}
      <div className="px-6 md:px-10 py-6">
        {msg && (
          <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-800">
            {msg}
          </div>
        )}
        {err && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-rose-700">
            {err}
          </div>
        )}

        <form
          onSubmit={onSubmit}
          className="mx-auto max-w-3xl rounded-2xl border bg-white p-5 md:p-7 shadow-sm"
        >
          {/* Bölüm başlığı */}
          <div className="mb-5">
            <h2 className="text-lg font-semibold text-gray-900">Firma & İletişim Bilgileri</h2>
            <p className="text-sm text-gray-500">
              * işaretli alanlar zorunludur.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Firma Adı */}
            <div className="md:col-span-2">
              <label className="mb-1.5 block text-sm font-medium text-gray-700">
                Firma Adı <span className="text-rose-600">*</span>
              </label>
              <input
                name="FirmaAdi"
                value={form.FirmaAdi}
                onChange={onChange}
                required
                placeholder="Örn: ABC Pencere Sistemleri"
                className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200"
              />
            </div>

            {/* Yetkili Ad Soyad */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">
                Yetkili Ad Soyad <span className="text-rose-600">*</span>
              </label>
              <input
                name="YetkiliAdSoyad"
                value={form.YetkiliAdSoyad}
                onChange={onChange}
                required
                placeholder="Örn: Ahmet Yılmaz"
                className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200"
              />
            </div>

            {/* Email */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">
                E-posta <span className="text-rose-600">*</span>
              </label>
              <input
                type="email"
                name="Email"
                value={form.Email}
                onChange={onChange}
                required
                placeholder="ornek@firma.com"
                className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200"
              />
            </div>

            {/* Telefon */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">
                Telefon <span className="text-rose-600">*</span>
              </label>
              <input
                type="tel"
                name="Telefon"
                value={form.Telefon}
                onChange={onChange}
                required
                placeholder="+90 5xx xxx xx xx"
                className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200"
              />
            </div>

            {/* Şehir */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">
                Şehir <span className="text-rose-600">*</span>
              </label>
              <input
                name="Sehir"
                value={form.Sehir}
                onChange={onChange}
                required
                placeholder="Örn: İstanbul"
                className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200"
              />
            </div>

            {/* İlçe */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">İlçe</label>
              <input
                name="Ilce"
                value={form.Ilce}
                onChange={onChange}
                placeholder="Örn: Ümraniye"
                className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200"
              />
            </div>

            {/* Ürün Grupları */}
            <div className="md:col-span-2">
              <label className="mb-1.5 block text-sm font-medium text-gray-700">
                Ürün Grupları
              </label>
              <input
                name="Urunler"
                value={form.Urunler}
                onChange={onChange}
                placeholder="Kapı;Pencere;Sineklik…"
                className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200"
              />
              <p className="mt-1 text-xs text-gray-500">Noktalı virgül ile ayırabilirsiniz.</p>
            </div>

            {/* Notlar */}
            <div className="md:col-span-2">
              <label className="mb-1.5 block text-sm font-medium text-gray-700">Notlar</label>
              <textarea
                name="Notlar"
                value={form.Notlar}
                onChange={onChange}
                placeholder="Ek bilgi, üretim detayları, çalışma saatleri vb."
                className="w-full min-h-[110px] rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200"
              />
            </div>
          </div>

          {/* Aksiyonlar */}
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={resetForm}
              className="rounded-lg border px-5 py-2 text-sm hover:bg-gray-50"
            >
              Temizle
            </button>
            <button
              type="submit"
              disabled={loading}
              className={`rounded-lg px-5 py-2 text-sm font-semibold text-white ${loading ? "bg-gray-500 cursor-not-allowed" : "bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 shadow-md"
                }`}
            >
              {loading ? "Gönderiliyor…" : "Başvuruyu Gönder"}
            </button>
          </div>

          {/* Gizlilik notu */}
          <p className="mt-3 text-xs text-gray-500">
            Gönderdiğiniz bilgiler yalnızca başvurunuzu değerlendirmek için kullanılacaktır.
          </p>
        </form>
      </div>
    </div>
  );
}
