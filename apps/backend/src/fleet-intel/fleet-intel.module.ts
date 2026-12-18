import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { FleetIntelController, FleetIntelInternalController } from './fleet-intel.controller';
import { FleetIntelService } from './fleet-intel.service';

@Module({
  imports: [AuthModule],
  controllers: [FleetIntelController, FleetIntelInternalController],
  providers: [FleetIntelService],
})
export class FleetIntelModule {}
