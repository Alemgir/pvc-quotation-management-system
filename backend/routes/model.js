// routes/model.js — PostgreSQL version
const express = require('express');
const router = express.Router();
const { getPool } = require('../db');

const { authRequired, saticiYetkisi } = require('../middlewares/authMiddleware');
const { getTokenFromReq, verifyToken } = require('../services/auth');
const { cacheMiddleware, clearCacheByPattern } = require('../middlewares/cacheMiddleware');

/** Opsiyonel JWT decode */
function tryDecodeUser(req) {
  try {
    const t = getTokenFromReq(req);
    if (!t) return null;
    const p = verifyToken(t);
    return {
      role: String(p.role ?? p.Rol ?? '').toLowerCase(),
      saticiId: p.saticiId ?? p.SaticiId ?? null,
    };
  } catch (_e) { return null; }
}

/** SaticiMarkaId çözümleyici */
async function resolveSaticiMarkaId(pool, {
  sellerScopedId, bodySaticiMarkaId, bodyMarkaId, adminTargetSaticiId, requireActive = true,
}) {
  if (Number.isFinite(bodySaticiMarkaId)) {
    const r = await pool.query(`
      SELECT "SaticiMarkaId", "SaticiId", "MarkaId", "AktifMi"
      FROM "SaticiMarka" WHERE "SaticiMarkaId" = $1
    `, [Number(bodySaticiMarkaId)]);
    const row = r.rows[0];
    if (!row) return { error: 'Geçersiz SaticiMarkaId' };
    if (requireActive && row.AktifMi === false) return { error: 'Bu SaticiMarka ataması pasif.' };
    if (Number.isFinite(sellerScopedId) && row.SaticiId !== Number(sellerScopedId)) return { error: 'Bu SaticiMarka size ait değil.' };
    if (!Number.isFinite(sellerScopedId) && Number.isFinite(adminTargetSaticiId) && row.SaticiId !== Number(adminTargetSaticiId)) return { error: 'SaticiMarka hedef satıcı ile uyuşmuyor.' };
    return { id: row.SaticiMarkaId, markaId: row.MarkaId, saticiId: row.SaticiId };
  }

  if (!Number.isFinite(bodyMarkaId)) return { error: 'SaticiMarkaId ya da (MarkaId + SaticiId) belirtmelisiniz.' };

  if (Number.isFinite(sellerScopedId)) {
    const r = await pool.query(`
      SELECT "SaticiMarkaId", "SaticiId", "MarkaId", "AktifMi"
      FROM "SaticiMarka" WHERE "MarkaId" = $1 AND "SaticiId" = $2
      LIMIT 1
    `, [Number(bodyMarkaId), Number(sellerScopedId)]);
    const row = r.rows[0];
    if (!row) return { error: 'Bu markaya atanmış değilsiniz.' };
    if (requireActive && row.AktifMi === false) return { error: 'Bu SaticiMarka ataması pasif.' };
    return { id: row.SaticiMarkaId, markaId: row.MarkaId, saticiId: row.SaticiId };
  }

  if (!Number.isFinite(adminTargetSaticiId)) return { error: 'Admin için MarkaId ile birlikte SaticiId gereklidir.' };
  const r = await pool.query(`
    SELECT "SaticiMarkaId", "SaticiId", "MarkaId", "AktifMi"
    FROM "SaticiMarka" WHERE "MarkaId" = $1 AND "SaticiId" = $2
    LIMIT 1
  `, [Number(bodyMarkaId), Number(adminTargetSaticiId)]);
  const row = r.rows[0];
  if (!row) return { error: 'Bu satıcı için böyle bir marka ataması yok.' };
  if (requireActive && row.AktifMi === false) return { error: 'Bu SaticiMarka ataması pasif.' };
  return { id: row.SaticiMarkaId, markaId: row.MarkaId, saticiId: row.SaticiId };
}

