# PVC Online Teklif Sistemi | [English](README_EN.md)

PVC kapı ve pencere ürünleri için geliştirilen full-stack teklif, sepet, sipariş ve yönetim paneli uygulaması. Bu repository, özel kaynak koddan ayrıştırılmış portföy sürümüdür; gerçek ortam değişkenleri, canlı servis anahtarları ve private deploy bilgileri paylaşılmaz.

## Öne Çıkanlar

- Model, marka ve opsiyon bazlı PVC ürün konfigürasyonu
- Sepet ve sipariş akışı
- PDF teklif çıktısı
- Admin ve satıcı rolleri için JWT tabanlı giriş
- Marka, model, cam tipi, renk, pervaz, denizlik ve profil yönetimleri
- Bayi başvuru formu
- PostgreSQL şema dosyası ve local demo seed verisi

## Teknolojiler

- Frontend: React, TypeScript, Vite, Tailwind CSS
- Backend: Node.js, Express, PostgreSQL
- Ek servisler: PDFKit, Cloudinary entegrasyon noktası, JWT, node-cache

## Ekran Görüntüleri

### Ana Sayfa

![Ana sayfa](docs/screenshots/home.png)

### Giriş Ekranı

![Giriş ekranı](docs/screenshots/login.png)

### Bayi Başvurusu

![Bayi başvurusu](docs/screenshots/dealer-application.png)

## Proje Yapısı

```text
pvc_portfolio_public/
  backend/              # Express API, route'lar, servisler, PostgreSQL şeması
  frontend/             # React + Vite arayüzü
  docs/screenshots/     # README ekran görüntüleri
  docker-compose.yml    # Local PostgreSQL demo kurulumu
```

## Local Çalıştırma

Gereksinimler:

- Node.js 20.x önerilir
- Docker veya lokal PostgreSQL

Veritabanını Docker ile başlatın:

```bash
docker compose up -d db
```

Backend:

```bash
cd backend
cp .env.example .env
npm ci
npm run dev
```

Frontend:

```bash
cd frontend
cp .env.example .env
npm ci
npm run dev
```

Varsayılan adresler:

- Frontend: `http://localhost:5173`
- Backend health check: `http://localhost:3000/health`

Demo admin:

- E-posta: `portfolio.admin@example.com`
- Şifre: `portfolio123`

## Environment

Bu portföy sürümünde gerçek `.env` dosyaları yoktur. Sadece güvenli şablonlar vardır:

- `backend/.env.example`
- `frontend/.env.example`

Canlı deploy için kendi `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN`, `VITE_API_BASE` ve gerekiyorsa `CLOUDINARY_*` değerlerinizi ortam değişkeni olarak tanımlayın.

## Güvenlik Notu

Public repository için gerçek `.env`, `node_modules`, `dist`, kişisel deploy URL'leri ve servis anahtarları dışarıda bırakılmıştır. Bu sürüm portföy ve kod inceleme amacıyla hazırlanmıştır.
