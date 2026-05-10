const express = require('express');
const router = express.Router();
const { getPool } = require('../db');

/** GET /lokasyon/sehirler
 *  Tüm şehirleri döner. Opsiyonel arama: ?q=
 */
router.get('/sehirler', async (req, res) => {
  try {
    const pool = getPool();
    const q = (req.query.q || '').trim();

    if (q) {
      const result = await pool.query(
        `SELECT "SehirId", "SehirAdi"
         FROM "Sehir"
         WHERE "SehirAdi" ILIKE $1
         ORDER BY "SehirAdi"`,
        [`%${q}%`]
      );
      return res.json(result.rows);
    }

    const result = await pool.query(`
      SELECT "SehirId", "SehirAdi"
      FROM "Sehir"
      ORDER BY "SehirAdi"
    `);
    res.json(result.rows);
  } catch (err) {
    console.error('[lokasyon] sehirler hata:', err);
    res.status(500).json({ message: 'Şehirler getirme hatası', error: err.message });
  }
});

/** GET /lokasyon/ilceler
 *  Belirli bir şehrin ilçelerini döner. Zorunlu: ?sehirId=
 *  Opsiyonel arama: ?q=
 */
router.get('/ilceler', async (req, res) => {
  try {
    const sehirId = Number(req.query.sehirId);
    const q = (req.query.q || '').trim();

    if (!sehirId || Number.isNaN(sehirId)) {
      return res.status(400).json({ message: 'sehirId zorunludur.' });
    }

    const pool = getPool();
    if (q) {
      const result = await pool.query(
        `SELECT "IlceId", "IlceAdi", "SehirId"
         FROM "Ilce"
         WHERE "SehirId" = $1 AND "IlceAdi" ILIKE $2
         ORDER BY "IlceAdi"`,
        [sehirId, `%${q}%`]
      );
      return res.json(result.rows);
    }

    const result = await pool.query(
      `SELECT "IlceId", "IlceAdi", "SehirId"
       FROM "Ilce"
       WHERE "SehirId" = $1
       ORDER BY "IlceAdi"`,
      [sehirId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('[lokasyon] ilceler hata:', err);
    res.status(500).json({ message: 'İlçeler getirme hatası', error: err.message });
  }
});

module.exports = router;
