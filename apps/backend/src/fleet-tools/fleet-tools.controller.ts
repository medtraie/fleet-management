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
}
