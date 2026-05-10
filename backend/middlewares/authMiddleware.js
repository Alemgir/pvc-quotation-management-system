const { verifyToken } = require('../services/auth');

/**
 * Bearer token zorunlu; geçerliyse req.user doldurur.
 */
function authRequired(req, res, next) {
  const h = req.headers?.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;

  if (!token) {
    return res.status(401).json({ message: 'Yetkisiz' });
  }

  try {
    const payload = verifyToken(token);
    // Farklı yazımlara tolerans
    req.user = {
      ...payload,
      role: (payload.role ?? payload.Rol ?? payload.rol) || null,
      saticiId: payload.saticiId ?? payload.SaticiId ?? null,
    };
    next();
  } catch (_e) {
    return res.status(401).json({ message: 'Geçersiz oturum' });
  }
}

/**
 * Belirli rollerden birini zorunlu kılar.
 * Örn: router.get(..., requireRole(['ADMIN']))
 */
function requireRole(roles = []) {
  const need = roles.map((r) => String(r).toLowerCase());
  return (req, res, next) => {
    const r = String(req.user?.role ?? req.user?.Rol ?? '').toLowerCase();
    if (!need.includes(r)) {
      return res.status(403).json({ message: 'Yetki yok' });
    }
    next();
  };
}

/**
 * Satıcı yetki kontrolü + scope:
 * - ADMIN: serbest; istek SaticiId içeriyorsa req.scopedSaticiId = o değer, yoksa null (hepsi).
 * - SATICI: sadece kendi SaticiId; istek başka SaticiId verirse 403.
 * Route'larda req.scopedSaticiId ile filtre yapabilirsin.
 */
function saticiYetkisi(req, res, next) {
  const role = String(req.user?.role ?? req.user?.Rol ?? '').toLowerCase();
  const userSid = Number(req.user?.saticiId ?? req.user?.SaticiId);

  const qSid = req.query?.saticiId ?? req.query?.SaticiId;
  const pSid = req.params?.saticiId ?? req.params?.SaticiId;
  const bSid = req.body?.saticiId ?? req.body?.SaticiId;
  const targetSidRaw = qSid ?? pSid ?? bSid;

  if (role === 'admin') {
    req.scopedSaticiId = targetSidRaw != null ? Number(targetSidRaw) || null : null;
    return next();
  }

  if (role === 'satici') {
    if (!Number.isFinite(userSid)) {
      return res.status(403).json({ message: 'Satıcı kimliği doğrulanamadı' });
    }
    const targetSid = targetSidRaw != null ? Number(targetSidRaw) : userSid;
    if (!Number.isFinite(targetSid)) {
      return res.status(400).json({ message: 'Geçersiz SaticiId' });
    }
    if (targetSid !== userSid) {
      return res.status(403).json({ message: 'Bu veriye erişim yetkiniz yok' });
    }
    req.scopedSaticiId = userSid;
    return next();
  }

  return res.status(403).json({ message: 'Yetki bulunamadı' });
}

module.exports = { authRequired, requireRole, saticiYetkisi };
