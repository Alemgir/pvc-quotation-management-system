// index.js
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const compression = require('compression');

const app = express();

/* -------- Config -------- */
const PORT = Number(process.env.PORT) || 3000;

// Local development origins. Production domains should be supplied with CORS_ORIGIN.
const DEFAULT_ORIGINS = [
  'http://localhost:5173',
  'http://localhost:5174',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:5174'
];

// Origins supplied from .env, separated by comma.
const ENV_ORIGINS = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',')
  : [];

const ALLOW_ORIGINS = [...DEFAULT_ORIGINS, ...ENV_ORIGINS]
  .map(s => s.trim())
  .filter(Boolean);

const ALLOW_SET = new Set(ALLOW_ORIGINS);

/* -------- Middlewares -------- */
app.use((req, res, next) => { res.setHeader('Vary', 'Origin'); next(); });

const corsOptions = {
  origin: (origin, cb) => {
    // Mobil uygulama veya sunucu isteği (origin yoksa izin ver)
    if (!origin) return cb(null, true);

    // Listede var mı?
    if (ALLOW_SET.has(origin)) {
      return cb(null, true);
    }

    // Allow Vercel preview deployments for portfolio/demo usage.
    if (origin.endsWith('.vercel.app')) return cb(null, true);

    console.log(`[CORS BLOCKED]: ${origin}`);
    return cb(new Error('CORS policy violation'), false);
  },
  methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
  credentials: true,
  optionsSuccessStatus: 204,
};

app.use(cors(corsOptions));

// Compression middleware (gzip/deflate)
app.use(compression({
  filter: (req, res) => {
    if (req.headers['x-no-compression']) return false;
    return compression.filter(req, res);
  },
  level: 6,
  threshold: 1024,
}));

app.use(express.json());

// 🔧 iOS/Safari preflight fix
app.use((req, res, next) => {
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

/* -------- Safe mount helper -------- */
function safeUse(path, modPath) {
  try {
    const r = require(modPath);
    console.log('[MOUNT]', path, '⇐', modPath);
    app.use(path, r);
  } catch (e) {
    console.error(' FAILED to mount', path, 'from', modPath);
    console.error('   →', e && e.message ? e.message : e);
    process.exit(1);
  }
}

/* -------- Routes (safe) -------- */
safeUse('/acilimtipi', './routes/acilimtipi');
safeUse('/camtipi', './routes/camtipi');
safeUse('/marka', './routes/marka');
safeUse('/model', './routes/model');
safeUse('/musteri', './routes/musteri');
safeUse('/odeme', './routes/odeme');
safeUse('/profilgenisligi', './routes/profilgenisligi');
safeUse('/renk', './routes/renk');
safeUse('/satici', './routes/satici');
safeUse('/sehir', './routes/sehir');
safeUse('/sepet', './routes/sepet');
safeUse('/siparisler', './routes/siparisler');
safeUse('/teklif', './routes/teklif');
safeUse('/pervaz', './routes/pervaz');
safeUse('/denizlik', './routes/denizlik');
safeUse('/bayi', './routes/bayi');
safeUse('/basvuru', './routes/basvuru');
safeUse('/auth', './routes/auth');
safeUse('/upload', './routes/uploadRouter');
safeUse('/lokasyon', './routes/lokasyon');
safeUse('/fiyat-karsilastir', './routes/fiyat-karsilastir');
safeUse('/fiyat', './routes/fiyat-karsilastir');
safeUse('/pdf', './routes/pdf')

/* -------- Health -------- */
app.get('/health', (_req, res) => res.send('ok'));

/* -------- Root -------- */
app.get('/', (_req, res) => {
  res.send('API Çalışıyor');
});

/* -------- Error handler -------- */
app.use((err, _req, res, _next) => {
  console.error('[ERROR]', err && err.stack ? err.stack : err);
  res.status(500).send('Bir hata oluştu');
});

/* -------- Start -------- */
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Sunucu 0.0.0.0:${PORT} üzerinde`);
  console.log('CORS allowlist:', [...ALLOW_SET]);
});
