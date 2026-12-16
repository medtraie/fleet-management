import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { FleetIntelController } from './fleet-intel.controller';
import { FleetIntelService } from './fleet-intel.service';

@Module({
  imports: [AuthModule],
  controllers: [FleetIntelController],
  providers: [FleetIntelService],
})
export class FleetIntelModule {}
