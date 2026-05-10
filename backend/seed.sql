-- Sample seed data for local portfolio/demo usage.
-- These records are non-production demo values.

INSERT INTO "Satici" ("Adi", "Email", "Sifre", "Rol", "KayitTarihi")
VALUES ('Portfolio Admin', 'portfolio.admin@example.com', 'portfolio123', 'admin', NOW())
ON CONFLICT ("Email") DO NOTHING;

INSERT INTO "Sehir" ("SehirAdi")
SELECT 'Istanbul'
WHERE NOT EXISTS (SELECT 1 FROM "Sehir" WHERE "SehirAdi" = 'Istanbul');

INSERT INTO "Sehir" ("SehirAdi")
SELECT 'Ankara'
WHERE NOT EXISTS (SELECT 1 FROM "Sehir" WHERE "SehirAdi" = 'Ankara');

INSERT INTO "Marka" ("MarkaAdi", "EkFiyat")
SELECT 'Winsa', 0
WHERE NOT EXISTS (SELECT 1 FROM "Marka" WHERE "MarkaAdi" = 'Winsa');

INSERT INTO "Marka" ("MarkaAdi", "EkFiyat")
SELECT 'Egepen', 0
WHERE NOT EXISTS (SELECT 1 FROM "Marka" WHERE "MarkaAdi" = 'Egepen');

WITH admin_user AS (
  SELECT "SaticiId" AS id FROM "Satici" WHERE "Email" = 'portfolio.admin@example.com' LIMIT 1
),
brand AS (
  SELECT "MarkaId" AS id FROM "Marka" WHERE "MarkaAdi" = 'Winsa' LIMIT 1
)
INSERT INTO "SaticiMarka" ("SaticiId", "MarkaId", "MaxTeslimGunu", "AktifMi", "EkFiyat")
SELECT admin_user.id, brand.id, 7, TRUE, 0
FROM admin_user, brand
WHERE NOT EXISTS (
  SELECT 1 FROM "SaticiMarka" sm
  WHERE sm."SaticiId" = admin_user.id AND sm."MarkaId" = brand.id
);

WITH admin_user AS (
  SELECT "SaticiId" AS id FROM "Satici" WHERE "Email" = 'portfolio.admin@example.com' LIMIT 1
),
brand AS (
  SELECT "MarkaId" AS id FROM "Marka" WHERE "MarkaAdi" = 'Egepen' LIMIT 1
)
INSERT INTO "SaticiMarka" ("SaticiId", "MarkaId", "MaxTeslimGunu", "AktifMi", "EkFiyat")
SELECT admin_user.id, brand.id, 10, TRUE, 0
FROM admin_user, brand
WHERE NOT EXISTS (
  SELECT 1 FROM "SaticiMarka" sm
  WHERE sm."SaticiId" = admin_user.id AND sm."MarkaId" = brand.id
);

WITH seller_brand AS (
  SELECT sm."SaticiMarkaId" AS id, m."MarkaAdi" AS marka
  FROM "SaticiMarka" sm
  JOIN "Marka" m ON m."MarkaId" = sm."MarkaId"
  JOIN "Satici" s ON s."SaticiId" = sm."SaticiId"
  WHERE s."Email" = 'portfolio.admin@example.com'
)
INSERT INTO "Model" ("ModelAdi", "GorselUrl", "ModelTuru", "SaticiMarkaId")
SELECT 'Klasik Kapi', 'https://placehold.co/900x600?text=Kapi', 'Kapi', (SELECT id FROM seller_brand WHERE marka = 'Winsa' LIMIT 1)
WHERE NOT EXISTS (SELECT 1 FROM "Model" WHERE "ModelAdi" = 'Klasik Kapi');

WITH seller_brand AS (
  SELECT sm."SaticiMarkaId" AS id, m."MarkaAdi" AS marka
  FROM "SaticiMarka" sm
  JOIN "Marka" m ON m."MarkaId" = sm."MarkaId"
  JOIN "Satici" s ON s."SaticiId" = sm."SaticiId"
  WHERE s."Email" = 'portfolio.admin@example.com'
)
INSERT INTO "Model" ("ModelAdi", "GorselUrl", "ModelTuru", "SaticiMarkaId")
SELECT 'Modern Pencere', 'https://placehold.co/900x600?text=Pencere', 'Pencere', (SELECT id FROM seller_brand WHERE marka = 'Egepen' LIMIT 1)
WHERE NOT EXISTS (SELECT 1 FROM "Model" WHERE "ModelAdi" = 'Modern Pencere');

INSERT INTO "CamTipi" ("TipAdi", "EkFiyat")
SELECT 'Isicam', 250
WHERE NOT EXISTS (SELECT 1 FROM "CamTipi" WHERE "TipAdi" = 'Isicam');

INSERT INTO "AcilimTipi" ("TipAdi", "EkFiyat")
SELECT 'Cift Acilim', 150
WHERE NOT EXISTS (SELECT 1 FROM "AcilimTipi" WHERE "TipAdi" = 'Cift Acilim');

INSERT INTO "Renk" ("RenkAdi", "EkFiyat")
SELECT 'Beyaz', 0
WHERE NOT EXISTS (SELECT 1 FROM "Renk" WHERE "RenkAdi" = 'Beyaz');

INSERT INTO "ProfilGenisligi" ("Genislik", "EkFiyat")
SELECT 70, 0
WHERE NOT EXISTS (SELECT 1 FROM "ProfilGenisligi" WHERE "Genislik" = 70);
