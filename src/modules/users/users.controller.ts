import { CurrentUser } from '@/modules/auth/decorator/current-user.decorator';
import { BadRequestException } from '@nestjs/common';
import { UserStatus } from './enums/user-status.enum';

function publicUser({ id, name, email, role, status, mobileNumber, isEmailVerified, createdAt }: User) {
  return { id, name, email, role, status, mobileNumber, isEmailVerified, createdAt };
}
import { Permissions } from '@/modules/auth/decorator/permissions.decorator';
import { PermissionModule as GrantModule } from '@/modules/section-staffs/enum/permission-module.enum';
import { PermissionAction as GrantAction } from '@/modules/section-staffs/enum/permission-action.enum';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/modules/auth/guards/roles.guard';
import { UsersService } from '@/modules/users/users.service';
import { Roles } from '@/modules/auth/decorator/role.decorator';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { CreateUserDto } from '@/modules/users/dto/create-user.dto';
import { FilterUserDto } from '@/modules/users/dto/filter-user.dto';
import { User } from '@/modules/users/entities/user.entity';
import { UpdateUserDto } from '@/modules/users/dto/update-user.dto';
import { UpdateStatusDto } from '@/modules/users/dto/update-user-status.dto';
import { UpdateRoleDto } from '@/modules/users/dto/update-role.dto';
import { BulkUpdateDto } from '@/modules/users/dto/bulk-update.dto';

