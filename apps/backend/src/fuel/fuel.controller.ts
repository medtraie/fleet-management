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
import { FuelService } from './fuel.service';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole, CreateFuelLogSchema } from '@fleet/shared';

@ApiTags('Fuel')
@ApiBearerAuth('JWT-auth')
@UseGuards(AuthGuard, RolesGuard)
@Controller('fuel')
export class FuelController {
  constructor(private readonly fuelService: FuelService) {}

  @Get()
  @Roles(
    UserRole.TENANT_ADMIN,
    UserRole.MANAGER,
    UserRole.DISPATCHER,
    UserRole.SUPERVISOR,
    UserRole.VIEWER,
  )
  @ApiOperation({ summary: 'Retrieve all fuel logs' })
  @ApiResponse({ status: 200, description: 'List of fuel logs' })
  async findAll(@Req() req: any) {
    return this.fuelService.findAll(req.user.tenant_id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.TENANT_ADMIN, UserRole.MANAGER, UserRole.DISPATCHER)
  @ApiOperation({ summary: 'Create a new fuel log' })
  @ApiResponse({ status: 201, description: 'Fuel log created successfully' })
  async create(@Req() req: any, @Body() body: any) {
    const parsed = CreateFuelLogSchema.parse(body);
    return this.fuelService.create(req.user.tenant_id, parsed);
  }

  @Delete(':id')
  @Roles(UserRole.TENANT_ADMIN, UserRole.MANAGER)
  @ApiOperation({ summary: 'Delete a fuel log' })
  @ApiResponse({ status: 200, description: 'Fuel log deleted successfully' })
  async remove(@Req() req: any, @Param('id') id: string) {
    return this.fuelService.remove(req.user.tenant_id, id);
  }
}
