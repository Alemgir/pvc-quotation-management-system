// routes/marka.js — PostgreSQL version
const express = require('express');
const router = express.Router();
const { getPool } = require('../db');

// RBAC middleware ve token yardımcıları
const { authRequired, saticiYetkisi } = require('../middlewares/authMiddleware');
const { getTokenFromReq, verifyToken } = require('../services/auth');
const { cacheMiddleware, clearCacheByPattern } = require('../middlewares/cacheMiddleware');

/** Opsiyonel olarak JWT'yi decode eder; yoksa null döner */
function tryDecodeUser(req) {
  try {
    const t = getTokenFromReq(req);
    if (!t) return null;
    const p = verifyToken(t);
    return {
      role: String(p.role ?? p.Rol ?? '').toLowerCase(),
      saticiId: p.saticiId ?? p.SaticiId ?? null,
      isAdmin: String(p.role ?? p.Rol ?? '').toLowerCase() === 'admin',
    };
  } catch (_e) {
    return null;
  }
}

/** Marka adını normalize et */
function normalizeBrandInput(name) {
  const raw = String(name ?? '').trim().replace(/\s+/g, ' ');
  const upperTR = raw.toLocaleUpperCase('tr-TR');
  return { raw, upperTR };
}

/* GET /marka */
router.get('/', cacheMiddleware, async (req, res) => {
  try {
    const user = tryDecodeUser(req);
    const pool = getPool();

    let sid = null;
    if (user?.role === 'satici') {
      sid = Number(user.saticiId);
    } else {
      const qpSid = req.query.saticiId ?? req.query.SaticiId;
      if (qpSid != null && qpSid !== '') sid = Number(qpSid);
    }

    if (Number.isFinite(sid) && sid > 0) {
      const r = await pool.query(`
        SELECT
          m."MarkaId",
          m."MarkaAdi",
          m."EkFiyat",
          sm."SaticiMarkaId",
          sm."MaxTeslimGunu",
          sm."AktifMi" AS "AtamaAktif",
          CASE WHEN sm."SaticiMarkaId" IS NULL THEN false ELSE true END AS "Assigned"
        FROM "Marka" m
        LEFT JOIN "SaticiMarka" sm
          ON sm."MarkaId" = m."MarkaId"
         AND sm."SaticiId" = $1
        ORDER BY m."MarkaAdi" ASC
      `, [sid]);
      return res.json(r.rows);
    }

    // Genel liste
    const r = await pool.query(`
      SELECT
        m."MarkaId",
        m."MarkaAdi",
        m."EkFiyat"
      FROM "Marka" m
      ORDER BY m."MarkaAdi" ASC
    `);
    res.json(r.rows);
  } catch (err) {
    res.status(500).json({ message: 'Marka listeleme hatası', error: err.message });
  }
});

/* GET /marka/:id */
router.get('/:id', cacheMiddleware, async (req, res) => {
  try {
    const user = tryDecodeUser(req);
    const pool = getPool();

    const id = Number(req.params.id);
    if (!Number.isFinite(id) || id <= 0) {
      return res.status(400).json({ message: 'Geçersiz MarkaId' });
    }

    let sid = null;
    if (user?.role === 'satici') {
      sid = Number(user.saticiId);
    } else {
      const qpSid = req.query.saticiId ?? req.query.SaticiId;
      if (qpSid != null && qpSid !== '') sid = Number(qpSid);
    }

    if (Number.isFinite(sid) && sid > 0) {
      const r = await pool.query(`
        SELECT
          m."MarkaId",
          m."MarkaAdi",
          m."EkFiyat",
          sm."SaticiMarkaId",
          sm."MaxTeslimGunu",
          sm."AktifMi" AS "AtamaAktif",
          CASE WHEN sm."SaticiMarkaId" IS NULL THEN false ELSE true END AS "Assigned"
        FROM "Marka" m
        LEFT JOIN "SaticiMarka" sm
          ON sm."MarkaId" = m."MarkaId"
         AND sm."SaticiId" = $1
        WHERE m."MarkaId" = $2
      `, [sid, id]);
      if (!r.rows.length) return res.status(404).json({ message: 'Marka bulunamadı' });
      return res.json(r.rows[0]);
    }

    const r = await pool.query(`
      SELECT m."MarkaId", m."MarkaAdi", m."EkFiyat"
      FROM "Marka" m
      WHERE m."MarkaId" = $1
    `, [id]);
    if (!r.rows.length) return res.status(404).json({ message: 'Marka bulunamadı' });
    res.json(r.rows[0]);
  } catch (err) {
    res.status(500).json({ message: 'Marka getirme hatası', error: err.message });
  }
});

