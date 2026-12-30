import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { FleetToolsService } from './fleet-tools.service';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '@fleet/shared';

@ApiTags('FleetTools')
@Controller('fleet-tools')
export class FleetToolsController {
  constructor(private readonly service: FleetToolsService) {}

  // Public endpoint for external tracking share links (no AuthGuard)
  @Get('public-share/:token')
  async getPublicShare(@Param('token') token: string) {
    return this.service.getPublicSharedVehicle(token);
  }

  // ─── POIs ──────────────────────────────────────────────────────────────────
  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Get('pois')
  async listPois(@Req() req: any) {
    return this.service.listPois(req.user.tenant_id);
  }

  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Post('pois')
  async createPoi(@Req() req: any, @Body() body: any) {
    return this.service.createPoi(req.user.tenant_id, body);
  }

  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Delete('pois/:id')
  async deletePoi(@Req() req: any, @Param('id') id: string) {
    return this.service.deletePoi(req.user.tenant_id, id);
  }

  // ─── Planned Routes ────────────────────────────────────────────────────────
  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Get('routes')
  async listRoutes(@Req() req: any) {
    return this.service.listRoutes(req.user.tenant_id);
  }

  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Post('routes')
  async createRoute(@Req() req: any, @Body() body: any) {
    return this.service.createRoute(req.user.tenant_id, body);
  }

  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Delete('routes/:id')
  async deleteRoute(@Req() req: any, @Param('id') id: string) {
    return this.service.deleteRoute(req.user.tenant_id, id);
  }

  // ─── Custom Alert Rules ────────────────────────────────────────────────────
  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Get('alert-rules')
  async listAlertRules(@Req() req: any) {
    return this.service.listAlertRules(req.user.tenant_id);
  }

  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Post('alert-rules')
  async createAlertRule(@Req() req: any, @Body() body: any) {
    return this.service.createAlertRule(req.user.tenant_id, body);
  }

  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Put('alert-rules/:id/toggle')
  async toggleAlertRule(@Req() req: any, @Param('id') id: string) {
    return this.service.toggleAlertRule(req.user.tenant_id, id);
  }

  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Delete('alert-rules/:id')
  async deleteAlertRule(@Req() req: any, @Param('id') id: string) {
    return this.service.deleteAlertRule(req.user.tenant_id, id);
  }

  // ─── Custom Sensors ────────────────────────────────────────────────────────
  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Get('sensors')
  async listSensors(@Req() req: any, @Query('vehicleId') vehicleId?: string) {
    return this.service.listSensors(req.user.tenant_id, vehicleId);
  }

  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Post('sensors')
  async createSensor(@Req() req: any, @Body() body: any) {
    return this.service.createSensor(req.user.tenant_id, body);
  }

  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Delete('sensors/:id')
  async deleteSensor(@Req() req: any, @Param('id') id: string) {
    return this.service.deleteSensor(req.user.tenant_id, id);
  }

  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Put('sensors/:id/calibration')
  async updateSensorCalibration(@Req() req: any, @Param('id') id: string, @Body() body: any) {
    return this.service.updateSensorCalibration(req.user.tenant_id, id, body);
  }

  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Post('sensors/test-calibration')
  async testSensorCalibration(@Body() body: any) {
    return this.service.testSensorCalibration(body);
  }

  // ─── Fleet Tasks ───────────────────────────────────────────────────────────
  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Get('tasks')
  async listTasks(@Req() req: any) {
    return this.service.listTasks(req.user.tenant_id);
  }

  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Post('tasks')
  async createTask(@Req() req: any, @Body() body: any) {
    return this.service.createTask(req.user.tenant_id, body);
  }

  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Put('tasks/:id/status')
  async updateTaskStatus(
    @Req() req: any,
    @Param('id') id: string,
    @Body('status') status: string,
  ) {
    return this.service.updateTaskStatus(req.user.tenant_id, id, status);
  }

  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Delete('tasks/:id')
  async deleteTask(@Req() req: any, @Param('id') id: string) {
    return this.service.deleteTask(req.user.tenant_id, id);
  }

