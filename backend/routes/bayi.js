// routes/bayi.js — PostgreSQL version
const express = require('express');
const router = express.Router();
const { getPool } = require('../db');

// POST /bayi/basvuru  -> yeni başvuru
router.post('/basvuru', async (req, res) => {
  try {
    const {
      FirmaAdi,
      YetkiliAdSoyad,
      Email,
      Telefon,
      Sehir,
      Ilce,
      KapasiteM2Gun,
      TeslimGunMin,
      TeslimGunMax,
      Urunler,   // "Kapı;Pencere" gibi
      Notlar
    } = req.body || {};

    // basit validasyon
    const required = [FirmaAdi, YetkiliAdSoyad, Email, Telefon, Sehir];
    if (required.some((x) => !x || String(x).trim() === '')) {
      return res.status(400).json({ message: 'Zorunlu alanlar eksik.' });
    }

    const pool = getPool();
    const r = await pool.query(
      `INSERT INTO "BayiBasvuru"
        ("FirmaAdi", "YetkiliAdSoyad", "Email", "Telefon", "Sehir", "Ilce", "KapasiteM2Gun", "TeslimGunMin", "TeslimGunMax", "Urunler", "Notlar")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING "BasvuruId", "KayitTarihi"`,
      [
        FirmaAdi,
        YetkiliAdSoyad,
        Email,
        Telefon,
        Sehir,
        Ilce ?? null,
        Number(KapasiteM2Gun) || null,
        Number(TeslimGunMin) || null,
        Number(TeslimGunMax) || null,
        Urunler ?? null,
        Notlar ?? null
      ]
    );

    const row = r.rows[0];
    res.status(201).json({
      message: 'Başvurunuz alındı. En kısa sürede dönüş yapacağız.',
      BasvuruId: row.BasvuruId,
      KayitTarihi: row.KayitTarihi
    });
  } catch (err) {
    console.error('Bayi başvuru hatası:', err);
    res.status(500).json({ message: 'Bayi başvurusu alınamadı', error: err.message });
  }
});

// (opsiyonel) GET /bayi/basvuru?durum=Pending -> admin listesi
router.get('/basvuru', async (req, res) => {
  try {
    const durum = (req.query?.durum || '').trim();
    const pool = getPool();

    let result;
    if (durum) {
      result = await pool.query(
        'SELECT * FROM "BayiBasvuru" WHERE "Durum" = $1 ORDER BY "BasvuruId" DESC',
        [durum]
      );
    } else {
      result = await pool.query('SELECT * FROM "BayiBasvuru" ORDER BY "BasvuruId" DESC');
    }

    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Başvurular listelenemedi', error: err.message });
  }
});

// (opsiyonel) PUT /bayi/basvuru/:id -> Durum güncelle (Approved/Rejected)
router.put('/basvuru/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { Durum } = req.body || {};
    if (!id || !['Pending', 'Approved', 'Rejected'].includes(Durum)) {
      return res.status(400).json({ message: 'Geçersiz istek' });
    }
    const pool = getPool();
    const r = await pool.query(
      'UPDATE "BayiBasvuru" SET "Durum" = $1 WHERE "BasvuruId" = $2',
      [Durum, id]
    );
    if (r.rowCount === 0) return res.status(404).json({ message: 'Kayıt bulunamadı' });
    res.json({ message: 'Durum güncellendi' });
  } catch (err) {
    res.status(500).json({ message: 'Durum güncellenemedi', error: err.message });
  }
});

module.exports = router;
