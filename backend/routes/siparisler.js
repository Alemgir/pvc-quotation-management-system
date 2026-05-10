// routes/siparisler.js — PostgreSQL version
const express = require('express');
const router = express.Router();
const { getPool } = require('../db');
const { hesaplaSiparisFiyatiByDetails } = require('../services/hesaplama');
const { orderConfirm } = require('../services/orderConfirm');

// RBAC yardımcıları
const { getTokenFromReq, verifyToken } = require('../services/auth');

/* --------------------------- RBAC: opsiyonel decode --------------------------- */
function tryDecodeUser(req) {
  try {
    const t = getTokenFromReq(req);
    if (!t) return null;
    const p = verifyToken(t);
    return {
      role: String(p.role ?? p.Rol ?? '').toLowerCase(),
      saticiId: p.saticiId ?? p.SaticiId ?? null,
    };
  } catch (_e) {
    return null;
  }
}

/* --------------------------- Helpers --------------------------- */

// İsim → ID (opsiyonel SaticiId filtresi)
async function getIdByName(pool, table, columnName, idName, value, SaticiId) {
  if (!value || String(value).toLowerCase() === 'yok') return null;

  let query = `SELECT "${idName}" FROM "${table}" WHERE "${columnName}" = $1`;
  let params = [value];

  if (SaticiId != null) {
    query += ` AND "SaticiId" = $2`;
    params.push(SaticiId);
  }
  query += ` ORDER BY "${idName}" LIMIT 1`;

  const result = await pool.query(query, params);
  return result.rows[0]?.[idName] || null;
}

// "Var/Yok" → SaticiId'ye göre ID (en ucuz kayıt)
async function resolveOptionalAccessoryId(pool, { table, idName, nameCol, value, SaticiId }) {
  if (!value) return null;
  const v = String(value).trim().toLowerCase();
  if (v === 'yok') return null;

  if (v === 'var') {
    let query = `SELECT "${idName}" FROM "${table}"`;
    let params = [];
    if (SaticiId != null) {
      query += ` WHERE "SaticiId" = $1`;
      params.push(SaticiId);
    }
    query += ` ORDER BY COALESCE("EkFiyat", 0) ASC, "${idName}" LIMIT 1`;
    const q = await pool.query(query, params);
    return q.rows[0]?.[idName] || null;
  }

  let query = `SELECT "${idName}" FROM "${table}" WHERE "${nameCol}" = $1`;
  let params = [value];
  if (SaticiId != null) {
    query += ` AND "SaticiId" = $2`;
    params.push(SaticiId);
  }
  query += ` LIMIT 1`;
  const q = await pool.query(query, params);
  return q.rows[0]?.[idName] || null;
}

/** mm → en yakın ProfilGenisligi.ProfilId (opsiyonel satıcı filtresi) */
async function findProfilIdByMm(pool, mm, SaticiId) {
  let query = `SELECT "ProfilId" FROM "ProfilGenisligi"`;
  let params = [Number(mm)];

  if (SaticiId != null) {
    query += ` WHERE "SaticiId" = $2`;
    params.push(SaticiId);
  }
  query += ` ORDER BY ABS("Genislik" - $1), "ProfilId" LIMIT 1`;

  const r = await pool.query(query, params);
  return r.rows[0]?.ProfilId || null;
}

/** ModelId → { SaticiId, MarkaId } (fallback için) */
async function getSellerAndBrandByModel(pool, ModelId) {
  const r = await pool.query(`
    SELECT sm."SaticiId", sm."MarkaId"
    FROM "Model" mo
    JOIN "SaticiMarka" sm ON sm."SaticiMarkaId" = mo."SaticiMarkaId"
    WHERE mo."ModelId" = $1
    LIMIT 1
  `, [Number(ModelId)]);
  const row = r.rows[0];
  if (!row) return { SaticiId: null, MarkaId: null };
  return { SaticiId: row.SaticiId || null, MarkaId: row.MarkaId || null };
}

/** SaticiId & MarkaId uyumlu mu? (SaticiMarka pivot doğrulaması) */
async function validateSellerBrand(pool, SaticiId, MarkaId) {
  if (SaticiId == null || MarkaId == null) return false;
  const r = await pool.query(`
    SELECT 1
    FROM "SaticiMarka"
    WHERE "SaticiId" = $1 AND "MarkaId" = $2
  `, [Number(SaticiId), Number(MarkaId)]);
  return r.rows.length > 0;
}

