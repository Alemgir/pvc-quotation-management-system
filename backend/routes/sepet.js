// routes/sepet.js — PostgreSQL version
const express = require('express');
const router = express.Router();
const { getPool } = require('../db');

/* ---------------------------------------------------
 * Helpers
 * --------------------------------------------------- */
async function columnExists(pool, tableName, columnName) {
  try {
    const r = await pool.query(
      `SELECT 1 FROM information_schema.columns WHERE table_name = $1 AND column_name = $2`,
      [tableName, columnName]
    );
    return r.rows.length > 0;
  } catch {
    return false;
  }
}

// Sepet toplamını (SonTutar) yeniden hesaplar
async function recalcCartTotal(client, sepetId) {
  const q = await client.query(`
    UPDATE "Sepet"
    SET "SonTutar" = (
      SELECT COALESCE(SUM(COALESCE("ToplamFiyat",0)),0)
      FROM "Siparisler" WHERE "SepetId" = $1
    )
    WHERE "SepetId" = $1
    RETURNING "SonTutar"
  `, [sepetId]);
  return Number(q.rows[0]?.SonTutar ?? 0);
}

/* ---------------------------------------------------
 * GET all Sepet
 * --------------------------------------------------- */
router.get('/', async (_req, res) => {
  try {
    const pool = getPool();
    const result = await pool.query('SELECT * FROM "Sepet"');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Sepet listeleme hatası', error: String(err?.message || err) });
  }
});

/* ---------------------------------------------------
 * GET Sepet by ID
 * --------------------------------------------------- */
router.get('/:id', async (req, res) => {
  try {
    const sepetId = parseInt(req.params.id, 10);
    if (isNaN(sepetId)) return res.status(400).json({ message: 'Geçersiz SepetId' });

    const pool = getPool();
    const result = await pool.query('SELECT * FROM "Sepet" WHERE "SepetId" = $1', [sepetId]);

    if (!result.rows.length) return res.status(404).json({ message: 'Sepet bulunamadı' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ message: 'Sepet getirme hatası', error: String(err?.message || err) });
  }
});

/* ---------------------------------------------------
 * POST new / ensure + link
 * --------------------------------------------------- */
router.post('/', async (req, res) => {
  const pool = getPool();
  const client = await pool.connect();

  try {
    const { SepetId, MusteriId, SiparisId, TeklifId, KarYuzdesi, SonTutar } = req.body || {};
    await client.query('BEGIN');

    let sepetId = Number(SepetId);
    let created = false;

    // 1) Varsa verilen SepetId gerçekten var mı?
    if (Number.isFinite(sepetId) && sepetId > 0) {
      const chk = await client.query('SELECT 1 FROM "Sepet" WHERE "SepetId" = $1', [sepetId]);
      if (!chk.rows.length) sepetId = NaN;
    }

    // 2) Yoksa: aktif sepeti bul/oluştur
    if (!Number.isFinite(sepetId) || sepetId <= 0) {
      const hasMusteriIdCol = await columnExists(pool, 'Sepet', 'MusteriId');
      const hasDurumCol = await columnExists(pool, 'Sepet', 'Durum');
      const hasOlustCol = await columnExists(pool, 'Sepet', 'OlusturmaTarihi');

      const mid = Number(MusteriId);
      if (hasMusteriIdCol && hasDurumCol && Number.isFinite(mid)) {
        const mevcut = await client.query(`
          SELECT "SepetId"
          FROM "Sepet"
          WHERE "MusteriId" = $1 AND "Durum" = 'Aktif'
          ORDER BY "SepetId" DESC
          LIMIT 1
        `, [mid]);

        if (mevcut.rows[0]?.SepetId) {
          sepetId = mevcut.rows[0].SepetId;
        } else {
          const insertQuery = hasOlustCol
            ? `INSERT INTO "Sepet" ("MusteriId", "Durum", "OlusturmaTarihi") VALUES ($1, 'Aktif', NOW()) RETURNING "SepetId"`
            : `INSERT INTO "Sepet" ("MusteriId", "Durum") VALUES ($1, 'Aktif') RETURNING "SepetId"`;
          const q = await client.query(insertQuery, [mid]);
          sepetId = q.rows[0].SepetId;
          created = true;
        }
      } else {
        const ins = await client.query(`
          INSERT INTO "Sepet" ("TeklifId", "KarYuzdesi", "SonTutar")
          VALUES ($1, $2, $3)
          RETURNING "SepetId"
        `, [TeklifId ?? null, KarYuzdesi ?? 0, SonTutar ?? 0]);
        sepetId = ins.rows[0].SepetId;
        created = true;
      }
    } else {
      // Opsiyonel alanlar verildiyse güncelle
      if (TeklifId != null || KarYuzdesi != null || SonTutar != null) {
        await client.query(`
          UPDATE "Sepet"
          SET "TeklifId" = $1, "KarYuzdesi" = $2, "SonTutar" = $3
          WHERE "SepetId" = $4
        `, [TeklifId ?? null, KarYuzdesi ?? 0, SonTutar ?? 0, sepetId]);
      }
    }

    // 3) Siparişi sepete bağla (opsiyonel)
    const sipId = Number(SiparisId);
    if (Number.isFinite(sipId) && sipId > 0) {
      await client.query(`UPDATE "Siparisler" SET "SepetId" = $1 WHERE "SiparisId" = $2`, [sepetId, sipId]);
    }

    // 4) Sepet SonTutar hesapla
    const envKar = Number(process.env.KAR_YUZDE) || 0;
    const karToSet = (KarYuzdesi != null && !isNaN(Number(KarYuzdesi))) ? Number(KarYuzdesi) : envKar;

    const sumQ = await client.query(`
      SELECT SUM(COALESCE("ToplamFiyat",0)) AS "T" FROM "Siparisler" WHERE "SepetId" = $1
    `, [sepetId]);
    const sonTutarCalc = Number(sumQ.rows[0]?.T || 0);

    await client.query(`
      UPDATE "Sepet"
      SET "KarYuzdesi" = $1, "SonTutar" = $2, "TeklifId" = COALESCE($3, "TeklifId")
      WHERE "SepetId" = $4
    `, [karToSet, sonTutarCalc, (TeklifId != null && !isNaN(Number(TeklifId))) ? Number(TeklifId) : null, sepetId]);

    await client.query('COMMIT');
    res.status(created ? 201 : 200).json({
      message: created ? 'Sepet eklendi' : 'Sepet mevcut',
      SepetId: sepetId,
      SiparisId: Number.isFinite(sipId) ? sipId : null
    });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ message: 'Sepet ekleme/bağlama hatası', error: String(err?.message || err) });
  } finally {
    client.release();
  }
});

