const express = require('express');
const router = express.Router();
const { getPool } = require('../db');

// GET all Sehir
router.get('/', async (req, res) => {
  try {
    const pool = getPool();
    const result = await pool.query('SELECT * FROM "Sehir"');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Sehir listeleme hatası', error: err.message });
  }
});

// GET Sehir by ID
router.get('/:id', async (req, res) => {
  try {
    const pool = getPool();
    const result = await pool.query(
      'SELECT * FROM "Sehir" WHERE "SehirId" = $1',
      [req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ message: 'Sehir bulunamadı' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ message: 'Sehir getirme hatası', error: err.message });
  }
});

// POST new Sehir
router.post('/', async (req, res) => {
  try {
    const { SehirAd } = req.body;
    const pool = getPool();
    await pool.query(
      'INSERT INTO "Sehir" ("SehirAd") VALUES ($1)',
      [SehirAd]
    );
    res.status(201).json({ message: 'Sehir eklendi' });
  } catch (err) {
    res.status(500).json({ message: 'Sehir ekleme hatası', error: err.message });
  }
});

// PUT update Sehir
router.put('/:id', async (req, res) => {
  try {
    const { SehirAd } = req.body;
    const pool = getPool();
    const result = await pool.query(
      'UPDATE "Sehir" SET "SehirAd" = $1 WHERE "SehirId" = $2',
      [SehirAd, req.params.id]
    );
    if (result.rowCount === 0) return res.status(404).json({ message: 'Sehir bulunamadı' });
    res.json({ message: 'Sehir güncellendi' });
  } catch (err) {
    res.status(500).json({ message: 'Sehir güncelleme hatası', error: err.message });
  }
});

// DELETE Sehir
router.delete('/:id', async (req, res) => {
  try {
    const pool = getPool();
    const result = await pool.query(
      'DELETE FROM "Sehir" WHERE "SehirId" = $1',
      [req.params.id]
    );
    if (result.rowCount === 0) return res.status(404).json({ message: 'Sehir bulunamadı' });
    res.json({ message: 'Sehir silindi' });
  } catch (err) {
    res.status(500).json({ message: 'Sehir silme hatası', error: err.message });
  }
});

module.exports = router;
