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
import { DriversService } from './drivers.service';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole, CreateDriverSchema } from '@fleet/shared';

@ApiTags('Drivers')
@ApiBearerAuth('JWT-auth')
@UseGuards(AuthGuard, RolesGuard)
@Controller('drivers')
export class DriversController {
  constructor(private readonly driversService: DriversService) {}

  @Get()
  @Roles(
    UserRole.TENANT_ADMIN,
    UserRole.MANAGER,
    UserRole.DISPATCHER,
    UserRole.SUPERVISOR,
    UserRole.VIEWER,
  )
  @ApiOperation({ summary: 'Retrieve all drivers for the authenticated tenant' })
  @ApiResponse({ status: 200, description: 'List of drivers' })
  async findAll(@Req() req: any) {
    return this.driversService.findAll(req.user.tenant_id);
  }

  @Get(':id')
  @Roles(
    UserRole.TENANT_ADMIN,
    UserRole.MANAGER,
    UserRole.DISPATCHER,
    UserRole.SUPERVISOR,
    UserRole.VIEWER,
  )
  @ApiOperation({ summary: 'Retrieve a specific driver by their ID' })
  @ApiResponse({ status: 200, description: 'Driver details' })
  @ApiResponse({ status: 404, description: 'Driver not found' })
  async findOne(@Req() req: any, @Param('id') id: string) {
    return this.driversService.findOne(req.user.tenant_id, id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.TENANT_ADMIN, UserRole.MANAGER)
  @ApiOperation({ summary: 'Register a new driver' })
  @ApiResponse({ status: 201, description: 'Driver registered successfully' })
  async create(@Req() req: any, @Body() body: any) {
    const parsed = CreateDriverSchema.parse(body);
    return this.driversService.create(req.user.tenant_id, parsed);
  }

  @Put(':id')
  @Roles(UserRole.TENANT_ADMIN, UserRole.MANAGER)
  @ApiOperation({ summary: 'Update driver profile details' })
  @ApiResponse({ status: 200, description: 'Driver updated successfully' })
  async update(@Req() req: any, @Param('id') id: string, @Body() body: any) {
    const parsed = CreateDriverSchema.partial().parse(body);
    return this.driversService.update(req.user.tenant_id, id, parsed);
  }

  @Delete(':id')
  @Roles(UserRole.TENANT_ADMIN, UserRole.MANAGER)
  @ApiOperation({ summary: 'Perform a soft delete on a driver' })
  @ApiResponse({ status: 200, description: 'Driver deleted successfully' })
  async remove(@Req() req: any, @Param('id') id: string) {
    return this.driversService.remove(req.user.tenant_id, id);
  }
}
