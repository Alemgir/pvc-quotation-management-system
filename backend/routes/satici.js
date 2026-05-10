// routes/satici.js — PostgreSQL version
const express = require('express');
const router = express.Router();
const { getPool } = require('../db');
const jwt = require('jsonwebtoken');

/* -------------------------------------------------------
   Auth (JWT)
------------------------------------------------------- */
function requireAuthJWT(req, res, next) {
  if (req.user && (req.user.SaticiId || req.user.sub)) return next();

  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!token) return res.status(401).json({ message: 'Unauthorized' });

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET || 'dev_secret');
    req.user = payload;
    next();
  } catch (e) {
    return res.status(401).json({ message: 'Invalid token' });
  }
}

/* -------------------------------------------------------
   Helpers
------------------------------------------------------- */
async function ilceSehreAitMi(pool, sehirId, ilceId) {
  const sid = Number(sehirId);
  const iid = Number(ilceId);
  if (!Number.isFinite(sid) || !Number.isFinite(iid)) return false;

  const chk = await pool.query(
    `SELECT 1 AS ok FROM "Ilce" WHERE "IlceId" = $1 AND "SehirId" = $2`,
    [iid, sid]
  );
  return chk.rows.length > 0;
}

async function getOrCreateSehir(pool, sehirId, sehirAdi) {
  const sid = Number(sehirId);
  if (Number.isFinite(sid) && sid > 0) return sid;

  const name = (sehirAdi || '').trim();
  if (!name) return null;

  const ex = await pool.query(
    `SELECT "SehirId" FROM "Sehir" WHERE "SehirAdi" = $1`,
    [name]
  );
  if (ex.rows[0]?.SehirId) return ex.rows[0].SehirId;

  const ins = await pool.query(
    `INSERT INTO "Sehir"("SehirAdi") VALUES($1) RETURNING "SehirId"`,
    [name]
  );
  return ins.rows[0]?.SehirId ?? null;
}

async function getOrCreateIlce(pool, ilceId, ilceAdi, sehirId) {
  const iid = Number(ilceId);
  if (Number.isFinite(iid) && iid > 0) return iid;

  const name = (ilceAdi || '').trim();
  const sid = Number(sehirId);
  if (!name || !Number.isFinite(sid) || sid <= 0) return null;

  const ex = await pool.query(
    `SELECT "IlceId" FROM "Ilce" WHERE "SehirId" = $1 AND "IlceAdi" = $2`,
    [sid, name]
  );
  if (ex.rows[0]?.IlceId) return ex.rows[0].IlceId;

  const ins = await pool.query(
    `INSERT INTO "Ilce"("IlceAdi", "SehirId") VALUES($1, $2) RETURNING "IlceId"`,
    [name, sid]
  );
  return ins.rows[0]?.IlceId ?? null;
}

