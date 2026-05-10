// middlewares/cacheMiddleware.js
const NodeCache = require('node-cache');

// Cache instance: TTL 5 dakika (300 saniye), check period 60 saniye
const cache = new NodeCache({ stdTTL: 300, checkperiod: 60 });

/**
 * GET request'leri için cache middleware
 * Usage: router.get('/endpoint', cacheMiddleware, handler)
 */
function cacheMiddleware(req, res, next) {
  // Sadece GET isteklerini cache'le
  if (req.method !== 'GET') {
    return next();
  }

  // Cache key: URL + query params
  const key = req.originalUrl || req.url;
  const cachedResponse = cache.get(key);

  if (cachedResponse) {
    // Cache hit
    return res.json(cachedResponse);
  }

  // Cache miss - response'u intercept et
  const originalJson = res.json.bind(res);
  res.json = (data) => {
    // Response'u cache'e kaydet
    cache.set(key, data);
    return originalJson(data);
  };

  next();
}

/**
 * Belirli bir pattern'e uyan tüm cache key'lerini temizle
 * @param {string} pattern - Regex pattern (örn: '^/marka')
 */
function clearCacheByPattern(pattern) {
  const regex = new RegExp(pattern);
  const keys = cache.keys();
  const deleted = keys.filter(key => regex.test(key));
  deleted.forEach(key => cache.del(key));
  return deleted.length;
}

/**
 * Tüm cache'i temizle
 */
function clearAllCache() {
  cache.flushAll();
}

module.exports = {
  cacheMiddleware,
  clearCacheByPattern,
  clearAllCache,
  cache
};