/* ---------------------------------------------------
 * PUT update Sepet
 * --------------------------------------------------- */
router.put('/:id', async (req, res) => {
  try {
    const sepetId = parseInt(req.params.id, 10);
    if (isNaN(sepetId)) return res.status(400).json({ message: 'Geçersiz SepetId' });

    const { TeklifId, KarYuzdesi, SonTutar } = req.body || {};
    const pool = getPool();
    const result = await pool.query(`
      UPDATE "Sepet"
      SET "TeklifId" = $1, "KarYuzdesi" = $2, "SonTutar" = $3
      WHERE "SepetId" = $4
    `, [TeklifId ?? null, KarYuzdesi ?? 0, SonTutar ?? 0, sepetId]);

    if (!result.rowCount) return res.status(404).json({ message: 'Sepet bulunamadı' });
    res.json({ message: 'Sepet güncellendi' });
  } catch (err) {
    res.status(500).json({ message: 'Sepet güncelleme hatası', error: String(err?.message || err) });
  }
});

/* ---------------------------------------------------
 * DELETE Sepet (CASCADE ile bağlı siparişler gider)
 * --------------------------------------------------- */
router.delete('/:id', async (req, res) => {
  try {
    const sepetId = parseInt(req.params.id, 10);
    if (isNaN(sepetId)) return res.status(400).json({ message: 'Geçersiz SepetId' });

    const pool = getPool();
    const del = await pool.query(`DELETE FROM "Sepet" WHERE "SepetId" = $1`, [sepetId]);

    if (!del.rowCount) return res.status(404).json({ message: 'Sepet bulunamadı' });
    res.json({ message: 'Sepet silindi (CASCADE)', SepetId: sepetId, deleted: true });
  } catch (err) {
    if (err?.code === '23503') {
      return res.status(409).json({ message: 'FK kısıtı engelliyor. Siparisler→Sepet FK\'sini ON DELETE CASCADE yapın.', error: String(err?.message || err) });
    }
    res.status(500).json({ message: 'Sepet silme hatası', error: String(err?.message || err) });
  }
});

/* ---------------------------------------------------
 * Tek kalem sil: DELETE /sepet/:sepetId/item/:siparisId
 * --------------------------------------------------- */
router.delete('/:sepetId/item/:siparisId', async (req, res) => {
  const pool = getPool();
  const client = await pool.connect();

  try {
    const sepetId = parseInt(req.params.sepetId, 10);
    const siparisId = parseInt(req.params.siparisId, 10);
    if (isNaN(sepetId) || isNaN(siparisId))
      return res.status(400).json({ message: 'Geçersiz id' });

    await client.query('BEGIN');

    const del = await client.query(`
      DELETE FROM "Siparisler"
      WHERE "SiparisId" = $1 AND "SepetId" = $2
    `, [siparisId, sepetId]);

    if (!del.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Sipariş bulunamadı' });
    }

    const newTotal = await recalcCartTotal(client, sepetId);
    await client.query('COMMIT');

    res.json({ message: 'Sipariş silindi', SepetId: sepetId, SiparisId: siparisId, sonTutar: newTotal });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ message: 'Sepetten sipariş silme hatası', error: String(err?.message || err) });
  } finally {
    client.release();
  }
});

/* ---------------------------------------------------
 * Birkaç kalemi sil: POST /sepet/:sepetId/items/delete
 * --------------------------------------------------- */
