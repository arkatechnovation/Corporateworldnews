# Autonomous News Engine — Production Deployment Guide (cPanel/WHM VPS + PM2)

Designed for a shared Linux cPanel/WHM VPS (~16 GB RAM) using PM2 and PostgreSQL without Redis/Docker/Kafka.

## 1. Pre-Deployment Database Backup
```bash
pg_dump "$DATABASE_URL" -Fc -f "backup_corporateworldnews_$(date +%F_%H%M).dump"
```

## 2. Environment Configuration
Ensure `.env` is configured from `.env.example` with production `DATABASE_URL`, `AUTH_SECRET`, `NEXT_PUBLIC_SITE_URL`, and `CRON_SECRET`. Do **not** use localhost test credentials in production.

## 3. Non-Destructive Migration & Build
```bash
npm ci
npm run db:migrate-automation
npm run build
```

## 4. PM2 Startup (Web + Dedicated Worker)
```bash
mkdir -p logs
pm2 start ecosystem.config.cjs
pm2 save
```
- `corporateworldnews-web`: Next.js server (`max_memory_restart: 900M`).
- `corporateworldnews-worker`: Lightweight autonomous worker (`max_memory_restart: 450M`, PostgreSQL advisory lock `4893099`).

## 5. Health & Log Verification
```bash
curl -s http://127.0.0.1:3000/api/health
pm2 status
pm2 logs corporateworldnews-worker --lines 50
```

## 6. Rollback Procedures
- **Immediate Pause**: Activate **Emergency Pause** in `/admin/automation` (blocks all auto-publishing immediately).
- **Stop Worker**: `pm2 stop corporateworldnews-worker`
- **Database Rollback**: Restore pre-migration backup with `pg_restore` if needed (all new schema changes are additive and backward-compatible).
