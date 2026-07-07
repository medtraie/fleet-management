-- ==========================================
-- 1. EXTENSIONS & FUNCTIONS UTILITAIRES
-- ==========================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";

-- Fonction pour mettre à jour automatiquement le champ updated_at
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Fonction helper pour extraire le tenant_id du JWT Supabase Auth
CREATE OR REPLACE FUNCTION public.current_tenant_id()
RETURNS UUID AS $$
BEGIN
    RETURN (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'tenant_id')::uuid;
EXCEPTION
    WHEN OTHERS THEN
        RETURN NULL;
END;
$$ LANGUAGE plpgsql STABLE;

-- ==========================================
-- 2. ENUMS ET TYPES PERSONNALISÉS
-- ==========================================

CREATE TYPE public.user_role AS ENUM (
    'super_admin',
    'tenant_admin',
    'manager',
    'dispatcher',
    'supervisor',
    'driver',
    'viewer'
);

CREATE TYPE public.vehicle_type AS ENUM (
    'car',
    'truck',
    'van',
    'motorcycle',
    'trailer',
    'heavy_machinery'
);

CREATE TYPE public.vehicle_status AS ENUM (
    'active',
    'inactive',
    'maintenance',
    'out_of_service'
);

CREATE TYPE public.geofence_type AS ENUM (
    'circle',
    'polygon'
);

CREATE TYPE public.alert_severity AS ENUM (
    'info',
    'warning',
    'critical'
);

CREATE TYPE public.maintenance_status AS ENUM (
    'scheduled',
    'in_progress',
    'completed',
    'canceled'
);

-- ==========================================
-- 3. STRUCTURE DES TABLES (CŒUR APPLICATION)
-- ==========================================

-- Table Tenants (Multi-Tenant Core)
CREATE TABLE public.tenants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    subdomain VARCHAR(100) UNIQUE NOT NULL,
    logo_url TEXT,
    settings JSONB DEFAULT '{}'::jsonb,
    subscription_status VARCHAR(50) DEFAULT 'trial',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ
);

CREATE TRIGGER set_tenants_updated_at
BEFORE UPDATE ON public.tenants
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


-- Table Profiles (Utilisateurs liés à auth.users de Supabase)
CREATE TABLE public.profiles (
    id UUID PRIMARY KEY, -- Référence à auth.users(id)
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    role public.user_role NOT NULL DEFAULT 'viewer',
    phone VARCHAR(30),
    avatar_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ
);

CREATE TRIGGER set_profiles_updated_at
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


-- Table Vehicles
CREATE TABLE public.vehicles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    license_plate VARCHAR(50) NOT NULL,
    vin VARCHAR(17),
    make VARCHAR(100),
    model VARCHAR(100),
    year INT,
    type public.vehicle_type NOT NULL DEFAULT 'car',
    status public.vehicle_status NOT NULL DEFAULT 'active',
    fuel_capacity NUMERIC(6,2),
    odometer_offset NUMERIC(10,2) DEFAULT 0.0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ
);

CREATE TRIGGER set_vehicles_updated_at
BEFORE UPDATE ON public.vehicles
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


-- Table Drivers
CREATE TABLE public.drivers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    profile_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    license_number VARCHAR(100) NOT NULL,
    license_expiry DATE,
    status VARCHAR(50) NOT NULL DEFAULT 'available',
    phone VARCHAR(30),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ
);

CREATE TRIGGER set_drivers_updated_at
BEFORE UPDATE ON public.drivers
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


-- Table GPS Devices (Boîtiers matériels)
CREATE TABLE public.gps_devices (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    vehicle_id UUID UNIQUE REFERENCES public.vehicles(id) ON DELETE SET NULL,
    imei VARCHAR(20) UNIQUE NOT NULL,
    model VARCHAR(100),
    sim_number VARCHAR(30),
    status VARCHAR(50) DEFAULT 'active',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ
);

CREATE TRIGGER set_gps_devices_updated_at
BEFORE UPDATE ON public.gps_devices
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


-- Table Geofences
CREATE TABLE public.geofences (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    type public.geofence_type NOT NULL DEFAULT 'polygon',
    geom geometry(Geometry, 4326) NOT NULL,
    radius_meters NUMERIC(8,2),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ
);

