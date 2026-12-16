import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BullModule } from '@nestjs/bullmq';
import { DatabaseModule } from './database/database.module';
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
import { FleetToolsModule } from './fleet-tools/fleet-tools.module';
import { FleetIntelModule } from './fleet-intel/fleet-intel.module';

@Module({
  imports: [
    // Configuration globale des variables d'environnement (.env)
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [
        `${__dirname}/../.env`,                // dist/main or src/main → apps/backend/.env
        `${__dirname}/../../../.env`,          // dist/main → monorepo root .env
        `${__dirname}/../../../../apps/backend/.env`, // fallback monorepo root
        '.env',                                // CWD fallback
      ],
    }),

    // Connexion asynchrone globale à Redis pour BullMQ
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        connection: {
          host: configService.get<string>('REDIS_HOST') || '127.0.0.1',
          port: parseInt(configService.get<string>('REDIS_PORT') || '6379', 10),
        },
      }),
    }),
    QueueModule,

    // Modules d'infrastructure et métiers
    DatabaseModule,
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
    FleetToolsModule,
    FleetIntelModule,
  ],
})
export class AppModule {}
