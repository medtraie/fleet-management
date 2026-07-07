import { z } from 'zod';

// ==========================================
// Constants & Enums
// ==========================================

export const UserRole = {
  SUPER_ADMIN: 'super_admin',
  TENANT_ADMIN: 'tenant_admin',
  MANAGER: 'manager',
  DISPATCHER: 'dispatcher',
  SUPERVISOR: 'supervisor',
  DRIVER: 'driver',
  VIEWER: 'viewer',
} as const;

export type UserRole = typeof UserRole[keyof typeof UserRole];

export const VehicleType = {
  CAR: 'car',
  TRUCK: 'truck',
  VAN: 'van',
  MOTORCYCLE: 'motorcycle',
  TRAILER: 'trailer',
  HEAVY_MACHINERY: 'heavy_machinery',
} as const;

export type VehicleType = typeof VehicleType[keyof typeof VehicleType];

export const VehicleStatus = {
  ACTIVE: 'active',
  INACTIVE: 'inactive',
  MAINTENANCE: 'maintenance',
  OUT_OF_SERVICE: 'out_of_service',
} as const;

export type VehicleStatus = typeof VehicleStatus[keyof typeof VehicleStatus];

export const AlertSeverity = {
  INFO: 'info',
  WARNING: 'warning',
  CRITICAL: 'critical',
} as const;

export type AlertSeverity = typeof AlertSeverity[keyof typeof AlertSeverity];

// ==========================================
// Schemas & Types
// ==========================================

// Telemetry Ingestion Payload
export const TelemetryPayloadSchema = z.object({
  imei: z.string().min(10).max(20),
  timestamp: z.preprocess((val) => (typeof val === 'string' ? new Date(val) : val), z.date()),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  speed: z.number().nonnegative(),
  course: z.number().min(0).max(360).optional(),
  altitude: z.number().optional(),
  satellites: z.number().int().nonnegative().optional(),
  ignition: z.boolean(),
  fuel_level: z.number().nonnegative().optional(),
  odometer: z.number().nonnegative().optional(),
  attributes: z.record(z.any()).default({}),
});

export type TelemetryPayload = z.infer<typeof TelemetryPayloadSchema>;

// Authentication
export const LoginInputSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

export type LoginInput = z.infer<typeof LoginInputSchema>;

export const RegisterTenantSchema = z.object({
  companyName: z.string().min(2).max(100),
  subdomain: z.string().min(2).max(50).regex(/^[a-z0-9-]+$/, {
    message: "Le sous-domaine ne doit contenir que des lettres minuscules, chiffres et tirets.",
  }),
  adminEmail: z.string().email(),
  adminPassword: z.string().min(6),
  firstName: z.string().min(2).max(100),
  lastName: z.string().min(2).max(100),
});

export type RegisterTenant = z.infer<typeof RegisterTenantSchema>;

// Vehicles CRUD
export const CreateVehicleSchema = z.object({
  name: z.string().min(1).max(100),
  license_plate: z.string().min(1).max(50),
  vin: z.string().length(17).optional().or(z.literal('')),
  make: z.string().max(100).optional(),
  model: z.string().max(100).optional(),
  year: z.number().int().min(1900).max(new Date().getFullYear() + 1).optional(),
  type: z.enum([
    VehicleType.CAR,
    VehicleType.TRUCK,
    VehicleType.VAN,
    VehicleType.MOTORCYCLE,
    VehicleType.TRAILER,
    VehicleType.HEAVY_MACHINERY
  ]).default(VehicleType.CAR),
  status: z.enum([
    VehicleStatus.ACTIVE,
    VehicleStatus.INACTIVE,
    VehicleStatus.MAINTENANCE,
    VehicleStatus.OUT_OF_SERVICE
  ]).default(VehicleStatus.ACTIVE),
  fuel_capacity: z.number().positive().optional(),
  odometer_offset: z.number().nonnegative().default(0),
});

export type CreateVehicle = z.infer<typeof CreateVehicleSchema>;

// Drivers CRUD
export const CreateDriverSchema = z.object({
  profile_id: z.string().uuid().optional(),
  license_number: z.string().min(1).max(100),
  license_expiry: z.preprocess((val) => (typeof val === 'string' ? new Date(val) : val), z.date()).optional(),
  status: z.string().default('available'),
  phone: z.string().max(30).optional(),
});

export type CreateDriver = z.infer<typeof CreateDriverSchema>;

// Geofence Definition
export const CreateGeofenceSchema = z.object({
  name: z.string().min(1).max(150),
  type: z.enum(['circle', 'polygon']),
  geom: z.any(),
  radius_meters: z.number().positive().optional(),
});

export type CreateGeofence = z.infer<typeof CreateGeofenceSchema>;

// Alert Resolution
export const ResolveAlertSchema = z.object({
  notes: z.string().min(1),
});

export type ResolveAlert = z.infer<typeof ResolveAlertSchema>;

// GPS Devices
export const CreateGpsDeviceSchema = z.object({
  vehicle_id: z.string().uuid().optional().or(z.literal('')),
  imei: z.string().min(15).max(20),
  phone_number: z.string().max(30).optional(),
  model: z.string().max(100).optional(),
  status: z.string().default('offline'),
});

export type CreateGpsDevice = z.infer<typeof CreateGpsDeviceSchema>;

// Vehicle Assignments
export const CreateAssignmentSchema = z.object({
  vehicle_id: z.string().uuid(),
  driver_id: z.string().uuid(),
});

export type CreateAssignment = z.infer<typeof CreateAssignmentSchema>;

// Maintenance Logs
export const CreateMaintenanceSchema = z.object({
  vehicle_id: z.string().uuid(),
  description: z.string().min(1).max(255),
  scheduled_at: z.preprocess((val) => (typeof val === 'string' ? new Date(val) : val), z.date()),
  completed_at: z.preprocess((val) => (typeof val === 'string' ? new Date(val) : val), z.date()).optional(),
  cost: z.number().positive().optional(),
  status: z.string().default('scheduled'),
});

export type CreateMaintenance = z.infer<typeof CreateMaintenanceSchema>;

// Fuel Logs
export const CreateFuelLogSchema = z.object({
  vehicle_id: z.string().uuid(),
  amount_liters: z.number().positive(),
  cost: z.number().positive().optional(),
  odometer: z.number().positive().optional(),
  timestamp: z.preprocess((val) => (typeof val === 'string' ? new Date(val) : val), z.date()),
});

export type CreateFuelLog = z.infer<typeof CreateFuelLogSchema>;