CREATE TRIGGER set_geofences_updated_at
BEFORE UPDATE ON public.geofences
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


-- Table Alerts
CREATE TABLE public.alerts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    vehicle_id UUID REFERENCES public.vehicles(id) ON DELETE CASCADE,
    geofence_id UUID REFERENCES public.geofences(id) ON DELETE SET NULL,
    type VARCHAR(100) NOT NULL,
    severity public.alert_severity NOT NULL DEFAULT 'warning',
    message TEXT NOT NULL,
    timestamp TIMESTAMPTZ NOT NULL,
    geom geography(Point, 4326),
    resolved BOOLEAN NOT NULL DEFAULT false,
    resolved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    resolved_at TIMESTAMPTZ,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);


-- Table Maintenance Logs
CREATE TABLE public.maintenance_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    vehicle_id UUID NOT NULL REFERENCES public.vehicles(id) ON DELETE CASCADE,
    description VARCHAR(255) NOT NULL,
    cost NUMERIC(10,2) DEFAULT 0.00,
    odometer_at_service NUMERIC(10,2),
    service_date DATE NOT NULL,
    status public.maintenance_status NOT NULL DEFAULT 'scheduled',
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ
);

CREATE TRIGGER set_maintenance_logs_updated_at
BEFORE UPDATE ON public.maintenance_logs
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


-- Table Fuel Logs
CREATE TABLE public.fuel_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    vehicle_id UUID NOT NULL REFERENCES public.vehicles(id) ON DELETE CASCADE,
    driver_id UUID REFERENCES public.drivers(id) ON DELETE SET NULL,
    liters NUMERIC(6,2) NOT NULL,
    cost NUMERIC(8,2) NOT NULL,
    odometer NUMERIC(10,2) NOT NULL,
    fuel_station VARCHAR(150),
    timestamp TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Table Vehicle Assignments (Sujet d'affectation dynamique)
CREATE TABLE public.vehicle_assignments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    vehicle_id UUID NOT NULL REFERENCES public.vehicles(id) ON DELETE CASCADE,
    driver_id UUID NOT NULL REFERENCES public.drivers(id) ON DELETE CASCADE,
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    released_at TIMESTAMPTZ
);


-- ==========================================
-- 4. PARTITIONNEMENT DE LA TÉLÉMÉTRIE (GPS)
-- ==========================================

-- Table GPS Telemetry (Master Table partitionnée par plage temporelle)
CREATE TABLE public.gps_telemetry (
    id BIGSERIAL,
    vehicle_id UUID NOT NULL,
    imei VARCHAR(20) NOT NULL,
    timestamp TIMESTAMPTZ NOT NULL,
    latitude NUMERIC(9,6) NOT NULL,
    longitude NUMERIC(9,6) NOT NULL,
    speed NUMERIC(5,2) NOT NULL,
    course NUMERIC(5,2),
    altitude NUMERIC(6,2),
    satellites INT,
    ignition BOOLEAN NOT NULL DEFAULT false,
    fuel_level NUMERIC(5,2),
    odometer NUMERIC(12,3),
    geom geography(Point, 4326),
    attributes JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (id, timestamp)
) PARTITION BY RANGE (timestamp);

-- Partition par défaut (pour recueillir les données hors des partitions créées)
CREATE TABLE public.gps_telemetry_default PARTITION OF public.gps_telemetry DEFAULT;


-- ==========================================
-- 5. INDEXATION D'OPTIMISATION
-- ==========================================

-- Index Multi-Tenancy (B-Tree)
CREATE INDEX idx_profiles_tenant ON public.profiles(tenant_id);
CREATE INDEX idx_vehicles_tenant ON public.vehicles(tenant_id);
CREATE INDEX idx_drivers_tenant ON public.drivers(tenant_id);
CREATE INDEX idx_gps_devices_tenant ON public.gps_devices(tenant_id);
CREATE INDEX idx_geofences_tenant ON public.geofences(tenant_id);
CREATE INDEX idx_alerts_tenant ON public.alerts(tenant_id);
CREATE INDEX idx_maintenance_tenant ON public.maintenance_logs(tenant_id);
CREATE INDEX idx_fuel_tenant ON public.fuel_logs(tenant_id);