router.post('/:sepetId/items/delete', async (req, res) => {
  const pool = getPool();
  const client = await pool.connect();

  try {
    const sepetId = parseInt(req.params.sepetId, 10);
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.map((n) => Number(n)).filter(Number.isFinite) : [];
    if (isNaN(sepetId) || ids.length === 0) {
      return res.status(400).json({ message: 'Geçersiz sepetId veya ids' });
    }

    await client.query('BEGIN');

    // Dinamik parametre listesi
    const placeholders = ids.map((_, i) => `$${i + 2}`).join(',');
    const del = await client.query(
      `DELETE FROM "Siparisler" WHERE "SepetId" = $1 AND "SiparisId" IN (${placeholders})`,
      [sepetId, ...ids]
    );

    const newTotal = await recalcCartTotal(client, sepetId);
    await client.query('COMMIT');

    res.json({ message: 'Seçili siparişler silindi', SepetId: sepetId, silinen: del.rowCount || 0, sonTutar: newTotal });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ message: 'Toplu sipariş silme hatası', error: String(err?.message || err) });
  } finally {
    client.release();
  }
});

/* ---------------------------------------------------
 * ensure-active
 * --------------------------------------------------- */
router.post('/ensure-active', async (req, res) => {
  try {
    const pool = getPool();
    const musterIdFromBody = Number(req.body?.MusteriId);
    const hasMusteriIdCol = await columnExists(pool, 'Sepet', 'MusteriId');
    const hasDurumCol = await columnExists(pool, 'Sepet', 'Durum');
    const hasOlustCol = await columnExists(pool, 'Sepet', 'OlusturmaTarihi');

    if (hasMusteriIdCol && hasDurumCol && Number.isFinite(musterIdFromBody)) {
      const mevcut = await pool.query(`
        SELECT "SepetId"
        FROM "Sepet"
        WHERE "MusteriId" = $1 AND "Durum" = 'Aktif'
        ORDER BY "SepetId" DESC
        LIMIT 1
      `, [musterIdFromBody]);

      if (mevcut.rows[0]?.SepetId) {
        return res.json({ SepetId: mevcut.rows[0].SepetId, created: false });
      }

      const insertQuery = hasOlustCol
        ? `INSERT INTO "Sepet" ("MusteriId", "Durum", "OlusturmaTarihi") VALUES ($1, 'Aktif', NOW()) RETURNING "SepetId"`
        : `INSERT INTO "Sepet" ("MusteriId", "Durum") VALUES ($1, 'Aktif') RETURNING "SepetId"`;
      const insert = await pool.query(insertQuery, [musterIdFromBody]);
      return res.json({ SepetId: insert.rows[0].SepetId, created: true });
    }

    const fallback = await pool.query(`
      INSERT INTO "Sepet" DEFAULT VALUES
      RETURNING "SepetId"
    `);
    res.json({ SepetId: fallback.rows[0].SepetId, created: true, fallback: true });
  } catch (err) {
    res.status(500).json({ message: 'Aktif sepet alınamadı/oluşturulamadı', error: String(err?.message || err) });
  }
});

/* ---------------------------------------------------
 * close
 * --------------------------------------------------- */
router.post('/:id/close', async (req, res) => {
  try {
    const sepetId = parseInt(req.params.id, 10);
    if (isNaN(sepetId)) return res.status(400).json({ message: 'Geçersiz SepetId' });

    const pool = getPool();
    const hasDurumCol = await columnExists(pool, 'Sepet', 'Durum');

    if (!hasDurumCol) {
      return res.json({ message: 'Sepet kapatıldı (Durum kolonu yok - no-op)', noOp: true });
    }

    const upd = await pool.query(`UPDATE "Sepet" SET "Durum" = 'Kapalı' WHERE "SepetId" = $1`, [sepetId]);

    if (!upd.rowCount) return res.status(404).json({ message: 'Sepet bulunamadı' });
    res.json({ message: 'Sepet kapatıldı', SepetId: sepetId });
  } catch (err) {
    res.status(500).json({ message: 'Sepet kapatma hatası', error: String(err?.message || err) });
  }
});

/* ---------------------------------------------------
 * POST /sepet/:id/clear → tek DELETE (CASCADE)
 * --------------------------------------------------- */
router.post('/:id/clear', async (req, res) => {
  try {
    const sepetId = parseInt(req.params.id, 10);
    if (isNaN(sepetId)) return res.status(400).json({ message: 'Geçersiz SepetId' });

    const pool = getPool();
    const del = await pool.query(`DELETE FROM "Sepet" WHERE "SepetId" = $1`, [sepetId]);

    if (!del.rowCount) {
      return res.status(404).json({ message: 'Sepet bulunamadı veya silinemedi' });
    }

    res.json({ message: 'Sepet temizlendi (CASCADE)', SepetId: sepetId, deleted: true });
  } catch (err) {
    if (err?.code === '23503') {
      return res.status(409).json({ message: 'FK kısıtı engelliyor. Siparisler→Sepet FK\'sini ON DELETE CASCADE yapın.', error: String(err?.message || err) });
    }
    res.status(500).json({ message: 'Sepet temizleme/silme hatası', error: String(err?.message || err) });
  }
});

module.exports = router;
