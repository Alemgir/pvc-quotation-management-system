-- PostgreSQL Schema for PVC Teklif Backend
-- Run this in pgAdmin or PostgreSQL command line

-- 1. Sehir (City)
CREATE TABLE IF NOT EXISTS "Sehir" (
    "SehirId" SERIAL PRIMARY KEY,
    "SehirAdi" VARCHAR(100) NOT NULL
);

-- 2. Ilce (District)
CREATE TABLE IF NOT EXISTS "Ilce" (
    "IlceId" SERIAL PRIMARY KEY,
    "IlceAdi" VARCHAR(100) NOT NULL,
    "SehirId" INTEGER REFERENCES "Sehir"("SehirId")
);

-- 3. Satici (Seller)
CREATE TABLE IF NOT EXISTS "Satici" (
    "SaticiId" SERIAL PRIMARY KEY,
    "Adi" VARCHAR(100) NOT NULL,
    "Email" VARCHAR(150) UNIQUE NOT NULL,
    "Sifre" VARCHAR(255) NOT NULL,
    "KayitTarihi" TIMESTAMP DEFAULT NOW(),
    "SehirId" INTEGER REFERENCES "Sehir"("SehirId"),
    "IlceId" INTEGER REFERENCES "Ilce"("IlceId"),
    "Rol" VARCHAR(50) DEFAULT 'satici',
    "Telefon" VARCHAR(20),
    "Adres" TEXT,
    "VarsayilanMaxTeslimGunu" INTEGER
);

-- 4. Marka (Brand)
CREATE TABLE IF NOT EXISTS "Marka" (
    "MarkaId" SERIAL PRIMARY KEY,
    "MarkaAdi" VARCHAR(100) NOT NULL,
    "EkFiyat" DECIMAL(18,2) DEFAULT 0
);

-- 5. SaticiMarka (Seller-Brand Pivot)
CREATE TABLE IF NOT EXISTS "SaticiMarka" (
    "SaticiMarkaId" SERIAL PRIMARY KEY,
    "SaticiId" INTEGER REFERENCES "Satici"("SaticiId") ON DELETE CASCADE,
    "MarkaId" INTEGER REFERENCES "Marka"("MarkaId") ON DELETE CASCADE,
    "MaxTeslimGunu" INTEGER,
    "AktifMi" BOOLEAN DEFAULT TRUE,
    "EkFiyat" DECIMAL(18,2) DEFAULT 0
);

-- 6. Model
CREATE TABLE IF NOT EXISTS "Model" (
    "ModelId" SERIAL PRIMARY KEY,
    "ModelAdi" VARCHAR(100) NOT NULL,
    "GorselUrl" VARCHAR(255),
    "ModelTuru" VARCHAR(50),
    "SaticiMarkaId" INTEGER REFERENCES "SaticiMarka"("SaticiMarkaId")
);

-- 7. CamTipi (Glass Type)
CREATE TABLE IF NOT EXISTS "CamTipi" (
    "CamTipiId" SERIAL PRIMARY KEY,
    "TipAdi" VARCHAR(100) NOT NULL,
    "EkFiyat" DECIMAL(18,2) DEFAULT 0,
    "SaticiId" INTEGER REFERENCES "Satici"("SaticiId")
);

-- 8. AcilimTipi (Opening Type)
CREATE TABLE IF NOT EXISTS "AcilimTipi" (
    "AcilimTipiId" SERIAL PRIMARY KEY,
    "TipAdi" VARCHAR(100) NOT NULL,
    "EkFiyat" DECIMAL(18,2) DEFAULT 0,
    "SaticiId" INTEGER REFERENCES "Satici"("SaticiId")
);

-- 9. Renk (Color)
CREATE TABLE IF NOT EXISTS "Renk" (
    "RenkId" SERIAL PRIMARY KEY,
    "RenkAdi" VARCHAR(100) NOT NULL,
    "EkFiyat" DECIMAL(18,2) DEFAULT 0,
    "SaticiId" INTEGER REFERENCES "Satici"("SaticiId")
);

-- 10. Pervaz (Trim)
CREATE TABLE IF NOT EXISTS "Pervaz" (
    "PervazId" SERIAL PRIMARY KEY,
    "PervazAdi" VARCHAR(100) NOT NULL,
    "EkFiyat" DECIMAL(18,2) DEFAULT 0,
    "SaticiId" INTEGER REFERENCES "Satici"("SaticiId")
);

-- 11. Denizlik (Sill)
CREATE TABLE IF NOT EXISTS "Denizlik" (
    "DenizlikId" SERIAL PRIMARY KEY,
    "DenizlikAdi" VARCHAR(100) NOT NULL,
    "EkFiyat" DECIMAL(18,2) DEFAULT 0,
    "SaticiId" INTEGER REFERENCES "Satici"("SaticiId")
);

-- 12. ProfilGenisligi (Profile Width)
CREATE TABLE IF NOT EXISTS "ProfilGenisligi" (
    "ProfilId" SERIAL PRIMARY KEY,
    "Genislik" INTEGER NOT NULL,
    "EkFiyat" DECIMAL(18,2) DEFAULT 0,
    "SaticiId" INTEGER REFERENCES "Satici"("SaticiId")
);

