// routes/teklif.js — PostgreSQL version
const express = require('express');
const router = express.Router();
const { getPool } = require('../db');
const { hesaplaSiparisFiyatiByDetails } = require('../services/hesaplama');

/* ================= helpers ================= */

function foldTr(s) {
  if (!s) return '';
  return String(s)
    .replace(/[İİ]/g, 'I').replace(/ı/g, 'i')
    .replace(/ş/g, 's').replace(/Ş/g, 'S')
    .replace(/ç/g, 'c').replace(/Ç/g, 'C')
    .replace(/ö/g, 'o').replace(/Ö/g, 'O')
    .replace(/ğ/g, 'g').replace(/Ğ/g, 'G')
    .replace(/ü/g, 'u').replace(/Ü/g, 'U');
}
function baseName(s) {
  if (!s) return '';
  return foldTr(
    String(s)
      .replace(/\(.*?\)/g, ' ')
      .replace(/RAL\s*\d+/ig, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  ).toLowerCase();
}

async function tableHasColumn(pool, table, col) {
  const q = await pool.query(
    `SELECT 1 FROM information_schema.columns WHERE table_name = $1 AND column_name = $2`,
    [table, col]
  );
  return q.rows.length > 0;
}

async function getIdByNameSmart(pool, table, nameCol, idCol, value) {
  if (!value) return null;
  const val = String(value).trim();
  if (val.toLowerCase() === 'yok') return null;

  const r1 = await pool.query(
    `SELECT "${idCol}" FROM "${table}" WHERE LOWER("${nameCol}") = LOWER($1) ORDER BY "${idCol}" LIMIT 1`,
    [val]
  );
  if (r1.rows[0]) return r1.rows[0][idCol];

  const needle = baseName(val);
  if (!needle) return null;

  const r2 = await pool.query(
    `SELECT "${idCol}" FROM "${table}" WHERE LOWER("${nameCol}") LIKE '%' || LOWER($1) || '%' ORDER BY "${idCol}" LIMIT 1`,
    [needle]
  );
  return r2.rows[0]?.[idCol] ?? null;
}

/** İsim→ID (satıcı scoped, yoksa genel) */
async function getIdByNameSmartForSeller(pool, table, nameCol, idCol, value, saticiId) {
  if (!value) return null;
  const val = String(value).trim();
  if (val.toLowerCase() === 'yok') return null;

  const hasSid = await tableHasColumn(pool, table, 'SaticiId');
  const needle = baseName(val);

  if (hasSid && Number.isFinite(Number(saticiId))) {
    const r = await pool.query(
      `SELECT "${idCol}" FROM "${table}" WHERE LOWER("${nameCol}") = LOWER($1) AND "SaticiId" = $2 ORDER BY "${idCol}" LIMIT 1`,
      [val, Number(saticiId)]
    );
    if (r.rows[0]) return r.rows[0][idCol];

    if (needle) {
      const r2 = await pool.query(
        `SELECT "${idCol}" FROM "${table}" WHERE LOWER("${nameCol}") LIKE '%' || LOWER($1) || '%' AND "SaticiId" = $2 ORDER BY "${idCol}" LIMIT 1`,
        [needle, Number(saticiId)]
      );
      if (r2.rows[0]) return r2.rows[0][idCol];
    }
  }
  return await getIdByNameSmart(pool, table, nameCol, idCol, value);
}

/** "Var/Yok/İsim" → aksesuar Id (satıcı scoped) */
async function resolveOptionalAccessoryIdForSeller(pool, { table, idName, nameCol, value, saticiId }) {
  if (!value) return null;
  const v = String(value).trim().toLowerCase();
  if (v === 'yok') return null;

  if (v === 'var') {
    const hasSid = await tableHasColumn(pool, table, 'SaticiId');
    if (hasSid && Number.isFinite(Number(saticiId))) {
      const q = await pool.query(
        `SELECT "${idName}" FROM "${table}" WHERE "SaticiId" = $1 ORDER BY COALESCE("EkFiyat", 0) ASC, "${idName}" LIMIT 1`,
        [Number(saticiId)]
      );
      return q.rows[0]?.[idName] ?? null;
    }
    const q2 = await pool.query(
      `SELECT "${idName}" FROM "${table}" ORDER BY COALESCE("EkFiyat", 0) ASC, "${idName}" LIMIT 1`
    );
    return q2.rows[0]?.[idName] ?? null;
  }

  return await getIdByNameSmartForSeller(pool, table, nameCol, idName, value, saticiId);
}

/** "70 mm" → 70 */
function toIntMm(v) {
  if (v === null || v === undefined) return null;
  const n = Number(String(v).replace(/[^\d.]/g, ''));
  return Number.isFinite(n) && n > 0 ? n : null;
}

/* ================= endpoints ================= */

/** Tek satıcı için net hesap */
router.post('/hesapla', async (req, res) => {
  try {
    const pool = getPool();
    const body = req.body || {};
    const {
      ModelId, ProfilId = null, ProfilGenisligi = null,
      Genislik, Yukseklik,
      CamTipi, AcilimTipi, Renk, Pervaz, Denizlik,
      Adet = 1, MarkaId, SaticiId
    } = body;

    if (!ModelId || !Genislik || !Yukseklik || !Adet || !MarkaId) {
      return res.status(400).json({ message: 'Zorunlu: ModelId, Genislik, Yukseklik, Adet, MarkaId' });
    }

    const camTipiId = (/yok/i.test(String(CamTipi || ''))) ? null :
      await getIdByNameSmartForSeller(pool, 'CamTipi', 'TipAdi', 'CamTipiId', CamTipi, SaticiId);
    const acilimTipiId = await getIdByNameSmartForSeller(pool, 'AcilimTipi', 'TipAdi', 'AcilimTipiId', AcilimTipi, SaticiId);
    const renkId = await getIdByNameSmartForSeller(pool, 'Renk', 'RenkAdi', 'RenkId', Renk, SaticiId);
    const pervazId = await resolveOptionalAccessoryIdForSeller(pool, { table: 'Pervaz', idName: 'PervazId', nameCol: 'PervazAdi', value: Pervaz, saticiId: SaticiId });
    const denizlikId = await resolveOptionalAccessoryIdForSeller(pool, { table: 'Denizlik', idName: 'DenizlikId', nameCol: 'DenizlikAdi', value: Denizlik, saticiId: SaticiId });

    const profilIdClean = Number.isFinite(Number(ProfilId)) && Number(ProfilId) > 0 ? Number(ProfilId) : null;
    const profilMmClean = toIntMm(ProfilGenisligi);

    const args = {
      ModelId,
      ProfilId: profilIdClean,
      ProfilGenisligi: profilMmClean,
      Genislik: Number(Genislik),
      Yukseklik: Number(Yukseklik),
      CamTipiId: camTipiId ?? null,
      AcilimTipiId: acilimTipiId ?? null,
      RenkId: renkId ?? null,
      PervazId: pervazId ?? null,
      DenizlikId: denizlikId ?? null,
      Adet: Number(Adet) || 1,
      MarkaId: Number(MarkaId),
      SaticiId: Number.isFinite(Number(SaticiId)) ? Number(SaticiId) : null,
    };

    const fiyat = await hesaplaSiparisFiyatiByDetails(pool, args);
    res.json({
      birimFiyat: Number(fiyat.birimFiyat || 0),
      toplamFiyat: Number(fiyat.toplamFiyat || 0),
      detay: fiyat.detay || null,
    });
  } catch (err) {
    console.error('[hesapla] hata:', err);
    res.status(400).json({ message: err.message || 'Hesaplama hatası' });
  }
});

/** Çok satıcılı karşılaştırma */
router.post('/karsilastir', async (req, res) => {
  try {
    const body = req.body || {};
    const {
      ModelId, Genislik, Yukseklik,
      ProfilId, ProfilGenisligi,
      CamTipi, AcilimTipi, Renk, Pervaz, Denizlik,
      Adet = 1, SehirId, IlceId = null
    } = body;

    if (!ModelId || !Genislik || !Yukseklik || !Adet || !SehirId) {
      return res.status(400).json({ message: 'Zorunlu: ModelId, Genislik, Yukseklik, Adet, SehirId' });
    }

    const pool = getPool();

    // Bölgede satıcısı olan markalar
    const marksR = await pool.query(`
      SELECT DISTINCT m."MarkaId", m."MarkaAdi"
      FROM "Marka" m
      JOIN "SaticiMarka" sm ON sm."MarkaId" = m."MarkaId"
      JOIN "Satici" s ON s."SaticiId" = sm."SaticiId"
      WHERE s."SehirId" = $1
        AND ($2::int IS NULL OR s."IlceId" IS NULL OR s."IlceId" = 0 OR s."IlceId" = $2)
      ORDER BY m."MarkaAdi"
    `, [Number(SehirId), Number(IlceId) || null]);
    const marks = marksR.rows || [];

    const items = [];
    const profilIdClean = Number.isFinite(Number(ProfilId)) && Number(ProfilId) > 0 ? Number(ProfilId) : null;
    const profilMmClean = toIntMm(ProfilGenisligi);

    for (const { MarkaId, MarkaAdi } of marks) {
      // Bu marka için bölgede satıcılar
      const sellersR = await pool.query(`
        SELECT DISTINCT s."SaticiId", s."Adi", s."VarsayilanMaxTeslimGunu"
        FROM "SaticiMarka" sm
        JOIN "Satici" s ON s."SaticiId" = sm."SaticiId"
        WHERE sm."MarkaId" = $1 AND s."SehirId" = $2
          AND ($3::int IS NULL OR s."IlceId" IS NULL OR s."IlceId" = 0 OR s."IlceId" = $3)
        ORDER BY s."Adi"
      `, [Number(MarkaId), Number(SehirId), Number(IlceId) || null]);
      const sellers = sellersR.rows || [];

      if (!sellers.length) continue;

      // Satıcı bazlı fiyatlar
      const perSeller = await Promise.all(
        sellers.map(async (s) => {
          try {
            const camId = (/yok/i.test(String(CamTipi || ''))) ? null :
              await getIdByNameSmartForSeller(pool, 'CamTipi', 'TipAdi', 'CamTipiId', CamTipi, s.SaticiId);
            const acilimId = await getIdByNameSmartForSeller(pool, 'AcilimTipi', 'TipAdi', 'AcilimTipiId', AcilimTipi, s.SaticiId);
            const renkId = await getIdByNameSmartForSeller(pool, 'Renk', 'RenkAdi', 'RenkId', Renk, s.SaticiId);
            const pervazId = await resolveOptionalAccessoryIdForSeller(pool, { table: 'Pervaz', idName: 'PervazId', nameCol: 'PervazAdi', value: Pervaz, saticiId: s.SaticiId });
            const denizId = await resolveOptionalAccessoryIdForSeller(pool, { table: 'Denizlik', idName: 'DenizlikId', nameCol: 'DenizlikAdi', value: Denizlik, saticiId: s.SaticiId });

            const f = await hesaplaSiparisFiyatiByDetails(pool, {
              ModelId,
              ProfilId: profilIdClean,
              ProfilGenisligi: profilMmClean,
              Genislik: Number(Genislik),
              Yukseklik: Number(Yukseklik),
              CamTipiId: camId ?? null,
              AcilimTipiId: acilimId ?? null,
              RenkId: renkId ?? null,
              PervazId: pervazId ?? null,
              DenizlikId: denizId ?? null,
              Adet: Number(Adet) || 1,
              MarkaId: Number(MarkaId),
              SaticiId: Number(s.SaticiId),
            });
            if (!f) return null;

            return {
              saticiId: s.SaticiId,
              saticiAdi: s.Adi,
              birimFiyat: Number(f.birimFiyat || 0),
              toplamFiyat: Number(f.toplamFiyat || 0),
              maxTeslimGun: Number.isFinite(Number(s.VarsayilanMaxTeslimGunu)) ? Number(s.VarsayilanMaxTeslimGunu) : null,
            };
          } catch { return null; }
        })
      );

      const valid = perSeller.filter(Boolean).sort((a, b) => a.toplamFiyat - b.toplamFiyat);
      if (!valid.length) continue;

      const best = valid[0];
      items.push({
        MarkaId, MarkaAdi,
        birimFiyat: best.birimFiyat,
        toplamFiyat: best.toplamFiyat,
        teslimGun: best.maxTeslimGun ?? null,
        bestSellerId: best.saticiId,
        bestSellerAdi: best.saticiAdi,
        sellers: valid,
      });
    }

    items.sort((a, b) => a.toplamFiyat - b.toplamFiyat);
    res.json({ count: items.length, items, best: items[0] || null });
  } catch (err) {
    console.error('[karsilastir] hata:', err);
    res.status(500).json({ message: 'Karşılaştırma hatası', error: err.message });
  }
});

module.exports = router;