@ApiTags('Users')
@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class UserController {
  constructor(private readonly usersService: UsersService) {}
  // ==================== CREATE ====================

  @Post()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create an administrator account' })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'User created successfully',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'Email already exists',
  })
  async create(@Body() createUserDto: CreateUserDto) {
    if (createUserDto.role !== UserRole.ADMIN)
      throw new BadRequestException('Use the dedicated staff, college or applicant registration workflow');
    const { name, email, password, phoneNumber } = createUserDto;
    if (!name.trim() || password.startsWith('$2b$') || Buffer.byteLength(password) > 72)
      throw new BadRequestException('Invalid name or password');
    const user = await this.usersService.create({
      name: name.trim(), email: email.toLowerCase(), password,
      mobileNumber: phoneNumber, role: UserRole.ADMIN, status: UserStatus.ACTIVE,
    });
    return {
      statusCode: HttpStatus.CREATED,
      message: 'User created successfully',
      data: publicUser(user),
    };
  }

  // ==================== READ ====================
  @Get()
  @Permissions(GrantModule.USER_MANAGEMENT, GrantAction.VIEW)
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @ApiOperation({ summary: 'Get all users with filters' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Users retrieved successfully',
  })
  async findAll(@Query() filterDto: FilterUserDto) {
    const result = await this.usersService.findAll(filterDto);
    return {
      statusCode: HttpStatus.OK,
      message: 'Users retrieved successfully',
      ...result,
      data: result.data.map(publicUser),
    };
  }

  @Get('statistics')
  @Permissions(GrantModule.USER_MANAGEMENT, GrantAction.VIEW)
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @ApiOperation({ summary: 'Get user statistics' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Statistics retrieved successfully',
  })
  async getStatistics() {
    const stats = await this.usersService.getUserStatistics();
    return {
      statusCode: HttpStatus.OK,
      message: 'Statistics retrieved successfully',
      data: stats,
    };
  }

  @Get('search')
  @Permissions(GrantModule.USER_MANAGEMENT, GrantAction.VIEW)
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @ApiOperation({ summary: 'Search users by query' })
  @ApiQuery({ name: 'q', required: true, description: 'Search query' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Search results retrieved',
  })
  async searchUsers(@Query('q') query: string) {
    const users = await this.usersService.searchUsers(query);
    return {
      statusCode: HttpStatus.OK,
      message: 'Search results retrieved',
      data: users.map(publicUser),
    };
  }

  @Get('role/:role')
  @Permissions(GrantModule.USER_MANAGEMENT, GrantAction.VIEW)
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @ApiOperation({ summary: 'Get users by role' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Users retrieved successfully',
  })
  async findByRole(@Param('role') role: UserRole) {
    const users = await this.usersService.findByRole(role);

    return {
      statusCode: HttpStatus.OK,
      message: 'Users retrieved successfully',
      data: users.map(publicUser),
    };
  }

  // @Get('college/:collegeId')
  // @Roles(UserRole.ADMIN, UserRole.SECTION)
  // @ApiOperation({ summary: 'Get users by college ID' })
  // @ApiResponse({
  //   status: HttpStatus.OK,
  //   description: 'College users retrieved successfully',
  // })
  // async findByCollegeId(@Param('collegeId', ParseUUIDPipe) collegeId: string) {
  //   const users = await this.usersService.findByCollegeId(collegeId);
  //   return {
  //     statusCode: HttpStatus.OK,
  //     message: 'College users retrieved successfully',
  //     data: users.map(publicUser),
  //   };
  // }

  @Get(':id')
  @Permissions(GrantModule.USER_MANAGEMENT, GrantAction.VIEW)
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @ApiOperation({ summary: 'Get user by ID' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'User retrieved successfully',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'User not found',
  })
  async findById(@Param('id', ParseUUIDPipe) userId: string) {
    const user = await this.usersService.findById(userId);
    return {
      statusCode: HttpStatus.OK,
      message: 'User retrieved successfully',
      data: publicUser(user),
    };
  }

  // ==================== UPDATE ====================
  @Patch(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update user (Admin only)' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'User updated successfully',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'User not found',
  })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateUserDto: UpdateUserDto,
  ) {
    const user = await this.usersService.update(id, updateUserDto);
    return {
      statusCode: HttpStatus.OK,
      message: 'User updated successfully',
      data: publicUser(user),
    };
  }

  @Patch(':id/status')
  @Permissions(GrantModule.USER_MANAGEMENT, GrantAction.UPDATE)
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @ApiOperation({ summary: 'Update user status' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'User status updated successfully',
  })
  async updateStatus(
    @Param('id', ParseUUIDPipe) userId: string,
    @Body() updateStatusDto: UpdateStatusDto,
    @CurrentUser('role') actorRole: UserRole,
  ) {
    const user = await this.usersService.updateStatus(userId, updateStatusDto.status, actorRole);
    return {
      statusCode: HttpStatus.OK,
      message: 'User status updated successfully',
      data: publicUser(user),
    };
  }

  @Patch(':id/role')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update user role (Admin only)' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'User role updated successfully',
  })
  async updateRole(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateRoleDto: UpdateRoleDto,
  ) {
    const user = await this.usersService.updateRole(id, updateRoleDto.role);
    return {
      statusCode: HttpStatus.OK,
      message: 'User role updated successfully',
      data: publicUser(user),
    };
  }

  @Post(':id/suspend')
  @Permissions(GrantModule.USER_MANAGEMENT, GrantAction.UPDATE)
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Suspend user account' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'User suspended successfully',
  })
  async suspendUser(
    @Param('id', ParseUUIDPipe) userId: string,
    @Body('reason') reason?: string,
  ) {
    const user = await this.usersService.suspendUser(userId, reason);
    return {
      statusCode: HttpStatus.OK,
      message: 'User suspended successfully',
      data: publicUser(user),
    };
  }

  @Post(':id/activate')
  @Permissions(GrantModule.USER_MANAGEMENT, GrantAction.UPDATE)
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Activate user account' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'User activated successfully',
  })
  async activateUser(@Param('id', ParseUUIDPipe) id: string) {
    const user = await this.usersService.activateUser(id);
    return {
      statusCode: HttpStatus.OK,
      message: 'User activated successfully',
      data: publicUser(user),
    };
  }

  @Post(':id/deactivate')
  @Permissions(GrantModule.USER_MANAGEMENT, GrantAction.UPDATE)
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Deactivate user account' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'User deactivated successfully',
  })
  async deactivateUser(@Param('id', ParseUUIDPipe) id: string) {
    const user = await this.usersService.deactivateUser(id);
    return {
      statusCode: HttpStatus.OK,
      message: 'User deactivated successfully',
      data: publicUser(user),
    };
  }

  // ==================== DELETE ====================
  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Soft delete user (Admin only)' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'User deleted successfully',
  })
  async remove(@Param('id', ParseUUIDPipe) userId: string) {
    await this.usersService.softDelete(userId);
    return {
      statusCode: HttpStatus.OK,
      message: 'User deleted successfully',
    };
  }

  @Post(':id/restore')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Restore soft deleted user (Admin only)' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'User restored successfully',
  })
  async restore(@Param('id', ParseUUIDPipe) userId: string) {
    const user = await this.usersService.restore(userId);
    return {
      statusCode: HttpStatus.OK,
      message: 'User restored successfully',
      data: publicUser(user),
    };
  }

  @Delete(':id/permanent')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Permanently delete user (Admin only)' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'User permanently deleted',
  })
  async permanentDelete(@Param('id', ParseUUIDPipe) userId: string) {
    await this.usersService.permanentDelete(userId);
    return {
      statusCode: HttpStatus.OK,
      message: 'User permanently deleted',
    };
  }

  // ==================== BULK OPERATIONS ====================
  @Patch('bulk/status')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Bulk update user status (Admin only)' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Users updated successfully',
  })
  async bulkUpdateStatus(@Body() bulkUpdateDto: BulkUpdateDto) {
    const result = await this.usersService.bulkUpdateStatus(
      bulkUpdateDto.userIds,
      bulkUpdateDto.status,
    );
    return {
      statusCode: HttpStatus.OK,
      message: `${result.updated} users updated successfully`,
      data: result,
    };
  }

  @Delete('bulk/delete')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Bulk delete users (Admin only)' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Users deleted successfully',
  })
  async bulkDelete(@Body('userIds') userIds: string[]) {
    const result = await this.usersService.bulkDelete(userIds);
    return {
      statusCode: HttpStatus.OK,
      message: `${result.deleted} users deleted successfully`,
      data: result,
    };
  }

  // ==================== VERIFICATION ====================
  @Get(':id/verify')
  @Permissions(GrantModule.USER_MANAGEMENT, GrantAction.VIEW)
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @ApiOperation({ summary: 'Check if user exists' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'User verification result',
  })
  async verifyUserExist(@Param('id', ParseUUIDPipe) userId: string) {
    const exists = await this.usersService.validateUserExists(userId);
    return {
      statusCode: HttpStatus.OK,
      data: {
        exists,
        userId: userId,
      },
    };
  }

  @Post('check-email')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Check if email is available' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Email availability checked',
  })
  async checkEmailAvailability(@Body('email') email: string) {
    const isAvailable = await this.usersService.isEmailAvailable(email);
    return {
      statusCode: HttpStatus.OK,
      data: {
        email,
        isAvailable,
      },
    };
  }
}
