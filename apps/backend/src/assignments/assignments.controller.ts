import {
  Controller,
  Get,
  Post,
  Put,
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
import { AssignmentsService } from './assignments.service';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole, CreateAssignmentSchema } from '@fleet/shared';

@ApiTags('Assignments')
@ApiBearerAuth('JWT-auth')
@UseGuards(AuthGuard, RolesGuard)
@Controller('assignments')
export class AssignmentsController {
  constructor(private readonly assignmentsService: AssignmentsService) {}

  @Get()
  @Roles(
    UserRole.TENANT_ADMIN,
    UserRole.MANAGER,
    UserRole.DISPATCHER,
    UserRole.SUPERVISOR,
    UserRole.VIEWER,
  )
  @ApiOperation({ summary: 'Retrieve active vehicle-driver assignments' })
  @ApiResponse({ status: 200, description: 'List of active assignments' })
  async findAll(@Req() req: any) {
    return this.assignmentsService.findAll(req.user.tenant_id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.TENANT_ADMIN, UserRole.MANAGER, UserRole.DISPATCHER)
  @ApiOperation({ summary: 'Create a new active vehicle-driver assignment' })
  @ApiResponse({
    status: 201,
    description: 'Assignment registered successfully',
  })
  async create(@Req() req: any, @Body() body: any) {
    const parsed = CreateAssignmentSchema.parse(body);
    return this.assignmentsService.create(req.user.tenant_id, parsed);
  }

  @Put(':id/release')
  @Roles(UserRole.TENANT_ADMIN, UserRole.MANAGER, UserRole.DISPATCHER)
  @ApiOperation({ summary: 'Release / End an active assignment' })
  @ApiResponse({ status: 200, description: 'Assignment closed successfully' })
  async release(@Req() req: any, @Param('id') id: string) {
    return this.assignmentsService.release(req.user.tenant_id, id);
  }
}
