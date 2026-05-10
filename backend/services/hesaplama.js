// services/hesaplama.js — PostgreSQL version
const { getPool } = require("../db");

/* ------------------------ helpers ------------------------ */
const toNum = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const round2 = (n) => Math.round((toNum(n) + Number.EPSILON) * 100) / 100;

// .env
const KAR_YUZDE = Number(process.env.KAR_YUZDE) || 0;                   // ör: 15
const MONTAJ_TIPI = String(process.env.MONTAJ_TIPI || "adet").toLowerCase(); // "adet" | "m2"
const MONTAJ_FIYAT = Number(process.env.MONTAJ_FIYAT) || 0;                   // TL
const FIRE_YUZDE = Number(process.env.FIRE_YUZDE) || 0;                   // ör: 5

/**
 * Güvenli fiyat bulucu (genel amaçlı)
 */
async function fiyatBul(pool, {
  table,
  idField,
  idValue,
  saticiId = null,
  saticiField = "SaticiId"
}) {
  if (idValue === undefined || idValue === null) return 0;

  const hasSellerFilter = Number.isFinite(Number(saticiId));

  // ---- 1) EKFIYAT dene
  try {
    let query = `SELECT "EkFiyat" FROM "${table}" WHERE "${idField}" = $1`;
    let params = [Number(idValue)];

    if (hasSellerFilter) {
      query += ` AND "${saticiField}" = $2`;
      params.push(Number(saticiId));
    }
    query += ` ORDER BY "${idField}" LIMIT 1`;

    const qEk = await pool.query(query, params);

    if (qEk.rows.length) {
      const raw = qEk.rows[0]?.EkFiyat;
      if (raw !== null && raw !== undefined) return toNum(raw);

      // Fiyat sütununu dene
      let queryF = `SELECT "Fiyat" FROM "${table}" WHERE "${idField}" = $1`;
      let paramsF = [Number(idValue)];
      if (hasSellerFilter) {
        queryF += ` AND "${saticiField}" = $2`;
        paramsF.push(Number(saticiId));
      }
      queryF += ` ORDER BY "${idField}" LIMIT 1`;

      const qF = await pool.query(queryF, paramsF);
      if (qF.rows.length) {
        const rawF = qF.rows[0]?.Fiyat;
        if (rawF !== null && rawF !== undefined) return toNum(rawF);
      }
    } else if (hasSellerFilter) {
      // Satıcı filtresi olmadan tekrar dene
      const qEkGenel = await pool.query(
        `SELECT "EkFiyat" FROM "${table}" WHERE "${idField}" = $1 ORDER BY "${idField}" LIMIT 1`,
        [Number(idValue)]
      );
      if (qEkGenel.rows.length) {
        const rawG = qEkGenel.rows[0]?.EkFiyat;
        if (rawG !== null && rawG !== undefined) return toNum(rawG);

        const qFGenel = await pool.query(
          `SELECT "Fiyat" FROM "${table}" WHERE "${idField}" = $1 ORDER BY "${idField}" LIMIT 1`,
          [Number(idValue)]
        );
        if (qFGenel.rows.length) {
          const rawFG = qFGenel.rows[0]?.Fiyat;
          if (rawFG !== null && rawFG !== undefined) return toNum(rawFG);
        }
      }
    }
  } catch { }

  // ---- 2) FIYAT dene
  try {
    let query = `SELECT "Fiyat" FROM "${table}" WHERE "${idField}" = $1`;
    let params = [Number(idValue)];

    if (hasSellerFilter) {
      query += ` AND "${saticiField}" = $2`;
      params.push(Number(saticiId));
    }
    query += ` ORDER BY "${idField}" LIMIT 1`;

    const qF = await pool.query(query, params);
    if (qF.rows.length) {
      const raw = qF.rows[0]?.Fiyat;
      if (raw !== null && raw !== undefined) return toNum(raw);
    }

    if (hasSellerFilter) {
      const qFG = await pool.query(
        `SELECT "Fiyat" FROM "${table}" WHERE "${idField}" = $1 ORDER BY "${idField}" LIMIT 1`,
        [Number(idValue)]
      );
      if (qFG.rows.length) {
        const rawG = qFG.rows[0]?.Fiyat;
        if (rawG !== null && rawG !== undefined) return toNum(rawG);
      }
    }
  } catch { }

  return 0;
}

