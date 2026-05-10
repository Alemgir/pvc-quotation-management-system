const express = require("express");
const router = express.Router();
const { getPool } = require("../db");

// RBAC yardımcıları
const { authRequired, saticiYetkisi } = require("../middlewares/authMiddleware");
const { getTokenFromReq, verifyToken } = require("../services/auth");

//Opsiyonel olarak JWT decode et; yoksa null döner
function tryDecodeUser(req) {
  try {
    const t = getTokenFromReq(req);
    if (!t) return null;
    const p = verifyToken(t);
    return {
      role: String(p.role ?? p.Rol ?? "").toLowerCase(),
      saticiId: p.saticiId ?? p.SaticiId ?? null,
    };
  } catch (_e) {
    return null;
  }
}

// GET all / optional filter by SaticiId or MarkaId
router.get("/", async (req, res) => {
  try {
    const user = tryDecodeUser(req);
    const pool = getPool();

    let query = `
      SELECT a.*, s."Adi" AS "SaticiAdi"
      FROM "AcilimTipi" a
      LEFT JOIN "Satici" s ON a."SaticiId" = s."SaticiId"
    `;
    const params = [];
    let paramIndex = 1;

    if (user?.role === "satici") {
      // satıcı: sadece kendi kayıtları
      query += ` WHERE a."SaticiId" = $${paramIndex}`;
      params.push(Number(user.saticiId));
      paramIndex++;
    } else if (user?.role === "admin") {
      // admin: isteğe göre filtre
      const sidParam = req.query.saticiId ?? req.query.SaticiId;
      const markaParam = req.query.markaId ?? req.query.MarkaId;

      if (sidParam != null && sidParam !== "") {
        query += ` WHERE a."SaticiId" = $${paramIndex}`;
        params.push(Number(sidParam));
        paramIndex++;
      } else if (markaParam != null && markaParam !== "") {
        // Marka'ya göre: markanın SaticiId'si ile eşle
        query += ` JOIN "Marka" m ON m."SaticiId" = a."SaticiId"
               WHERE m."MarkaId" = $${paramIndex}`;
        params.push(Number(markaParam));
        paramIndex++;
      }
      // aksi halde: tüm kayıtlar (eski davranış)
    }
    // anonim: eski davranış (tüm kayıtlar)

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: "AcilimTipi listeleme hatası", error: err.message });
  }
});

// GET by ID (opsiyonel auth ile scope)
router.get("/:id", async (req, res) => {
  try {
    const user = tryDecodeUser(req);
    const pool = getPool();

    let query = `
      SELECT a.*, s."Adi" AS "SaticiAdi"
      FROM "AcilimTipi" a
      LEFT JOIN "Satici" s ON a."SaticiId" = s."SaticiId"
      WHERE a."AcilimTipiId" = $1
    `;
    const params = [req.params.id];
    let paramIndex = 2;

    if (user?.role === "satici") {
      query += ` AND a."SaticiId" = $${paramIndex}`;
      params.push(Number(user.saticiId));
      paramIndex++;
    } else if (user?.role === "admin") {
      const sidParam = req.query.saticiId ?? req.query.SaticiId;
      if (sidParam != null && sidParam !== "") {
        query += ` AND a."SaticiId" = $${paramIndex}`;
        params.push(Number(sidParam));
        paramIndex++;
      }
    }

    const result = await pool.query(query, params);
    if (result.rows.length === 0)
      return res.status(404).json({ message: "AcilimTipi bulunamadı" });

    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ message: "AcilimTipi getirme hatası", error: err.message });
  }
});

// POST (auth + satıcı scope)
router.post("/", authRequired, saticiYetkisi, async (req, res) => {
  try {
    const { TipAdi, EkFiyat, SaticiId } = req.body;

    const sid =
      Number.isFinite(req.scopedSaticiId) ? req.scopedSaticiId : SaticiId;
    if (!TipAdi || sid == null) {
      return res.status(400).json({ message: "TipAdi ve SaticiId zorunludur" });
    }

    const pool = getPool();
    const result = await pool.query(
      `INSERT INTO "AcilimTipi" ("TipAdi", "EkFiyat", "SaticiId")
       VALUES ($1, $2, $3)
       RETURNING "AcilimTipiId"`,
      [TipAdi, EkFiyat ?? 0, Number(sid)]
    );

    res
      .status(201)
      .json({ message: "AcilimTipi eklendi", AcilimTipiId: result.rows[0].AcilimTipiId });
  } catch (err) {
    res.status(500).json({ message: "AcilimTipi ekleme hatası", error: err.message });
  }
});

// PUT (auth + satıcı scope) — SaticiId değiştirmiyoruz (admin bile)
router.put("/:id", authRequired, saticiYetkisi, async (req, res) => {
  try {
    const { TipAdi, EkFiyat } = req.body;
    const id = Number(req.params.id);
    const isSeller = Number.isFinite(req.scopedSaticiId);

    const pool = getPool();
    let query = `UPDATE "AcilimTipi" SET "TipAdi" = $1, "EkFiyat" = $2 WHERE "AcilimTipiId" = $3`;
    const params = [TipAdi, EkFiyat ?? 0, id];

    if (isSeller) {
      query += ` AND "SaticiId" = $4`;
      params.push(Number(req.scopedSaticiId));
    }

    const result = await pool.query(query, params);
    if (result.rowCount === 0)
      return res.status(404).json({ message: "AcilimTipi bulunamadı veya yetkiniz yok" });

    res.json({ message: "AcilimTipi güncellendi" });
  } catch (err) {
    res.status(500).json({ message: "AcilimTipi güncelleme hatası", error: err.message });
  }
});

// DELETE (auth + satıcı scope)
router.delete("/:id", authRequired, saticiYetkisi, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const isSeller = Number.isFinite(req.scopedSaticiId);

    const pool = getPool();
    let query = `DELETE FROM "AcilimTipi" WHERE "AcilimTipiId" = $1`;
    const params = [id];

    if (isSeller) {
      query += ` AND "SaticiId" = $2`;
      params.push(Number(req.scopedSaticiId));
    }

    const result = await pool.query(query, params);
    if (result.rowCount === 0)
      return res.status(404).json({ message: "AcilimTipi bulunamadı veya yetkiniz yok" });

    res.json({ message: "AcilimTipi silindi" });
  } catch (err) {
    res.status(500).json({ message: "AcilimTipi silme hatası", error: err.message });
  }
});

module.exports = router;
