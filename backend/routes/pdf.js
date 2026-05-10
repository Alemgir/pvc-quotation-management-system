// routes/pdf.js — PostgreSQL version
const express = require("express");
const router = express.Router();
const PDFDocument = require("pdfkit");
const fs = require("fs");
const path = require("path");

// DB
const { getPool } = require("../db");

/* ---------- Font & ₺ ---------- */
const FONT_DIR = path.join(__dirname, "../FONTS");
const FONT_REG = path.join(FONT_DIR, "NotoSans-Regular.ttf");
const FONT_BLD = path.join(FONT_DIR, "NotoSans-Bold.ttf");
const FONTS_AVAILABLE = fs.existsSync(FONT_REG) && fs.existsSync(FONT_BLD);

// Türkçe fallback (font yoksa bozulmayı önle)
function sanitizeText(s) {
  if (s == null) return "";
  const map = {
    "İ": "I", "İ": "I", "ı": "i", "ş": "s", "Ş": "S", "ç": "c", "Ç": "C",
    "ö": "o", "Ö": "O", "ğ": "g", "Ğ": "G", "ü": "u", "Ü": "U", "•": "-", "₺": "TL"
  };
  return String(s).replace(/[İİışŞçÇöÖğĞüÜ•₺]/g, (m) => map[m] || m);
}
const S = (s) => (FONTS_AVAILABLE ? String(s ?? "") : sanitizeText(s));

// ₺ formatlayıcı
const tl = (n) => {
  const num = Number(n || 0);
  if (FONTS_AVAILABLE) {
    return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" }).format(num);
  }
  return `TL ${num.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

/* ---------- Helpers ---------- */
function toCm(val) {
  const n = Number(val) || 0;
  if (n > 250) return (n / 10).toFixed(1);
  return Number.isFinite(n) ? Number(n).toFixed(1) : "0.0";
}
function textHeight(doc, text, width, options = {}) {
  return doc.heightOfString(S(text), { width, ...options });
}
function drawTableHeader(doc, table, headerY) {
  const { x, colWidths, headers } = table;
  const totalW = colWidths.reduce((a, b) => a + b, 0);

  doc.save().rect(x, headerY - 4, totalW, 22).fill("#f1f5f9").restore();
  doc.font("Bold").fontSize(10).fillColor("#111827");

  let cx = x;
  headers.forEach((h, i) => {
    doc.text(S(h.label), cx + 6, headerY, { width: colWidths[i] - 12, align: h.align || "left" });
    cx += colWidths[i];
  });

  doc.moveTo(x, headerY + 18).lineTo(x + totalW, headerY + 18)
    .strokeColor("#e5e7eb").lineWidth(1).stroke();
}
function drawRow(doc, table, y, row, zebra = false) {
  const { x, colWidths, aligns } = table;
  const cells = [
    `#${row.SiparisId ?? ""}`,
    `#${row.SepetId ?? ""}`,
    `${row.ModelAdi || ("Model " + (row.ModelId ?? ""))} / ${row.MarkaAdi || ("Marka " + (row.MarkaId ?? ""))}`,
    `${toCm(row.Genislik)}×${toCm(row.Yukseklik)}`,
    String(row.Adet || 0),
    tl(row.BirimFiyat || 0),
    tl(row.ToplamFiyat || 0),
  ];
  const cellHeights = cells.map((txt, i) =>
    textHeight(doc, txt, colWidths[i] - 12, { align: aligns[i] || "left" })
  );
  const rowH = Math.max(18, ...cellHeights) + 8;

  if (zebra) {
    doc.save().rect(x, y - 2, colWidths.reduce((a, b) => a + b, 0), rowH).fill("#fafafa").restore();
  }

  doc.font("Regular").fontSize(9).fillColor("#111827");
  let cx = x;
  cells.forEach((txt, i) => {
    doc.text(S(txt), cx + 6, y, { width: colWidths[i] - 12, align: aligns[i] || "left" });
    cx += colWidths[i];
  });

  doc.moveTo(x, y + rowH).lineTo(x + colWidths.reduce((a, b) => a + b, 0), y + rowH)
    .strokeColor("#f3f4f6").lineWidth(1).stroke();

  return rowH;
}

