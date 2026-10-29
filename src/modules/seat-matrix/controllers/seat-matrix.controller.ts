import { Roles } from '@/common/decorators/roles.decorator';
import { PaginatedResult } from '@/common/interfaces/paginated-response.interface';
import { CurrentUser } from '@/modules/auth/decorator/current-user.decorator';
import { PaginationQueryDto } from '@/modules/colleges/dto/filter-college.dto';
import {
  CreateSeatMatrixDto,
  GenerateSeatMatrixDto,
} from '@/modules/seat-matrix/dto/create-seat-matrix.dto';
import { UpdateSeatMatrixDto } from '@/modules/seat-matrix/dto/update-seat-matrix.dto';
import { SeatMatrixTwo } from '@/modules/seat-matrix/entities/seat-matrces.entity';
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
} from '@nestjs/common';

@Controller('seat-matrix')
export class SeatMatrixController {
  constructor(private readonly seatMatrixService: SeatMatrixService) {}

  @Get('preview/:collegeCourseId')
  preview(@Param('collegeCourseId') collegeCourseId: string) {
    console.log(collegeCourseId);
    return this.seatMatrixService.previewSeatMatrix(collegeCourseId);
  }

  @Post('generate')
  generate(@Body() dto: GenerateSeatMatrixDto) {
    return this.seatMatrixService.generateAndSave(
      dto.collegeCourseId,
      dto.academicYear,
      // dto.overrideIntake,
    );
  }

  @Post('college/:collegeId/bulk-generate')
  bulkGenerate(
    @Param('collegeId') collegeId: string,
    @Query('academicYear') academicYear?: string,
  ) {
    return this.seatMatrixService.generateForCollege(collegeId, academicYear);
  }

  @Patch(':id/publish')
  @Roles(UserRole.ADMIN)
  publish(@Param('id') id: string, @CurrentUser('id') userId: string) {
    return this.seatMatrixService.publishSeatMatrix(id, userId);
  }

  @Post()
  create(@Body() createSeatMatrixDto: CreateSeatMatrixDto) {
    return this.seatMatrixService.create(createSeatMatrixDto);
  }

  @Get()
  findAll(
    @Query() queryDto: PaginationQueryDto,
  ): Promise<PaginatedResult<SeatMatrixTwo>> {
    return this.seatMatrixService.findAll(queryDto);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.seatMatrixService.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updateSeatMatrixDto: UpdateSeatMatrixDto,
  ) {
    return this.seatMatrixService.update(+id, updateSeatMatrixDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.seatMatrixService.remove(+id);
  }
}
