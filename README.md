# KisanAI MVP

KisanAI is a free hackathon-ready monorepo for farmers and admins.

## Folder Structure

```
kisanai/
  client/   # React + Vite + Tailwind + Leaflet
  server/   # Node.js + Express + PostgreSQL APIs
  database/ # schema.sql + seed.sql
  README.md
```

## Prerequisites
- Node.js 20+
- PostgreSQL 14+

## Database Setup
```bash
createdb kisanai
psql -d kisanai -f database/schema.sql
psql -d kisanai -f database/seed.sql
```

## Server setup
```bash
cd server
cp .env.example .env
npm install
npm run dev
```

## Client setup
```bash
cd client
npm install
npm run dev
```

## Environment variables (`server/.env`)
```env
PORT=4000
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/kisanai
JWT_SECRET=change_this_secret
DEMO_MODE=false
```

## Demo accounts
- Admin: `admin@kisanai.local` / `Admin@123`
- Farmer: `farmer@kisanai.local` / `Farmer@123`

## Demo mode
- Header toggle in UI enables demo weather usage from local scenarios.
- Server-level `DEMO_MODE=true` forces `/weather` and planning logic to use local demo weather.
- Direct weather demo endpoint: `/weather/demo?scenario=normal|rain|heat`.

## Key APIs
- Auth: `/auth/register`, `/auth/login`, `/auth/me`
- Farm: `/farms/me`
- Crops: `/crops`, `/crops/:cropName`
- Planning: `/plan/generate`, `/plantings/start`, `/plantings/my`, `/plantings/:id/dashboard`
- Ask AI: `/ask`
- Weather: `/weather`, `/weather/demo`
- Simulations: `/simulations/:plantingId`
- Map: `/map/plantings`
- Schemes/Admin: `/schemes`, `/admin/*`