/* ------------------------ PROFİL EK FİYAT ------------------------ */
async function profilEkBul(pool, {
  profilId = null,
  profilGenisligiMm = null,
  saticiId = null
}) {
  const hasSeller = Number.isFinite(Number(saticiId));

  // 1) ProfilId ile
  if (Number.isFinite(Number(profilId)) && Number(profilId) > 0) {
    // 1.a) satıcıya özel
    if (hasSeller) {
      const rs = await pool.query(
        `SELECT "EkFiyat" FROM "ProfilGenisligi" WHERE "ProfilId" = $1 AND "SaticiId" = $2 ORDER BY "ProfilId" LIMIT 1`,
        [Number(profilId), Number(saticiId)]
      );
      if (rs.rows.length) {
        const raw = rs.rows[0]?.EkFiyat;
        if (raw !== null && raw !== undefined) return toNum(raw);
      }
    }
    // 1.b) genel (SaticiId NULL veya 0)
    const vGenel = await pool.query(
      `SELECT "EkFiyat" FROM "ProfilGenisligi" WHERE "ProfilId" = $1 AND ("SaticiId" IS NULL OR "SaticiId" = 0) ORDER BY "ProfilId" LIMIT 1`,
      [Number(profilId)]
    );
    if (vGenel.rows.length) {
      const raw = vGenel.rows[0]?.EkFiyat;
      if (raw !== null && raw !== undefined) return toNum(raw);
    }

    // 1.c) herhangi satır
    const vAny = await pool.query(
      `SELECT "EkFiyat" FROM "ProfilGenisligi" WHERE "ProfilId" = $1 ORDER BY "ProfilId" LIMIT 1`,
      [Number(profilId)]
    );
    if (vAny.rows.length) {
      const raw = vAny.rows[0]?.EkFiyat;
      if (raw !== null && raw !== undefined) return toNum(raw);
    }
  }

  // 2) Genişlik mm ile
  if (Number.isFinite(Number(profilGenisligiMm)) && Number(profilGenisligiMm) > 0) {
    if (hasSeller) {
      const rs = await pool.query(
        `SELECT "EkFiyat" FROM "ProfilGenisligi" WHERE "Genislik" = $1 AND "SaticiId" = $2 ORDER BY "ProfilId" LIMIT 1`,
        [Number(profilGenisligiMm), Number(saticiId)]
      );
      if (rs.rows.length) {
        const raw = rs.rows[0]?.EkFiyat;
        if (raw !== null && raw !== undefined) return toNum(raw);
      }
    }
    const vGenel = await pool.query(
      `SELECT "EkFiyat" FROM "ProfilGenisligi" WHERE "Genislik" = $1 AND ("SaticiId" IS NULL OR "SaticiId" = 0) ORDER BY "ProfilId" LIMIT 1`,
      [Number(profilGenisligiMm)]
    );
    if (vGenel.rows.length) {
      const raw = vGenel.rows[0]?.EkFiyat;
      if (raw !== null && raw !== undefined) return toNum(raw);
    }

    const vAny = await pool.query(
      `SELECT "EkFiyat" FROM "ProfilGenisligi" WHERE "Genislik" = $1 ORDER BY "ProfilId" LIMIT 1`,
      [Number(profilGenisligiMm)]
    );
    if (vAny.rows.length) {
      const raw = vAny.rows[0]?.EkFiyat;
      if (raw !== null && raw !== undefined) return toNum(raw);
    }
  }

  return 0;
}

/** MARKA: SaticiMarka'dan (satıcı bazlı), yoksa Marka'dan */
async function markaEkBul(pool, MarkaId, SaticiId) {
  if (!Number.isFinite(Number(MarkaId))) return 0;

  if (Number.isFinite(Number(SaticiId))) {
    try {
      const q = await pool.query(
        `SELECT "EkFiyat" FROM "SaticiMarka" WHERE "SaticiId" = $1 AND "MarkaId" = $2 ORDER BY "MarkaId" LIMIT 1`,
        [Number(SaticiId), Number(MarkaId)]
      );
      if (q.rows.length) {
        const raw = q.rows[0]?.EkFiyat;
        if (raw !== null && raw !== undefined) return toNum(raw);
      }
    } catch { }
  }

  try {
    const q2 = await pool.query(
      `SELECT COALESCE("EkFiyat", 0) AS "EkFiyat" FROM "Marka" WHERE "MarkaId" = $1`,
      [Number(MarkaId)]
    );
    return toNum(q2.rows[0]?.EkFiyat || 0);
  } catch {
    return 0;
  }
}