-- Index Spatiotemporels
CREATE INDEX idx_geofences_geom ON public.geofences USING gist(geom);
CREATE INDEX idx_telemetry_geom ON public.gps_telemetry USING gist(geom);
CREATE INDEX idx_telemetry_vehicle_time ON public.gps_telemetry(vehicle_id, timestamp DESC);
CREATE INDEX idx_telemetry_imei_time ON public.gps_telemetry(imei, timestamp DESC);


-- ==========================================
-- 6. SYSTEME DE SECURITE & AUDIT LOGS
-- ==========================================

CREATE TABLE public.audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    user_id UUID,
    action VARCHAR(50) NOT NULL,
    table_name VARCHAR(100) NOT NULL,
    record_id UUID NOT NULL,
    old_data JSONB,
    new_data JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Trigger pour interdire la suppression ou la modification des audits (Non-Répudiation)
CREATE OR REPLACE FUNCTION public.prevent_audit_alteration()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'Les enregistrements d audit ne peuvent pas être modifiés ou supprimés.';
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER audit_safety
BEFORE UPDATE OR DELETE ON public.audit_logs
FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_alteration();

-- Fonction Trigger Générique pour l'audit automatique des écritures
CREATE OR REPLACE FUNCTION public.audit_trigger_func()
RETURNS TRIGGER AS $$
DECLARE
    v_tenant_id UUID;
    v_user_id UUID;
    v_old JSONB := NULL;
    v_new JSONB := NULL;
    v_record_id UUID;
