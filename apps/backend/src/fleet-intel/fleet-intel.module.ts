import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { TelemetryModule } from '../telemetry/telemetry.module';
import { FleetIntelController, FleetIntelInternalController, FleetIntelPublicController } from './fleet-intel.controller';
import { FleetIntelService } from './fleet-intel.service';

@Module({
  imports: [AuthModule, TelemetryModule],
  controllers: [FleetIntelController, FleetIntelInternalController, FleetIntelPublicController],
  providers: [FleetIntelService],
})
export class FleetIntelModule {}
