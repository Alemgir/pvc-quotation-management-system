// routes/basvuru.js — PostgreSQL version
const express = require('express');
const router = express.Router();
const { getPool } = require('../db');

/* Helpers: tablo/kolon autodetect */
async function tableExists(pool, name) {
  const r = await pool.query(
    `SELECT 1 FROM information_schema.tables WHERE table_name = $1`,
    [name]
  );
  return r.rows.length > 0;
}

async function columnExists(pool, table, col) {
  const r = await pool.query(
    `SELECT 1 FROM information_schema.columns WHERE table_name = $1 AND column_name = $2`,
    [table, col]
  );
  return r.rows.length > 0;
}

async function resolveMeta(pool) {
  // Tablo adlarından hangisi varsa onu kullan
  const TABLE_CANDIDATES = ['Basvurular', 'Basvuru', 'BayiBasvurular', 'BayiBasvuru'];
  let table = null;
  for (const t of TABLE_CANDIDATES) {
    if (await tableExists(pool, t)) { table = t; break; }
  }
  if (!table) throw new Error('Başvuru tablosu bulunamadı (Basvurular/Basvuru).');

  // Id kolonu
  const ID_CANDIDATES = ['BasvuruId', 'Id'];
  let idCol = null;
  for (const c of ID_CANDIDATES) {
    if (await columnExists(pool, table, c)) { idCol = c; break; }
  }
  if (!idCol) throw new Error(`${table} tablosunda Id kolonu bulunamadı.`);

  // Durum/Status kolonu (opsiyonel)
  const STATUS_CANDIDATES = ['Durum', 'Status', 'BasvuruDurumu'];
  let statusCol = null;
  for (const c of STATUS_CANDIDATES) {
    if (await columnExists(pool, table, c)) { statusCol = c; break; }
  }

  // Tarih kolonlarından biri (sadece gösterim için)
  const DATE_CANDIDATES = ['OlusturmaTarihi', 'CreatedAt', 'CreatedDate', 'KayitTarihi', 'BasvuruTarihi', 'Tarih', 'Date'];
  let dateCol = null;
  for (const c of DATE_CANDIDATES) {
    if (await columnExists(pool, table, c)) { dateCol = c; break; }
  }

  // Not kolonu fallback
  const noteCol = (await columnExists(pool, table, 'Not')) ? 'Not' : null;

  return { table, idCol, statusCol, dateCol, noteCol };
}

/* LISTE: GET /basvurular */
router.get('/', async (_req, res) => {
  try {
    const pool = getPool();
    const { table, idCol } = await resolveMeta(pool);
    const q = await pool.query(`SELECT * FROM "${table}" ORDER BY "${idCol}" DESC`);
    res.json(q.rows);
  } catch (err) {
    res.status(500).json({ message: 'Başvurular çekilemedi', error: String(err.message || err) });
  }
});

/* ONAY: POST /basvurular/:id/approve */
router.post('/:id/approve', async (req, res) => {
  try {
    const pool = getPool();
    const { table, idCol, statusCol, noteCol } = await resolveMeta(pool);
    const id = Number(req.params.id);

    if (statusCol) {
      const r = await pool.query(
        `UPDATE "${table}" SET "${statusCol}" = $1 WHERE "${idCol}" = $2`,
        ['Onaylandı', id]
      );
      if (r.rowCount === 0) return res.status(404).json({ message: 'Başvuru bulunamadı' });
    } else if (noteCol) {
      // Durum kolonu yoksa Not'a düş (persist için basit fallback)
      await pool.query(
        `UPDATE "${table}" SET "${noteCol}" = COALESCE("${noteCol}", '') || ' | Durum=Onaylandı' WHERE "${idCol}" = $1`,
        [id]
      );
    }
    res.json({ message: 'Başvuru onaylandı' });
  } catch (err) {
    res.status(500).json({ message: 'Onay işlemi başarısız', error: String(err.message || err) });
  }
});

/* RED: POST /basvurular/:id/reject */
router.post('/:id/reject', async (req, res) => {
  try {
    const pool = getPool();
    const { table, idCol, statusCol, noteCol } = await resolveMeta(pool);
    const id = Number(req.params.id);

    if (statusCol) {
      const r = await pool.query(
        `UPDATE "${table}" SET "${statusCol}" = $1 WHERE "${idCol}" = $2`,
        ['Reddedildi', id]
      );
      if (r.rowCount === 0) return res.status(404).json({ message: 'Başvuru bulunamadı' });
    } else if (noteCol) {
      await pool.query(
        `UPDATE "${table}" SET "${noteCol}" = COALESCE("${noteCol}", '') || ' | Durum=Reddedildi' WHERE "${idCol}" = $1`,
        [id]
      );
    }
    res.json({ message: 'Başvuru reddedildi' });
  } catch (err) {
    res.status(500).json({ message: 'Red işlemi başarısız', error: String(err.message || err) });
  }
});

/* PATCH /basvurular/:id  — Durum güncelleme (UI fallback) */
router.patch('/:id', async (req, res) => {
  try {
    const pool = getPool();
    const { table, idCol, statusCol } = await resolveMeta(pool);
    const id = Number(req.params.id);
    const { Durum, Status } = req.body || {};
    const val = String(Durum ?? Status ?? '').trim();
    if (!statusCol) return res.status(400).json({ message: 'Durum/Status kolonu bulunamadı' });
    if (!val) return res.status(400).json({ message: 'Durum değeri boş olamaz' });

    const r = await pool.query(
      `UPDATE "${table}" SET "${statusCol}" = $1 WHERE "${idCol}" = $2`,
      [val, id]
    );
    if (r.rowCount === 0) return res.status(404).json({ message: 'Başvuru bulunamadı' });

    res.json({ message: 'Güncellendi', Durum: val });
  } catch (err) {
    res.status(500).json({ message: 'Güncelleme hatası', error: String(err.message || err) });
  }
});

module.exports = router;
