import {
  Controller,
  Header,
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

import { CurrentUser } from '@/modules/auth/decorator/current-user.decorator';
import { Permissions } from '@/modules/auth/decorator/permissions.decorator';
import { PermissionModule } from '@/modules/section-staffs/enum/permission-module.enum';
import { PermissionAction } from '@/modules/section-staffs/enum/permission-action.enum';
import { SectionStaffServices } from '@/modules/section-staffs/section-staffs.service';

@ApiTags('Section UG applications')
@Permissions(PermissionModule.APPLICATIONS, PermissionAction.VIEW)
@ApiBearerAuth()
@Roles(UserRole.SECTION)
@Controller('section/ug-applications')
export class SectionApplicationsController {
  constructor(
    private readonly applications: AdminApplicationsService,
    private readonly staff: SectionStaffServices,
  ) {}

  @Header('Cache-Control', 'private, no-store')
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

  @Header('Cache-Control', 'private, no-store')
  @Get(':id')
  @ApiOperation({
    summary: 'View one undergraduate application and its active preferences',
  })
  async details(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('staffId') staffId: string,
  ) {
    const [viewPayments, viewDocuments] = await Promise.all([
      this.staff.hasPermission(staffId, PermissionModule.PAYMENTS, PermissionAction.VIEW),
      this.staff.hasPermission(staffId, PermissionModule.DOCUMENTS, PermissionAction.VIEW),
    ]);
    return this.applications.sectionProfile(id, viewPayments, viewDocuments);
  }
}
