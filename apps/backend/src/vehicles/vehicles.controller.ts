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
import { VehiclesService } from './vehicles.service';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole, CreateVehicleSchema } from '@fleet/shared';

@ApiTags('Vehicles')
@ApiBearerAuth('JWT-auth')
@UseGuards(AuthGuard, RolesGuard)
@Controller('vehicles')
export class VehiclesController {
  constructor(private readonly vehiclesService: VehiclesService) {}

  @Get()
  @Roles(
    UserRole.TENANT_ADMIN,
    UserRole.MANAGER,
    UserRole.DISPATCHER,
    UserRole.SUPERVISOR,
    UserRole.VIEWER,
  )
  @ApiOperation({ summary: 'Retrieve all vehicles for the authenticated tenant' })
  @ApiResponse({ status: 200, description: 'List of vehicles' })
  async findAll(@Req() req: any) {
    return this.vehiclesService.findAll(req.user.tenant_id);
  }

  @Get(':id')
  @Roles(
    UserRole.TENANT_ADMIN,
    UserRole.MANAGER,
    UserRole.DISPATCHER,
    UserRole.SUPERVISOR,
    UserRole.VIEWER,
  )
  @ApiOperation({ summary: 'Retrieve a specific vehicle by its ID' })
  @ApiResponse({ status: 200, description: 'Vehicle details' })
  @ApiResponse({ status: 404, description: 'Vehicle not found' })
  async findOne(@Req() req: any, @Param('id') id: string) {
    return this.vehiclesService.findOne(req.user.tenant_id, id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.TENANT_ADMIN, UserRole.MANAGER)
  @ApiOperation({ summary: 'Register a new vehicle in the fleet' })
  @ApiResponse({ status: 201, description: 'Vehicle registered successfully' })
  async create(@Req() req: any, @Body() body: any) {
    const parsed = CreateVehicleSchema.parse(body);
    return this.vehiclesService.create(req.user.tenant_id, parsed);
  }

  @Put(':id')
  @Roles(UserRole.TENANT_ADMIN, UserRole.MANAGER)
  @ApiOperation({ summary: 'Update vehicle specifications' })
  @ApiResponse({ status: 200, description: 'Vehicle updated successfully' })
  async update(@Req() req: any, @Param('id') id: string, @Body() body: any) {
    const parsed = CreateVehicleSchema.partial().parse(body);
    return this.vehiclesService.update(req.user.tenant_id, id, parsed);
  }

  @Delete(':id')
  @Roles(UserRole.TENANT_ADMIN, UserRole.MANAGER)
  @ApiOperation({ summary: 'Perform a soft delete on a vehicle' })
  @ApiResponse({ status: 200, description: 'Vehicle deleted successfully' })
  async remove(@Req() req: any, @Param('id') id: string) {
    return this.vehiclesService.remove(req.user.tenant_id, id);
  }
}