/* POST /marka */
router.post('/', authRequired, saticiYetkisi, async (req, res) => {
  try {
    const user = tryDecodeUser(req);
    const { MarkaAdi, EkFiyat, MaxTeslimGunu } = req.body ?? {};

    if (!MarkaAdi) {
      return res.status(400).json({ message: 'MarkaAdi zorunludur' });
    }

    const pool = getPool();
    const { raw, upperTR } = normalizeBrandInput(MarkaAdi);

    // Global duplicate kontrolü
    const dup = await pool.query(`
      SELECT "MarkaId", "MarkaAdi", "EkFiyat"
      FROM "Marka"
      WHERE UPPER(TRIM("MarkaAdi")) = $1
      LIMIT 1
    `, [upperTR]);

    let markaId;
    if (dup.rows[0]) {
      markaId = dup.rows[0].MarkaId;
    } else {
      const ins = await pool.query(`
        INSERT INTO "Marka" ("MarkaAdi", "EkFiyat")
        VALUES ($1, $2)
        RETURNING "MarkaId", "MarkaAdi", "EkFiyat"
      `, [raw, Number(EkFiyat) || 0]);
      markaId = ins.rows[0].MarkaId;
    }

    // Satıcı ise → otomatik kendine atama
    if (user?.role === 'satici' && Number.isFinite(Number(user.saticiId)) && user.saticiId > 0) {
      const sid = Number(user.saticiId);

      const ex = await pool.query(`
        SELECT "SaticiMarkaId" FROM "SaticiMarka"
        WHERE "SaticiId" = $1 AND "MarkaId" = $2
        LIMIT 1
      `, [sid, markaId]);

      if (!ex.rows[0]) {
        await pool.query(`
          INSERT INTO "SaticiMarka" ("SaticiId", "MarkaId", "MaxTeslimGunu", "AktifMi")
          VALUES ($1, $2, $3, true)
        `, [sid, markaId, Number.isFinite(Number(MaxTeslimGunu)) ? Number(MaxTeslimGunu) : null]);
      }
    }

    const out = await pool.query(`SELECT "MarkaId", "MarkaAdi", "EkFiyat" FROM "Marka" WHERE "MarkaId" = $1`, [markaId]);

    clearCacheByPattern('^/marka');

    res.status(201).json({ message: dup.rows[0] ? 'Mevcut marka döndürüldü' : 'Marka eklendi', record: out.rows[0] });
  } catch (err) {
    res.status(500).json({ message: 'Marka ekleme hatası', error: err.message });
  }
});

/* PUT /marka/:id */
router.put('/:id', authRequired, saticiYetkisi, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id) || id <= 0) return res.status(400).json({ message: 'Geçersiz MarkaId' });

    const { MarkaAdi, EkFiyat } = req.body ?? {};
    if (MarkaAdi == null && EkFiyat == null) {
      return res.status(400).json({ message: 'Güncellenecek alan yok' });
    }

    const pool = getPool();
    const sets = [];
    const params = [];
    let paramIndex = 1;

    if (MarkaAdi != null) {
      const { raw, upperTR } = normalizeBrandInput(MarkaAdi);
      // Global çakışma kontrolü
      const dup = await pool.query(`
        SELECT 1 AS ok
        FROM "Marka"
        WHERE UPPER(TRIM("MarkaAdi")) = $1
          AND "MarkaId" <> $2
        LIMIT 1
      `, [upperTR, id]);
      if (dup.rows[0]) return res.status(409).json({ message: 'Bu marka adı zaten var.' });

      sets.push(`"MarkaAdi" = $${paramIndex}`);
      params.push(raw);
      paramIndex++;
    }

    if (EkFiyat != null) {
      sets.push(`"EkFiyat" = $${paramIndex}`);
      params.push(Number(EkFiyat) || 0);
      paramIndex++;
    }

    params.push(id);
    const result = await pool.query(`UPDATE "Marka" SET ${sets.join(', ')} WHERE "MarkaId" = $${paramIndex}`, params);

    if (result.rowCount === 0) return res.status(404).json({ message: 'Marka bulunamadı' });

    clearCacheByPattern('^/marka');

    res.json({ message: 'Marka güncellendi' });
  } catch (err) {
    res.status(500).json({ message: 'Marka güncelleme hatası', error: err.message });
  }
});

