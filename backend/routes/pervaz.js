const express = require("express");
const router = express.Router();
const { getPool } = require("../db");

// RBAC yardımcıları
const { authRequired, saticiYetkisi } = require("../middlewares/authMiddleware");
const { getTokenFromReq, verifyToken } = require("../services/auth");

/** Opsiyonel JWT decode: GET'lerde eski davranışı korumak için */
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

// GET all / opsiyonel filter by SaticiId (RBAC'a göre)
router.get("/", async (req, res) => {
  try {
    const user = tryDecodeUser(req);
    const pool = getPool();

    let query = 'SELECT * FROM "Pervaz"';
    const params = [];
    let paramIndex = 1;

    if (user?.role === "satici") {
      query += ` WHERE "SaticiId" = $${paramIndex}`;
      params.push(Number(user.saticiId));
      paramIndex++;
    } else if (user?.role === "admin") {
      const sidParam = req.query.saticiId ?? req.query.SaticiId;
      if (sidParam != null && sidParam !== "") {
        query += ` WHERE "SaticiId" = $${paramIndex}`;
        params.push(Number(sidParam));
        paramIndex++;
      }
    }
    // anonim: filtre yok (eski davranış)

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: "Pervaz listeleme hatası", error: err.message });
  }
});

// GET by ID (RBAC'a göre)
router.get("/:id", async (req, res) => {
  try {
    const user = tryDecodeUser(req);
    const pool = getPool();

    let query = 'SELECT * FROM "Pervaz" WHERE "PervazId" = $1';
    const params = [req.params.id];
    let paramIndex = 2;

    if (user?.role === "satici") {
      query += ` AND "SaticiId" = $${paramIndex}`;
      params.push(Number(user.saticiId));
      paramIndex++;
    } else if (user?.role === "admin") {
      const sidParam = req.query.saticiId ?? req.query.SaticiId;
      if (sidParam != null && sidParam !== "") {
        query += ` AND "SaticiId" = $${paramIndex}`;
        params.push(Number(sidParam));
        paramIndex++;
      }
    }

    const result = await pool.query(query, params);
    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Pervaz bulunamadı" });
    }

    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ message: "Pervaz getirme hatası", error: err.message });
  }
});

// POST (auth + satıcı scope)
router.post("/", authRequired, saticiYetkisi, async (req, res) => {
  try {
    const { PervazAdi, EkFiyat, SaticiId } = req.body;

    const sid =
      Number.isFinite(req.scopedSaticiId) ? req.scopedSaticiId : SaticiId;

    if (!PervazAdi || sid == null) {
      return res.status(400).json({ message: "PervazAdi ve SaticiId zorunlu" });
    }

    const pool = getPool();
    const result = await pool.query(
      `INSERT INTO "Pervaz" ("PervazAdi", "EkFiyat", "SaticiId") 
       VALUES ($1, $2, $3)
       RETURNING "PervazId"`,
      [PervazAdi, EkFiyat ?? 0, Number(sid)]
    );

    res.status(201).json({ message: "Pervaz eklendi", PervazId: result.rows[0].PervazId });
  } catch (err) {
    res.status(500).json({ message: "Pervaz ekleme hatası", error: err.message });
  }
});

// PUT (auth + satıcı scope) — SaticiId güncellenmez
router.put("/:id", authRequired, saticiYetkisi, async (req, res) => {
  try {
    const { PervazAdi, EkFiyat } = req.body;
    const id = Number(req.params.id);
    const isSeller = Number.isFinite(req.scopedSaticiId);

    if (!PervazAdi) {
      return res.status(400).json({ message: "PervazAdi zorunlu" });
    }

    const pool = getPool();
    let query = `UPDATE "Pervaz" SET "PervazAdi" = $1, "EkFiyat" = $2 WHERE "PervazId" = $3`;
    const params = [PervazAdi, EkFiyat ?? 0, id];

    if (isSeller) {
      query += ` AND "SaticiId" = $4`;
      params.push(Number(req.scopedSaticiId));
    }

    const result = await pool.query(query, params);
    if (result.rowCount === 0) {
      return res.status(404).json({ message: "Pervaz bulunamadı veya yetkiniz yok" });
    }

    res.json({ message: "Pervaz güncellendi" });
  } catch (err) {
    res.status(500).json({ message: "Pervaz güncelleme hatası", error: err.message });
  }
});

// DELETE (auth + satıcı scope)
router.delete("/:id", authRequired, saticiYetkisi, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const isSeller = Number.isFinite(req.scopedSaticiId);

    const pool = getPool();
    let query = `DELETE FROM "Pervaz" WHERE "PervazId" = $1`;
    const params = [id];

    if (isSeller) {
      query += ` AND "SaticiId" = $2`;
      params.push(Number(req.scopedSaticiId));
    }

    const result = await pool.query(query, params);
    if (result.rowCount === 0) {
      return res.status(404).json({ message: "Pervaz bulunamadı veya yetkiniz yok" });
    }

    res.json({ message: "Pervaz silindi" });
  } catch (err) {
    res.status(500).json({ message: "Pervaz silme hatası", error: err.message });
  }
});

module.exports = router;
