import { Roles } from '@/common/decorators/roles.decorator';
import { CurrentUser } from '@/modules/auth/decorator/current-user.decorator';
import { PaginationQueryDto } from '@/modules/colleges/dto/filter-college.dto';
import {
  GenerateSeatMatrixDto,
} from '@/modules/seat-matrix/dto/create-seat-matrix.dto';
import {
  PaginatedResult,
  SeatMatrixQueryDto,
} from '@/modules/seat-matrix/dto/seat-matrix-filter.dto';
import { SeatMatrix } from '@/modules/seat-matrix/entities/seat-matrix.entity';
import { SeatMatrixService } from '@/modules/seat-matrix/services/seat-matrix.service';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  ParseUUIDPipe,
} from '@nestjs/common';

@Roles(UserRole.ADMIN)
@Controller('seat-matrix')
export class SeatMatrixController {
  constructor(private readonly seatMatrixService: SeatMatrixService) {}

  @Get('preview/:collegeCourseId')
  preview(
    @Param('collegeCourseId', ParseUUIDPipe) collegeCourseId: string,
    @Query('academicYear') academicYear?: string,
  ) {
    return this.seatMatrixService.preview(collegeCourseId, academicYear);
  }

  @Post('generate')
  create(
    @Body() dto: GenerateSeatMatrixDto,
    @CurrentUser('id') adminId: string,
  ) {
    return this.seatMatrixService.generateSeatMatrix(
      adminId,
      dto.collegeCourseId,
      dto.academicYear,
    );
  }

  @Post('college/:collegeId/bulk-generate')
  bulkGenerate(
    @Param('collegeId', ParseUUIDPipe) collegeId: string,
    @CurrentUser('id') adminId: string,
    @Query('academicYear') academicYear?: string,
  ) {
    return this.seatMatrixService.generateForCollege(
      collegeId,
      adminId,
      academicYear,
    );
  }

  @Patch(':id/publish')
  @Roles(UserRole.ADMIN)
  publish(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('id') userId: string) {
    return this.seatMatrixService.publishSeatMatrix(id, userId);
  }

  @Get()
  findAll(
    @Query() queryDto: SeatMatrixQueryDto,
  ): Promise<PaginatedResult<SeatMatrix>> {
    return this.seatMatrixService.findAll(queryDto);
  }

  @Get(':collegeCourseId')
  findOneByCourse(@Param('collegeCourseId', ParseUUIDPipe) collegeCourseId: string) {
    return this.seatMatrixService.findOneByCourse(collegeCourseId);
  }

  @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.seatMatrixService.remove(id);
  }
}