/* DELETE /marka/:id */
router.delete('/:id', authRequired, saticiYetkisi, async (req, res) => {
  const pool = getPool();
  const client = await pool.connect();

  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id) || id <= 0) return res.status(400).json({ message: 'Geçersiz MarkaId' });

    await client.query('BEGIN');

    await client.query(`DELETE FROM "SaticiMarka" WHERE "MarkaId" = $1`, [id]);
    const del = await client.query(`DELETE FROM "Marka" WHERE "MarkaId" = $1`, [id]);

    await client.query('COMMIT');

    if (del.rowCount === 0) return res.status(404).json({ message: 'Marka bulunamadı' });

    clearCacheByPattern('^/marka');

    res.json({ message: 'Marka silindi' });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ message: 'Marka silme hatası', error: err.message });
  } finally {
    client.release();
  }
});

/* POST /marka/assign */
router.post('/assign', authRequired, saticiYetkisi, async (req, res) => {
  try {
    const user = tryDecodeUser(req);
    const { SaticiId, MarkaId, MaxTeslimGunu, AktifMi } = req.body ?? {};
    const sid = Number(SaticiId);
    const mid = Number(MarkaId);

    if (!Number.isFinite(sid) || sid <= 0 || !Number.isFinite(mid) || mid <= 0) {
      return res.status(400).json({ message: 'Geçersiz SaticiId/MarkaId' });
    }
    if (user?.role === 'satici' && Number(user.saticiId) !== sid) {
      return res.status(403).json({ message: 'Kendi dışındaki satıcıya atama yapamazsınız' });
    }

    const pool = getPool();

    const ex = await pool.query(`
      SELECT "SaticiMarkaId" FROM "SaticiMarka"
      WHERE "SaticiId" = $1 AND "MarkaId" = $2
      LIMIT 1
    `, [sid, mid]);

    if (ex.rows[0]) {
      await pool.query(`
        UPDATE "SaticiMarka"
        SET "MaxTeslimGunu" = $1,
            "AktifMi" = $2
        WHERE "SaticiId" = $3 AND "MarkaId" = $4
      `, [
        Number.isFinite(Number(MaxTeslimGunu)) ? Number(MaxTeslimGunu) : null,
        typeof AktifMi === 'boolean' ? AktifMi : true,
        sid,
        mid
      ]);
    } else {
      await pool.query(`
        INSERT INTO "SaticiMarka" ("SaticiId", "MarkaId", "MaxTeslimGunu", "AktifMi")
        VALUES ($1, $2, $3, $4)
      `, [
        sid,
        mid,
        Number.isFinite(Number(MaxTeslimGunu)) ? Number(MaxTeslimGunu) : null,
        typeof AktifMi === 'boolean' ? AktifMi : true
      ]);
    }

    clearCacheByPattern('^/marka');

    res.json({ message: 'Atama kaydedildi' });
  } catch (err) {
    res.status(500).json({ message: 'Atama kaydetme hatası', error: err.message });
  }
});

/* DELETE /marka/assign */
router.delete('/assign', authRequired, saticiYetkisi, async (req, res) => {
  try {
    const user = tryDecodeUser(req);
    const SaticiId = req.body?.SaticiId ?? req.query?.SaticiId;
    const MarkaId = req.body?.MarkaId ?? req.query?.MarkaId;

    const sid = Number(SaticiId);
    const mid = Number(MarkaId);

    if (!Number.isFinite(sid) || sid <= 0 || !Number.isFinite(mid) || mid <= 0) {
      return res.status(400).json({ message: 'Geçersiz SaticiId/MarkaId' });
    }
    if (user?.role === 'satici' && Number(user.saticiId) !== sid) {
      return res.status(403).json({ message: 'Kendi dışındaki satıcıdan atama kaldıramazsınız' });
    }

    const pool = getPool();
    const del = await pool.query(`
      DELETE FROM "SaticiMarka"
      WHERE "SaticiId" = $1 AND "MarkaId" = $2
    `, [sid, mid]);

    if (del.rowCount === 0) return res.status(404).json({ message: 'Atama bulunamadı' });

    clearCacheByPattern('^/marka');

    res.json({ message: 'Atama kaldırıldı' });
  } catch (err) {
    res.status(500).json({ message: 'Atama kaldırma hatası', error: err.message });
  }
});

module.exports = router;