/* ---------- GET: benzersiz ModelTuru (turler) ---------- */
router.get('/turler', async (req, res) => {
  try {
    const pool = getPool();
    const result = await pool.query(`
      SELECT DISTINCT "ModelTuru" 
      FROM "Model" 
      WHERE "ModelTuru" IS NOT NULL AND "ModelTuru" != ''
      ORDER BY "ModelTuru"
    `);
    res.json(result.rows.map(row => row.ModelTuru));
  } catch (err) {
    console.error('ModelTuru listeleme hatası:', err);
    res.status(500).json({ message: 'ModelTuru listeleme hatası', error: err.message });
  }
});

/* ---------- GET: benzersiz ModelAdi ---------- */
router.get('/unique-modeladi', cacheMiddleware, async (req, res) => {
  try {
    const user = tryDecodeUser(req);
    const pool = getPool();

    const markaIdParam = req.query.markaId ?? req.query.MarkaId;
    const saticiIdParam = req.query.saticiId ?? req.query.SaticiId;

    let query = `
      SELECT DISTINCT mo."ModelAdi"
      FROM "Model" mo
      JOIN "SaticiMarka" sm ON sm."SaticiMarkaId" = mo."SaticiMarkaId"
    `;
    const params = [];
    const conds = [];
    let paramIndex = 1;

    if (user?.role === 'satici') {
      conds.push(`sm."SaticiId" = $${paramIndex}`);
      params.push(Number(user.saticiId));
      paramIndex++;
    } else if (user?.role === 'admin') {
      if (saticiIdParam != null && saticiIdParam !== '') {
        conds.push(`sm."SaticiId" = $${paramIndex}`);
        params.push(Number(saticiIdParam));
        paramIndex++;
      }
    }

    if (markaIdParam != null && markaIdParam !== '') {
      conds.push(`sm."MarkaId" = $${paramIndex}`);
      params.push(Number(markaIdParam));
      paramIndex++;
    }

    if (conds.length) query += ` WHERE ` + conds.join(' AND ');
    query += ` ORDER BY mo."ModelAdi"`;

    const result = await pool.query(query, params);
    res.json(result.rows.map(row => row.ModelAdi));
  } catch (err) {
    res.status(500).json({ message: 'ModelAdi listeleme hatası', error: err.message });
  }
});

/* ---------- GET: liste ---------- */
router.get('/', cacheMiddleware, async (req, res) => {
  try {
    const user = tryDecodeUser(req);
    const pool = getPool();
    const modelAdi = req.query.modelAdi;

    let query = `
      SELECT 
        mo."ModelId", mo."ModelAdi", mo."GorselUrl", mo."ModelTuru", mo."SaticiMarkaId",
        sm."SaticiId", sm."MarkaId", sm."AktifMi",
        m."MarkaAdi"
      FROM "Model" mo
      JOIN "SaticiMarka" sm ON sm."SaticiMarkaId" = mo."SaticiMarkaId"
      JOIN "Marka" m        ON m."MarkaId"       = sm."MarkaId"
    `;
    const params = [];
    const conds = [];
    let paramIndex = 1;

    if (modelAdi) {
      conds.push(`mo."ModelAdi" = $${paramIndex}`);
      params.push(modelAdi);
      paramIndex++;
    }

    if (user?.role === 'satici') {
      conds.push(`sm."SaticiId" = $${paramIndex}`);
      params.push(Number(user.saticiId));
      paramIndex++;
    } else if (user?.role === 'admin') {
      const sidParam = req.query.saticiId ?? req.query.SaticiId;
      if (sidParam != null && sidParam !== '') {
        conds.push(`sm."SaticiId" = $${paramIndex}`);
        params.push(Number(sidParam));
        paramIndex++;
      }
    }

    const markaIdParam = req.query.markaId ?? req.query.MarkaId;
    if (markaIdParam != null && markaIdParam !== '') {
      conds.push(`sm."MarkaId" = $${paramIndex}`);
      params.push(Number(markaIdParam));
      paramIndex++;
    }

    if (conds.length) query += ` WHERE ` + conds.join(' AND ');
    query += ` ORDER BY mo."ModelAdi" ASC`;

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Model listeleme hatası', error: err.message });
  }
});