function drawTotalsBar(doc, table, y, genelToplam, adetToplam) {
  const totalW = table.colWidths.reduce((a, b) => a + b, 0);
  const usedW = table.colWidths.slice(-4).reduce((a, b) => a + b, 0);
  const boxW = usedW;
  const boxX = table.x + (totalW - boxW);
  const boxH = 34;

  doc.save()
    .rect(boxX, y, boxW, boxH)
    .fill("#f8fafc")
    .restore();
  doc.rect(boxX, y, boxW, boxH).strokeColor("#e5e7eb").lineWidth(1).stroke();

  const padX = 12;

  doc.font("Regular").fontSize(10).fillColor("#374151");
  const leftText = `Toplam Adet: ${adetToplam}`;
  doc.text(S(leftText), boxX + padX, y + 9, { width: boxW / 2 - padX * 2, align: "left" });

  doc.font("Bold").fontSize(11).fillColor("#111827");
  const rightLabel = "Son Tutar: ";
  const rightVal = tl(genelToplam);

  const labelW = doc.widthOfString(S(rightLabel));
  const valW = doc.widthOfString(S(rightVal));
  const rightTextX = boxX + boxW - padX - (labelW + valW);

  doc.font("Regular").fontSize(10).fillColor("#374151")
    .text(S(rightLabel), rightTextX, y + 9, { continued: true });
  doc.font("Bold").fontSize(11).fillColor("#111827")
    .text(S(rightVal));

  return boxH + 8;
}

/* ---------- DB'den isim zenginleştirme ---------- */
async function enrichNames(pool, items) {
  const needModel = items.some(it => !it.ModelAdi && it.ModelId != null);
  const needMarka = items.some(it => !it.MarkaAdi && it.MarkaId != null);
  if (!needModel && !needMarka) return;

  if (needModel) {
    const ids = [...new Set(items.filter(it => it.ModelId != null).map(it => Number(it.ModelId)))];
    if (ids.length) {
      const placeholders = ids.map((_, i) => `$${i + 1}`).join(",");
      const { rows } = await pool.query(
        `SELECT "ModelId", "ModelAdi" FROM "Model" WHERE "ModelId" IN (${placeholders})`,
        ids
      );
      const map = new Map(rows.map(r => [Number(r.ModelId), r.ModelAdi]));
      items.forEach(it => { if (!it.ModelAdi && it.ModelId != null) it.ModelAdi = map.get(Number(it.ModelId)) || it.ModelAdi; });
    }
  }

  if (needMarka) {
    const ids = [...new Set(items.filter(it => it.MarkaId != null).map(it => Number(it.MarkaId)))];
    if (ids.length) {
      const placeholders = ids.map((_, i) => `$${i + 1}`).join(",");
      const { rows } = await pool.query(
        `SELECT "MarkaId", "MarkaAdi" FROM "Marka" WHERE "MarkaId" IN (${placeholders})`,
        ids
      );
      const map = new Map(rows.map(r => [Number(r.MarkaId), r.MarkaAdi]));
      items.forEach(it => { if (!it.MarkaAdi && it.MarkaId != null) it.MarkaAdi = map.get(Number(it.MarkaId)) || it.MarkaAdi; });
    }
  }
}

