// src/pages/BasvuruYonetimi.tsx
import { useEffect, useMemo, useState } from "react";
import { BASE, getAuthToken } from "../lib/api";

type Basvuru = {
  BasvuruId?: number;
  Id?: number;

  // İsim varyasyonları
  YetkiliAdSoyad?: string;
  AdSoyad?: string; AdiSoyad?: string; "AdıSoyadı"?: string; FullName?: string;
  Ad?: string; Adi?: string; "Adı"?: string; Isim?: string; "İsim"?: string;
  Soyad?: string; Soyadi?: string; "Soyadı"?: string; LastName?: string;

  // Firma
  Firma?: string; FirmaAdi?: string; Sirket?: string; "Şirket"?: string;
  SirketAdi?: string; "ŞirketAdi"?: string; Company?: string; CompanyName?: string;

  // İletişim
  Email?: string; Eposta?: string; "E-Posta"?: string; Mail?: string;
  Telefon?: string; Tel?: string; Gsm?: string; TelefonNo?: string; Phone?: string;

  // Konum
  Sehir?: string; "Şehir"?: string; Il?: string; il?: string; City?: string;
  Ilce?: string; "İlçe"?: string; District?: string; Semt?: string;

  // Diğer
  Durum?: string;
  OlusturmaTarihi?: string; OlusturmaTarih?: string; CreatedAt?: string; CreatedDate?: string;
  KayitTarihi?: string; BasvuruTarihi?: string; Tarih?: string; Date?: string;
  Not?: string;

  [key: string]: unknown;
};

function badgeClasses(status?: string | null) {
  const s = (status || "").toLowerCase();
  if (s.includes("onay")) return "bg-emerald-100 text-emerald-700";
  if (s.includes("red")) return "bg-rose-100 text-rose-700";
  return "bg-amber-100 text-amber-700";
}
function isPending(status?: string | null) {
  const s = (status || "").toLowerCase();
  return !(s.includes("onay") || s.includes("red"));
}
function fmtDate(iso?: string | null) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso || "-";
  return d.toLocaleString("tr-TR");
}
function firstNonEmpty(obj: Record<string, unknown>, keys: string[]): string {
  for (const k of keys) {
    const v = obj?.[k];
    if (v != null && String(v).trim() !== "") return String(v);
  }
  return "";
}
function displayName(r: Basvuru) {
  // Önce tam alanlar (YetkiliAdSoyad dahil!)
  const direct = firstNonEmpty(r, [
    "YetkiliAdSoyad", "AdSoyad", "AdiSoyad", "AdıSoyadı",
    "FullName", "IsimSoyisim", "İsimSoyisim"
  ]);
  if (direct) return direct;
  // Sonra ad + soyad birleştir
  const ad = firstNonEmpty(r, ["Ad", "Adi", "Adı", "Isim", "İsim", "FirstName"]);
  const soyad = firstNonEmpty(r, ["Soyad", "Soyadi", "Soyadı", "LastName"]);
  const full = [ad, soyad].filter(Boolean).join(" ");
  return full || "-";
}
function displayFirma(r: Basvuru) {
  return firstNonEmpty(r, [
    "Firma","FirmaAdi","Sirket","Şirket","SirketAdi","ŞirketAdi","Company","CompanyName"
  ]) || "-";
}
function displayEmail(r: Basvuru) {
  return firstNonEmpty(r, ["Email","Eposta","E-Posta","Mail"]) || "-";
}
function displayTelefon(r: Basvuru) {
  return firstNonEmpty(r, ["Telefon","Tel","Gsm","TelefonNo","Phone"]) || "-";
}
function displaySehir(r: Basvuru) {
  return firstNonEmpty(r, ["Sehir","Şehir","Il","il","City"]) || "-";
}
function displayIlce(r: Basvuru) {
  return firstNonEmpty(r, ["Ilce","İlçe","District","Semt"]) || "";
}
function displaySehirIlce(r: Basvuru) {
  const s = displaySehir(r);
  const i = displayIlce(r);
  return s + (i ? ` / ${i}` : "");
}
function displayDate(r: Basvuru) {
  const raw = firstNonEmpty(r, [
    "OlusturmaTarihi","OlusturmaTarih","CreatedAt","CreatedDate",
    "KayitTarihi","BasvuruTarihi","Tarih","Date"
  ]);
  return fmtDate(raw);
}
function getId(r: Basvuru): number {
  const v = Number(r.BasvuruId ?? r.Id ?? 0);
  return Number.isFinite(v) ? v : 0;
}

async function reqJSON<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers || {});
  if (!headers.has("Accept")) headers.set("Accept", "application/json");
  if (init?.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const tok = getAuthToken?.();
  if (tok && !headers.has("Authorization")) headers.set("Authorization", `Bearer ${tok}`);
  const res = await fetch(`${BASE}${path}`, { ...init, headers });
  if (!res.ok) {
    const msg = await res.text().catch(() => "");
    throw new Error(msg || `HTTP ${res.status}`);
  }
  const ct = res.headers.get("content-type") || "";
  if (ct.includes("application/json")) return (await res.json()) as T;
  return {} as T;
}

