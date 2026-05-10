# PVC Online Quote System | [Türkçe](README.md)

A full-stack quote, cart, order, and management panel application for PVC door and window products. This repository is a portfolio-safe version extracted from the private source code; real environment files, live service keys, and private deployment details are not included.

## Highlights

- PVC product configuration by model, brand, and options
- Cart and order flow
- PDF quote export
- JWT-based login for admin and seller roles
- Management screens for brands, models, glass types, colors, trims, sills, and profile widths
- Dealer application form
- PostgreSQL schema and local demo seed data

## Tech Stack

- Frontend: React, TypeScript, Vite, Tailwind CSS
- Backend: Node.js, Express, PostgreSQL
- Integrations: PDFKit, Cloudinary integration point, JWT, node-cache

## Screenshots

### Home

![Home](docs/screenshots/home.png)

### Login

![Login](docs/screenshots/login.png)

### Dealer Application

![Dealer application](docs/screenshots/dealer-application.png)

## Project Structure

```text
pvc_portfolio_public/
  backend/              # Express API, routes, services, PostgreSQL schema
  frontend/             # React + Vite UI
  docs/screenshots/     # README screenshots
  docker-compose.yml    # Local PostgreSQL demo setup
```

## Run Locally

Requirements:

- Node.js 20.x recommended
- Docker or local PostgreSQL

Start the database with Docker:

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

Default URLs:

- Frontend: `http://localhost:5173`
- Backend health check: `http://localhost:3000/health`

Demo admin:

- Email: `portfolio.admin@example.com`
- Password: `portfolio123`

## Environment

This portfolio version does not include real `.env` files. It only includes safe templates:

- `backend/.env.example`
- `frontend/.env.example`

For deployment, define your own `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN`, `VITE_API_BASE`, and optional `CLOUDINARY_*` values as environment variables.

## Security Note

Real `.env` files, `node_modules`, `dist`, personal deployment URLs, and service keys are intentionally excluded for public repository use. This version is prepared for portfolio and code review purposes.