/* ---------- Endpoint ---------- */
router.post("/", async (req, res) => {
  try {
    let { items, sepetId } = req.body || {};
    const pool = getPool();

    // items boşsa sepetten oku
    if ((!Array.isArray(items) || items.length === 0) && sepetId) {
      const q = `
        SELECT 
          s."SiparisId", s."SepetId",
          s."ModelId",   mdl."ModelAdi",
          s."MarkaId",   mk."MarkaAdi",
          s."Genislik",  s."Yukseklik", s."Adet",
          s."BirimFiyat", s."ToplamFiyat"
        FROM "Siparisler" s
        LEFT JOIN "Model" mdl ON s."ModelId" = mdl."ModelId"
        LEFT JOIN "Marka" mk  ON s."MarkaId" = mk."MarkaId"
        WHERE s."SepetId" = $1
        ORDER BY s."SiparisId" ASC;
      `;
      const rs = await pool.query(q, [Number(sepetId)]);
      items = rs.rows || [];
      if (!items.length) return res.status(404).json({ message: `Sepet #${sepetId} için sipariş bulunamadı` });
    }

    // items geldi ama isimler eksikse zenginleştir
    if (Array.isArray(items) && items.length > 0) {
      await enrichNames(pool, items);
    } else {
      return res.status(400).json({ message: "items boş veya geçersiz (ve sepetId de verilmedi)" });
    }

    const doc = new PDFDocument({ size: "A4", margins: { top: 56, left: 40, right: 40, bottom: 56 } });
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="Sepet_${sepetId ?? "liste"}.pdf"`);
    doc.pipe(res);

    // Font
    if (FONTS_AVAILABLE) {
      doc.registerFont("Regular", FONT_REG);
      doc.registerFont("Bold", FONT_BLD);
      doc.font("Regular");
    } else {
      doc.registerFont("Regular", "Helvetica");
      doc.registerFont("Bold", "Helvetica-Bold");
      doc.font("Regular");
    }

    /* ÜST ALAN: logo + başlık */
    const topY = doc.page.margins.top - 10;
    const logoPath = path.join(__dirname, "../GÖRSELLER/logo.png");
    if (fs.existsSync(logoPath)) {
      doc.image(logoPath, doc.page.margins.left, topY, { width: 110 });
    }

    doc.font("Bold").fontSize(18).fillColor("#111827")
      .text(S("PVC Online Teklif Sistemi"),
        doc.page.margins.left, topY + 6,
        { align: "center", width: doc.page.width - doc.page.margins.left - doc.page.margins.right }
      );

    // Tarih + sepet no
    const metaY = topY + 60;
    const tarihStr = new Date().toLocaleString("tr-TR", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
    doc.font("Regular").fontSize(10).fillColor("#374151")
      .text(S(`Tarih: ${tarihStr}`), 0, metaY, { align: "right" });
    if (sepetId) doc.text(S(`Sepet No: ${sepetId}`), 0, metaY + 14, { align: "right" });

    /* TABLO */
    let y = metaY + 35;
    const table = {
      x: doc.page.margins.left,
      y,
      colWidths: [50, 50, 200, 65, 35, 57, 58],
      headers: [
        { label: "Sipariş #", align: "left" },
        { label: "Sepet #", align: "left" },
        { label: "Model / Marka", align: "left" },
        { label: "Ebat (cm)", align: "left" },
        { label: "Adet", align: "right" },
        { label: "B.Fiyat", align: "right" },
        { label: "Tutar", align: "right" },
      ],
      aligns: ["left", "left", "left", "left", "right", "right", "right"],
    };
    const pageBottom = doc.page.height - doc.page.margins.bottom;

    drawTableHeader(doc, table, y);
    y += 24;

    let genelToplam = 0;
    let adetToplam = 0;

    items.forEach((it, idx) => {
      const birim = Number(it.BirimFiyat ?? it.birimFiyat) || 0;
      const toplam = Number(it.ToplamFiyat ?? it.toplamFiyat) || (birim * (Number(it.Adet) || 0));
      genelToplam += toplam;
      adetToplam += Number(it.Adet || 0);

      const rowData = {
        SiparisId: it.SiparisId,
        SepetId: it.SepetId ?? sepetId,
        ModelId: it.ModelId, ModelAdi: it.ModelAdi,
        MarkaId: it.MarkaId, MarkaAdi: it.MarkaAdi,
        Genislik: it.Genislik,
        Yukseklik: it.Yukseklik,
        Adet: it.Adet,
        BirimFiyat: birim,
        ToplamFiyat: toplam,
      };

      doc.font("Regular").fontSize(9);
      const probeHeights = [
        textHeight(doc, `#${rowData.SiparisId ?? ""}`, table.colWidths[0] - 12),
        textHeight(doc, `#${rowData.SepetId ?? ""}`, table.colWidths[1] - 12),
        textHeight(doc, `${rowData.ModelAdi || ("Model " + (rowData.ModelId ?? ""))} / ${rowData.MarkaAdi || ("Marka " + (rowData.MarkaId ?? ""))}`, table.colWidths[2] - 12),
        textHeight(doc, `${toCm(rowData.Genislik)}×${toCm(rowData.Yukseklik)}`, table.colWidths[3] - 12),
        textHeight(doc, String(rowData.Adet || 0), table.colWidths[4] - 12),
        textHeight(doc, tl(rowData.BirimFiyat || 0), table.colWidths[5] - 12),
        textHeight(doc, tl(rowData.ToplamFiyat || 0), table.colWidths[6] - 12),
      ];
      const rowHeight = Math.max(18, ...probeHeights) + 8;

      if (y + rowHeight > pageBottom - 100) {
        doc.addPage();
        y = doc.page.margins.top;
        drawTableHeader(doc, table, y);
        y += 24;
      }

      const zebra = idx % 2 === 1;
      const usedHeight = drawRow(doc, table, y, rowData, zebra);
      y += usedHeight;
    });

    if (y + 50 > pageBottom) {
      doc.addPage();
      y = doc.page.margins.top;
    }
    y += 8;

    const barH = drawTotalsBar(doc, table, y, genelToplam, adetToplam);
    y += barH + 8;

    doc.end();
  } catch (err) {
    console.error("PDF oluşturma hatası:", err);
    res.status(500).json({ message: "PDF oluşturma hatası", error: String(err?.message) });
  }
});

module.exports = router;