/* -------------------------------------------------------
   GET: /satici/ara?markaId=&sehirId=&ilceId=
------------------------------------------------------- */
router.get('/ara', async (req, res) => {
  try {
    const pool = getPool();

    const mid = req.query.markaId ? Number(req.query.markaId) : null;
    const sid = req.query.sehirId ? Number(req.query.sehirId) : null;
    const iid = req.query.ilceId ? Number(req.query.ilceId) : null;

    const markaGiven = Number.isFinite(mid) && mid > 0;
    const sehirGiven = Number.isFinite(sid) && sid > 0;
    const ilceGiven = Number.isFinite(iid) && iid > 0;

    const empty = { exact: [], sameBrandCity: [], sameAreaOtherBrands: [], cityOnly: [], brandMaxLimits: {} };
    if (!sehirGiven) return res.json(empty);

    // 1) EXACT: aynı marka + şehir + ilçe
    let exact = [];
    if (markaGiven && ilceGiven) {
      const r = await pool.query(`
        SELECT 
          s."SaticiId", s."Adi", s."Email", s."SehirId", se."SehirAdi", s."IlceId", il."IlceAdi",
          m."MarkaId", m."MarkaAdi",
          COALESCE(sm."MaxTeslimGunu", s."VarsayilanMaxTeslimGunu") AS "MaxTeslimGun"
        FROM "Satici" s
        JOIN "Sehir" se ON se."SehirId" = s."SehirId"
        JOIN "Ilce"  il ON il."IlceId"  = s."IlceId"
        JOIN "SaticiMarka" sm ON sm."SaticiId" = s."SaticiId" AND sm."AktifMi" = true
        JOIN "Marka" m       ON m."MarkaId"  = sm."MarkaId"
        WHERE m."MarkaId" = $1
          AND s."SehirId" = $2
          AND s."IlceId"  = $3
      `, [mid, sid, iid]);
      exact = r.rows;
    }

    // 2) sameBrandCity: aynı marka + aynı şehir
    let sameBrandCity = [];
    if (markaGiven) {
      const r = await pool.query(`
        SELECT 
          s."SaticiId", s."Adi", s."Email", s."SehirId", se."SehirAdi", s."IlceId", il."IlceAdi",
          m."MarkaId", m."MarkaAdi",
          COALESCE(sm."MaxTeslimGunu", s."VarsayilanMaxTeslimGunu") AS "MaxTeslimGun"
        FROM "Satici" s
        JOIN "Sehir" se ON se."SehirId" = s."SehirId"
        LEFT JOIN "Ilce"  il ON il."IlceId" = s."IlceId"
        JOIN "SaticiMarka" sm ON sm."SaticiId" = s."SaticiId" AND sm."AktifMi" = true
        JOIN "Marka" m       ON m."MarkaId"  = sm."MarkaId"
        WHERE m."MarkaId" = $1
          AND s."SehirId" = $2
      `, [mid, sid]);
      sameBrandCity = r.rows;
    }

    // 3) sameAreaOtherBrands
    let sameAreaOtherBrands = [];
    if (ilceGiven) {
      const r = await pool.query(`
        SELECT 
          s."SaticiId", s."Adi", s."Email", s."SehirId", se."SehirAdi", s."IlceId", il."IlceAdi",
          m."MarkaId", m."MarkaAdi",
          COALESCE(sm."MaxTeslimGunu", s."VarsayilanMaxTeslimGunu") AS "MaxTeslimGun"
        FROM "Satici" s
        JOIN "Sehir" se ON se."SehirId" = s."SehirId"
        JOIN "Ilce"  il ON il."IlceId"  = s."IlceId"
        LEFT JOIN "SaticiMarka" sm ON sm."SaticiId" = s."SaticiId" AND sm."AktifMi" = true
        LEFT JOIN "Marka" m        ON m."MarkaId"  = sm."MarkaId"
        WHERE s."SehirId" = $1
          AND s."IlceId"  = $2
          AND (sm."MarkaId" IS NULL OR sm."MarkaId" <> $3)
      `, [sid, iid, markaGiven ? mid : -1]);
      sameAreaOtherBrands = r.rows;
    }

    // 4) cityOnly
    const cityOnlyR = await pool.query(`
      SELECT 
        s."SaticiId", s."Adi", s."Email", s."SehirId", se."SehirAdi", s."IlceId", il."IlceAdi",
        m."MarkaId", m."MarkaAdi",
        COALESCE(sm."MaxTeslimGunu", s."VarsayilanMaxTeslimGunu") AS "MaxTeslimGun"
      FROM "Satici" s
      JOIN "Sehir" se ON se."SehirId" = s."SehirId"
      LEFT JOIN "Ilce"  il ON il."IlceId"  = s."IlceId"
      LEFT JOIN "SaticiMarka" sm ON sm."SaticiId" = s."SaticiId" AND sm."AktifMi" = true
      LEFT JOIN "Marka" m        ON m."MarkaId"  = sm."MarkaId"
      WHERE s."SehirId" = $1
    `, [sid]);
    const cityOnly = cityOnlyR.rows;

    // MarkaId -> MaxTeslimGun
    const limRs = await pool.query(`
      SELECT sm."MarkaId", MAX(COALESCE(sm."MaxTeslimGunu", s."VarsayilanMaxTeslimGunu")) AS "MaxTeslimGun"
      FROM "Satici" s
      LEFT JOIN "SaticiMarka" sm ON sm."SaticiId" = s."SaticiId" AND sm."AktifMi" = true
      WHERE s."SehirId" = $1
        AND ($2::int IS NULL OR s."IlceId" = $2)
      GROUP BY sm."MarkaId"
    `, [sid, ilceGiven ? iid : null]);

    const brandMaxLimits = {};
    for (const r of limRs.rows) {
      if (r.MarkaId != null && Number(r.MaxTeslimGun) >= 0) {
        brandMaxLimits[r.MarkaId] = Number(r.MaxTeslimGun);
      }
    }

    res.json({ exact, sameBrandCity, sameAreaOtherBrands, cityOnly, brandMaxLimits });
  } catch (err) {
    console.error('Satici arama hatası:', err);
    res.status(500).json({ message: 'Satici arama hatası', error: err.message });
  }
});