/** Aktif Sepet garantisi */
async function ensureActiveSepetId(pool, { SepetId, MusteriId }) {
  const incoming = Number(SepetId);
  if (Number.isFinite(incoming) && incoming > 0) {
    const chk = await pool.query('SELECT 1 FROM "Sepet" WHERE "SepetId" = $1', [incoming]);
    if (chk.rows.length > 0) return incoming;
  }

  const musteriId = Number(MusteriId);
  if (Number.isFinite(musteriId)) {
    try {
      const mevcut = await pool.query(`
        SELECT "SepetId"
        FROM "Sepet"
        WHERE "MusteriId" = $1 AND "Durum" = 'Aktif'
        ORDER BY "SepetId" DESC
        LIMIT 1
      `, [musteriId]);
      if (mevcut.rows[0]?.SepetId) return mevcut.rows[0].SepetId;

      try {
        const insert = await pool.query(`
          INSERT INTO "Sepet" ("MusteriId", "Durum", "OlusturmaTarihi")
          VALUES ($1, 'Aktif', NOW())
          RETURNING "SepetId"
        `, [musteriId]);
        return insert.rows[0].SepetId;
      } catch { }
    } catch { }
  }

  const yeniSepet = await pool.query(`
    INSERT INTO "Sepet" DEFAULT VALUES
    RETURNING "SepetId"
  `);
  return yeniSepet.rows[0].SepetId;
}

/** "70 mm" → 70 */
function toIntMm(v) {
  if (v === null || v === undefined) return null;
  const n = Number(String(v).replace(/[^\d.]/g, ''));
  return Number.isFinite(n) && n > 0 ? n : null;
}

/* ============================================================================
   GET /
============================================================================ */
router.get('/', async (req, res) => {
  try {
    const qSepet = req.query.sepetId ?? req.query.SepetId ?? req.query.cartId ?? req.query.CartId;
    const sepetId = Number(qSepet);
    const user = tryDecodeUser(req);
    const pool = getPool();

    let where = '';
    let params = [];
    let paramIndex = 1;

    if (Number.isFinite(sepetId) && sepetId > 0) {
      where = `WHERE s."SepetId" = $${paramIndex}`;
      params.push(sepetId);
      paramIndex++;
    } else if (user?.role === 'satici' && user?.saticiId) {
      where = `WHERE sm."SaticiId" = $${paramIndex}`;
      params.push(Number(user.saticiId));
      paramIndex++;
    } else if (user?.role === 'admin') {
      const qSid = req.query.saticiId ?? req.query.SaticiId;
      if (qSid != null && qSid !== '') {
        where = `WHERE sm."SaticiId" = $${paramIndex}`;
        params.push(Number(qSid));
        paramIndex++;
      }
    } else {
      return res.json([]);
    }

    const result = await pool.query(`
      SELECT 
        s.*,
        ct."TipAdi"       AS "CamTipi",
        rnk."RenkAdi"     AS "Renk",
        ac."TipAdi"       AS "AcilimTipi",
        pg."EkFiyat"      AS "ProfilFiyat",
        mk."EkFiyat"      AS "MarkaFiyat",
        sm."SaticiId"     AS "SaticiId"
      FROM "Siparisler" s
      LEFT JOIN "CamTipi"         ct  ON s."CamTipiId"    = ct."CamTipiId"
      LEFT JOIN "Renk"            rnk ON s."RenkId"       = rnk."RenkId"
      LEFT JOIN "AcilimTipi"      ac  ON s."AcilimTipiId" = ac."AcilimTipiId"
      LEFT JOIN "ProfilGenisligi" pg  ON s."ProfilId"     = pg."ProfilId"
      LEFT JOIN "Marka"           mk  ON s."MarkaId"      = mk."MarkaId"
      LEFT JOIN "Model"           mo  ON s."ModelId"      = mo."ModelId"
      LEFT JOIN "SaticiMarka"     sm  ON mo."SaticiMarkaId" = sm."SaticiMarkaId"
      ${where}
      ORDER BY s."SiparisId" DESC
    `, params);

    return res.json(result.rows);
  } catch (err) {
    return res.status(500).json({ message: 'Siparişler listeleme hatası', error: err.message });
  }
});

