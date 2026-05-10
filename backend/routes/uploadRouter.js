const express = require('express');
const router = express.Router();
const multer = require('multer');
const cloudinary = require('../utils/cloudinary');
const streamifier = require('streamifier');

const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

// POST /upload - tek resim yükleme
router.post('/', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Dosya bulunamadı' });
    }

    const stream = cloudinary.uploader.upload_stream(
      { resource_type: 'image' },
      (error, result) => {
        if (error) {
          console.error('Cloudinary hata:', error);
          return res.status(500).json({ message: 'Cloudinary yükleme hatası', error });
        }

        return res.json({
          message: 'Yükleme başarılı',
          url: result.secure_url,
        });
      }
    );

    // buffer’ı stream’e çevir
    streamifier.createReadStream(req.file.buffer).pipe(stream);

  } catch (err) {
    console.error('Sunucu hatası:', err);
    res.status(500).json({ message: 'Sunucu hatası', error: err.message });
  }
});

module.exports = router;