BEGIN
    -- Extraction du contexte utilisateur
    v_tenant_id := public.current_tenant_id();
    BEGIN
        v_user_id := (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid;
    EXCEPTION WHEN OTHERS THEN
        v_user_id := NULL;
    END;

    IF (TG_OP = 'DELETE') THEN
        v_old := to_jsonb(OLD);
        -- Essayer d'extraire la clé primaire UUID
        BEGIN
            v_record_id := OLD.id;
        EXCEPTION WHEN OTHERS THEN
            v_record_id := NULL;
        END;
        IF v_tenant_id IS NULL THEN
            BEGIN
                v_tenant_id := OLD.tenant_id;
            EXCEPTION WHEN OTHERS THEN
                v_tenant_id := NULL;
            END;
        END IF;
    ELSIF (TG_OP = 'UPDATE') THEN
        v_old := to_jsonb(OLD);
        v_new := to_jsonb(NEW);
        BEGIN
            v_record_id := NEW.id;
        EXCEPTION WHEN OTHERS THEN
            v_record_id := NULL;
        END;
        IF v_tenant_id IS NULL THEN
            BEGIN
                v_tenant_id := NEW.tenant_id;
            EXCEPTION WHEN OTHERS THEN
                v_tenant_id := NULL;
            END;
        END IF;
    ELSIF (TG_OP = 'INSERT') THEN
        v_new := to_jsonb(NEW);
        BEGIN
            v_record_id := NEW.id;
        EXCEPTION WHEN OTHERS THEN
            v_record_id := NULL;
        END;
        IF v_tenant_id IS NULL THEN
            BEGIN
                v_tenant_id := NEW.tenant_id;
            EXCEPTION WHEN OTHERS THEN
                v_tenant_id := NULL;
            END;
        END IF;
    END IF;

    -- Si aucun tenant n'a pu être identifié, ne pas insérer l'audit pour éviter les erreurs de clés étrangères
    IF v_tenant_id IS NOT NULL THEN
        INSERT INTO public.audit_logs(tenant_id, user_id, action, table_name, record_id, old_data, new_data)
        VALUES (v_tenant_id, v_user_id, TG_OP, TG_TABLE_NAME, coalesce(v_record_id, uuid_nil()), v_old, v_new);
    END IF;

    IF (TG_OP = 'DELETE') THEN
        RETURN OLD;
    ELSE
        RETURN NEW;
    END IF;
END;
$$ LANGUAGE plpgsql;

-- Attachement du trigger d'audit aux tables critiques
CREATE TRIGGER audit_profiles AFTER INSERT OR UPDATE OR DELETE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_func();
CREATE TRIGGER audit_vehicles AFTER INSERT OR UPDATE OR DELETE ON public.vehicles FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_func();
CREATE TRIGGER audit_drivers AFTER INSERT OR UPDATE OR DELETE ON public.drivers FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_func();
CREATE TRIGGER audit_gps_devices AFTER INSERT OR UPDATE OR DELETE ON public.gps_devices FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_func();
CREATE TRIGGER audit_geofences AFTER INSERT OR UPDATE OR DELETE ON public.geofences FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_func();


-- ==========================================
-- 7. DEFINITION DE LA ROW LEVEL SECURITY (RLS)
-- ==========================================

-- Activer la RLS sur toutes les tables métiers
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.drivers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gps_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.geofences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fuel_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicle_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- note: la table `tenants` est gérée soit par RLS (les utilisateurs ne voient que leur propre tenant)
ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;

-- Politique d'accès pour tenants
CREATE POLICY tenants_isolation_policy ON public.tenants
    FOR ALL USING (id = public.current_tenant_id());

-- Politiques RLS génériques pour les tables liées au tenant
CREATE POLICY profiles_isolation_policy ON public.profiles
    FOR ALL USING (tenant_id = public.current_tenant_id()) WITH CHECK (tenant_id = public.current_tenant_id());

CREATE POLICY vehicles_isolation_policy ON public.vehicles
    FOR ALL USING (tenant_id = public.current_tenant_id()) WITH CHECK (tenant_id = public.current_tenant_id());

CREATE POLICY drivers_isolation_policy ON public.drivers
    FOR ALL USING (tenant_id = public.current_tenant_id()) WITH CHECK (tenant_id = public.current_tenant_id());

CREATE POLICY gps_devices_isolation_policy ON public.gps_devices
    FOR ALL USING (tenant_id = public.current_tenant_id()) WITH CHECK (tenant_id = public.current_tenant_id());

CREATE POLICY geofences_isolation_policy ON public.geofences
    FOR ALL USING (tenant_id = public.current_tenant_id()) WITH CHECK (tenant_id = public.current_tenant_id());

CREATE POLICY alerts_isolation_policy ON public.alerts
    FOR ALL USING (tenant_id = public.current_tenant_id()) WITH CHECK (tenant_id = public.current_tenant_id());

CREATE POLICY maintenance_isolation_policy ON public.maintenance_logs
    FOR ALL USING (tenant_id = public.current_tenant_id()) WITH CHECK (tenant_id = public.current_tenant_id());

CREATE POLICY fuel_isolation_policy ON public.fuel_logs
    FOR ALL USING (tenant_id = public.current_tenant_id()) WITH CHECK (tenant_id = public.current_tenant_id());

CREATE POLICY assignments_isolation_policy ON public.vehicle_assignments
    FOR ALL USING (tenant_id = public.current_tenant_id()) WITH CHECK (tenant_id = public.current_tenant_id());

CREATE POLICY audits_isolation_policy ON public.audit_logs
    FOR SELECT USING (tenant_id = public.current_tenant_id());


-- 11. FONCTIONS GÉOFENCING ET DÉTECTION
CREATE OR REPLACE FUNCTION public.check_point_in_geofence(geofence_id UUID, lat NUMERIC, lon NUMERIC)
RETURNS BOOLEAN AS $$
DECLARE
    g_geom geometry;
    g_type public.geofence_type;
    g_radius NUMERIC;
    is_inside BOOLEAN;
BEGIN
    SELECT geom, type, radius_meters INTO g_geom, g_type, g_radius
    FROM public.geofences
    WHERE id = geofence_id AND deleted_at IS NULL;

    IF NOT FOUND THEN
        RETURN FALSE;
    END IF;

    IF g_type = 'circle' THEN
        is_inside := ST_DWithin(
            g_geom::geography,
            ST_SetSRID(ST_Point(lon, lat), 4326)::geography,
            g_radius
        );
    ELSE
        is_inside := ST_Contains(
            g_geom,
            ST_SetSRID(ST_Point(lon, lat), 4326)
        );
    END IF;

    RETURN is_inside;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

