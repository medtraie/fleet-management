import { Module } from '@nestjs/common';
import { GpsDevicesService } from './gps-devices.service';
import { GpsDevicesController } from './gps-devices.controller';
import { SupabaseModule } from '../supabase/supabase.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [SupabaseModule, AuthModule],
  controllers: [GpsDevicesController],
  providers: [GpsDevicesService],
  exports: [GpsDevicesService],
})
export class GpsDevicesModule {}