/* -------------------------------------------------------
   GET: /satici/me
------------------------------------------------------- */
router.get('/me', requireAuthJWT, async (req, res) => {
  try {
    const saticiId = Number(req.user?.SaticiId || req.user?.sub);
    if (!Number.isFinite(saticiId) || saticiId <= 0) {
      return res.status(400).json({ message: 'SaticiId token içinde bulunamadı' });
    }

    const pool = getPool();
    const r = await pool.query(`
      SELECT 
        s."SaticiId", s."Adi", s."Email", s."Sifre", s."KayitTarihi",
        s."SehirId", se."SehirAdi", s."IlceId", il."IlceAdi",
        s."Rol", s."Telefon", s."Adres",
        s."VarsayilanMaxTeslimGunu" AS "MaxTeslimGun"
      FROM "Satici" s
      LEFT JOIN "Sehir" se ON se."SehirId" = s."SehirId"
      LEFT JOIN "Ilce"  il ON il."IlceId"  = s."IlceId"
      WHERE s."SaticiId" = $1
    `, [saticiId]);
    if (!r.rows.length) return res.status(404).json({ message: 'Satici bulunamadı' });
    res.json(r.rows[0]);
  } catch (err) {
    console.error('GET /satici/me', err);
    res.status(500).json({ message: 'Hata', error: err.message });
  }
});

/* -------------------------------------------------------
   PUT: /satici/me
------------------------------------------------------- */
router.put('/me', requireAuthJWT, async (req, res) => {
  try {
    const saticiId = Number(req.user?.SaticiId || req.user?.sub);
    if (!Number.isFinite(saticiId) || saticiId <= 0) {
      return res.status(400).json({ message: 'SaticiId token içinde bulunamadı' });
    }

    const {
      Adi, Email,
      SehirId, IlceId, SehirAdi, IlceAdi,
      Telefon, Adres, MaxTeslimGun, VarsayilanMaxTeslimGunu
    } = req.body;

    const pool = getPool();

    let newSehirId = null;
    let newIlceId = null;

    if (SehirId || SehirAdi) {
      newSehirId = await getOrCreateSehir(pool, SehirId, SehirAdi);
    }
    if (IlceId || IlceAdi || newSehirId) {
      const sehirToUse = newSehirId ?? (Number.isFinite(Number(SehirId)) ? Number(SehirId) : null);
      newIlceId = await getOrCreateIlce(pool, IlceId, IlceAdi, sehirToUse);
    }

    if (!newSehirId && !newIlceId && SehirId && IlceId) {
      const ok = await ilceSehreAitMi(pool, SehirId, IlceId);
      if (!ok) return res.status(422).json({ message: 'İlçe, verilen şehre ait değil.' });
    }

    const varsGun =
      Number.isFinite(Number(VarsayilanMaxTeslimGunu)) ? Number(VarsayilanMaxTeslimGunu)
        : (Number.isFinite(Number(MaxTeslimGun)) ? Number(MaxTeslimGun) : null);

    const result = await pool.query(`
      UPDATE "Satici"
      SET
        "Adi"                       = COALESCE($1, "Adi"),
        "Email"                     = COALESCE($2, "Email"),
        "Telefon"                   = COALESCE($3, "Telefon"),
        "Adres"                     = COALESCE($4, "Adres"),
        "VarsayilanMaxTeslimGunu"   = COALESCE($5, "VarsayilanMaxTeslimGunu"),
        "SehirId"                   = COALESCE($6, "SehirId"),
        "IlceId"                    = COALESCE($7, "IlceId")
      WHERE "SaticiId" = $8
    `, [
      Adi ?? null,
      Email ?? null,
      Telefon ?? null,
      Adres ?? null,
      varsGun,
      newSehirId ?? (Number.isFinite(Number(SehirId)) ? Number(SehirId) : null),
      newIlceId ?? (Number.isFinite(Number(IlceId)) ? Number(IlceId) : null),
      saticiId
    ]);

    if (result.rowCount === 0) return res.status(404).json({ message: 'Satici bulunamadı' });
    res.json({ message: 'Profil güncellendi' });
  } catch (err) {
    console.error('PUT /satici/me', err);
    res.status(500).json({ message: 'Profil güncelleme hatası', error: err.message });
  }
});

