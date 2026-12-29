import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '@/modules/auth/decorator/role.decorator';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { AdminApplicationsService } from './services/admin-applications.service';

@ApiTags('Admin UG applications')
@ApiBearerAuth()
@Roles(UserRole.ADMIN)
@Controller('admin/ug-applications')
export class AdminApplicationsController {
  constructor(private readonly applications: AdminApplicationsService) {}

  @Get()
  @ApiOperation({ summary: 'Search undergraduate applications' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  list(
    @Query('page', new ParseIntPipe({ optional: true })) page = 1,
    @Query('search') search?: string,
  ) {
    return this.applications.list(page, search);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'View one undergraduate application and its active preferences',
  })
  details(@Param('id', ParseUUIDPipe) id: string) {
    return this.applications.details(id);
  }
}
