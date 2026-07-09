import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BullModule } from '@nestjs/bullmq';
import { GpsGatewayService } from './gps-gateway.service';
import { ProtocolRegistry } from './protocol-registry.service';

@Module({
  imports: [
    // Configuration globale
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

    // Enregistrement de la file d'attente "telemetry"
    BullModule.registerQueue({
      name: 'telemetry',
    }),
  ],
  // ProtocolRegistry doit être déclaré AVANT GpsGatewayService (injection de dépendances)
  providers: [ProtocolRegistry, GpsGatewayService],
})
export class AppModule {}
