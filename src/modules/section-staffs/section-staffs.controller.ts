import { Roles as RequireRoles } from '@/modules/auth/decorator/role.decorator';
import { UserRole as Role } from '@/modules/users/enums/user-role.enum';
import { CurrentUser } from '@/modules/auth/decorator/current-user.decorator';
import { ParseEnumPipe } from '@nestjs/common';
import {
  Body,
  Delete,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { SectionStaffServices } from '@/modules/section-staffs/section-staffs.service';
import { CreateSectionStaffDto } from '@/modules/section-staffs/dto/create-section-staff.dto';
import { SectionStaff } from '@/modules/section-staffs/entities/section-staff.entity';
import { SectionStaffFilterDto } from '@/modules/section-staffs/dto/section-staff-filter.dto';
import { UpdateSectionStaffDto } from '@/modules/section-staffs/dto/update-section-staff.dto';
import { SectionStaffStatus } from '@/modules/section-staffs/enum/section-staff-status.enum';
import { GrantPermissionsDto } from '@/modules/section-staffs/dto/grand-permission.dto';
import { PermissionModule } from '@/modules/section-staffs/enum/permission-module.enum';
import { PermissionAction } from '@/modules/section-staffs/enum/permission-action.enum';
import { ChangePasswordDto } from '@/modules/section-staffs/dto/change-password.dto';

@ApiTags('Section Staff Managements')
@RequireRoles(Role.ADMIN)
@Controller('section-staff')
export class SectionStaffController {
  constructor(private readonly sectionStaffServices: SectionStaffServices) {}

  // ==================== ADMIN ENDPOINTS ====================
  @Post()
  @ApiOperation({ summary: 'Create section staff (Admin only)' })
  @ApiResponse({ status: HttpStatus.CREATED, description: 'Staff created' })
  async create(
    @Body() createDto: CreateSectionStaffDto,
    @CurrentUser('id') adminId: string,
  ) {
    const result = await this.sectionStaffServices.create(createDto, adminId);

    return {
      status: HttpStatus.CREATED,
      message: 'Section staff created successfully, Activation Email sent.',
      data: {
        result,
      },
    };
  }

  @Get()
  @ApiOperation({ summary: 'Get all section staff' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Staff list retrieved' })
  async findAll(@Query() filters?: any) {

    const staff = await this.sectionStaffServices.findAll(filters);
    return {
      statusCode: HttpStatus.OK,
      message: 'Staff list retrieved successfully',
      data: staff,
    };
  }

  @Get('statistics')
  @ApiOperation({ summary: 'Get section staff statistics' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Statistics retrieved' })
  async getStatistics() {
    const stats = await this.sectionStaffServices.getStatistics();
    return {
      statusCode: HttpStatus.OK,
      message: 'Statistics retrieved successfully',
      data: stats,
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get section staff by ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'staff retrieved' })
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    const staff = await this.sectionStaffServices.findOne(id);

    return {
      statusCode: HttpStatus.OK,
      message: 'Staff retrieved successfully',
      data: staff,
    };
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update section staff' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Staff updated' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') adminId: string,
    @Body() updateDto: UpdateSectionStaffDto,
  ) {
    const staff = await this.sectionStaffServices.update(
      id,
      updateDto,
      adminId,
    );
    return {
      statusCode: HttpStatus.OK,
      message: 'Staff updated successfully',
      data: staff,
    };
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Update staff status' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Status updated' })
  async updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') adminId: string,
    @Body('status', new ParseEnumPipe(SectionStaffStatus))
    status: SectionStaffStatus,
  ) {
    const staff = await this.sectionStaffServices.updateStatus(
      id,
      status,
      adminId,
    );
    return {
      statusCode: HttpStatus.OK,
      message: 'Status updated successfully',
      data: staff,
    };
  }

  // @Post(':id/reset-password')
  // @HttpCode(HttpStatus.OK)
  // @ApiOperation({ summary: 'Reset staff password' })
  // @ApiResponse({ status: HttpStatus.OK, description: 'password reset' })
  // async resetPassword(@Param('id', ParseUUIDPipe) id: string) {
  //   const adminId = '1';
  //   const tempPassword = await this.sectionStaffServices.resetPassword(
  //     id,
  //     adminId,
  //   );
  //   return {
  //     statusCode: HttpStatus.OK,
  //     message: 'Password reset successfully. Email sent to staff.',
  //     data: { temporaryPassword: tempPassword },
  //   };
  // }

  // ==================== PERMISSION MANAGEMENT ====================

  @Post(':id/permissions')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Grant and revoke staff permissions in one transaction' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Permission granted' })
  async grantPermissions(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') adminId: string,
    @Body() grantDto: GrantPermissionsDto,
  ) {
    const permission = await this.sectionStaffServices.grantPermission(
      id,
      grantDto,
      adminId,
    );

    return {
      statusCode: HttpStatus.OK,
      message: 'Permissions updated successfully',
      data: permission,
    };
  }

  @Delete(':id/permissions/:permissionId')
  @ApiOperation({ summary: 'Revoke one staff permission (admin only)' })
  @ApiResponse({ status: 200, description: 'Permission revoked' })
  revokePermission(
    @Param('id', ParseUUIDPipe) staffId: string,
    @Param('permissionId', ParseUUIDPipe) permissionId: string,
    @CurrentUser('id') adminId: string,
  ) {
    return this.sectionStaffServices.revokePermission(staffId, permissionId, adminId);
  }

  @Get(':id/permissions')
  @ApiOperation({ summary: 'Get staff permissions' })
  @ApiResponse({ status: HttpStatus.OK, description: 'permission retrieved' })
  async getPermissions(@Param('id', ParseUUIDPipe) id: string) {
    const permission = await this.sectionStaffServices.getStaffPermissions(id);

    return {
      statusCode: HttpStatus.OK,
      message: 'Permissions retrieved successfully',
      data: permission.map(grant => ({ ...grant, effective: grant.isValid() })),
    };
  }

  @Post(':id/check-permission')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Check if staff has specific permission' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Permission checked' })
  async checkPermission(
    @Param('id', ParseUUIDPipe) id: string,
    @Body('module') module: PermissionModule,
    @Body('action') action: PermissionAction,
  ) {
    const hasPermission = await this.sectionStaffServices.hasPermission(
      id,
      module,
      action,
    );

    return {
      statusCode: HttpStatus.OK,
      message: 'Permission checked',
      data: { hasPermission },
    };
  }

  // ==================== LOGIN HISTORY ====================
  @Get(':id/login-history')
  @ApiOperation({ summary: 'Get staff login history' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Login history retrieved',
  })
  async getLoginHistory(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('limit') limit?: number,
  ) {
    const history = await this.sectionStaffServices.getLoginHistory(
      id,
      limit || 50,
    );

    return {
      statusCode: HttpStatus.OK,
      message: 'Login history retrieved successfully',
      data: history,
    };
  }

  @Get('security/suspicious-logins')
  @ApiOperation({ summary: 'Get suspicious login attempts' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Suspicious logins retrieved',
  })
  async getSuspiciousLogins() {
    const logins = await this.sectionStaffServices.getSuspiciousLogins();
    return {
      statusCode: HttpStatus.OK,
      message: 'Suspicious logins retrieved successfully',
      data: logins,
    };
  }

  // ==================== ACTIVITY LOGS ====================

  @Get('logs/activity')
  @ApiOperation({ summary: 'Staff log activities' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Staff activity log retrieved',
  })
  async getActivityLog(@Query() filters: any) {
    const logs = await this.sectionStaffServices.getActivityLogs(filters);

    return {
      statusCode: HttpStatus.OK,
      message: 'Activity logs retrieved successfully',
      data: logs,
    };
  }

  // ==================== STAFF SELF-SERVICE ====================
  // @Post('change-password')
  // @ApiOperation({ summary: 'Change own password (staff)' })
  // @ApiResponse({ status: HttpStatus.OK, description: 'Password changed' })
  // async changePassword(
  //   @CurrentUser('staffId') staffId: string,
  //   @Body() changePasswordDto: ChangePasswordDto,
  // ) {
  //   await this.sectionStaffServices.changePassword(
  //     staffId,
  //     changePasswordDto.currentPassword,
  //     changePasswordDto.newPassword,
  //   );

  //   return {
  //     statusCode: HttpStatus.OK,
  //     message: 'Password changed successfully',
  //   };
  // }

  @RequireRoles(Role.SECTION)
  @Get('me/permission')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Get own Permission' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Permissions retrieved' })
  async getMyPermission(@CurrentUser('staffId') staffId: string) {
    const permissions =
      await this.sectionStaffServices.getStaffPermissions(staffId);

    return {
      statusCode: HttpStatus.OK,
      message: 'Permissions retrieved successfully',
      data: permissions.filter(grant => grant.isValid()),
    };
  }

  @RequireRoles(Role.SECTION)
  @Get('me/login-history')
  @ApiOperation({ summary: 'Get Own LoginHistory' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Login History retrieved',
  })
  async getMyLoginHistory(@CurrentUser('staffId') staffId: string) {
    const history = await this.sectionStaffServices.getLoginHistory(
      staffId,
      20,
    );

    return {
      statusCode: HttpStatus.OK,
      message: 'Login history retrieved successfully',
      data: history,
    };
  }
}
