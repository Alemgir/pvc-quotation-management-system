const express = require('express');
const router = express.Router();
const { getPool } = require('../db');

// GET all Musteri
router.get('/', async (req, res) => {
  try {
    const pool = getPool();
    const result = await pool.query('SELECT * FROM "Musteri"');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Musteri listeleme hatası', error: err.message });
  }
});

// GET Musteri by ID
router.get('/:id', async (req, res) => {
  try {
    const pool = getPool();
    const result = await pool.query(
      'SELECT * FROM "Musteri" WHERE "MusteriId" = $1',
      [req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ message: 'Musteri bulunamadı' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ message: 'Musteri getirme hatası', error: err.message });
  }
});

// POST new Musteri
router.post('/', async (req, res) => {
  try {
    const { AdSoyad, Telefon, Email, Adres } = req.body;
    const pool = getPool();
    await pool.query(
      'INSERT INTO "Musteri" ("AdSoyad", "Telefon", "Email", "Adres") VALUES ($1, $2, $3, $4)',
      [AdSoyad, Telefon, Email, Adres]
    );
    res.status(201).json({ message: 'Musteri eklendi' });
  } catch (err) {
    res.status(500).json({ message: 'Musteri ekleme hatası', error: err.message });
  }
});

// PUT update Musteri
router.put('/:id', async (req, res) => {
  try {
    const { AdSoyad, Telefon, Email, Adres } = req.body;
    const pool = getPool();
    const result = await pool.query(
      'UPDATE "Musteri" SET "AdSoyad" = $1, "Telefon" = $2, "Email" = $3, "Adres" = $4 WHERE "MusteriId" = $5',
      [AdSoyad, Telefon, Email, Adres, req.params.id]
    );
    if (result.rowCount === 0) return res.status(404).json({ message: 'Musteri bulunamadı' });
    res.json({ message: 'Musteri güncellendi' });
  } catch (err) {
    res.status(500).json({ message: 'Musteri güncelleme hatası', error: err.message });
  }
});

// DELETE Musteri
router.delete('/:id', async (req, res) => {
  try {
    const pool = getPool();
    const result = await pool.query(
      'DELETE FROM "Musteri" WHERE "MusteriId" = $1',
      [req.params.id]
    );
    if (result.rowCount === 0) return res.status(404).json({ message: 'Musteri bulunamadı' });
    res.json({ message: 'Musteri silindi' });
  } catch (err) {
    res.status(500).json({ message: 'Musteri silme hatası', error: err.message });
  }
});

module.exports = router;
