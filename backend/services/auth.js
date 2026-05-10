const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');

const SALT_ROUNDS = 10;
const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret';
const JWT_EXPIRES_IN = '7d';

/**
 * Düz şifreyi bcrypt ile hashler.
 */
async function hashPassword(plainPassword) {
  return await bcrypt.hash(String(plainPassword), SALT_ROUNDS);
}

/**
 * Geriye dönük uyumlu doğrulama:
 * - Kayıtlı şifre bcrypt hash ise: bcrypt.compare
 * - Değilse (eski sistem düz şifre tutuyorsa): düz karşılaştırma
 */
async function verifyPassword(girilenSifre, kayitliSifre) {
  const stored = String(kayitliSifre || '');
  const input = String(girilenSifre || '');

  // bcrypt hash mi? ($2a/$2b/$2y ile başlar)
  const isBcrypt = /^\$2[aby]\$/.test(stored);

  if (isBcrypt) {
    try {
      return await bcrypt.compare(input, stored);
    } catch (_e) {
      return false;
    }
  }

  // Eski düz metin senaryosu için fallback
  return input === stored;
}

/**
 * JWT üretir (payload içine role ve saticiId koyabilirsin)
 */
function signToken(payload, options = {}) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN, ...options });
}

/**
 * JWT doğrular ve payload döner
 */
function verifyToken(token) {
  return jwt.verify(token, JWT_SECRET);
}

/**
 * Authorization header'dan Bearer token'ı çıkarır
 */
function getTokenFromReq(req) {
  const h = req.headers?.authorization || '';
  return h.startsWith('Bearer ') ? h.slice(7) : null;
}

module.exports = {
  SALT_ROUNDS,
  JWT_EXPIRES_IN,
  hashPassword,
  verifyPassword,
  signToken,
  verifyToken,
  getTokenFromReq,
};