/* ---------- GET: by id ---------- */
router.get('/:id', cacheMiddleware, async (req, res) => {
  try {
    const user = tryDecodeUser(req);
    const pool = getPool();

    let query = `
      SELECT 
        mo."ModelId", mo."ModelAdi", mo."GorselUrl", mo."ModelTuru", mo."SaticiMarkaId",
        sm."SaticiId", sm."MarkaId", sm."AktifMi",
        m."MarkaAdi"
      FROM "Model" mo
      JOIN "SaticiMarka" sm ON sm."SaticiMarkaId" = mo."SaticiMarkaId"
      JOIN "Marka" m        ON m."MarkaId"       = sm."MarkaId"
      WHERE mo."ModelId" = $1
    `;
    const params = [req.params.id];
    let paramIndex = 2;

    if (user?.role === 'satici') {
      query += ` AND sm."SaticiId" = $${paramIndex}`;
      params.push(Number(user.saticiId));
      paramIndex++;
    } else if (user?.role === 'admin') {
      const sidParam = req.query.saticiId ?? req.query.SaticiId;
      if (sidParam != null && sidParam !== '') {
        query += ` AND sm."SaticiId" = $${paramIndex}`;
        params.push(Number(sidParam));
        paramIndex++;
      }
    }

    const result = await pool.query(query, params);
    if (!result.rows.length) return res.status(404).json({ message: 'Model bulunamadı' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ message: 'Model getirme hatası', error: err.message });
  }
});

/* ---------- POST: ekle ---------- */
router.post('/', authRequired, saticiYetkisi, async (req, res) => {
  try {
    const { ModelAdi, GorselUrl, ModelTuru } = req.body ?? {};
    const SaticiMarkaIdRaw = req.body?.SaticiMarkaId;
    const MarkaIdRaw = req.body?.MarkaId;
    const SaticiIdRaw = req.body?.SaticiId;

    if (!ModelAdi || !ModelTuru) return res.status(400).json({ message: 'ModelAdi ve ModelTuru zorunludur' });

    const pool = getPool();
    const sellerScopedId = Number.isFinite(req.scopedSaticiId) ? Number(req.scopedSaticiId) : null;
    const adminTargetSaticiId = !sellerScopedId && Number.isFinite(Number(SaticiIdRaw)) ? Number(SaticiIdRaw) : null;

    const resolved = await resolveSaticiMarkaId(pool, {
      sellerScopedId,
      bodySaticiMarkaId: Number.isFinite(Number(SaticiMarkaIdRaw)) ? Number(SaticiMarkaIdRaw) : null,
      bodyMarkaId: Number.isFinite(Number(MarkaIdRaw)) ? Number(MarkaIdRaw) : null,
      adminTargetSaticiId,
      requireActive: true,
    });
    if (resolved.error) return res.status(403).json({ message: resolved.error });

    const ins = await pool.query(`
      INSERT INTO "Model" ("ModelAdi", "GorselUrl", "ModelTuru", "SaticiMarkaId")
      VALUES ($1, $2, $3, $4)
      RETURNING "ModelId", "ModelAdi", "GorselUrl", "ModelTuru", "SaticiMarkaId"
    `, [
      String(ModelAdi).trim(),
      GorselUrl ? String(GorselUrl).trim() : null,
      String(ModelTuru).trim(),
      resolved.id
    ]);

    // Cache invalidation
    clearCacheByPattern('^/model');

    res.status(201).json({ message: 'Model eklendi', record: ins.rows[0] });
  } catch (err) {
    res.status(500).json({ message: 'Model ekleme hatası', error: String(err?.message || err) });
  }
});

