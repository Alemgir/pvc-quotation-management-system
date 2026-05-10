// src/pages/SellerProfile.tsx
import React, { useEffect, useMemo, useState } from "react";
import { useAuth } from "../auth/useAuth";
import { BASE } from "../lib/api";

/* ------- Tipler ------- */
type Sehir = { SehirId: number; SehirAdi: string };
type Ilce = { IlceId: number; IlceAdi: string; SehirId: number };

// Düzeltme: Opsiyonel değer tipini genişletiyoruz
type LocationOption = { value: string | number; label: string };

type ProfileDTO = {
  SaticiId: number;
  adi: string;
  Email: string;
  Telefon?: string | null;
  Adres?: string | null;
  MaxTeslimGun?: number | null;
  SehirId?: number | null;
  SehirAdi?: string | null;
  IlceId?: number | null;
  IlceAdi?: string | null;
  Rol?: string;
};

/* Dropdownlarda “yeni ekle” sentinel değerleri */
const NEW_CITY = "__new_city__";
const NEW_DISTRICT = "__new_district__";

/* Küçük yardımcılar */
const isPosNum = (v: unknown) => Number.isFinite(Number(v)) && Number(v) > 0;

// YARDIMCI BİLEŞEN: InputField
function InputField({ label, value, onChange, placeholder, type = "text", helpText = "", required = false, disabled = false, className = "" }: { 
    label: string, 
    value: string | number, 
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => void, 
    placeholder?: string, 
    type?: string, 
    helpText?: string, 
    required?: boolean, 
    disabled?: boolean, 
    className?: string 
}) {
    return (
        <div className={className}>
            <label className="block text-sm font-medium text-gray-700 mb-1">
                {label} {required && <span className="text-red-500">*</span>}
            </label>
            <input
                type={type}
                value={value}
                onChange={onChange}
                className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100"
                placeholder={placeholder}
                required={required}
                disabled={disabled}
            />
            {helpText && <p className="mt-1 text-xs text-gray-500">{helpText}</p>}
        </div>
    );
}

