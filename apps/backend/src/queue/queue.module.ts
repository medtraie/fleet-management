import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { TelemetryProcessor } from './telemetry.processor';
import { TelemetryModule } from '../telemetry/telemetry.module';

@Module({
  imports: [
    BullModule.registerQueue({
      name: 'telemetry',
    }),
    TelemetryModule,
  ],
  providers: [TelemetryProcessor],
  exports: [BullModule],
})
export class QueueModule {}
