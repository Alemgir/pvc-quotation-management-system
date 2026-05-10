// routes/renk.js — PostgreSQL version
const express = require('express');
const router = express.Router();
const { getPool } = require('../db');

// RBAC yardımcıları
const { authRequired, saticiYetkisi } = require('../middlewares/authMiddleware');
const { getTokenFromReq, verifyToken } = require('../services/auth');
const { cacheMiddleware, clearCacheByPattern } = require('../middlewares/cacheMiddleware');

/** Opsiyonel JWT decode: GET'lerde eski davranışı korumak için */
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

/* ---------------------------
   GET: Tüm Renk kayıtları
---------------------------- */
router.get('/', cacheMiddleware, async (req, res) => {
  try {
    const user = tryDecodeUser(req);
    const pool = getPool();

    let query = 'SELECT * FROM "Renk"';
    const params = [];
    let paramIndex = 1;

    if (user?.role === 'satici') {
      query += ` WHERE "SaticiId" = $${paramIndex}`;
      params.push(Number(user.saticiId));
      paramIndex++;
    } else if (user?.role === 'admin') {
      const sidParam = req.query.saticiId ?? req.query.SaticiId;
      if (sidParam != null && sidParam !== '') {
        query += ` WHERE "SaticiId" = $${paramIndex}`;
        params.push(Number(sidParam));
        paramIndex++;
      }
    }
    // anonim: filtre yok

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Renk listeleme hatası', error: err.message });
  }
});

/* ---------------------------
   GET: Renk by ID
---------------------------- */
router.get('/:id', cacheMiddleware, async (req, res) => {
  try {
    const user = tryDecodeUser(req);
    const pool = getPool();

    let query = 'SELECT * FROM "Renk" WHERE "RenkId" = $1';
    const params = [req.params.id];
    let paramIndex = 2;

    if (user?.role === 'satici') {
      query += ` AND "SaticiId" = $${paramIndex}`;
      params.push(Number(user.saticiId));
      paramIndex++;
    } else if (user?.role === 'admin') {
      const sidParam = req.query.saticiId ?? req.query.SaticiId;
      if (sidParam != null && sidParam !== '') {
        query += ` AND "SaticiId" = $${paramIndex}`;
        params.push(Number(sidParam));
        paramIndex++;
      }
    }

    const result = await pool.query(query, params);
    if (result.rows.length === 0)
      return res.status(404).json({ message: 'Renk bulunamadı' });

    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ message: 'Renk getirme hatası', error: err.message });
  }
});

/* ---------------------------
   POST: Yeni Renk
---------------------------- */
router.post('/', authRequired, saticiYetkisi, async (req, res) => {
  try {
    const { RenkAdi, EkFiyat, SaticiId } = req.body;

    const sid = Number.isFinite(req.scopedSaticiId) ? req.scopedSaticiId : SaticiId;
    if (!RenkAdi || sid == null) {
      return res.status(400).json({ message: 'RenkAdi ve SaticiId zorunlu' });
    }

    const pool = getPool();
    const result = await pool.query(
      `INSERT INTO "Renk" ("RenkAdi", "EkFiyat", "SaticiId") 
       VALUES ($1, $2, $3)
       RETURNING "RenkId"`,
      [RenkAdi, Number(EkFiyat ?? 0), Number(sid)]
    );

    // Cache invalidation
    clearCacheByPattern('^/renk');

    res.status(201).json({ message: 'Renk eklendi', RenkId: result.rows[0].RenkId });
  } catch (err) {
    res.status(500).json({ message: 'Renk ekleme hatası', error: err.message });
  }
});

/* ---------------------------
   PUT: Renk güncelle
---------------------------- */
router.put('/:id', authRequired, saticiYetkisi, async (req, res) => {
  try {
    const { RenkAdi, EkFiyat } = req.body;
    const id = Number(req.params.id);
    const isSeller = Number.isFinite(req.scopedSaticiId);

    if (!RenkAdi) {
      return res.status(400).json({ message: 'RenkAdi zorunlu' });
    }

    const pool = getPool();
    let query = `UPDATE "Renk" SET "RenkAdi" = $1, "EkFiyat" = $2 WHERE "RenkId" = $3`;
    const params = [RenkAdi, Number(EkFiyat ?? 0), id];

    if (isSeller) {
      query += ` AND "SaticiId" = $4`;
      params.push(Number(req.scopedSaticiId));
    }

    const result = await pool.query(query, params);
    if (result.rowCount === 0)
      return res.status(404).json({ message: 'Renk bulunamadı veya yetkiniz yok' });

    // Cache invalidation
    clearCacheByPattern('^/renk');

    res.json({ message: 'Renk güncellendi' });
  } catch (err) {
    res.status(500).json({ message: 'Renk güncelleme hatası', error: err.message });
  }
});

/* ---------------------------
   DELETE
---------------------------- */
router.delete('/:id', authRequired, saticiYetkisi, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const isSeller = Number.isFinite(req.scopedSaticiId);

    const pool = getPool();
    let query = `DELETE FROM "Renk" WHERE "RenkId" = $1`;
    const params = [id];

    if (isSeller) {
      query += ` AND "SaticiId" = $2`;
      params.push(Number(req.scopedSaticiId));
    }

    const result = await pool.query(query, params);
    if (result.rowCount === 0)
      return res.status(404).json({ message: 'Renk bulunamadı veya yetkiniz yok' });

    // Cache invalidation
    clearCacheByPattern('^/renk');

    res.json({ message: 'Renk silindi' });
  } catch (err) {
    res.status(500).json({ message: 'Renk silme hatası', error: err.message });
  }
});

module.exports = router;
