// services/orderConfirm.js — PostgreSQL version
const { getPool } = require('../db');
const { hesaplaSiparisFiyatiByDetails } = require('../services/hesaplama');

/** ModelId → { SaticiId, MarkaId } (Model → SaticiMarka → Marka) */
async function getSellerAndBrandByModel(pool, ModelId) {
  const r = await pool.query(`
    SELECT sm."SaticiId", sm."MarkaId"
    FROM "Model" mo
    JOIN "SaticiMarka" sm ON sm."SaticiMarkaId" = mo."SaticiMarkaId"
    WHERE mo."ModelId" = $1
    LIMIT 1
  `, [Number(ModelId)]);
  const row = r.rows[0];
  return row ? { SaticiId: row.SaticiId || null, MarkaId: row.MarkaId || null } : { SaticiId: null, MarkaId: null };
}

/** (opsiyonel) MarkaId → uygun SaticiId (SaticiMarka üstünden, aktif olan) */
async function pickSellerForBrand(pool, MarkaId) {
  if (!Number.isFinite(Number(MarkaId))) return null;
  const r = await pool.query(`
    SELECT "SaticiId"
    FROM "SaticiMarka"
    WHERE "MarkaId" = $1 AND ("AktifMi" = true OR "AktifMi" IS NULL)
    ORDER BY "SaticiMarkaId"
    LIMIT 1
  `, [Number(MarkaId)]);
  return r.rows[0]?.SaticiId ?? null;
}

/** Verilen SaticiId + MarkaId eşleşiyor mu? */
async function sellerBrandMatches(pool, SaticiId, MarkaId) {
  if (!Number.isFinite(Number(SaticiId)) || !Number.isFinite(Number(MarkaId))) return false;
  const r = await pool.query(`
    SELECT 1
    FROM "SaticiMarka"
    WHERE "SaticiId" = $1 AND "MarkaId" = $2
      AND ("AktifMi" = true OR "AktifMi" IS NULL)
    LIMIT 1
  `, [Number(SaticiId), Number(MarkaId)]);
  return r.rows.length > 0;
}

async function orderConfirm(req, res) {
  // Hem body'den hem URL param'dan esnek al
  const bodySiparisId = req.body?.SiparisId;
  const paramSiparisId = req.params?.SiparisId || req.params?.id;
  const SiparisId = Number(bodySiparisId ?? paramSiparisId);

  // Bu ikisi OPSIYONEL — yoksa türeteceğiz
  let MarkaId = Number(req.body?.MarkaId ?? req.params?.MarkaId);
  let SaticiId = Number(req.body?.SaticiId ?? req.params?.SaticiId);

  if (!Number.isFinite(SiparisId) || SiparisId <= 0) {
    return res.status(400).json({ message: 'SiparisId gerekli' });
  }

  try {
    const pool = getPool();

    // 1) Sipariş satırını getir
    const siparisQuery = await pool.query(
      `SELECT * FROM "Siparisler" WHERE "SiparisId" = $1`,
      [SiparisId]
    );
    const s = siparisQuery.rows[0];
    if (!s) return res.status(404).json({ message: 'Sipariş bulunamadı' });

    // 2) MarkaId / SaticiId türetme
    if (!Number.isFinite(MarkaId) || MarkaId <= 0) {
      MarkaId = Number(s.MarkaId) > 0 ? Number(s.MarkaId) : null;
    }
    let derived = { SaticiId: null, MarkaId: null };
    if (!MarkaId || !Number.isFinite(MarkaId)) {
      derived = await getSellerAndBrandByModel(pool, s.ModelId);
      if (!MarkaId) MarkaId = derived.MarkaId;
    }
    if (!Number.isFinite(SaticiId) || SaticiId <= 0) {
      SaticiId = derived.SaticiId;
      if (!SaticiId && MarkaId) {
        SaticiId = await pickSellerForBrand(pool, MarkaId);
      }
    }

    const haveMarka = Number.isFinite(MarkaId) && MarkaId > 0;
    const haveSeller = Number.isFinite(SaticiId) && SaticiId > 0;

    // 4) Varsa eşleşmeyi doğrula
    if (haveMarka && haveSeller) {
      const ok = await sellerBrandMatches(pool, SaticiId, MarkaId);
      if (!ok) {
        const fix = await getSellerAndBrandByModel(pool, s.ModelId);
        if (fix.SaticiId && fix.MarkaId) {
          SaticiId = fix.SaticiId;
          MarkaId = fix.MarkaId;
        } else {
          const pick = await pickSellerForBrand(pool, MarkaId);
          if (pick) SaticiId = pick;
        }
      }
    }

    // 5) Fiyatı hesapla
    const fiyat = await hesaplaSiparisFiyatiByDetails(pool, {
      ModelId: s.ModelId,
      ProfilId: s.ProfilId,
      Genislik: s.Genislik,
      Yukseklik: s.Yukseklik,
      CamTipiId: s.CamTipiId,
      AcilimTipiId: s.AcilimTipiId,
      RenkId: s.RenkId,
      PervazId: s.PervazId,
      DenizlikId: s.DenizlikId,
      Adet: s.Adet,
      MarkaId: haveMarka ? Number(MarkaId) : null,
      SaticiId: haveSeller ? Number(SaticiId) : null
    });

    const birim = Number(fiyat?.birimFiyat || 0);
    const toplam = Number(fiyat?.toplamFiyat || 0);

    // 6) Siparişi güncelle
    if (haveMarka) {
      await pool.query(`
        UPDATE "Siparisler"
        SET "BirimFiyat" = $1, "ToplamFiyat" = $2, "MarkaId" = $3
        WHERE "SiparisId" = $4
      `, [birim, toplam, Number(MarkaId), SiparisId]);
    } else {
      await pool.query(`
        UPDATE "Siparisler"
        SET "BirimFiyat" = $1, "ToplamFiyat" = $2
        WHERE "SiparisId" = $3
      `, [birim, toplam, SiparisId]);
    }

    // 7) Detay anahtarını normalize et
    const rawDetay =
      (fiyat && (
        fiyat.detay ??
        fiyat.Detay ??
        fiyat.details ??
        fiyat.detail ??
        fiyat.detaylar ??
        fiyat.breakdown ??
        fiyat.fiyatDetay ??
        (fiyat.data && (fiyat.data.detay || fiyat.data.details || fiyat.data.breakdown))
      )) || null;

    res.set('Cache-Control', 'no-store');
    return res.json({
      message: 'Fiyat başarıyla güncellendi',
      birimFiyat: birim,
      toplamFiyat: toplam,
      detay: rawDetay || null,
      resolved: { MarkaId: haveMarka ? Number(MarkaId) : null, SaticiId: haveSeller ? Number(SaticiId) : null }
    });

  } catch (err) {
    console.error('OrderConfirm Hatası:', err);
    return res.status(500).json({ message: 'Sipariş onaylama hatası', error: err.message });
  }
}

module.exports = { orderConfirm };
