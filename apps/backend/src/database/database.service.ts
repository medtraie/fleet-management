import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';

const EXTENDED_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS public.pois (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    category VARCHAR(50) NOT NULL DEFAULT 'client',
    description TEXT,
    color VARCHAR(20) NOT NULL DEFAULT '#10b981',
    latitude NUMERIC(9,6) NOT NULL,
    longitude NUMERIC(9,6) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.planned_routes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    color VARCHAR(20) NOT NULL DEFAULT '#06b6d4',
    waypoints JSONB NOT NULL DEFAULT '[]'::jsonb,
    distance_km NUMERIC(10,2) NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.alert_rules (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    type VARCHAR(50) NOT NULL,
    threshold NUMERIC(10,2),
    severity VARCHAR(20) NOT NULL DEFAULT 'warning',
    notify_sound BOOLEAN NOT NULL DEFAULT true,
    notify_email BOOLEAN NOT NULL DEFAULT false,
    notify_sms BOOLEAN NOT NULL DEFAULT false,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.device_sensors (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    vehicle_id UUID NOT NULL REFERENCES public.vehicles(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    sensor_type VARCHAR(50) NOT NULL DEFAULT 'custom',
    io_param VARCHAR(50) NOT NULL DEFAULT 'io1',
    unit VARCHAR(20) NOT NULL DEFAULT '',
    calibration_factor NUMERIC(10,4) NOT NULL DEFAULT 1,
    last_value VARCHAR(100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.fleet_tasks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    vehicle_id UUID REFERENCES public.vehicles(id) ON DELETE SET NULL,
    title VARCHAR(200) NOT NULL,
    priority VARCHAR(20) NOT NULL DEFAULT 'normal',
    status VARCHAR(30) NOT NULL DEFAULT 'pending',
    pickup_address TEXT,
    delivery_address TEXT,
    delivery_lat NUMERIC(9,6),
    delivery_lng NUMERIC(9,6),
    due_at TIMESTAMPTZ,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.fleet_expenses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    vehicle_id UUID REFERENCES public.vehicles(id) ON DELETE SET NULL,
    category VARCHAR(50) NOT NULL DEFAULT 'other',
    amount NUMERIC(10,2) NOT NULL,
    currency VARCHAR(10) NOT NULL DEFAULT 'MAD',
    expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.share_links (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    vehicle_id UUID NOT NULL REFERENCES public.vehicles(id) ON DELETE CASCADE,
    token VARCHAR(64) UNIQUE NOT NULL,
    label VARCHAR(150),
    expires_at TIMESTAMPTZ,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.command_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    vehicle_id UUID NOT NULL REFERENCES public.vehicles(id) ON DELETE CASCADE,
    channel VARCHAR(20) NOT NULL DEFAULT 'GPRS',
    command_type VARCHAR(50) NOT NULL,
    payload TEXT NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'acknowledged',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.vehicle_groups (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    name VARCHAR(120) NOT NULL,
    color VARCHAR(20) NOT NULL DEFAULT '#10b981',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.vehicles ADD COLUMN IF NOT EXISTS group_id UUID REFERENCES public.vehicle_groups(id) ON DELETE SET NULL;
ALTER TABLE public.drivers ADD COLUMN IF NOT EXISTS rfid_tag VARCHAR(64);
ALTER TABLE public.drivers ADD COLUMN IF NOT EXISTS full_name VARCHAR(120);

CREATE TABLE IF NOT EXISTS public.driver_messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    vehicle_id UUID REFERENCES public.vehicles(id) ON DELETE CASCADE,
    sender_role VARCHAR(30) NOT NULL DEFAULT 'dispatcher',
    message TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.media_snapshots (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    vehicle_id UUID NOT NULL REFERENCES public.vehicles(id) ON DELETE CASCADE,
    camera_channel VARCHAR(30) NOT NULL DEFAULT 'road_cam',
    event_type VARCHAR(50) NOT NULL DEFAULT 'manual_capture',
    speed NUMERIC(6,2) DEFAULT 0,
    latitude NUMERIC(9,6),
    longitude NUMERIC(9,6),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.vehicle_inspections (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    vehicle_id UUID NOT NULL REFERENCES public.vehicles(id) ON DELETE CASCADE,
    driver_name VARCHAR(120),
    inspection_type VARCHAR(20) NOT NULL DEFAULT 'pre_trip',
    checklist JSONB NOT NULL DEFAULT '{}'::jsonb,
    defects TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'ok',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    resolved_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.service_intervals (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    vehicle_id UUID NOT NULL REFERENCES public.vehicles(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    every_km NUMERIC(10,0),
    every_days INT,
    every_hours NUMERIC(10,1),
    last_service_km NUMERIC(12,2) NOT NULL DEFAULT 0,
    last_service_hours NUMERIC(12,1) NOT NULL DEFAULT 0,
    last_service_date DATE NOT NULL DEFAULT CURRENT_DATE,
    renew_auto BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.service_intervals ADD COLUMN IF NOT EXISTS every_hours NUMERIC(10,1);
ALTER TABLE public.service_intervals ADD COLUMN IF NOT EXISTS last_service_hours NUMERIC(12,1) NOT NULL DEFAULT 0;
ALTER TABLE public.service_intervals ADD COLUMN IF NOT EXISTS renew_auto BOOLEAN NOT NULL DEFAULT TRUE;

CREATE TABLE IF NOT EXISTS public.scheduled_reports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    report_type VARCHAR(50) NOT NULL DEFAULT 'trips',
    frequency VARCHAR(20) NOT NULL DEFAULT 'weekly',
    format VARCHAR(10) NOT NULL DEFAULT 'pdf',
    email VARCHAR(255) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    last_sent_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.trip_logbook (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    vehicle_id UUID NOT NULL REFERENCES public.vehicles(id) ON DELETE CASCADE,
    driver_name VARCHAR(120),
    category VARCHAR(30) NOT NULL DEFAULT 'business',
    client_name VARCHAR(150),
    distance_km NUMERIC(10,2) NOT NULL DEFAULT 0,
    notes TEXT,
    trip_date DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_scheduled_reports_tenant ON public.scheduled_reports(tenant_id);
CREATE INDEX IF NOT EXISTS idx_trip_logbook_tenant ON public.trip_logbook(tenant_id);

CREATE TABLE IF NOT EXISTS public.radars (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    radar_type VARCHAR(30) NOT NULL DEFAULT 'speed',
    speed_limit INT NOT NULL DEFAULT 60,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    radius_m INT NOT NULL DEFAULT 150,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.radar_alerts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    vehicle_id UUID NOT NULL REFERENCES public.vehicles(id) ON DELETE CASCADE,
    radar_id UUID REFERENCES public.radars(id) ON DELETE SET NULL,
    vehicle_name VARCHAR(150),
    radar_name VARCHAR(150),
    speed_kmh NUMERIC(6,1) NOT NULL,
    speed_limit INT NOT NULL,
    excess_kmh NUMERIC(6,1) NOT NULL,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    is_acknowledged BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_radars_coords ON public.radars(latitude, longitude);
CREATE INDEX IF NOT EXISTS idx_radar_alerts_tenant ON public.radar_alerts(tenant_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.vehicle_documents (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    vehicle_id UUID REFERENCES public.vehicles(id) ON DELETE CASCADE,
    driver_name VARCHAR(120),
    doc_type VARCHAR(50) NOT NULL,
    doc_number VARCHAR(100),
    expiry_date DATE NOT NULL,
    alert_days INT NOT NULL DEFAULT 30,
    notes TEXT,
    last_alert_level INT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_vehicle_documents_tenant ON public.vehicle_documents(tenant_id, expiry_date);

CREATE TABLE IF NOT EXISTS public.delivery_pods (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    vehicle_id UUID REFERENCES public.vehicles(id) ON DELETE SET NULL,
    task_id UUID,
    recipient_name VARCHAR(150) NOT NULL,
    signature_data TEXT,
    photo_data TEXT,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    notes TEXT,
    delivered_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.telemetry_archive_runs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    older_than_days INT NOT NULL,
    deleted_points INT NOT NULL DEFAULT 0,
    archived_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_delivery_pods_tenant ON public.delivery_pods(tenant_id, delivered_at DESC);

CREATE TABLE IF NOT EXISTS public.user_vehicle_access (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    vehicle_id UUID NOT NULL REFERENCES public.vehicles(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, vehicle_id)
);

ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS plan_name VARCHAR(50) NOT NULL DEFAULT 'Enterprise';
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS max_devices INT NOT NULL DEFAULT 50;
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS billing_status VARCHAR(30) NOT NULL DEFAULT 'active';
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS parent_tenant_id UUID REFERENCES public.tenants(id) ON DELETE SET NULL;
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS account_type VARCHAR(30) NOT NULL DEFAULT 'reseller';
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS max_sub_accounts INT NOT NULL DEFAULT 50;
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS auto_suspend BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS billing_notes TEXT;
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS contact_phone VARCHAR(40);
CREATE INDEX IF NOT EXISTS idx_tenants_parent ON public.tenants(parent_tenant_id);
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS sms_gateway_url TEXT;
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS sms_enabled BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS preferred_language VARCHAR(10) NOT NULL DEFAULT 'fr';
ALTER TABLE public.alert_rules ADD COLUMN IF NOT EXISTS schedule_grid JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.command_logs ADD COLUMN IF NOT EXISTS scheduled_at TIMESTAMPTZ;
ALTER TABLE public.scheduled_reports ADD COLUMN IF NOT EXISTS last_error TEXT;

CREATE INDEX IF NOT EXISTS idx_vehicle_inspections_tenant ON public.vehicle_inspections(tenant_id);
CREATE INDEX IF NOT EXISTS idx_service_intervals_tenant ON public.service_intervals(tenant_id);
CREATE INDEX IF NOT EXISTS idx_vehicle_groups_tenant ON public.vehicle_groups(tenant_id);
CREATE INDEX IF NOT EXISTS idx_driver_messages_tenant ON public.driver_messages(tenant_id);
CREATE INDEX IF NOT EXISTS idx_media_snapshots_tenant ON public.media_snapshots(tenant_id);

CREATE INDEX IF NOT EXISTS idx_pois_tenant ON public.pois(tenant_id);
CREATE INDEX IF NOT EXISTS idx_planned_routes_tenant ON public.planned_routes(tenant_id);
CREATE INDEX IF NOT EXISTS idx_alert_rules_tenant ON public.alert_rules(tenant_id);
CREATE INDEX IF NOT EXISTS idx_device_sensors_vehicle ON public.device_sensors(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_fleet_tasks_tenant ON public.fleet_tasks(tenant_id);
CREATE INDEX IF NOT EXISTS idx_fleet_expenses_tenant ON public.fleet_expenses(tenant_id);
CREATE INDEX IF NOT EXISTS idx_share_links_token ON public.share_links(token);
CREATE INDEX IF NOT EXISTS idx_command_logs_vehicle ON public.command_logs(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_gps_telemetry_vehicle_ts ON public.gps_telemetry(vehicle_id, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_alerts_tenant_resolved_ts ON public.alerts(tenant_id, resolved, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_alerts_vehicle_ts ON public.alerts(vehicle_id, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_vehicles_tenant_deleted ON public.vehicles(tenant_id) WHERE deleted_at IS NULL;
`;

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  private readonly pool: Pool;

  constructor(private readonly configService: ConfigService) {
    const databaseUrl = this.configService.get<string>('DATABASE_URL');

    if (databaseUrl) {
      this.pool = new Pool({
        connectionString: databaseUrl,
        max: 30,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 5000,
        statement_timeout: 15000,
      });
    } else {
      this.pool = new Pool({
        host: this.configService.get<string>('POSTGRES_HOST') || '127.0.0.1',
        port: parseInt(this.configService.get<string>('POSTGRES_PORT') || '5432', 10),
        user: this.configService.get<string>('POSTGRES_USER') || 'fleet_user',
        password: this.configService.get<string>('POSTGRES_PASSWORD') || 'fleet_password',
        database: this.configService.get<string>('POSTGRES_DB') || 'fleet_db',
        max: 30,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 5000,
        statement_timeout: 15000,
      });
    }

    this.pool.on('error', (err) => {
      this.logger.error(`Erreur inattendue sur le pool PostgreSQL: ${err.message}`);
    });
  }

  async onModuleInit() {
    try {
      await this.pool.query('SELECT 1');
      this.logger.log('✅ Connecté à la base de données PostgreSQL locale (Contabo)');
      const statements = EXTENDED_SCHEMA_SQL.split(';')
        .map((s) => s.trim())
        .filter((s) => s.length > 0);
      for (const stmt of statements) {
        try {
          await this.pool.query(stmt);
        } catch (stmtErr: any) {
          this.logger.warn(`DDL ignoré (${stmt.slice(0, 48)}...): ${stmtErr.message}`);
        }
      }
      this.logger.log('✅ Schéma étendu SFTMGPS (Radars, POI, Routes, Capteurs, Tâches, Dépenses) synchronisé');
    } catch (err: any) {
      this.logger.error(
        `❌ Erreur PostgreSQL lors de l'initialisation: ${err.message}`,
      );
    }
  }

  async onModuleDestroy() {
    await this.pool.end();
  }

  async query<T extends QueryResultRow = any>(
    text: string,
    params?: any[],
  ): Promise<QueryResult<T>> {
    return this.pool.query<T>(text, params);
  }

  async queryOne<T extends QueryResultRow = any>(
    text: string,
    params?: any[],
  ): Promise<T | null> {
    const result = await this.pool.query<T>(text, params);
    return result.rows[0] ?? null;
  }

  async getClient(): Promise<PoolClient> {
    return this.pool.connect();
  }

  getPoolStats() {
    return {
      totalCount: this.pool.totalCount,
      idleCount: this.pool.idleCount,
      waitingCount: this.pool.waitingCount,
    };
  }

  async transaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }
}
