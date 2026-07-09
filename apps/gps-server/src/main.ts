import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { Logger } from '@nestjs/common';

async function bootstrap() {
  const logger = new Logger('GpsServer');

  const app = await NestFactory.create(AppModule, {
    logger: ['log', 'error', 'warn', 'debug'],
  });

  // Le serveur GPS n'expose pas d'API HTTP externe.
  // Il utilise uniquement un serveur TCP interne (port 5001) géré par GpsGatewayService.
  // On l'écoute sur le port 3002 pour éviter tout conflit avec:
  //   - Port 3000: fleet-web (Next.js)
  //   - Port 3001: fleet-backend (NestJS API)
  //   - Port 5001: GPS TCP socket (géré dans GpsGatewayService)
  const httpPort = parseInt(process.env.HTTP_PORT ?? '3002', 10);
  await app.listen(httpPort, '127.0.0.1'); // Seulement localhost, pas exposé
  logger.log(`✅ GPS Server HTTP (interne) démarré sur http://127.0.0.1:${httpPort}`);
}

bootstrap();
