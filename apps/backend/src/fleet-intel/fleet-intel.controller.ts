import { Controller, Get, Post, Put, Delete, Body, Param, Query, Req, Headers, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '@fleet/shared';
import { FleetIntelService } from './fleet-intel.service';

const clampDays = (d?: string) => Math.min(60, Math.max(1, parseInt(d || '7', 10) || 7));

@ApiTags('FleetIntel')
@ApiBearerAuth('JWT-auth')
@UseGuards(AuthGuard, RolesGuard)
@Controller('fleet-intel')
export class FleetIntelController {
  constructor(private readonly service: FleetIntelService) {}

  @Get('trips/:vehicleId')
  trips(@Req() req: any, @Param('vehicleId') vehicleId: string, @Query('days') days?: string) {
    return this.service.getTrips(req.user.tenant_id, vehicleId, clampDays(days));
  }

  @Get('report/:vehicleId')
  report(
    @Req() req: any,
    @Param('vehicleId') vehicleId: string,
    @Query('type') type?: string,
    @Query('days') days?: string,
    @Query('speed_limit') speedLimit?: string,
    @Query('min_stop') minStop?: string,
  ) {
    return this.service.getReport(
      req.user.tenant_id,
      vehicleId,
      type || 'general',
      clampDays(days),
      Math.max(10, parseInt(speedLimit || '90', 10) || 90),
      Math.max(1, parseInt(minStop || '5', 10) || 5),
    );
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

  @Get('safety-scores')
  safetyScores(@Req() req: any, @Query('days') days?: string) {
    return this.service.getSafetyScores(req.user.tenant_id, clampDays(days));
  }

  @Get('diagnostics')
  diagnostics(@Req() req: any) {
    return this.service.getDiagnosticsAndColdChain(req.user.tenant_id);
  }

  @Get('rules')
  listRules(@Req() req: any) {
    return this.service.listAlertRules(req.user.tenant_id);
  }

  @Post('rules')
  createRule(@Req() req: any, @Body() body: any) {
    return this.service.createAlertRule(req.user.tenant_id, body);
  }

  @Put('rules/:id/toggle')
  toggleRule(@Req() req: any, @Param('id') id: string) {
    return this.service.toggleAlertRule(req.user.tenant_id, id);
  }

  @Delete('rules/:id')
  deleteRule(@Req() req: any, @Param('id') id: string) {
    return this.service.deleteAlertRule(req.user.tenant_id, id);
  }

  @Get('scheduled-reports')
  listScheduledReports(@Req() req: any) {
    return this.service.listScheduledReports(req.user.tenant_id);
  }

  @Post('scheduled-reports')
  createScheduledReport(@Req() req: any, @Body() body: any) {
    return this.service.createScheduledReport(req.user.tenant_id, body);
  }

  @Put('scheduled-reports/:id/toggle')
  toggleScheduledReport(@Req() req: any, @Param('id') id: string) {
    return this.service.toggleScheduledReport(req.user.tenant_id, id);
  }

  @Delete('scheduled-reports/:id')
  deleteScheduledReport(@Req() req: any, @Param('id') id: string) {
    return this.service.deleteScheduledReport(req.user.tenant_id, id);
  }

  @Get('logbook')
  listLogbook(@Req() req: any) {
    return this.service.listTripLogbook(req.user.tenant_id);
  }

  @Post('logbook')
  createLogbook(@Req() req: any, @Body() body: any) {
    return this.service.createTripLogbookEntry(req.user.tenant_id, body);
  }

  @Delete('logbook/:id')
  deleteLogbook(@Req() req: any, @Param('id') id: string) {
    return this.service.deleteTripLogbookEntry(req.user.tenant_id, id);
  }

  @Get('users')
  listUsers(@Req() req: any) {
    return this.service.listSubUsers(req.user.tenant_id);
  }

  @Post('users')
  @Roles(UserRole.SUPER_ADMIN, UserRole.TENANT_ADMIN, UserRole.MANAGER)
  createUser(@Req() req: any, @Body() body: any) {
    return this.service.createSubUser(req.user.tenant_id, body);
  }

  @Delete('users/:id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.TENANT_ADMIN)
  deleteUser(@Req() req: any, @Param('id') id: string) {
    return this.service.deleteSubUser(req.user.tenant_id, req.user.id || req.user.sub, id);
  }

  @Get('my-access')
  myAccess(@Req() req: any) {
    return this.service.getMyVehicleAccess(req.user.tenant_id, req.user.id || req.user.sub);
  }

  @Get('commands')
  listCommands(@Req() req: any) {
    return this.service.listCommandLogs(req.user.tenant_id);
  }

  @Post('commands')
  @Roles(UserRole.SUPER_ADMIN, UserRole.TENANT_ADMIN, UserRole.MANAGER, UserRole.DISPATCHER)
  sendCommand(@Req() req: any, @Body() body: any) {
    return this.service.sendCommandTemplate(req.user.tenant_id, body);
  }

  @Get('saas-admin')
  @Roles(UserRole.SUPER_ADMIN, UserRole.TENANT_ADMIN, UserRole.MANAGER)
  getSaasAdmin(@Req() req: any) {
    return this.service.getSaasAdmin(req.user.tenant_id);
  }

  @Put('saas-admin')
  @Roles(UserRole.SUPER_ADMIN, UserRole.TENANT_ADMIN)
  updateSaasAdmin(@Req() req: any, @Body() body: any) {
    return this.service.updateSaasAdmin(req.user.tenant_id, body);
  }

  @Post('test-sms')
  @Roles(UserRole.SUPER_ADMIN, UserRole.TENANT_ADMIN, UserRole.MANAGER)
  testSms(@Req() req: any, @Body() body: any) {
    return this.service.sendTestSms(req.user.tenant_id, body);
  }

  @Post('test-email')
  @Roles(UserRole.SUPER_ADMIN, UserRole.TENANT_ADMIN, UserRole.MANAGER)
  testEmail(@Req() req: any, @Body() body: any) {
    return this.service.testEmail(req.user.tenant_id, body);
  }

  @Post('send-report-email')
  sendReportEmail(@Req() req: any, @Body() body: any) {
    return this.service.sendReportNowByEmail(req.user.tenant_id, body);
  }

  @Get('radars')
  listRadars(@Req() req: any) {
    return this.service.listRadars(req.user.tenant_id);
  }

  @Post('radars')
  createRadar(@Req() req: any, @Body() body: any) {
    return this.service.createRadar(req.user.tenant_id, body);
  }

  @Delete('radars/:id')
  deleteRadar(@Req() req: any, @Param('id') id: string) {
    return this.service.deleteRadar(req.user.tenant_id, id);
  }

  @Get('radar-alerts')
  listRadarAlerts(@Req() req: any) {
    return this.service.listRadarAlerts(req.user.tenant_id);
  }

  @Post('radar-alerts')
  recordRadarViolation(@Req() req: any, @Body() body: any) {
    return this.service.recordRadarViolation(req.user.tenant_id, body);
  }

  @Put('radar-alerts/:id/ack')
  ackRadarAlert(@Req() req: any, @Param('id') id: string) {
    return this.service.acknowledgeRadarAlert(req.user.tenant_id, id);
  }

  @Get('diagnostic/:vehicleId')
  diagnostic(@Req() req: any, @Param('vehicleId') vehicleId: string) {
    return this.service.runVehicleDiagnostic(req.user.tenant_id, vehicleId);
  }

  @Post('test-whatsapp')
  testWhatsApp(@Req() req: any, @Body() body: any) {
    return this.service.testWhatsApp(req.user.tenant_id, body);
  }

  @Get('documents')
  listDocuments(@Req() req: any) {
    return this.service.listDocuments(req.user.tenant_id);
  }

  @Post('documents')
  createDocument(@Req() req: any, @Body() body: any) {
    return this.service.createDocument(req.user.tenant_id, body);
  }

  @Put('documents/:id/renew')
  renewDocument(@Req() req: any, @Param('id') id: string, @Body() body: any) {
    return this.service.renewDocument(req.user.tenant_id, id, body);
  }

  @Post('documents/:id/remind')
  remindDocument(@Req() req: any, @Param('id') id: string) {
    return this.service.remindDocumentNow(req.user.tenant_id, id);
  }

  @Delete('documents/:id')
  deleteDocument(@Req() req: any, @Param('id') id: string) {
    return this.service.deleteDocument(req.user.tenant_id, id);
  }

  @Get('anti-theft')
  getAntiTheft(@Req() req: any) {
    return this.service.getAntiTheftConfig(req.user.tenant_id);
  }

  @Put('anti-theft')
  updateAntiTheft(@Req() req: any, @Body() body: any) {
    return this.service.updateAntiTheftConfig(req.user.tenant_id, body);
  }

  @Post('anti-theft/check')
  checkAntiTheft(@Req() req: any) {
    return this.service.runAntiTheftCheck(req.user.tenant_id);
  }

  @Get('epod')
  listEpod(@Req() req: any) {
    return this.service.listDeliveryPods(req.user.tenant_id);
  }

  @Post('epod')
  createEpod(@Req() req: any, @Body() body: any) {
    return this.service.createDeliveryPod(req.user.tenant_id, body);
  }

  @Delete('epod/:id')
  deleteEpod(@Req() req: any, @Param('id') id: string) {
    return this.service.deleteDeliveryPod(req.user.tenant_id, id);
  }

  @Get('eta/:vehicleId')
  liveEta(
    @Req() req: any,
    @Param('vehicleId') vehicleId: string,
    @Query('lat') lat: string,
    @Query('lng') lng: string,
  ) {
    return this.service.computeLiveEta(req.user.tenant_id, vehicleId, Number(lat), Number(lng));
  }

  @Get('archive')
  archiveStatus(@Req() req: any) {
    return this.service.getArchiveStatus(req.user.tenant_id);
  }

  @Post('archive')
  runArchive(@Req() req: any, @Body() body: any) {
    return this.service.runCloudArchive(req.user.tenant_id, Number(body?.older_than_days || 90));
  }

  @Post('driver-sos')
  driverSos(@Req() req: any, @Body() body: any) {
    return this.service.driverSos(req.user.tenant_id, req.user.id || req.user.sub, body);
  }

  @Post('driver-gps')
  driverMobileGps(@Req() req: any, @Body() body: any) {
    return this.service.driverMobileGps(req.user.tenant_id, req.user.id || req.user.sub, body);
  }

  @Get('cameras/:vehicleId')
  getVehicleCamera(@Req() req: any, @Param('vehicleId') vehicleId: string) {
    return this.service.getVehicleCamera(req.user.tenant_id, vehicleId);
  }

  @Post('cameras')
  upsertVehicleCamera(@Req() req: any, @Body() body: any) {
    return this.service.upsertVehicleCamera(req.user.tenant_id, body);
  }

  @Get('vehicle-qr/:vehicleId')
  getVehicleQr(@Req() req: any, @Param('vehicleId') vehicleId: string) {
    return this.service.getOrCreateVehicleQr(req.user.tenant_id, vehicleId);
  }

  @Post('driver-qr-checkin')
  driverQrCheckin(@Req() req: any, @Body() body: any) {
    return this.service.driverQrCheckin(req.user.tenant_id, req.user.id || req.user.sub, body?.qr_token);
  }

  @Get('ai-fuel-audit')
  aiFuelAudit(@Req() req: any, @Query('days') days?: string) {
    return this.service.getAiFuelAudit(req.user.tenant_id, Number(days || 14));
  }

  @Get('trip-pnl')
  listTripPnl(@Req() req: any) {
    return this.service.listTripPnl(req.user.tenant_id);
  }

  @Post('trip-pnl')
  createTripPnl(@Req() req: any, @Body() body: any) {
    return this.service.createTripPnl(req.user.tenant_id, body);
  }

  @Delete('trip-pnl/:id')
  deleteTripPnl(@Req() req: any, @Param('id') id: string) {
    return this.service.deleteTripPnl(req.user.tenant_id, id);
  }

  // ── 16. Cold-Chain Monitoring ──
  @Get('cold-chain')
  getColdChain(
    @Req() req: any,
    @Query('vehicle_id') vehicleId?: string,
    @Query('hours') hours?: string,
  ) {
    return this.service.getColdChainData(
      req.user.tenant_id,
      vehicleId,
      hours ? Number(hours) : 24,
    );
  }

  @Get('cold-chain/config')
  getColdChainConfig(@Req() req: any) {
    return this.service.getColdChainConfig(req.user.tenant_id);
  }

  @Put('cold-chain/config')
  updateColdChainConfig(@Req() req: any, @Body() dto: any) {
    return this.service.updateColdChainConfig(req.user.tenant_id, dto);
  }

  // ── 17. OBD-II Send to Mechanic & Client Logistics Portal + Webhook API ──
  @Post('diagnostic/:vehicleId/send-mechanic')
  sendDiagnosticToMechanic(
    @Req() req: any,
    @Param('vehicleId') vehicleId: string,
    @Body() dto: any,
  ) {
    return this.service.sendDiagnosticToMechanic(req.user.tenant_id, vehicleId, dto);
  }

  @Get('portals')
  listPortals(@Req() req: any) {
    return this.service.listPortals(req.user.tenant_id);
  }

  @Post('portals')
  createPortal(@Req() req: any, @Body() dto: any) {
    return this.service.createPortal(req.user.tenant_id, dto);
  }

  @Delete('portals/:id')
  deletePortal(@Req() req: any, @Param('id') id: string) {
    return this.service.deletePortal(req.user.tenant_id, id);
  }

  @Put('webhook/config')
  updateWebhookConfig(@Req() req: any, @Body() dto: any) {
    return this.service.updateWebhookConfig(req.user.tenant_id, dto);
  }

  @Post('webhook/test')
  testWebhook(@Req() req: any) {
    return this.service.dispatchWebhook(req.user.tenant_id, 'webhook_test', {
      message: 'Test Webhook SFTMGPS 2027 OK',
    });
  }

  // ── 18. ADAS / DMS Camera Fatigue & Distraction Alerts ──
  @Get('adas-dms')
  listAdasDms(@Req() req: any, @Query('vehicle_id') vehicleId?: string) {
    return this.service.listAdasDmsEvents(req.user.tenant_id, vehicleId);
  }

  @Post('adas-dms')
  ingestAdasDms(@Req() req: any, @Body() dto: any) {
    return this.service.ingestAdasDmsEvent(req.user.tenant_id, dto);
  }

  @Put('adas-dms/:id/ack')
  ackAdasDms(@Req() req: any, @Param('id') id: string) {
    return this.service.acknowledgeAdasDmsEvent(req.user.tenant_id, id);
  }

  // ── 19. GPSWOX+ Révision System ──
  @Get('revisions')
  listRevisions(@Req() req: any, @Query('vehicle_id') vehicleId?: string) {
    return this.service.listRevisions(req.user.tenant_id, vehicleId);
  }

  @Get('revisions/counters/:vehicleId')
  getRevisionCounters(@Req() req: any, @Param('vehicleId') vehicleId: string) {
    return this.service.getVehicleLiveCounters(req.user.tenant_id, vehicleId);
  }

  @Post('revisions')
  createRevision(@Req() req: any, @Body() dto: any) {
    return this.service.createRevision(req.user.tenant_id, dto);
  }

  @Put('revisions/:id/renew')
  renewRevision(@Req() req: any, @Param('id') id: string) {
    return this.service.renewRevision(req.user.tenant_id, id);
  }

  @Delete('revisions/:id')
  deleteRevision(@Req() req: any, @Param('id') id: string) {
    return this.service.deleteRevision(req.user.tenant_id, id);
  }

  // ── 20. Smart Fuel Estimation & Cost Engine ──
  @Get('fuel-estimation')
  getFuelEstimation(
    @Req() req: any,
    @Query('vehicle_id') vehicleId?: string,
    @Query('days') days?: string,
  ) {
    return this.service.getFuelEstimation(req.user.tenant_id, vehicleId, days ? Number(days) : 7);
  }

  @Put('fuel-estimation/profile')
  saveVehicleFuelProfile(@Req() req: any, @Body() dto: any) {
    return this.service.saveVehicleFuelProfile(req.user.tenant_id, dto);
  }

  // ── 21. Traceur 3D Icon Studio ──
  @Get('traceur')
  getTraceurProfiles(@Req() req: any) {
    return this.service.getTraceurProfiles(req.user.tenant_id);
  }

  @Put('traceur/profile')
  saveTraceurProfile(@Req() req: any, @Body() dto: any) {
    return this.service.saveTraceurProfile(req.user.tenant_id, dto);
  }
}

@ApiTags('PublicPortal')
@Controller('public-portal')
export class FleetIntelPublicController {
  constructor(private readonly service: FleetIntelService) {}

  @Get(':token')
  getPublicPortal(@Param('token') token: string) {
    return this.service.getPublicPortalByToken(token);
  }
}

@ApiTags('FleetIntelInternal')
@Controller('fleet-intel/internal')
export class FleetIntelInternalController {
  constructor(private readonly service: FleetIntelService) {}

  @Post('command-status')
  updateCommandStatus(@Body() body: any, @Headers('x-internal-secret') secret: string) {
    return this.service.updateCommandStatusInternal(body.logId, body.status, secret || '');
  }
}
