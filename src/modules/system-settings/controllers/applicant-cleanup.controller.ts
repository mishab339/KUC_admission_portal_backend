import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { Equals, IsNotEmpty, IsString, Matches } from 'class-validator';
import { CurrentUser } from '@/modules/auth/decorator/current-user.decorator';
import { Roles } from '@/modules/auth/decorator/role.decorator';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/modules/auth/guards/roles.guard';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { ApplicantCleanupService } from '../services/applicant-cleanup.service';

class ConfirmCleanup {
  @ApiProperty({ format: 'password' })
  @IsString()
  @IsNotEmpty()
  password!: string;

  @ApiProperty()
  @Matches(/^[a-f0-9]{64}$/)
  fingerprint!: string;

  @ApiProperty({ example: 'CLEAR APPLICANTS' })
  @Equals('CLEAR APPLICANTS')
  confirmation!: string;
}

@ApiTags('Database maintenance')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@Controller('system/admin/applicant-cleanup')
export class ApplicantCleanupController {
  constructor(private readonly cleanup: ApplicantCleanupService) {}

  @Get()
  @ApiOperation({ summary: 'Preview applicant accounts without admission history' })
  preview() { return this.cleanup.preview(); }

  @Post()
  @ApiOperation({ summary: 'Back up and remove only previewed applicants after closure' })
  clearApplicants(@CurrentUser('id') adminId: string, @Body() request: ConfirmCleanup) {
    return this.cleanup.clear(adminId, request.password, request.fingerprint);
  }
}
