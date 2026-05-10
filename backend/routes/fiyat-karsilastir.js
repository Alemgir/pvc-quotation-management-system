// routes/fiyat-karsilastir.js — PostgreSQL version
const express = require('express');
const router = express.Router();
const { getPool } = require('../db');
const { hesaplaSiparisFiyatiByDetails } = require('../services/hesaplama');

/* -------- helpers -------- */
const toNum = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const round2 = (n) => Math.round((toNum(n) + Number.EPSILON) * 100) / 100;

function foldTr(s) {
  if (!s) return ''; return String(s)
    .replace(/[İİ]/g, 'I').replace(/ı/g, 'i')
    .replace(/ş/g, 's').replace(/Ş/g, 'S')
    .replace(/ç/g, 'c').replace(/Ç/g, 'C')
    .replace(/ö/g, 'o').replace(/Ö/g, 'O')
    .replace(/ğ/g, 'g').replace(/Ğ/g, 'G')
    .replace(/ü/g, 'u').replace(/Ü/g, 'U')
}
function baseName(s) { if (!s) return ''; return foldTr(String(s).replace(/\(.*?\)/g, ' ').replace(/RAL\s*\d+/ig, ' ').replace(/\s+/g, ' ').trim()).toLowerCase() }

/* --- meta/ids --- */
async function tableHasColumn(pool, table, col) {
  try {
    const q = await pool.query(
      `SELECT 1 FROM information_schema.columns WHERE table_name = $1 AND column_name = $2`,
      [table, col]
    );
    return q.rows.length > 0;
  } catch { return false; }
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

  const needle = baseName(val); if (!needle) return null;
  const r2 = await pool.query(
    `SELECT "${idCol}" FROM "${table}" WHERE LOWER("${nameCol}") LIKE '%' || LOWER($1) || '%' ORDER BY "${idCol}" LIMIT 1`,
    [needle]
  );
  return r2.rows[0]?.[idCol] ?? null;
}

/** satıcı scoped → yoksa genel */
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

async function resolveOptionalAccessoryIdForSeller(pool, { table, idName, nameCol, value, saticiId }) {
  if (!value) return null;
  const v = String(value).trim().toLowerCase();
  const hasSid = await tableHasColumn(pool, table, 'SaticiId');

  if (v === 'yok') return null;
  if (v === 'var') {
    if (hasSid && Number.isFinite(Number(saticiId))) {
      const q = await pool.query(
        `SELECT "${idName}" FROM "${table}" WHERE "SaticiId" = $1 ORDER BY COALESCE("EkFiyat",0) ASC, "${idName}" LIMIT 1`,
        [Number(saticiId)]
      );
      return q.rows[0]?.[idName] ?? null;
    }
    const q2 = await pool.query(
      `SELECT "${idName}" FROM "${table}" ORDER BY COALESCE("EkFiyat",0) ASC, "${idName}" LIMIT 1`
    );
    return q2.rows[0]?.[idName] ?? null;
  }
  return await getIdByNameSmartForSeller(pool, table, nameCol, idName, value, saticiId);
}

/* -------- sellers -------- */
async function getSellersForBrand(pool, { MarkaId, SehirId, IlceId }) {
  const out = [];
  try {
    const q = await pool.query(`
      SELECT DISTINCT s."SaticiId", s."Adi" as adi, s."VarsayilanMaxTeslimGunu"
      FROM "SaticiMarka" sm
      JOIN "Satici" s ON s."SaticiId" = sm."SaticiId"
      WHERE sm."MarkaId" = $1 AND s."SehirId" = $2
        AND ($3::int IS NULL OR s."IlceId" IS NULL OR s."IlceId" = 0 OR s."IlceId" = $3)
      ORDER BY s."Adi"
    `, [Number(MarkaId), Number(SehirId), Number(IlceId) || null]);

    for (const r of q.rows || []) {
      out.push({
        SaticiId: r.SaticiId,
        adi: r.adi || `Satıcı #${r.SaticiId}`,
        maxTeslimGun: Number.isFinite(Number(r.VarsayilanMaxTeslimGunu)) ? Number(r.VarsayilanMaxTeslimGunu) : null
      });
    }
  } catch { }

  if (out.length === 0) {
    try {
      const q2 = await pool.query(`
        SELECT DISTINCT s."SaticiId", s."Adi" as adi, s."VarsayilanMaxTeslimGunu"
        FROM "Satici" s
        WHERE s."MarkaId" = $1 AND s."SehirId" = $2
          AND ($3::int IS NULL OR s."IlceId" IS NULL OR s."IlceId" = 0 OR s."IlceId" = $3)
        ORDER BY s."Adi"
      `, [Number(MarkaId), Number(SehirId), Number(IlceId) || null]);

      for (const r of q2.rows || []) {
        out.push({
          SaticiId: r.SaticiId,
          adi: r.adi || `Satıcı #${r.SaticiId}`,
          maxTeslimGun: Number.isFinite(Number(r.VarsayilanMaxTeslimGunu)) ? Number(r.VarsayilanMaxTeslimGunu) : null
        });
      }
    } catch { }
  }

  const seen = new Set();
  return out.filter(x => seen.has(x.SaticiId) ? false : (seen.add(x.SaticiId), true));
}