/* ------------------------ ana hesaplama ------------------------ */
async function hesaplaSiparisFiyatiByDetails(
  pool,
  {
    ModelId,
    ProfilId,
    ProfilGenisligi,  // mm
    Genislik,         // cm
    Yukseklik,        // cm
    CamTipiId,
    AcilimTipiId,
    RenkId,
    PervazId,
    DenizlikId,
    Adet = 1,
    MarkaId,
    SaticiId = null
  }
) {
  const W = toNum(Genislik);
  const H = toNum(Yukseklik);
  const Q = Math.max(1, toNum(Adet));

  // m² ve mtül
  const alanM2 = (W * H) / 10000;
  const metretul = (2 * (W + H)) / 100;

  // fire
  const fireKatsayi = 1 + FIRE_YUZDE / 100;
  const alanM2Fireli = alanM2 * fireKatsayi;
  const mtulFireli = metretul * fireKatsayi;

  // birim ek fiyatlar
  const profilEk = await profilEkBul(pool, { profilId: ProfilId, profilGenisligiMm: ProfilGenisligi, saticiId: SaticiId }); // ₺/mtül
  const camEk = await fiyatBul(pool, { table: "CamTipi", idField: "CamTipiId", idValue: CamTipiId, saticiId: SaticiId }); // ₺/m²
  const acilimEk = await fiyatBul(pool, { table: "AcilimTipi", idField: "AcilimTipiId", idValue: AcilimTipiId, saticiId: SaticiId }); // ₺/adet
  const renkEk = await fiyatBul(pool, { table: "Renk", idField: "RenkId", idValue: RenkId, saticiId: SaticiId }); // ₺/adet
  const pervazEk = await fiyatBul(pool, { table: "Pervaz", idField: "PervazId", idValue: PervazId, saticiId: SaticiId }); // ₺/adet
  const denizlikEk = await fiyatBul(pool, { table: "Denizlik", idField: "DenizlikId", idValue: DenizlikId, saticiId: SaticiId }); // ₺/adet
  const markaEk = await markaEkBul(pool, MarkaId, SaticiId);  // ₺/adet

  // Tutarlar (1 adet)
  const profilTutar = mtulFireli * profilEk;
  const camTutar = alanM2Fireli * camEk;
  const acilimTutar = acilimEk;
  const renkTutar = renkEk;
  const pervazTutar = pervazEk;
  const denizlikTutar = denizlikEk;
  const markaTutar = markaEk;

  // Montaj (1 adet)
  const montajBirim = MONTAJ_FIYAT;
  const montajTutar = MONTAJ_TIPI === "m2" ? alanM2Fireli * montajBirim : montajBirim;

  // Ara toplam ve kâr
  const araToplam =
    profilTutar + camTutar + acilimTutar + renkTutar +
    pervazTutar + denizlikTutar + markaTutar + montajTutar;

  const karTutar = (araToplam * KAR_YUZDE) / 100;

  const birimFiyat = round2(araToplam + karTutar);
  const toplamFiyat = round2(birimFiyat * Q);

  return {
    birimFiyat,
    toplamFiyat,
    detay: {
      alanM2: round2(alanM2),
      alanM2Fireli: round2(alanM2Fireli),
      metretul: round2(mtulFireli),

      profilFiyat: round2(profilEk), // ₺/mtül
      camFiyat: round2(camEk),       // ₺/m²

      acilimFiyat: round2(acilimTutar),
      renkFiyat: round2(renkTutar),
      pervazFiyat: round2(pervazTutar),
      denizlikFiyat: round2(denizlikTutar),
      markaFiyat: round2(markaTutar),

      montajTipi: MONTAJ_TIPI,
      montajBirim: round2(montajBirim),
      montajFiyat: round2(montajTutar),
      fireYuzde: FIRE_YUZDE,

      karYuzde: KAR_YUZDE,
      karTutar: round2(karTutar),
    },
  };
}

module.exports = { hesaplaSiparisFiyatiByDetails };
