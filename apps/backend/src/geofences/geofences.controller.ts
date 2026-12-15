import {
  Controller,
  Get,
  Post,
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
import { GeofencesService } from './geofences.service';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole, CreateGeofenceSchema } from '@fleet/shared';

@ApiTags('Geofences')
@ApiBearerAuth('JWT-auth')
@UseGuards(AuthGuard, RolesGuard)
@Controller('geofences')
export class GeofencesController {
  constructor(private readonly geofencesService: GeofencesService) {}

  @Get()
  @Roles(
    UserRole.TENANT_ADMIN,
    UserRole.MANAGER,
    UserRole.DISPATCHER,
    UserRole.SUPERVISOR,
    UserRole.VIEWER,
  )
  @ApiOperation({
    summary: 'Retrieve all geofences for the authenticated tenant',
  })
  @ApiResponse({ status: 200, description: 'List of geofences' })
  async findAll(@Req() req: any) {
    return this.geofencesService.findAll(req.user.tenant_id);
  }

  @Get(':id')
  @Roles(
    UserRole.TENANT_ADMIN,
    UserRole.MANAGER,
    UserRole.DISPATCHER,
    UserRole.SUPERVISOR,
    UserRole.VIEWER,
  )
  @ApiOperation({ summary: 'Retrieve a specific geofence by its ID' })
  @ApiResponse({ status: 200, description: 'Geofence details' })
  @ApiResponse({ status: 404, description: 'Geofence not found' })
  async findOne(@Req() req: any, @Param('id') id: string) {
    return this.geofencesService.findOne(req.user.tenant_id, id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.TENANT_ADMIN, UserRole.MANAGER, UserRole.DISPATCHER)
  @ApiOperation({ summary: 'Create a new geofence zone' })
  @ApiResponse({ status: 201, description: 'Geofence created successfully' })
  async create(@Req() req: any, @Body() body: any) {
    const parsed = CreateGeofenceSchema.parse(body);
    return this.geofencesService.create(req.user.tenant_id, parsed);
  }

  @Delete(':id')
  @Roles(UserRole.TENANT_ADMIN, UserRole.MANAGER, UserRole.DISPATCHER)
  @ApiOperation({ summary: 'Perform a soft delete on a geofence zone' })
  @ApiResponse({ status: 200, description: 'Geofence deleted successfully' })
  async remove(@Req() req: any, @Param('id') id: string) {
    return this.geofencesService.remove(req.user.tenant_id, id);
  }
}
