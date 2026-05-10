// routes/auth.js — PostgreSQL version
const express = require('express');
const router = express.Router();
const { getPool } = require('../db');
const jwt = require('jsonwebtoken');

const {
  verifyPassword,
  verifyToken,
  getTokenFromReq,
} = require('../services/auth');

const JWT_SECRET = process.env.JWT_SECRET || 'senin-gizli-anahtarin';

/* ----------------------------- POST /auth/login ----------------------------- */
router.post('/login', async (req, res) => {
  // Hem "sifre" hem "password" destekle
  const rawEmail = (req.body?.email ?? '').toString().trim();
  const rawPass = (req.body?.sifre ?? req.body?.password ?? '').toString();

  if (!rawEmail || !rawPass) {
    return res.status(400).json({ message: 'Email ve şifre gerekli' });
  }

  try {
    const pool = getPool();
    const result = await pool.query(
      'SELECT * FROM "Satici" WHERE "Email" = $1 LIMIT 1',
      [rawEmail]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ message: 'Geçersiz email veya şifre' });
    }

    const satici = result.rows[0];

    // Şifre kontrolü (bcrypt varsa hash, yoksa düz metin fallback)
    const ok = await verifyPassword(rawPass, satici.Sifre);
    if (!ok) {
      return res.status(401).json({ message: 'Geçersiz email veya şifre' });
    }

    // Rol belirleme + admin override
    let rol = String(satici.Rol || '').trim().toLowerCase();
    const adminEmails = (process.env.ADMIN_EMAILS || '')
      .toLowerCase()
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);
    if (adminEmails.includes(String(satici.Email || '').toLowerCase())) {
      rol = 'admin';
    }
    if (!rol) rol = 'satici';

    // JWT (1 saat)
    const token = jwt.sign(
      {
        SaticiId: satici.SaticiId,
        Email: satici.Email,
        Adi: satici.Adi,
        SehirId: satici.SehirId,
        Rol: rol,
        role: rol,
      },
      JWT_SECRET,
      { expiresIn: '1h' }
    );

    return res.json({ message: 'Giriş başarılı', token });
  } catch (err) {
    return res.status(500).json({ message: 'Sunucu hatası', error: err.message });
  }
});

/* ------------------------------- GET /auth/me ------------------------------- */
router.get('/me', (req, res) => {
  try {
    const t = getTokenFromReq(req);
    if (!t) return res.status(401).json({ message: 'Token yok' });
    const p = verifyToken(t);
    return res.json({
      SaticiId: p.SaticiId,
      Email: p.Email,
      Adi: p.Adi,
      SehirId: p.SehirId,
      Rol: p.Rol || p.role || 'satici',
      role: p.role || p.Rol || 'satici',
    });
  } catch (_e) {
    return res.status(401).json({ message: 'Geçersiz/expired token' });
  }
});

module.exports = router;
