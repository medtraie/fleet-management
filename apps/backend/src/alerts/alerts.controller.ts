import {
  Controller,
  Get,
  Put,
  Body,
  Param,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { AlertsService } from './alerts.service';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole, ResolveAlertSchema } from '@fleet/shared';

@ApiTags('Alerts')
@ApiBearerAuth('JWT-auth')
@UseGuards(AuthGuard, RolesGuard)
@Controller('alerts')
export class AlertsController {
  constructor(private readonly alertsService: AlertsService) {}

  @Get()
  @Roles(
    UserRole.TENANT_ADMIN,
    UserRole.MANAGER,
    UserRole.DISPATCHER,
    UserRole.SUPERVISOR,
    UserRole.VIEWER,
  )
  @ApiOperation({ summary: 'Retrieve all alerts for the authenticated tenant' })
  @ApiResponse({ status: 200, description: 'List of alerts' })
  async findAll(@Req() req: any) {
    return this.alertsService.findAll(req.user.tenant_id);
  }

  @Put(':id/resolve')
  @Roles(UserRole.TENANT_ADMIN, UserRole.MANAGER, UserRole.DISPATCHER)
  @ApiOperation({ summary: 'Mark an alert as resolved and save notes' })
  @ApiResponse({ status: 200, description: 'Alert resolved successfully' })
  async resolve(@Req() req: any, @Param('id') id: string, @Body() body: any) {
    const parsed = ResolveAlertSchema.parse(body);
    return this.alertsService.resolve(
      req.user.tenant_id,
      req.user.id,
      id,
      parsed,
    );
  }
}