export default function BasvuruYonetimi() {
  const [rows, setRows] = useState<Basvuru[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [q, setQ] = useState("");

  useEffect(() => {
    (async () => {
      setLoading(true);
      setErr(null);
      try {
        let data: Basvuru[] = [];
        try {
          // 1) Önce /basvuru dene (eski backend’lerde bu var)
          data = await reqJSON<Basvuru[]>("/basvuru");
        } catch {
          // 2) Olmazsa /basvurular
          data = await reqJSON<Basvuru[]>("/basvurular");
        }
        data.sort((a, b) => getId(b) - getId(a));
        setRows(data);
      } catch (e: unknown) {
        setErr((e as Error)?.message || "Başvurular alınamadı");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return rows;
    return rows.filter((r) => {
      const haystack = [
        String(getId(r)),
        displayName(r),
        displayFirma(r),
        displayEmail(r),
        displayTelefon(r),
        displaySehirIlce(r),
        r.Durum || "",
        r.Not || "",
        displayDate(r),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(s);
    });
  }, [rows, q]);

  async function updateStatus(id: number, newStatus: "Onaylandı" | "Reddedildi") {
    // optimistic UI
    setRows((prev) => prev.map((r) => (getId(r) === id ? { ...r, Durum: newStatus } : r)));

    const tryPaths = [
      `/basvuru/${id}/${newStatus === "Onaylandı" ? "approve" : "reject"}`,
      `/basvurular/${id}/${newStatus === "Onaylandı" ? "approve" : "reject"}`,
    ];
    const patchPaths = [`/basvuru/${id}`, `/basvurular/${id}`];

    let ok = false;
    try {
      for (const p of tryPaths) {
        try { 
          await reqJSON<unknown>(p, { method: "POST" }); 
          ok = true; 
          break; 
        } catch (error) {
          console.error("POST failed for path:", p, error);
        }
      }
      if (!ok) {
        for (const p of patchPaths) {
          try {
            await reqJSON<unknown>(p, { method: "PATCH", body: JSON.stringify({ Durum: newStatus }) });
            ok = true; break;
          } catch (error) {
            console.error("PATCH failed for path:", p, error);
          }
        }
      }
      if (!ok) throw new Error("Sunucu tarafında onay/red endpointi bulunamadı.");
    } catch (e: unknown) {
      // geri al
      setRows((prev) => prev.map((r) => (getId(r) === id ? { ...r, Durum: "Beklemede" } : r)));
      alert((e as Error)?.message || "İşlem başarısız oldu.");
    }
  }
  const handleApprove = (id: number) => {
    if (confirm("Bu başvuruyu ONAYLAMAK istediğine emin misin?"))
      updateStatus(id, "Onaylandı");
  };
  const handleReject = (id: number) => {
    if (confirm("Bu başvuruyu REDDETMEK istediğine emin misin?"))
      updateStatus(id, "Reddedildi");
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl md:text-2xl font-bold text-gray-900">Bayi Başvuruları</h1>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Ada, firmaya, şehre göre ara…"
          className="w-[220px] rounded-md border px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200"
        />
      </div>

      {err && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700 text-sm">
          {err}
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border bg-white shadow-sm">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-50 text-gray-700">
            <tr>
              <th className="px-3 py-2 text-left">#</th>
              <th className="px-3 py-2 text-left">Yetkili Ad Soyad</th>
              <th className="px-3 py-2 text-left">Firma</th>
              <th className="px-3 py-2 text-left">E-posta</th>
              <th className="px-3 py-2 text-left">Telefon</th>
              <th className="px-3 py-2 text-left">Şehir / İlçe</th>
              <th className="px-3 py-2 text-left">Tarih</th>
              <th className="px-3 py-2 text-left">Durum</th>
              <th className="px-3 py-2 text-right">İşlem</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={9} className="px-3 py-6 text-center text-gray-500">Yükleniyor…</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={9} className="px-3 py-6 text-center text-gray-500">Kayıt bulunamadı.</td></tr>
            ) : (
              filtered.map((r) => {
                const id = getId(r);
                const pending = isPending(r.Durum);
                return (
                  <tr key={id} className="border-t">
                    <td className="px-3 py-2">{id}</td>
                    <td className="px-3 py-2">{displayName(r)}</td>
                    <td className="px-3 py-2">{displayFirma(r)}</td>
                    <td className="px-3 py-2">{displayEmail(r)}</td>
                    <td className="px-3 py-2">{displayTelefon(r)}</td>
                    <td className="px-3 py-2">{displaySehirIlce(r)}</td>
                    <td className="px-3 py-2">{displayDate(r)}</td>
                    <td className="px-3 py-2">
                      <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${badgeClasses(r.Durum)}`}>
                        {r.Durum || "Beklemede"}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => handleApprove(id)}
                          disabled={!pending}
                          className={`rounded-lg px-3 py-1.5 text-sm font-medium text-white ${
                            pending ? "bg-emerald-600 hover:bg-emerald-700" : "bg-emerald-400 cursor-not-allowed"
                          }`}
                          title="Onayla"
                        >
                          Onayla
                        </button>
                        <button
                          onClick={() => handleReject(id)}
                          disabled={!pending}
                          className={`rounded-lg px-3 py-1.5 text-sm font-medium text-white ${
                            pending ? "bg-rose-600 hover:bg-rose-700" : "bg-rose-400 cursor-not-allowed"
                          }`}
                          title="Reddet"
                        >
                          Reddet
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="text-xs text-gray-500">
        * Onay verdiğinde Durum “Onaylandı” olur. Kullanıcıyı satıcı yapmak için{" "}
        <strong>Satıcılar</strong> sayfasından yeni satıcı kaydı oluşturabilirsin.
      </div>
    </div>
  );
}