/* -------------------------------------------------------
   GET: /satici (tüm satıcılar)
------------------------------------------------------- */
router.get('/', async (req, res) => {
  try {
    const pool = getPool();
    const result = await pool.query(`
      SELECT 
        s."SaticiId",
        s."Adi",
        s."Email",
        s."Sifre",
        s."KayitTarihi",
        s."SehirId",
        se."SehirAdi",
        s."IlceId",
        il."IlceAdi",
        s."Rol",
        s."Telefon",
        s."Adres",
        s."VarsayilanMaxTeslimGunu" AS "MaxTeslimGun",
        STRING_AGG(m."MarkaAdi", ', ') AS "MarkaAdi"
      FROM "Satici" s
      LEFT JOIN "Sehir" se ON se."SehirId" = s."SehirId"
      LEFT JOIN "Ilce"  il ON il."IlceId"  = s."IlceId"
      LEFT JOIN "SaticiMarka" sm ON sm."SaticiId" = s."SaticiId" AND sm."AktifMi" = true
      LEFT JOIN "Marka" m        ON m."MarkaId"  = sm."MarkaId"
      GROUP BY s."SaticiId", s."Adi", s."Email", s."Sifre", s."KayitTarihi", s."SehirId", se."SehirAdi", s."IlceId", il."IlceAdi", s."Rol", s."Telefon", s."Adres", s."VarsayilanMaxTeslimGunu"
      ORDER BY s."SaticiId" DESC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error("Listeleme hatası:", err);
    res.status(500).json({ message: 'Satici listeleme hatası', error: err.message });
  }
});

/* -------------------------------------------------------
   GET: /satici/:id
------------------------------------------------------- */
router.get('/:id', async (req, res) => {
  try {
    const idNum = Number(req.params.id);
    if (!Number.isFinite(idNum) || idNum <= 0) {
      return res.status(400).json({ message: 'Geçersiz SaticiId' });
    }

    const pool = getPool();
    const result = await pool.query(`
      SELECT 
        s."SaticiId",
        s."Adi",
        s."Email",
        s."Sifre",
        s."KayitTarihi",
        s."SehirId",
        se."SehirAdi",
        s."IlceId",
        il."IlceAdi",
        s."Rol",
        s."Telefon",
        s."Adres",
        s."VarsayilanMaxTeslimGunu" AS "MaxTeslimGun"
      FROM "Satici" s
      LEFT JOIN "Sehir" se ON se."SehirId" = s."SehirId"
      LEFT JOIN "Ilce"  il ON il."IlceId"  = s."IlceId"
      WHERE s."SaticiId" = $1
    `, [idNum]);
    if (result.rows.length === 0) return res.status(404).json({ message: 'Satici bulunamadı' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ message: 'Satici getirme hatası', error: err.message });
  }
});

/* -------------------------------------------------------
   POST: /satici (yeni satıcı)
------------------------------------------------------- */
router.post('/', async (req, res) => {
  try {
    // Accept both lowercase and uppercase field names from frontend
    const body = req.body;
    const Adi = body.Adi || body.adi;
    const Email = body.Email || body.email;
    const Sifre = body.Sifre || body.sifre;
    const KayitTarihi = body.KayitTarihi || body.kayitTarihi;
    const SehirId = body.SehirId || body.sehirId;
    const IlceId = body.IlceId || body.ilceId;
    const SehirAdi = body.SehirAdi || body.sehirAdi;
    const IlceAdi = body.IlceAdi || body.ilceAdi;
    const Rol = body.Rol || body.rol;
    const Telefon = body.Telefon || body.telefon;
    const Adres = body.Adres || body.adres;
    const MaxTeslimGun = body.MaxTeslimGun || body.maxTeslimGun;
    const VarsayilanMaxTeslimGunu = body.VarsayilanMaxTeslimGunu || body.varsayilanMaxTeslimGunu;

    if (!Adi || !Email || !Sifre) {
      return res.status(400).json({ message: 'Adi, Email ve Sifre zorunludur.' });
    }

    const pool = getPool();

    if (SehirId && IlceId) {
      const ok = await ilceSehreAitMi(pool, SehirId, IlceId);
      if (!ok) return res.status(422).json({ message: 'İlçe, verilen şehre ait değil.' });
    }

    const resolvedSehirId = await getOrCreateSehir(pool, SehirId, SehirAdi);
    const resolvedIlceId = await getOrCreateIlce(pool, IlceId, IlceAdi, resolvedSehirId);

    // SehirId ve IlceId artık opsiyonel - yoksa null olabilir

    const varsGun =
      Number.isFinite(Number(VarsayilanMaxTeslimGunu)) ? Number(VarsayilanMaxTeslimGunu)
        : (Number.isFinite(Number(MaxTeslimGun)) ? Number(MaxTeslimGun) : null);

    const result = await pool.query(`
      INSERT INTO "Satici" ("Adi", "Email", "Sifre", "KayitTarihi", "SehirId", "IlceId", "Rol", "Telefon", "Adres", "VarsayilanMaxTeslimGunu")
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING "SaticiId"
    `, [
      Adi,
      Email,
      Sifre,
      KayitTarihi ? new Date(KayitTarihi) : new Date(),
      resolvedSehirId,
      resolvedIlceId,
      Rol || 'satici',
      Telefon ?? null,
      Adres ?? null,
      varsGun
    ]);

    const insertedId = result.rows[0]?.SaticiId;
    if (!insertedId) return res.status(500).json({ message: 'Eklenen Satici ID alınamadı' });

    res.status(201).json({ message: 'Satici eklendi', SaticiId: insertedId });
  } catch (err) {
    console.error('Satici ekleme hatası:', err);
    res.status(500).json({ message: 'Satici ekleme hatası', error: err.message });
  }
});

/* -------------------------------------------------------
   PUT: /satici/:id
------------------------------------------------------- */
router.put('/:id', async (req, res) => {
  try {
    const {
      Adi, Email, Sifre, KayitTarihi,
      SehirId, IlceId, SehirAdi, IlceAdi, Rol,
      Telefon, Adres, MaxTeslimGun, VarsayilanMaxTeslimGunu
    } = req.body;

    const pool = getPool();

    let newSehirId = null;
    let newIlceId = null;

    if (SehirId || SehirAdi) {
      newSehirId = await getOrCreateSehir(pool, SehirId, SehirAdi);
    }
    if (IlceId || IlceAdi || newSehirId) {
      const sehirToUse = newSehirId ?? (Number.isFinite(Number(SehirId)) ? Number(SehirId) : null);
      newIlceId = await getOrCreateIlce(pool, IlceId, IlceAdi, sehirToUse);
    }

    if (!newSehirId && !newIlceId && SehirId && IlceId) {
      const ok = await ilceSehreAitMi(pool, SehirId, IlceId);
      if (!ok) return res.status(422).json({ message: 'İlçe, verilen şehre ait değil.' });
    }

    const varsGun =
      Number.isFinite(Number(VarsayilanMaxTeslimGunu)) ? Number(VarsayilanMaxTeslimGunu)
        : (Number.isFinite(Number(MaxTeslimGun)) ? Number(MaxTeslimGun) : null);

    const result = await pool.query(`
      UPDATE "Satici" 
      SET 
        "Adi"                     = COALESCE($1, "Adi"),
        "Email"                   = COALESCE($2, "Email"),
        "Sifre"                   = COALESCE($3, "Sifre"),
        "KayitTarihi"             = COALESCE($4, "KayitTarihi"),
        "SehirId"                 = COALESCE($5, "SehirId"),
        "IlceId"                  = COALESCE($6, "IlceId"),
        "Rol"                     = COALESCE($7, "Rol"),
        "Telefon"                 = COALESCE($8, "Telefon"),
        "Adres"                   = COALESCE($9, "Adres"),
        "VarsayilanMaxTeslimGunu" = COALESCE($10, "VarsayilanMaxTeslimGunu")
      WHERE "SaticiId" = $11
    `, [
      Adi ?? null,
      Email ?? null,
      Sifre ?? null,
      KayitTarihi ? new Date(KayitTarihi) : null,
      newSehirId ?? (Number.isFinite(Number(SehirId)) ? Number(SehirId) : null),
      newIlceId ?? (Number.isFinite(Number(IlceId)) ? Number(IlceId) : null),
      Rol ?? null,
      Telefon ?? null,
      Adres ?? null,
      varsGun,
      Number(req.params.id)
    ]);

    if (result.rowCount === 0) return res.status(404).json({ message: 'Satici bulunamadı' });
    res.json({ message: 'Satici güncellendi' });
  } catch (err) {
    res.status(500).json({ message: 'Satici güncelleme hatası', error: err.message });
  }
});

/* -------------------------------------------------------
   PUT: /satici/me/password
------------------------------------------------------- */
router.put('/me/password', requireAuthJWT, async (req, res) => {
  try {
    const saticiId = Number(req.user?.SaticiId || req.user?.sub);
    const { currentPassword, newPassword } = req.body || {};
    if (!saticiId) return res.status(401).json({ message: 'Unauthorized' });
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Eksik alan' });
    }

    const pool = getPool();
    const r = await pool.query(
      `SELECT "Sifre" FROM "Satici" WHERE "SaticiId"=$1`,
      [saticiId]
    );
    if (!r.rows.length) return res.status(404).json({ message: 'Satici bulunamadı' });

    if (r.rows[0].Sifre !== currentPassword) {
      return res.status(403).json({ message: 'Mevcut şifre hatalı' });
    }

    await pool.query(
      `UPDATE "Satici" SET "Sifre"=$1 WHERE "SaticiId"=$2`,
      [newPassword, saticiId]
    );

    res.json({ message: 'Şifre güncellendi' });
  } catch (err) {
    res.status(500).json({ message: 'Şifre güncelleme hatası', error: err.message });
  }
});

/* -------------------------------------------------------
   DELETE: /satici/:id
------------------------------------------------------- */
router.delete('/:id', async (req, res) => {
  try {
    const pool = getPool();
    const result = await pool.query(
      'DELETE FROM "Satici" WHERE "SaticiId" = $1',
      [Number(req.params.id)]
    );

    if (result.rowCount === 0) return res.status(404).json({ message: 'Satici bulunamadı' });
    res.json({ message: 'Satici silindi' });
  } catch (err) {
    res.status(500).json({ message: 'Satici silme hatası', error: err.message });
  }
});

module.exports = router;