  // ─── Fleet Expenses ────────────────────────────────────────────────────────
  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Get('expenses')
  async listExpenses(@Req() req: any) {
    return this.service.listExpenses(req.user.tenant_id);
  }

  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Post('expenses')
  async createExpense(@Req() req: any, @Body() body: any) {
    return this.service.createExpense(req.user.tenant_id, body);
  }

  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Delete('expenses/:id')
  async deleteExpense(@Req() req: any, @Param('id') id: string) {
    return this.service.deleteExpense(req.user.tenant_id, id);
  }

  // ─── Share Links ───────────────────────────────────────────────────────────
  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Get('share-links')
  async listShareLinks(@Req() req: any) {
    return this.service.listShareLinks(req.user.tenant_id);
  }

  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Post('share-links')
  async createShareLink(@Req() req: any, @Body() body: any) {
    return this.service.createShareLink(req.user.tenant_id, body);
  }

  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Delete('share-links/:id')
  async deleteShareLink(@Req() req: any, @Param('id') id: string) {
    return this.service.deleteShareLink(req.user.tenant_id, id);
  }

  // ─── Command Logs ──────────────────────────────────────────────────────────
  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Get('commands')
  async listCommands(@Req() req: any, @Query('vehicleId') vehicleId?: string) {
    return this.service.listCommands(req.user.tenant_id, vehicleId);
  }

  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Post('commands')
  async sendCommand(@Req() req: any, @Body() body: any) {
    return this.service.sendCommand(req.user.tenant_id, body);
  }

  // ─── Eco-Driving Scores ────────────────────────────────────────────────────
  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Get('eco-driving')
  async getEcoDriving(@Req() req: any) {
    return this.service.getEcoDrivingScores(req.user.tenant_id);
  }

  // ─── Object Groups ─────────────────────────────────────────────────────────
  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Get('groups')
  async listGroups(@Req() req: any) {
    return this.service.listGroups(req.user.tenant_id);
  }

  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Post('groups')
  async createGroup(@Req() req: any, @Body() body: any) {
    return this.service.createGroup(req.user.tenant_id, body);
  }

  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Put('groups/assign')
  async assignGroup(@Req() req: any, @Body() body: { vehicle_id: string; group_id: string | null }) {
    return this.service.assignVehicleGroup(req.user.tenant_id, body.vehicle_id, body.group_id);
  }

  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Delete('groups/:id')
  async deleteGroup(@Req() req: any, @Param('id') id: string) {
    return this.service.deleteGroup(req.user.tenant_id, id);
  }

  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Put('drivers/:id/rfid')
  async updateDriverRfid(
    @Req() req: any,
    @Param('id') id: string,
    @Body() body: { full_name?: string; rfid_tag?: string },
  ) {
    return this.service.updateDriverRfid(req.user.tenant_id, id, body);
  }

  // ─── Dispatcher ↔ Driver Chat ──────────────────────────────────────────────
  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Get('chat')
  async listChat(@Req() req: any, @Query('vehicleId') vehicleId?: string) {
    return this.service.listChatMessages(req.user.tenant_id, vehicleId);
  }

  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Post('chat')
  async sendChat(@Req() req: any, @Body() body: any) {
    return this.service.sendChatMessage(req.user.tenant_id, body);
  }

  // ─── AI Dashcam & Media Snapshots ──────────────────────────────────────────
  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Get('media')
  async listMedia(@Req() req: any, @Query('vehicleId') vehicleId?: string) {
    return this.service.listMediaSnapshots(req.user.tenant_id, vehicleId);
  }

  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Post('media')
  async createMedia(@Req() req: any, @Body() body: any) {
    return this.service.createMediaSnapshot(req.user.tenant_id, body);
  }

  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Delete('media/:id')
  async deleteMedia(@Req() req: any, @Param('id') id: string) {
    return this.service.deleteMediaSnapshot(req.user.tenant_id, id);
  }

  // ─── Executive Bento Analytics Overview ────────────────────────────────────
  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Get('analytics-overview')
  async getAnalyticsOverview(@Req() req: any) {
    return this.service.getAnalyticsOverview(req.user.tenant_id);
  }

