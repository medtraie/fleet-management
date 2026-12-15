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
import { GpsDevicesService } from './gps-devices.service';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole, CreateGpsDeviceSchema } from '@fleet/shared';

@ApiTags('GpsDevices')
@ApiBearerAuth('JWT-auth')
@UseGuards(AuthGuard, RolesGuard)
@Controller('gps-devices')
export class GpsDevicesController {
  constructor(private readonly gpsDevicesService: GpsDevicesService) {}

  @Get('server-info')
  @Roles(
    UserRole.TENANT_ADMIN,
    UserRole.MANAGER,
    UserRole.DISPATCHER,
    UserRole.SUPERVISOR,
    UserRole.VIEWER,
  )
  @ApiOperation({
    summary: 'Get GPS server IP, domain, and protocol ports mapping',
  })
  async getServerInfo() {
    return this.gpsDevicesService.getServerInfo();
  }

  @Get()
  @Roles(
    UserRole.TENANT_ADMIN,
    UserRole.MANAGER,
    UserRole.DISPATCHER,
    UserRole.SUPERVISOR,
    UserRole.VIEWER,
  )
  @ApiOperation({
    summary: 'Retrieve all GPS devices for the authenticated tenant',
  })
  @ApiResponse({ status: 200, description: 'List of GPS devices' })
  async findAll(@Req() req: any) {
    return this.gpsDevicesService.findAll(req.user.tenant_id);
  }

  @Get(':id')
  @Roles(
    UserRole.TENANT_ADMIN,
    UserRole.MANAGER,
    UserRole.DISPATCHER,
    UserRole.SUPERVISOR,
    UserRole.VIEWER,
  )
  @ApiOperation({ summary: 'Retrieve a specific GPS device by its ID' })
  @ApiResponse({ status: 200, description: 'GPS device details' })
  @ApiResponse({ status: 404, description: 'Device not found' })
  async findOne(@Req() req: any, @Param('id') id: string) {
    return this.gpsDevicesService.findOne(req.user.tenant_id, id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.TENANT_ADMIN, UserRole.MANAGER)
  @ApiOperation({ summary: 'Register a new GPS tracker device' })
  @ApiResponse({
    status: 201,
    description: 'GPS device registered successfully',
  })
  async create(@Req() req: any, @Body() body: any) {
    const parsed = CreateGpsDeviceSchema.parse(body);
    return this.gpsDevicesService.create(req.user.tenant_id, parsed);
  }

  @Put(':id')
  @Roles(UserRole.TENANT_ADMIN, UserRole.MANAGER)
  @ApiOperation({ summary: 'Update GPS device configuration / bindings' })
  @ApiResponse({ status: 200, description: 'GPS device updated successfully' })
  async update(@Req() req: any, @Param('id') id: string, @Body() body: any) {
    const parsed = CreateGpsDeviceSchema.partial().parse(body);
    return this.gpsDevicesService.update(req.user.tenant_id, id, parsed);
  }

  @Delete(':id')
  @Roles(UserRole.TENANT_ADMIN, UserRole.MANAGER)
  @ApiOperation({ summary: 'Delete a GPS device' })
  @ApiResponse({ status: 200, description: 'GPS device deleted successfully' })
  async remove(@Req() req: any, @Param('id') id: string) {
    return this.gpsDevicesService.remove(req.user.tenant_id, id);
  }
}
