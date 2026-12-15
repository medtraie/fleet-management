import { Controller, Get, Put, Body, Req, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { TenantsService } from './tenants.service';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '@fleet/shared';

@ApiTags('Tenants')
@ApiBearerAuth('JWT-auth')
@UseGuards(AuthGuard, RolesGuard)
@Controller('tenants')
export class TenantsController {
  constructor(private readonly tenantsService: TenantsService) {}

  @Get('settings')
  @Roles(UserRole.TENANT_ADMIN, UserRole.MANAGER, UserRole.VIEWER)
  @ApiOperation({ summary: 'Retrieve settings for the current tenant' })
  @ApiResponse({
    status: 200,
    description: 'Tenant settings retrieved successfully',
  })
  async getSettings(@Req() req: any) {
    return this.tenantsService.getSettings(req.user.tenant_id);
  }

  @Put('settings')
  @Roles(UserRole.TENANT_ADMIN)
  @ApiOperation({ summary: 'Update settings for the current tenant' })
  @ApiResponse({
    status: 200,
    description: 'Tenant settings updated successfully',
  })
  async updateSettings(@Req() req: any, @Body() body: any) {
    return this.tenantsService.updateSettings(req.user.tenant_id, body);
  }
}
