import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BullModule } from '@nestjs/bullmq';
import { SupabaseModule } from './supabase/supabase.module';
import { AuthModule } from './auth/auth.module';
import { VehiclesModule } from './vehicles/vehicles.module';
import { TelemetryModule } from './telemetry/telemetry.module';
import { QueueModule } from './queue/queue.module';
import { DriversModule } from './drivers/drivers.module';
import { GpsDevicesModule } from './gps-devices/gps-devices.module';
import { AssignmentsModule } from './assignments/assignments.module';
import { GeofencesModule } from './geofences/geofences.module';
import { AlertsModule } from './alerts/alerts.module';
import { MaintenanceModule } from './maintenance/maintenance.module';
import { FuelModule } from './fuel/fuel.module';
import { TenantsModule } from './tenants/tenants.module';

@Module({
  imports: [
    // Configuration globale des variables d'environnement (.env)
    ConfigModule.forRoot({
      isGlobal: true,
    }),

    // Connexion asynchrone globale à Redis pour BullMQ
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        connection: {
          host: configService.get<string>('REDIS_HOST') || 'localhost',
          port: parseInt(configService.get<string>('REDIS_PORT') || '6379', 10),
        },
      }),
    }),

    // Modules d'infrastructure et métiers
    SupabaseModule,
    AuthModule,
    VehiclesModule,
    DriversModule,
    GpsDevicesModule,
    AssignmentsModule,
    GeofencesModule,
    AlertsModule,
    MaintenanceModule,
    FuelModule,
    TenantsModule,
    TelemetryModule,
    QueueModule,
  ],
})
export class AppModule {}
