const express = require('express');
const router = express.Router();
const { getPool } = require('../db');

// GET all Odeme
router.get('/', async (req, res) => {
  try {
    const pool = getPool();
    const result = await pool.query('SELECT * FROM "Odeme"');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Ödeme listeleme hatası', error: err.message });
  }
});

// GET Odeme by ID
router.get('/:id', async (req, res) => {
  try {
    const pool = getPool();
    const result = await pool.query(
      'SELECT * FROM "Odeme" WHERE "OdemeId" = $1',
      [req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ message: 'Ödeme bulunamadı' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ message: 'Ödeme getirme hatası', error: err.message });
  }
});

// POST new Odeme
router.post('/', async (req, res) => {
  try {
    const { TeklifId, OdemeTarihi, OdemeTutari, OdemeYontemi, OdemeDurumu } = req.body;
    const pool = getPool();
    await pool.query(
      `INSERT INTO "Odeme" ("TeklifId", "OdemeTarihi", "OdemeTutari", "OdemeYontemi", "OdemeDurumu") 
       VALUES ($1, $2, $3, $4, $5)`,
      [TeklifId, OdemeTarihi, OdemeTutari, OdemeYontemi, OdemeDurumu]
    );
    res.status(201).json({ message: 'Ödeme eklendi' });
  } catch (err) {
    res.status(500).json({ message: 'Ödeme ekleme hatası', error: err.message });
  }
});

// PUT update Odeme
router.put('/:id', async (req, res) => {
  try {
    const { TeklifId, OdemeTarihi, OdemeTutari, OdemeYontemi, OdemeDurumu } = req.body;
    const pool = getPool();
    const result = await pool.query(
      `UPDATE "Odeme" SET "TeklifId"=$1, "OdemeTarihi"=$2, "OdemeTutari"=$3, "OdemeYontemi"=$4, "OdemeDurumu"=$5 
       WHERE "OdemeId"=$6`,
      [TeklifId, OdemeTarihi, OdemeTutari, OdemeYontemi, OdemeDurumu, req.params.id]
    );
    if (result.rowCount === 0) return res.status(404).json({ message: 'Ödeme bulunamadı' });
    res.json({ message: 'Ödeme güncellendi' });
  } catch (err) {
    res.status(500).json({ message: 'Ödeme güncelleme hatası', error: err.message });
  }
});

// DELETE Odeme
router.delete('/:id', async (req, res) => {
  try {
    const pool = getPool();
    const result = await pool.query(
      'DELETE FROM "Odeme" WHERE "OdemeId" = $1',
      [req.params.id]
    );
    if (result.rowCount === 0) return res.status(404).json({ message: 'Ödeme bulunamadı' });
    res.json({ message: 'Ödeme silindi' });
  } catch (err) {
    res.status(500).json({ message: 'Ödeme silme hatası', error: err.message });
  }
});

module.exports = router;
