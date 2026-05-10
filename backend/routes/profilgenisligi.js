const express = require('express');
const router = express.Router();
const { getPool } = require('../db');

// RBAC yardımcıları
const { authRequired, saticiYetkisi } = require('../middlewares/authMiddleware');
const { getTokenFromReq, verifyToken } = require('../services/auth');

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
   GET: Tüm ProfilGenisligi
---------------------------- */
router.get('/', async (req, res) => {
  try {
    const user = tryDecodeUser(req);
    const pool = getPool();

    let query = 'SELECT * FROM "ProfilGenisligi"';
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
    // anonim: filtre yok (eski davranış)

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'ProfilGenisligi listeleme hatası', error: err.message });
  }
});

/* ---------------------------
   GET by ID
---------------------------- */
router.get('/:id', async (req, res) => {
  try {
    const user = tryDecodeUser(req);
    const pool = getPool();

    let query = 'SELECT * FROM "ProfilGenisligi" WHERE "ProfilId" = $1';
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
      return res.status(404).json({ message: 'ProfilGenisligi bulunamadı' });

    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ message: 'ProfilGenisligi getirme hatası', error: err.message });
  }
});

/* ---------------------------
   POST new ProfilGenisligi
---------------------------- */
router.post('/', authRequired, saticiYetkisi, async (req, res) => {
  try {
    let { Genislik, EkFiyat, SaticiId } = req.body;

    const sid = Number.isFinite(req.scopedSaticiId) ? req.scopedSaticiId : SaticiId;
    if (sid == null) return res.status(400).json({ message: 'SaticiId zorunlu' });
    if (Genislik == null) return res.status(400).json({ message: 'Genislik (mm) zorunlu' });

    Genislik = Number(Genislik);
    EkFiyat = Number(EkFiyat ?? 0);

    const pool = getPool();
    await pool.query(
      `INSERT INTO "ProfilGenisligi" ("Genislik", "EkFiyat", "SaticiId") 
       VALUES ($1, $2, $3)`,
      [Genislik, EkFiyat, Number(sid)]
    );

    res.status(201).json({ message: 'ProfilGenisligi eklendi' });
  } catch (err) {
    res.status(500).json({ message: 'ProfilGenisligi ekleme hatası', error: err.message });
  }
});

/* ---------------------------
   PUT update ProfilGenisligi
---------------------------- */
router.put('/:id', authRequired, saticiYetkisi, async (req, res) => {
  try {
    let { Genislik, EkFiyat } = req.body;
    const id = Number(req.params.id);
    const isSeller = Number.isFinite(req.scopedSaticiId);

    if (Genislik == null) return res.status(400).json({ message: 'Genislik (mm) zorunlu' });
    Genislik = Number(Genislik);
    EkFiyat = Number(EkFiyat ?? 0);

    const pool = getPool();
    let query = `UPDATE "ProfilGenisligi" SET "Genislik" = $1, "EkFiyat" = $2 WHERE "ProfilId" = $3`;
    const params = [Genislik, EkFiyat, id];

    if (isSeller) {
      query += ` AND "SaticiId" = $4`;
      params.push(Number(req.scopedSaticiId));
    }

    const result = await pool.query(query, params);
    if (result.rowCount === 0)
      return res.status(404).json({ message: 'ProfilGenisligi bulunamadı veya yetkiniz yok' });

    res.json({ message: 'ProfilGenisligi güncellendi' });
  } catch (err) {
    res.status(500).json({ message: 'ProfilGenisligi güncelleme hatası', error: err.message });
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
    let query = `DELETE FROM "ProfilGenisligi" WHERE "ProfilId" = $1`;
    const params = [id];

    if (isSeller) {
      query += ` AND "SaticiId" = $2`;
      params.push(Number(req.scopedSaticiId));
    }

    const result = await pool.query(query, params);
    if (result.rowCount === 0)
      return res.status(404).json({ message: 'ProfilGenisligi bulunamadı veya yetkiniz yok' });

    res.json({ message: 'ProfilGenisligi silindi' });
  } catch (err) {
    res.status(500).json({ message: 'ProfilGenisligi silme hatası', error: err.message });
  }
});

module.exports = router;
