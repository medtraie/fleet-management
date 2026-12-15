import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Req,
  UseGuards,
  HttpStatus,
  HttpCode,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { MaintenanceService } from './maintenance.service';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole, CreateMaintenanceSchema } from '@fleet/shared';

@ApiTags('Maintenance')
@ApiBearerAuth('JWT-auth')
@UseGuards(AuthGuard, RolesGuard)
@Controller('maintenance')
export class MaintenanceController {
  constructor(private readonly maintenanceService: MaintenanceService) {}

  @Get()
  @Roles(
    UserRole.TENANT_ADMIN,
    UserRole.MANAGER,
    UserRole.DISPATCHER,
    UserRole.SUPERVISOR,
    UserRole.VIEWER,
  )
  @ApiOperation({ summary: 'Retrieve all maintenance logs' })
  @ApiResponse({ status: 200, description: 'List of maintenance logs' })
  async findAll(@Req() req: any) {
    return this.maintenanceService.findAll(req.user.tenant_id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.TENANT_ADMIN, UserRole.MANAGER)
  @ApiOperation({ summary: 'Create a new maintenance log' })
  @ApiResponse({
    status: 201,
    description: 'Maintenance log created successfully',
  })
  async create(@Req() req: any, @Body() body: any) {
    const parsed = CreateMaintenanceSchema.parse(body);
    return this.maintenanceService.create(req.user.tenant_id, parsed);
  }

  @Put(':id')
  @Roles(UserRole.TENANT_ADMIN, UserRole.MANAGER)
  @ApiOperation({ summary: 'Update maintenance log details' })
  @ApiResponse({
    status: 200,
    description: 'Maintenance log updated successfully',
  })
  async update(@Req() req: any, @Param('id') id: string, @Body() body: any) {
    const parsed = CreateMaintenanceSchema.partial().parse(body);
    return this.maintenanceService.update(req.user.tenant_id, id, parsed);
  }

  @Delete(':id')
  @Roles(UserRole.TENANT_ADMIN, UserRole.MANAGER)
  @ApiOperation({ summary: 'Delete a maintenance log' })
  @ApiResponse({
    status: 200,
    description: 'Maintenance log deleted successfully',
  })
  async remove(@Req() req: any, @Param('id') id: string) {
    return this.maintenanceService.remove(req.user.tenant_id, id);
  }
}