/* ============================================================================
   GET /:id
============================================================================ */
router.get('/:id', async (req, res) => {
  try {
    const user = tryDecodeUser(req);
    const pool = getPool();

    let whereExtra = '';
    let params = [req.params.id];
    let paramIndex = 2;

    if (user?.role === 'satici' && user?.saticiId) {
      whereExtra = ` AND sm."SaticiId" = $${paramIndex}`;
      params.push(Number(user.saticiId));
      paramIndex++;
    }

    const result = await pool.query(`
      SELECT 
        s.*,
        ct."TipAdi"       AS "CamTipi",
        rnk."RenkAdi"     AS "Renk",
        ac."TipAdi"       AS "AcilimTipi",
        pg."EkFiyat"      AS "ProfilFiyat",
        mk."EkFiyat"      AS "MarkaFiyat",
        sm."SaticiId"     AS "SaticiId"
      FROM "Siparisler" s
      LEFT JOIN "CamTipi"         ct  ON s."CamTipiId"    = ct."CamTipiId"
      LEFT JOIN "Renk"            rnk ON s."RenkId"       = rnk."RenkId"
      LEFT JOIN "AcilimTipi"      ac  ON s."AcilimTipiId" = ac."AcilimTipiId"
      LEFT JOIN "ProfilGenisligi" pg  ON s."ProfilId"     = pg."ProfilId"
      LEFT JOIN "Marka"           mk  ON s."MarkaId"      = mk."MarkaId"
      LEFT JOIN "Model"           mo  ON s."ModelId"      = mo."ModelId"
      LEFT JOIN "SaticiMarka"     sm  ON mo."SaticiMarkaId" = sm."SaticiMarkaId"
      WHERE s."SiparisId" = $1
      ${whereExtra}
    `, params);

    if (!result.rows.length) {
      return res.status(404).json({ message: 'Sipariş bulunamadı veya yetkiniz yok' });
    }
    return res.json(result.rows[0]);
  } catch (err) {
    return res.status(500).json({ message: 'Sipariş getirme hatası', error: err.message });
  }
});

