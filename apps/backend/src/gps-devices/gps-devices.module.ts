import { Module } from '@nestjs/common';
import { GpsDevicesService } from './gps-devices.service';
import { GpsDevicesController } from './gps-devices.controller';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule],
  controllers: [GpsDevicesController],
  providers: [GpsDevicesService],
  exports: [GpsDevicesService],
})
export class GpsDevicesModule {}