-- 13. Musteri (Customer)
CREATE TABLE IF NOT EXISTS "Musteri" (
    "MusteriId" SERIAL PRIMARY KEY,
    "Ad" VARCHAR(100),
    "Soyad" VARCHAR(100),
    "Email" VARCHAR(150),
    "Telefon" VARCHAR(20),
    "Adres" TEXT,
    "SehirId" INTEGER REFERENCES "Sehir"("SehirId"),
    "IlceId" INTEGER REFERENCES "Ilce"("IlceId")
);

-- 14. Sepet (Cart)
CREATE TABLE IF NOT EXISTS "Sepet" (
    "SepetId" SERIAL PRIMARY KEY,
    "MusteriId" INTEGER REFERENCES "Musteri"("MusteriId"),
    "TeklifId" INTEGER,
    "KarYuzdesi" DECIMAL(18,2) DEFAULT 0,
    "SonTutar" DECIMAL(18,2) DEFAULT 0,
    "Durum" VARCHAR(50) DEFAULT 'Aktif',
    "OlusturmaTarihi" TIMESTAMP DEFAULT NOW()
);

-- 15. Siparisler (Orders)
CREATE TABLE IF NOT EXISTS "Siparisler" (
    "SiparisId" SERIAL PRIMARY KEY,
    "SepetId" INTEGER REFERENCES "Sepet"("SepetId") ON DELETE CASCADE,
    "ModelId" INTEGER REFERENCES "Model"("ModelId"),
    "MarkaId" INTEGER REFERENCES "Marka"("MarkaId"),
    "CamTipiId" INTEGER REFERENCES "CamTipi"("CamTipiId"),
    "AcilimTipiId" INTEGER REFERENCES "AcilimTipi"("AcilimTipiId"),
    "RenkId" INTEGER REFERENCES "Renk"("RenkId"),
    "ProfilId" INTEGER REFERENCES "ProfilGenisligi"("ProfilId"),
    "PervazId" INTEGER REFERENCES "Pervaz"("PervazId"),
    "DenizlikId" INTEGER REFERENCES "Denizlik"("DenizlikId"),
    "Genislik" INTEGER,
    "Yukseklik" INTEGER,
    "Adet" INTEGER DEFAULT 1,
    "BirimFiyat" DECIMAL(18,2) DEFAULT 0,
    "ToplamFiyat" DECIMAL(18,2) DEFAULT 0,
    "SiparisNotu" TEXT
);

-- 16. Odeme (Payment)
CREATE TABLE IF NOT EXISTS "Odeme" (
    "OdemeId" SERIAL PRIMARY KEY,
    "TeklifId" INTEGER,
    "OdemeTarihi" TIMESTAMP,
    "OdemeTutari" DECIMAL(18,2),
    "OdemeYontemi" VARCHAR(50),
    "OdemeDurumu" VARCHAR(50)
);

-- 17. Basvuru (Application)
CREATE TABLE IF NOT EXISTS "Basvurular" (
    "BasvuruId" SERIAL PRIMARY KEY,
    "Ad" VARCHAR(100),
    "Soyad" VARCHAR(100),
    "Email" VARCHAR(150),
    "Telefon" VARCHAR(20),
    "FirmaAdi" VARCHAR(150),
    "SehirId" INTEGER REFERENCES "Sehir"("SehirId"),
    "IlceId" INTEGER REFERENCES "Ilce"("IlceId"),
    "Durum" VARCHAR(50) DEFAULT 'Beklemede',
    "OlusturmaTarihi" TIMESTAMP DEFAULT NOW(),
    "Not" TEXT
);

-- 18. BayiBasvuru (Dealer/Distributor Application)
CREATE TABLE IF NOT EXISTS "BayiBasvuru" (
    "BasvuruId" SERIAL PRIMARY KEY,
    "FirmaAdi" VARCHAR(150) NOT NULL,
    "YetkiliAdSoyad" VARCHAR(100) NOT NULL,
    "Email" VARCHAR(150) NOT NULL,
    "Telefon" VARCHAR(20) NOT NULL,
    "Sehir" VARCHAR(100) NOT NULL,
    "Ilce" VARCHAR(100),
    "KapasiteM2Gun" INTEGER,
    "TeslimGunMin" INTEGER,
    "TeslimGunMax" INTEGER,
    "Urunler" TEXT,
    "Notlar" TEXT,
    "Durum" VARCHAR(50) DEFAULT 'Pending',
    "KayitTarihi" TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- ADMIN USER - Portfolio demo credentials
-- Email: portfolio.admin@example.com, Password: portfolio123
-- =====================================================
INSERT INTO "Satici" ("Adi", "Email", "Sifre", "Rol", "KayitTarihi")
VALUES ('Portfolio Admin', 'portfolio.admin@example.com', 'portfolio123', 'admin', NOW())
ON CONFLICT ("Email") DO NOTHING;

-- Sample data: Cities
INSERT INTO "Sehir" ("SehirAdi") VALUES 
('İstanbul'), ('Ankara'), ('İzmir'), ('Bursa'), ('Antalya')
ON CONFLICT DO NOTHING;

SELECT 'Schema created successfully! Portfolio demo user: portfolio.admin@example.com / portfolio123' AS result;