/* ---------- PUT: güncelle ---------- */
router.put('/:id', authRequired, saticiYetkisi, async (req, res) => {
  try {
    const pool = getPool();
    const id = Number(req.params.id);
    const sellerScopedId = Number.isFinite(req.scopedSaticiId) ? Number(req.scopedSaticiId) : null;

    if (Number.isFinite(sellerScopedId)) {
      const own = await pool.query(`
        SELECT 1
        FROM "Model" mo
        JOIN "SaticiMarka" sm ON sm."SaticiMarkaId" = mo."SaticiMarkaId"
        WHERE mo."ModelId" = $1 AND sm."SaticiId" = $2
      `, [id, sellerScopedId]);
      if (!own.rows.length) return res.status(403).json({ message: 'Bu modeli güncelleme yetkiniz yok' });
    }

    // hedef SaticiMarkaId?
    let targetSaticiMarkaId = null;
    if (req.body.SaticiMarkaId != null || req.body.MarkaId != null || req.body.SaticiId != null) {
      const adminTargetSaticiId = !Number.isFinite(sellerScopedId) && Number.isFinite(Number(req.body.SaticiId))
        ? Number(req.body.SaticiId) : null;

      const resolved = await resolveSaticiMarkaId(pool, {
        sellerScopedId,
        bodySaticiMarkaId: Number.isFinite(Number(req.body.SaticiMarkaId)) ? Number(req.body.SaticiMarkaId) : null,
        bodyMarkaId: Number.isFinite(Number(req.body.MarkaId)) ? Number(req.body.MarkaId) : null,
        adminTargetSaticiId,
        requireActive: true,
      });
      if (resolved.error) return res.status(403).json({ message: resolved.error });
      targetSaticiMarkaId = resolved.id;
    }

    const sets = [];
    const params = [];
    let paramIndex = 1;

    if (req.body.ModelAdi != null) {
      sets.push(`"ModelAdi" = $${paramIndex}`);
      params.push(String(req.body.ModelAdi).trim());
      paramIndex++;
    }
    if (req.body.GorselUrl !== undefined) {
      sets.push(`"GorselUrl" = $${paramIndex}`);
      params.push(req.body.GorselUrl ? String(req.body.GorselUrl).trim() : null);
      paramIndex++;
    }
    if (req.body.ModelTuru != null) {
      sets.push(`"ModelTuru" = $${paramIndex}`);
      params.push(String(req.body.ModelTuru).trim());
      paramIndex++;
    }
    if (targetSaticiMarkaId != null) {
      sets.push(`"SaticiMarkaId" = $${paramIndex}`);
      params.push(targetSaticiMarkaId);
      paramIndex++;
    }

    if (sets.length === 0) return res.status(400).json({ message: 'Güncellenecek alan belirtilmedi' });

    params.push(id);
    const query = `UPDATE "Model" SET ${sets.join(', ')} WHERE "ModelId" = $${paramIndex}`;
    const result = await pool.query(query, params);
    if (result.rowCount === 0) return res.status(404).json({ message: 'Model bulunamadı' });

    // Cache invalidation
    clearCacheByPattern('^/model');

    res.json({ message: 'Model güncellendi' });
  } catch (err) {
    res.status(500).json({ message: 'Model güncelleme hatası', error: String(err?.message || err) });
  }
});

/* ---------- DELETE ---------- */
router.delete('/:id', authRequired, saticiYetkisi, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const pool = getPool();

    if (Number.isFinite(req.scopedSaticiId)) {
      const sid = Number(req.scopedSaticiId);
      const result = await pool.query(`
        DELETE FROM "Model"
        WHERE "ModelId" = $1
          AND EXISTS (
            SELECT 1
            FROM "Model" mo
            JOIN "SaticiMarka" sm ON sm."SaticiMarkaId" = mo."SaticiMarkaId"
            WHERE mo."ModelId" = $1 AND sm."SaticiId" = $2
          )
      `, [id, sid]);

      if (result.rowCount === 0) return res.status(404).json({ message: 'Model bulunamadı veya yetkiniz yok' });

      // Cache invalidation
      clearCacheByPattern('^/model');

      return res.json({ message: 'Model silindi' });
    }

    const result = await pool.query('DELETE FROM "Model" WHERE "ModelId" = $1', [id]);
    if (result.rowCount === 0) return res.status(404).json({ message: 'Model bulunamadı' });

    // Cache invalidation
    clearCacheByPattern('^/model');

    res.json({ message: 'Model silindi' });
  } catch (err) {
    res.status(500).json({ message: 'Model silme hatası', error: err.message });
  }
});

module.exports = router;
