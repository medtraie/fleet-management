import { Controller, Get, Post, Put, Delete, Body, Param, Query, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { AuthGuard } from '../auth/guards/auth.guard';
import { FleetIntelService } from './fleet-intel.service';

const clampDays = (d?: string) => Math.min(60, Math.max(1, parseInt(d || '7', 10) || 7));

@ApiTags('FleetIntel')
@ApiBearerAuth('JWT-auth')
@UseGuards(AuthGuard)
@Controller('fleet-intel')
export class FleetIntelController {
  constructor(private readonly service: FleetIntelService) {}

  @Get('trips/:vehicleId')
  trips(@Req() req: any, @Param('vehicleId') vehicleId: string, @Query('days') days?: string) {
    return this.service.getTrips(req.user.tenant_id, vehicleId, clampDays(days));
  }

  @Get('fuel-events/:vehicleId')
  fuel(@Req() req: any, @Param('vehicleId') vehicleId: string, @Query('days') days?: string) {
    return this.service.getFuelEvents(req.user.tenant_id, vehicleId, clampDays(days));
  }

  @Get('sustainability')
  sustainability(@Req() req: any, @Query('days') days?: string) {
    return this.service.getSustainability(req.user.tenant_id, clampDays(days));
  }

  @Get('inspections')
  listInspections(@Req() req: any) {
    return this.service.listInspections(req.user.tenant_id);
  }

  @Post('inspections')
  createInspection(@Req() req: any, @Body() body: any) {
    return this.service.createInspection(req.user.tenant_id, body);
  }

  @Put('inspections/:id/resolve')
  resolveInspection(@Req() req: any, @Param('id') id: string) {
    return this.service.resolveInspection(req.user.tenant_id, id);
  }

  @Delete('inspections/:id')
  deleteInspection(@Req() req: any, @Param('id') id: string) {
    return this.service.deleteInspection(req.user.tenant_id, id);
  }

  @Get('service-intervals')
  listIntervals(@Req() req: any) {
    return this.service.listServiceIntervals(req.user.tenant_id);
  }

  @Post('service-intervals')
  createInterval(@Req() req: any, @Body() body: any) {
    return this.service.createServiceInterval(req.user.tenant_id, body);
  }

  @Put('service-intervals/:id/done')
  markDone(@Req() req: any, @Param('id') id: string) {
    return this.service.markServiceDone(req.user.tenant_id, id);
  }

  @Delete('service-intervals/:id')
  deleteInterval(@Req() req: any, @Param('id') id: string) {
    return this.service.deleteServiceInterval(req.user.tenant_id, id);
  }

  @Get('driving-hours')
  drivingHours(@Req() req: any, @Query('days') days?: string) {
    return this.service.getDrivingHours(req.user.tenant_id, clampDays(days));
  }
}