  // ─── Real-Time Server Monitoring (CPU / RAM / Disk / DB) & Optimization ────
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.TENANT_ADMIN)
  @ApiBearerAuth('JWT-auth')
  @Get('system-health')
  async getSystemHealth() {
    return this.service.getSystemHealth();
  }

  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.TENANT_ADMIN)
  @ApiBearerAuth('JWT-auth')
  @Post('system-optimize')
  async optimizeSystem() {
    return this.service.optimizeSystem();
  }

  // ─── Role & Account Tier Context (Super Admin vs Reseller vs Client) ───────
  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Get('me-context')
  async getMeContext(@Req() req: any) {
    return this.service.getMeContext(req.user.tenant_id, req.user);
  }

  // ─── Multi-Tier SaaS Resellers & Sub-Resellers (Admin Only) ────────
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.TENANT_ADMIN)
  @ApiBearerAuth('JWT-auth')
  @Get('resellers/tree')
  async getResellerTree(@Req() req: any) {
    return this.service.getResellerTree(req.user.tenant_id);
  }

  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.TENANT_ADMIN)
  @ApiBearerAuth('JWT-auth')
  @Post('resellers/create')
  async createSubAccount(@Req() req: any, @Body() body: any) {
    return this.service.createSubAccount(req.user.tenant_id, body);
  }

  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.TENANT_ADMIN)
  @ApiBearerAuth('JWT-auth')
  @Put('resellers/:id')
  async updateSubAccount(@Req() req: any, @Param('id') id: string, @Body() body: any) {
    return this.service.updateSubAccount(req.user.tenant_id, id, body);
  }

  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.TENANT_ADMIN)
  @ApiBearerAuth('JWT-auth')
  @Post('resellers/:id/renew')
  async renewSubAccount(
    @Req() req: any,
    @Param('id') id: string,
    @Body() body: { days?: number; billing_notes?: string },
  ) {
    return this.service.renewSubAccount(req.user.tenant_id, id, body?.days || 30, body?.billing_notes);
  }

  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.TENANT_ADMIN)
  @ApiBearerAuth('JWT-auth')
  @Post('resellers/:id/toggle-suspend')
  async toggleSuspendSubAccount(@Req() req: any, @Param('id') id: string) {
    return this.service.toggleSuspendSubAccount(req.user.tenant_id, id);
  }

  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.TENANT_ADMIN)
  @ApiBearerAuth('JWT-auth')
  @Delete('resellers/:id')
  async deleteSubAccount(@Req() req: any, @Param('id') id: string) {
    return this.service.deleteSubAccount(req.user.tenant_id, id);
  }

  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.TENANT_ADMIN)
  @ApiBearerAuth('JWT-auth')
  @Post('admin/impersonate/:id')
  async impersonateSubAccount(@Req() req: any, @Param('id') id: string) {
    return this.service.impersonateSubAccount(req.user.tenant_id, id);
  }

  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.TENANT_ADMIN)
  @ApiBearerAuth('JWT-auth')
  @Get('admin/objects')
  async getAdminObjects(@Req() req: any) {
    return this.service.getAdminObjects(req.user.tenant_id);
  }

  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.TENANT_ADMIN)
  @ApiBearerAuth('JWT-auth')
  @Post('admin/devices')
  async createAdminDevice(@Req() req: any, @Body() body: any) {
    return this.service.createAdminDevice(req.user.tenant_id, body);
  }

  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.TENANT_ADMIN)
  @ApiBearerAuth('JWT-auth')
  @Get('admin/logs')
  async getAdminLogs(@Req() req: any) {
    return this.service.getAdminLogs(req.user.tenant_id);
  }

  // ─── ERP API Keys Management (Odoo / Sage / SAP) ───────────────────────────
  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Get('api-keys')
  async listApiKeys(@Req() req: any) {
    return this.service.listApiKeys(req.user.tenant_id);
  }

  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Post('api-keys')
  async createApiKey(@Req() req: any, @Body() body: any) {
    return this.service.createApiKey(req.user.tenant_id, body);
  }

  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Put('api-keys/:id/toggle')
  async toggleApiKey(@Req() req: any, @Param('id') id: string) {
    return this.service.toggleApiKey(req.user.tenant_id, id);
  }

  @UseGuards(AuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Delete('api-keys/:id')
  async deleteApiKey(@Req() req: any, @Param('id') id: string) {
    return this.service.deleteApiKey(req.user.tenant_id, id);
  }
}
