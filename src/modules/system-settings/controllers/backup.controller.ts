import { Body, Controller, Delete, Get, Header, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { ArrayNotEmpty, ArrayUnique, IsArray, IsString, ValidateIf } from 'class-validator';
import { Roles } from '@/modules/auth/decorator/role.decorator';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/modules/auth/guards/roles.guard';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { BackupService } from '../services/backup.service';

class CreateBackup {
  @ApiPropertyOptional({ type: [String], description: 'Omit for a full database backup' })
  @ValidateIf((_, value) => value !== undefined)
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsString({ each: true })
  tables?: string[];
}

@ApiTags('Database maintenance')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@Controller('system/admin/backups')
export class BackupController {
  constructor(private readonly backups: BackupService) {}

  @Get()
  @ApiOperation({ summary: 'List completed database backups' })
  list() { return this.backups.list(); }

  @Get('tables')
  @ApiOperation({ summary: 'List existing database tables' })
  tables() { return this.backups.tables(); }

  @Post()
  @ApiOperation({ summary: 'Create a compressed SQL backup' })
  create(@Body() request: CreateBackup) { return this.backups.create(request.tables); }

  @Get(':filename/download')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Download a completed backup' })
  downloadBackup(@Param('filename') filename: string) { return this.backups.download(filename); }

  @Delete(':filename')
  @HttpCode(204)
  @ApiOperation({ summary: 'Remove a backup file' })
  removeBackup(@Param('filename') filename: string) { return this.backups.remove(filename); }
}