/* --------------------------- POST: yeni sipariş --------------------------- */
router.post('/', async (req, res) => {
  try {
    const {
      SepetId,
      MusteriId,
      ModelId,
      SaticiId: SaticiIdRaw,
      MarkaId: MarkaIdRaw,
      CamTipi,
      AcilimTipi,
      Renk,
      ProfilId,
      ProfilGenisligi,
      Genislik,
      Yukseklik,
      Adet,
      Pervaz,
      Denizlik,
      SiparisNotu
    } = req.body;

    const W = Number(Genislik);
    const H = Number(Yukseklik);
    const Q = Math.max(1, Number(Adet || 1));

    const pool = getPool();

    // Aktif sepet
    const aktifSepetId = await ensureActiveSepetId(pool, { SepetId, MusteriId });

    // SELLER-FIRST SEÇİM
    let SaticiId = Number(SaticiIdRaw);
    let MarkaId = Number(MarkaIdRaw);

    if (Number.isFinite(SaticiId) && Number.isFinite(MarkaId)) {
      const ok = await validateSellerBrand(pool, SaticiId, MarkaId);
      if (!ok) {
        return res.status(422).json({ message: 'Seçilen satıcı bu markayı satmıyor (SaticiMarka eşleşmesi yok).' });
      }
    } else {
      const byModel = await getSellerAndBrandByModel(pool, Number(ModelId));
      SaticiId = byModel.SaticiId;
      MarkaId = byModel.MarkaId;
      if (!SaticiId || !MarkaId) {
        return res.status(422).json({ message: 'Satıcı/marka belirlenemedi (body veya model eşleşmesi gerekli).' });
      }
    }

    // Profil Id/Genislik
    const profilMmClean = toIntMm(ProfilGenisligi);
    let profilIdClean = Number.isFinite(Number(ProfilId)) && Number(ProfilId) > 0 ? Number(ProfilId) : null;
    if (!profilIdClean && profilMmClean) {
      profilIdClean = await findProfilIdByMm(pool, profilMmClean, SaticiId);
    }

    // Ad → ID (satıcı filtreli)
    const camTipiId = await getIdByName(pool, 'CamTipi', 'TipAdi', 'CamTipiId', CamTipi, SaticiId);
    const acilimTipiId = await getIdByName(pool, 'AcilimTipi', 'TipAdi', 'AcilimTipiId', AcilimTipi, SaticiId);
    const renkId = await getIdByName(pool, 'Renk', 'RenkAdi', 'RenkId', Renk, SaticiId);

    // Pervaz / Denizlik (satıcı filtreli)
    const pervazId = await resolveOptionalAccessoryId(pool, {
      table: 'Pervaz', idName: 'PervazId', nameCol: 'PervazAdi', value: Pervaz, SaticiId
    });
    const denizlikId = await resolveOptionalAccessoryId(pool, {
      table: 'Denizlik', idName: 'DenizlikId', nameCol: 'DenizlikAdi', value: Denizlik, SaticiId
    });

    // Fiyat
    const fiyatDetay = await hesaplaSiparisFiyatiByDetails(pool, {
      ModelId: Number(ModelId),
      ProfilId: profilIdClean,
      ProfilGenisligi: profilMmClean,
      Genislik: W,
      Yukseklik: H,
      CamTipiId: camTipiId,
      AcilimTipiId: acilimTipiId,
      RenkId: renkId,
      PervazId: pervazId,
      DenizlikId: denizlikId,
      Adet: Q,
      MarkaId: Number(MarkaId),
      SaticiId: Number(SaticiId)
    });

    const birimFiyat = Number(fiyatDetay?.birimFiyat || 0);
    const toplamFiyat = Number(fiyatDetay?.toplamFiyat || birimFiyat * Q);

    const insert = await pool.query(`
      INSERT INTO "Siparisler"
        ("SepetId", "ModelId", "MarkaId", "CamTipiId", "AcilimTipiId", "RenkId", "ProfilId", "Genislik", "Yukseklik", "Adet", "BirimFiyat", "ToplamFiyat", "PervazId", "DenizlikId", "SiparisNotu")
      VALUES
        ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
      RETURNING "SiparisId"
    `, [aktifSepetId, Number(ModelId), Number(MarkaId), camTipiId, acilimTipiId, renkId, profilIdClean, W, H, Q, birimFiyat, toplamFiyat, pervazId, denizlikId, SiparisNotu ?? null]);

    const SiparisId = insert.rows[0].SiparisId;

    res.status(201).json({
      message: 'Sipariş eklendi',
      SiparisId,
      SepetId: aktifSepetId,
      birimFiyat,
      toplamFiyat,
      SiparisNotu: SiparisNotu ?? null
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Sipariş ekleme hatası', error: err.message });
  }
});

/* --------------------------- PUT: sipariş güncelle --------------------------- */
router.put('/:id', async (req, res) => {
  try {
    const {
      SepetId,
      ModelId,
      SaticiId: SaticiIdRaw,
      MarkaId: MarkaIdRaw,
      CamTipi,
      AcilimTipi,
      Renk,
      ProfilId,
      ProfilGenisligi,
      Genislik,
      Yukseklik,
      Adet,
      Pervaz,
      Denizlik,
      SiparisNotu
    } = req.body;

    const W = Number(Genislik);
    const H = Number(Yukseklik);
    const Q = Math.max(1, Number(Adet || 1));

    const pool = getPool();

    let SaticiId = Number(SaticiIdRaw);
    let MarkaId = Number(MarkaIdRaw);

    if (Number.isFinite(SaticiId) && Number.isFinite(MarkaId)) {
      const ok = await validateSellerBrand(pool, SaticiId, MarkaId);
      if (!ok) {
        return res.status(422).json({ message: 'Seçilen satıcı bu markayı satmıyor (SaticiMarka eşleşmesi yok).' });
      }
    } else {
      const byModel = await getSellerAndBrandByModel(pool, Number(ModelId));
      SaticiId = byModel.SaticiId;
      MarkaId = byModel.MarkaId;
      if (!SaticiId || !MarkaId) {
        return res.status(422).json({ message: 'Satıcı/marka belirlenemedi (body veya model eşleşmesi gerekli).' });
      }
    }

    const profilMmClean = toIntMm(ProfilGenisligi);
    let profilIdClean = Number.isFinite(Number(ProfilId)) && Number(ProfilId) > 0 ? Number(ProfilId) : null;
    if (!profilIdClean && profilMmClean) {
      profilIdClean = await findProfilIdByMm(pool, profilMmClean, SaticiId);
    }

    const camTipiId = await getIdByName(pool, 'CamTipi', 'TipAdi', 'CamTipiId', CamTipi, SaticiId);
    const acilimTipiId = await getIdByName(pool, 'AcilimTipi', 'TipAdi', 'AcilimTipiId', AcilimTipi, SaticiId);
    const renkId = await getIdByName(pool, 'Renk', 'RenkAdi', 'RenkId', Renk, SaticiId);

    const pervazId = await resolveOptionalAccessoryId(pool, {
      table: 'Pervaz', idName: 'PervazId', nameCol: 'PervazAdi', value: Pervaz, SaticiId
    });
    const denizlikId = await resolveOptionalAccessoryId(pool, {
      table: 'Denizlik', idName: 'DenizlikId', nameCol: 'DenizlikAdi', value: Denizlik, SaticiId
    });

    const fiyatDetay = await hesaplaSiparisFiyatiByDetails(pool, {
      ModelId: Number(ModelId),
      ProfilId: profilIdClean,
      ProfilGenisligi: profilMmClean,
      Genislik: W,
      Yukseklik: H,
      CamTipiId: camTipiId,
      AcilimTipiId: acilimTipiId,
      RenkId: renkId,
      PervazId: pervazId,
      DenizlikId: denizlikId,
      Adet: Q,
      MarkaId: Number(MarkaId),
      SaticiId: Number(SaticiId)
    });

    const birimFiyat = Number(fiyatDetay?.birimFiyat || 0);
    const toplamFiyat = Number(fiyatDetay?.toplamFiyat || birimFiyat * Q);

    await pool.query(`
      UPDATE "Siparisler" SET
        "SepetId" = $1, "ModelId" = $2, "MarkaId" = $3, "CamTipiId" = $4, "AcilimTipiId" = $5,
        "RenkId" = $6, "ProfilId" = $7, "Genislik" = $8, "Yukseklik" = $9, "Adet" = $10,
        "BirimFiyat" = $11, "ToplamFiyat" = $12, "PervazId" = $13, "DenizlikId" = $14,
        "SiparisNotu" = $15
      WHERE "SiparisId" = $16
    `, [Number(SepetId), Number(ModelId), Number(MarkaId), camTipiId, acilimTipiId, renkId, profilIdClean, W, H, Q, birimFiyat, toplamFiyat, pervazId, denizlikId, SiparisNotu ?? null, req.params.id]);

    res.json({ message: 'Sipariş güncellendi', birimFiyat, toplamFiyat, SiparisNotu: SiparisNotu ?? null });

  } catch (err) {
    res.status(500).json({ message: 'Sipariş güncelleme hatası', error: err.message });
  }
});

/* --------------------------- POST: confirm --------------------------- */
router.post('/:id/confirm', (req, res) => {
  req.params.SiparisId = req.params.id;
  return orderConfirm(req, res);
});

/* --------------------------- DELETE: siparişi sepetten kaldır --------------------------- */
router.delete('/:id', async (req, res) => {
  const pool = getPool();
  const client = await pool.connect();

  try {
    const siparisId = parseInt(req.params.id, 10);
    if (isNaN(siparisId)) return res.status(400).json({ message: 'Geçersiz SiparisId' });

    await client.query('BEGIN');

    // 1) Eski sepeti bul
    const row = await client.query(
      `SELECT "SepetId" FROM "Siparisler" WHERE "SiparisId" = $1`,
      [siparisId]
    );

    if (row.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Sipariş bulunamadı' });
    }

    const oldSepetId = row.rows[0]?.SepetId ?? null;

    // 2) UNLINK: SepetId=NULL
    const upd = await client.query(
      `UPDATE "Siparisler" SET "SepetId" = NULL WHERE "SiparisId" = $1`,
      [siparisId]
    );

    if ((upd.rowCount || 0) === 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ message: 'Sipariş sepetten kaldırılamadı' });
    }

    // 3) Eski sepet toplamını yeniden hesapla
    if (Number.isFinite(Number(oldSepetId)) && Number(oldSepetId) > 0) {
      const sumQ = await client.query(`
        SELECT SUM(COALESCE("ToplamFiyat",0)) AS "T"
        FROM "Siparisler"
        WHERE "SepetId" = $1
      `, [Number(oldSepetId)]);
      const toplam = Number(sumQ.rows[0]?.T || 0);

      await client.query(
        `UPDATE "Sepet" SET "SonTutar" = $1 WHERE "SepetId" = $2`,
        [toplam, Number(oldSepetId)]
      );
    }

    await client.query('COMMIT');
    return res.json({
      message: 'Sipariş sepetten kaldırıldı',
      SiparisId: siparisId,
      SepetId: null,
      oldSepetId: oldSepetId ?? null
    });
  } catch (err) {
    await client.query('ROLLBACK');
    return res.status(500).json({
      message: 'Sipariş silme/kaldırma hatası',
      error: err instanceof Error ? err.message : String(err)
    });
  } finally {
    client.release();
  }
});

module.exports = router;
