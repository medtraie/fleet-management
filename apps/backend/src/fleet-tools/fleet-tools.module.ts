import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { TelemetryModule } from '../telemetry/telemetry.module';
import { FleetToolsController } from './fleet-tools.controller';
import { FleetToolsService } from './fleet-tools.service';

@Module({
  imports: [AuthModule, TelemetryModule],
  controllers: [FleetToolsController],
  providers: [FleetToolsService],
  exports: [FleetToolsService],
})
export class FleetToolsModule {}
