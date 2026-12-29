-- Run on Contabo PostgreSQL / TimescaleDB to support 500 - 1,000+ concurrent GPS vehicles smoothly
-- Usage: sudo -u postgres psql -d fleet_db -f deploy/optimize-postgres-1000.sql

-- 1. Fast B-Tree composite index for LATERAL latest-position lookups & history range scans
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_gps_telemetry_vehicle_ts_desc
  ON public.gps_telemetry (vehicle_id, timestamp DESC);

-- 2. Tenant + active vehicle lookup index
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_vehicles_tenant_active
  ON public.vehicles (tenant_id)
  WHERE deleted_at IS NULL;

-- 3. Alerts unresolved lookup index
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_alerts_tenant_resolved_ts
  ON public.alerts (tenant_id, resolved, created_at DESC);

-- 4. Refresh planner statistics
ANALYZE public.gps_telemetry;
ANALYZE public.vehicles;
ANALYZE public.alerts;

-- 5. Quick health diagnostic printout
SELECT
  (SELECT count(*) FROM pg_stat_activity) AS total_connections,
  (SELECT count(*) FROM pg_stat_activity WHERE state = 'active') AS active_queries,
  pg_size_pretty(pg_total_relation_size('public.gps_telemetry')) AS telemetry_table_size,
  (SELECT count(*) FROM public.vehicles WHERE deleted_at IS NULL) AS active_vehicles;