// YARDIMCI BİLEŞEN: SelectField
function SelectField({ label, value, onChange, options, placeholder, required = false, disabled = false }: { label: string, value: string | number, onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void, options: LocationOption[], placeholder?: string, required?: boolean, disabled?: boolean }) {
    return (
        <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
                {label} {required && <span className="text-red-500">*</span>}
            </label>
            <select
                value={value}
                onChange={onChange}
                className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100"
                required={required}
                disabled={disabled}
            >
                <option value="">{placeholder || 'Seçiniz'}</option>
                {options.map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
            </select>
        </div>
    );
}


export default function SellerProfile() {
  const { token } = useAuth();

  // Profil verileri
  const [profile, setProfile] = useState<ProfileDTO | null>(null);

  // Form alanları
  const [adi, setAdi] = useState("");
  const [email, setEmail] = useState("");
  const [telefon, setTelefon] = useState("");
  const [adres, setAdres] = useState("");
  const [maxTeslimGun, setMaxTeslimGun] = useState<string>("");

  // Lokasyon
  const [sehirler, setSehirler] = useState<Sehir[]>([]);
  const [ilceler, setIlceler] = useState<Ilce[]>([]);
  const [sehirId, setSehirId] = useState<string | number>("");
  const [ilceId, setIlceId] = useState<string | number>("");
  const [yeniSehirAdi, setYeniSehirAdi] = useState("");
  const [yeniIlceAdi, setYeniIlceAdi] = useState("");

  // UI
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);
  const [msg, setMsg] = useState<string>("");
  const [err, setErr] = useState<string>("");

  // Şifre değiştir
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newPassword2, setNewPassword2] = useState("");

  const headers = useMemo(
    () => ({
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    }),
    [token]
  );

  /* -------- Bootstrap: profil + şehir listesi -------- */
  useEffect(() => {
    let abort = false;

    async function run() {
      try {
        setLoading(true);
        setErr("");
        setMsg("");

        // Şehir listesi
        const cRes = await fetch(`${BASE}/lokasyon/sehirler`, { headers });
        const cData: Sehir[] = cRes.ok ? await cRes.json() : [];
        if (!abort) setSehirler(Array.isArray(cData) ? cData : []);

        // Profil
        const res = await fetch(`${BASE}/satici/me`, { headers });
        if (!res.ok) {
          const t = await res.text().catch(() => "");
          throw new Error(t || `Profil getirilemedi (HTTP ${res.status})`);
        }
        const p: ProfileDTO = await res.json();
        if (abort) return;

        setProfile(p);
        setAdi(p.adi || "");
        setEmail(p.Email || "");
        setTelefon(p.Telefon || "");
        setAdres(p.Adres || "");
        setMaxTeslimGun(
          typeof p.MaxTeslimGun === "number" ? String(p.MaxTeslimGun) : ""
        );

        const sid = isPosNum(p.SehirId) ? Number(p.SehirId) : "";
        setSehirId(sid);

        // İlçe listesi (şehir varsa)
        if (sid) {
          const iRes = await fetch(`${BASE}/lokasyon/ilceler?sehirId=${sid}`, {
            headers,
          });
          const iData: Ilce[] = iRes.ok ? await iRes.json() : [];
          if (!abort) setIlceler(Array.isArray(iData) ? iData : []);
        } else {
          setIlceler([]);
        }

        const iid = isPosNum(p.IlceId) ? Number(p.IlceId) : "";
        setIlceId(iid);
      } catch (e: unknown) {
        if (!abort) {
          setErr((e as Error)?.message || "Profil alınamadı");
        }
      } finally {
        if (!abort) setLoading(false);
      }
    }

    if (token) run();
    else setLoading(false);

    return () => {
      abort = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  /* -------- Şehir değişince ilçe listesini çek -------- */
  useEffect(() => {
    let abort = false;
    async function run() {
      setIlceId("");
      setYeniIlceAdi("");

      if (!sehirId || sehirId === NEW_CITY) {
        setIlceler([]);
        return;
      }

      try {
        const res = await fetch(`${BASE}/lokasyon/ilceler?sehirId=${sehirId}`, {
          headers,
        });
        const data: Ilce[] = res.ok ? await res.json() : [];
        if (!abort) setIlceler(Array.isArray(data) ? data : []);
      } catch {
        if (!abort) setIlceler([]);
      }
    }
    run();
    return () => {
      abort = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sehirId]);

  /* -------- Kaydet -------- */
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setMsg("");

    if (!adi.trim()) return setErr("Lütfen adınızı girin.");
    if (!email.trim()) return setErr("Lütfen e-posta girin.");

    // MaxTeslimGun sayısal (opsiyonel)
    const maxGun =
      maxTeslimGun.trim() === "" ? null : Number.parseInt(maxTeslimGun, 10);
    if (maxTeslimGun.trim() !== "" && (!Number.isFinite(maxGun!) || maxGun! < 0)) {
      return setErr("Maks. teslim süresi geçersiz.");
    }

    // Payload’ı hazırla
    const payload: unknown = {
      adi: adi.trim(),
      Email: email.trim(),
      Telefon: telefon.trim() || null,
      Adres: adres.trim() || null,
      MaxTeslimGun: maxGun,
    };

    interface ProfilePayload {
      SehirAdi?: string;
      IlceAdi?: string;
      IlceId?: number;
      SehirId?: number;
      [key: string]: unknown;
    }

    const payloadData = payload as ProfilePayload;

    // Şehir / İlçe kararı:
    if (sehirId === NEW_CITY) {
      if (!yeniSehirAdi.trim()) return setErr("Lütfen şehir adını yazın.");
      payloadData.SehirAdi = yeniSehirAdi.trim();

      if (ilceId === NEW_DISTRICT) {
        if (!yeniIlceAdi.trim()) return setErr("Lütfen ilçe adını yazın.");
        payloadData.IlceAdi = yeniIlceAdi.trim();
      } else if (isPosNum(ilceId)) {
        payloadData.IlceId = Number(ilceId);
      }
    } else if (isPosNum(sehirId)) {
      payloadData.SehirId = Number(sehirId);

      if (ilceId === NEW_DISTRICT) {
        if (!yeniIlceAdi.trim()) return setErr("Lütfen ilçe adını yazın.");
        payloadData.IlceAdi = yeniIlceAdi.trim();
      } else if (isPosNum(ilceId)) {
        payloadData.IlceId = Number(ilceId);
      }
    }

    try {
      setSaving(true);
      const res = await fetch(`${BASE}/satici/me`, {
        method: "PUT",
        headers,
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const t = await res.text().catch(() => "");
        throw new Error(t || `Profil güncellenemedi (HTTP ${res.status})`);
      }
      setMsg("Profiliniz başarıyla güncellendi.");
    } catch (e: unknown) {
      setErr((e as Error)?.message || "Profil güncellenirken hata oluştu.");
    } finally {
      setSaving(false);
    }
  };

  /* -------- Şifre değiştir -------- */
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setMsg("");

    if (!currentPassword || !newPassword) {
      return setErr("Lütfen mevcut ve yeni şifreyi girin.");
    }
    if (newPassword.length < 6) {
      return setErr("Yeni şifre en az 6 karakter olmalı.");
    }
    if (newPassword !== newPassword2) {
      return setErr("Yeni şifre tekrarı uyumsuz.");
    }

    try {
      setPwSaving(true);
      const res = await fetch(`${BASE}/satici/me/password`, {
        method: "PUT",
        headers,
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });
      if (!res.ok) {
        const t = await res.text().catch(() => "");
        throw new Error(t || `Şifre değiştirilemedi (HTTP ${res.status})`);
      }
      setMsg("Şifreniz güncellendi.");
      setCurrentPassword("");
      setNewPassword("");
      setNewPassword2("");
    } catch (e: unknown) {
      setErr((e as Error)?.message || "Şifre değiştirilirken hata oluştu.");
    } finally {
      setPwSaving(false);
    }
  };

  // Lokasyon Seçeneklerini Hazırlama
  const cityOptions: LocationOption[] = useMemo(() => 
    sehirler.map(s => ({ value: s.SehirId, label: s.SehirAdi }))
  , [sehirler]);
  
  const districtOptions: LocationOption[] = useMemo(() =>
    ilceler.map(il => ({ value: il.IlceId, label: il.IlceAdi }))
  , [ilceler]);


  /* -------- Ekran -------- */
  if (loading) {
    return (
        <div className="p-4 md:p-10 bg-gray-50 min-h-screen">
            <h1 className="text-3xl font-bold text-gray-900 mb-6">Profilim</h1>
            <div className="text-gray-600 flex items-center gap-2 p-6 bg-white rounded-xl shadow-lg">
                <svg className="animate-spin h-5 w-5 text-blue-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" className="opacity-25"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                <span>Profil verileri yükleniyor…</span>
            </div>
        </div>
    );
  }
  if (!profile) {
    return (
        <div className="p-4 md:p-10 bg-gray-50 min-h-screen">
            <h1 className="text-3xl font-bold text-gray-900 mb-6">Profilim</h1>
            <div className="p-4 rounded-xl border border-red-300 bg-red-100 text-red-800 font-medium">
                Profil bulunamadı. Lütfen tekrar giriş yapın.
            </div>
        </div>
    );
  }

  // Satıcıya ait rol ve ID bilgileri
  const roleDisplay = profile.Rol?.toUpperCase() || 'SATICI';
  const saticiIdDisplay = profile.SaticiId;

  // Ortak Mesaj Alanı Bileşeni
  const Messages = () => (
    <>
      {err && (
        <div className="mb-4 rounded-xl border border-red-300 bg-red-100 px-4 py-3 text-red-800 font-medium">
          <span className="font-bold">Hata:</span> {err}
        </div>
      )}
      {msg && (
        <div className="mb-4 rounded-xl border border-green-300 bg-green-100 px-4 py-3 text-green-800 font-medium">
          <span className="font-bold">Başarılı:</span> {msg}
        </div>
      )}
    </>
  );


  return (
    <div className="p-4 md:p-10 bg-gray-50 min-h-screen">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-3xl font-bold text-gray-900 mb-6 hidden md:block">Profilim</h1>
        
        {/* Mobil Başlık ve Mesajlar */}
        <div className="md:hidden">
             <h1 className="text-2xl font-bold text-gray-900 mb-4">Profilim</h1>
             <Messages />
        </div>

        {/* Bilgi Kartı */}
        <div className="bg-blue-800 text-white rounded-xl p-5 shadow-lg mb-6 flex justify-between items-center">
            <div>
                <div className="text-xs opacity-80">Aktif Rol / Hesap No:</div>
                <div className="text-xl font-bold">{roleDisplay} #{saticiIdDisplay}</div>
            </div>
            <div className="text-right">
                 <div className="text-xs opacity-80">Maks. Teslim Süresi:</div>
                <div className="text-lg font-semibold">{maxTeslimGun || 'Belirtilmedi'} {maxTeslimGun && 'gün'}</div>
            </div>
        </div>
        
        {/* Mesajları sadece masaüstünde göster (Mobil için yukarı alındı) */}
        <div className="hidden md:block">
            <Messages />
        </div>


        {/* Ana Form Alanları (Grid - Mobilde Tek Sütun) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          
          {/* PROFİL BİLGİLERİ KARTI */}
          <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-lg">
            <h2 className="text-xl font-bold text-gray-900 mb-4 border-b pb-3">Genel Bilgiler</h2>

            <form onSubmit={handleSave} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                
                {/* Temel Bilgiler */}
                <InputField label="Ad / Firma Adı" value={adi} onChange={(e) => setAdi(e.target.value)} placeholder="Firma / Ad Soyad" required className="sm:col-span-2" />
                <InputField label="E-posta" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ornek@mail.com" type="email" required />

                <InputField label="Telefon" value={telefon} onChange={(e) => setTelefon(e.target.value)} placeholder="+90 5xx xxx xx xx" helpText="Opsiyonel" />
                <InputField label="Maks. Teslim Süresi (gün)" value={maxTeslimGun} onChange={(e) => setMaxTeslimGun(e.target.value)} placeholder="örn. 7" type="number" helpText="Sadece pozitif sayı" />
                
                {/* Lokasyon Seçimi */}
                <div className="sm:col-span-1">
                    <SelectField 
                        label="Şehir"
                        value={sehirId}
                        onChange={(e) => {
                            const v = e.target.value;
                            setSehirId(v === NEW_CITY ? NEW_CITY : (isPosNum(v) ? Number(v) : ""));
                            setYeniSehirAdi("");
                        }}
                        options={cityOptions.concat([{ value: NEW_CITY, label: '+ Yeni şehir ekle' } as LocationOption])} 
                        placeholder="Şehir Seçiniz"
                    />
                    {sehirId === NEW_CITY && (
                        <InputField label="" value={yeniSehirAdi} onChange={(e) => setYeniSehirAdi(e.target.value)} placeholder="Şehir adı yazın (örn. Kırıkkale)" className="mt-2" required />
                    )}
                </div>
                
                <div className="sm:col-span-1">
                    <SelectField
                        label="İlçe"
                        value={ilceId}
                        onChange={(e) => {
                            const v = e.target.value;
                            setIlceId(v === NEW_DISTRICT ? NEW_DISTRICT : (isPosNum(v) ? Number(v) : ""));
                            setYeniIlceAdi("");
                        }}
                        options={districtOptions.concat([{ value: NEW_DISTRICT, label: '+ Yeni ilçe ekle' } as LocationOption])} 
                        placeholder="İlçe Seçiniz"
                        disabled={!sehirId || sehirId === NEW_CITY}
                    />
                    {ilceId === NEW_DISTRICT && (
                        <InputField label="" value={yeniIlceAdi} onChange={(e) => setYeniIlceAdi(e.target.value)} placeholder="İlçe adı yazın (örn. Merkez)" className="mt-2" required />
                    )}
                </div>
              </div>

              {/* Adres */}
              <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Adres</label>
                  <textarea
                    value={adres}
                    onChange={(e) => setAdres(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:ring-blue-500 focus:border-blue-500"
                    rows={3}
                    placeholder="Açık adres"
                  />
                  <p className="mt-1 text-xs text-gray-500">Adres müşterilere gösterilebilir.</p>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full sm:w-auto rounded-xl bg-blue-800 px-6 py-2.5 text-white font-bold hover:bg-blue-900 transition disabled:opacity-50"
                >
                  {saving ? "Kaydediliyor..." : "Profili Kaydet"}
                </button>
              </div>
            </form>
          </section>

          {/* ŞİFRE DEĞİŞTİRME KARTI */}
          <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-lg lg:sticky lg:top-10 lg:self-start">
            <h2 className="text-xl font-bold text-gray-900 mb-4 border-b pb-3">Şifre Değiştirme</h2>
            <form onSubmit={handleChangePassword} className="space-y-4 max-w-lg">
              
              <InputField label="Mevcut Şifre" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} placeholder="Mevcut şifreniz" type="password" required />
              <InputField label="Yeni Şifre" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Yeni şifre (min 6 karakter)" type="password" required helpText="En az 6 karakter olmalıdır." />
              <InputField label="Yeni Şifre (Tekrar)" value={newPassword2} onChange={(e) => setNewPassword2(e.target.value)} placeholder="Yeni şifre tekrar" type="password" required />

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={pwSaving}
                  className="w-full sm:w-auto rounded-xl bg-gray-900 px-6 py-2.5 text-white font-bold hover:bg-black transition disabled:opacity-50"
                >
                  {pwSaving ? "Güncelleniyor…" : "Şifreyi Güncelle"}
                </button>
              </div>
            </form>

            <p className="mt-4 text-xs text-gray-500">
              Not: Şifre değişikliğinde güvenlik nedeniyle mevcut tüm oturumlarınızdan çıkış yapılabilir.
            </p>
          </section>

        </div>
      </div>
    </div>
  );
}