// Bölgede satıcısı olan markalar
async function getBrandsWithSellers(pool, { SehirId, IlceId }) {
  const q = await pool.query(`
    SELECT DISTINCT m."MarkaId", m."MarkaAdi"
    FROM "Marka" m
    JOIN "SaticiMarka" sm ON sm."MarkaId" = m."MarkaId"
    JOIN "Satici" s ON s."SaticiId" = sm."SaticiId"
    WHERE s."SehirId" = $1
      AND ($2::int IS NULL OR s."IlceId" IS NULL OR s."IlceId" = 0 OR s."IlceId" = $2)
    ORDER BY m."MarkaAdi"
  `, [Number(SehirId), Number(IlceId) || null]);
  return q.rows || [];
}

/* -------- endpoint -------- */
router.post('/karsilastir-saticili', async (req, res) => {
  try {
    const {
      ModelId, Genislik, Yukseklik,
      ProfilId = null, ProfilGenisligi = null,
      CamTipi = null, AcilimTipi = null, Renk = null,
      Pervaz = null, Denizlik = null,
      Adet = 1, SehirId, IlceId = null
    } = req.body || {};

    if (!ModelId || !Genislik || !Yukseklik || !Adet || !SehirId) {
      return res.status(400).json({ message: 'Zorunlu alanlar: ModelId, Genislik, Yukseklik, Adet, SehirId' });
    }
    const pool = getPool();

    const marks = await getBrandsWithSellers(pool, { SehirId, IlceId });
    if (marks.length === 0) return res.json({ count: 0, items: [], best: null });

    const profilArgs = {
      ProfilId: Number.isFinite(Number(ProfilId)) && Number(ProfilId) > 0 ? Number(ProfilId) : null,
      ProfilGenisligi: Number.isFinite(Number(ProfilGenisligi)) && Number(ProfilGenisligi) > 0 ? Number(ProfilGenisligi) : null,
    };

    const items = [];

    for (const { MarkaId, MarkaAdi } of marks) {
      const sellers = await getSellersForBrand(pool, { MarkaId, SehirId, IlceId });
      if (sellers.length === 0) continue;

      const perSeller = await Promise.all(
        sellers.map(async (s) => {
          try {
            const camId = (/yok/i.test(String(CamTipi || ''))) ? null :
              await getIdByNameSmartForSeller(pool, 'CamTipi', 'TipAdi', 'CamTipiId', CamTipi, s.SaticiId);
            const acilimId = await getIdByNameSmartForSeller(pool, 'AcilimTipi', 'TipAdi', 'AcilimTipiId', AcilimTipi, s.SaticiId);
            const renkId = await getIdByNameSmartForSeller(pool, 'Renk', 'RenkAdi', 'RenkId', Renk, s.SaticiId);
            const pervazId = await resolveOptionalAccessoryIdForSeller(pool, { table: 'Pervaz', idName: 'PervazId', nameCol: 'PervazAdi', value: Pervaz, saticiId: s.SaticiId });
            const denizId = await resolveOptionalAccessoryIdForSeller(pool, { table: 'Denizlik', idName: 'DenizlikId', nameCol: 'DenizlikAdi', value: Denizlik, saticiId: s.SaticiId });

            const fiyat = await hesaplaSiparisFiyatiByDetails(pool, {
              ModelId, ...profilArgs,
              Genislik: Number(Genislik), Yukseklik: Number(Yukseklik),
              CamTipiId: camId ?? null,
              AcilimTipiId: acilimId ?? null,
              RenkId: renkId ?? null,
              PervazId: pervazId ?? null,
              DenizlikId: denizId ?? null,
              Adet: Number(Adet) || 1,
              MarkaId: Number(MarkaId), SaticiId: Number(s.SaticiId),
            });
            if (!fiyat) return null;

            const birim = Number(fiyat.birimFiyat || 0), toplam = Number(fiyat.toplamFiyat || 0);
            if (!Number.isFinite(birim) || !Number.isFinite(toplam)) return null;
            return {
              saticiId: s.SaticiId,
              saticiAdi: s.adi,
              birimFiyat: round2(birim),
              toplamFiyat: round2(toplam),
              maxTeslimGun: Number.isFinite(Number(s.maxTeslimGun)) ? Number(s.maxTeslimGun) : null,
            };
          } catch { return null; }
        })
      );

      const valid = (perSeller || []).filter(Boolean).sort((a, b) => a.toplamFiyat - b.toplamFiyat);
      if (!valid.length) continue;

      const best = valid[0];

      items.push({
        MarkaId, MarkaAdi,
        birimFiyat: best.birimFiyat,
        toplamFiyat: best.toplamFiyat,
        teslimGun: Number.isFinite(Number(best.maxTeslimGun)) ? Number(best.maxTeslimGun) : null,
        bestSellerId: best.saticiId,
        bestSellerAdi: best.saticiAdi,
        bestSellerMaxGun: best.maxTeslimGun ?? null,
        sellers: valid
      });
    }

    const finalItems = items.sort((a, b) => a.toplamFiyat - b.toplamFiyat);
    return res.json({ count: finalItems.length, items: finalItems, best: finalItems[0] || null });
  } catch (err) {
    console.error('[karsilastir-saticili] hata:', err);
    return res.status(500).json({ message: 'Satıcı-bazlı karşılaştırma hatası', error: err?.message });
  }
});

module.exports = router;
