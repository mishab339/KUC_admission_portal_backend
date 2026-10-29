import { UpdateSeatRuleTemplateDto } from '@/modules/seat-matrix/dto/create-seat-rule-template.dto';
import { DuplicateRuleDto } from '@/modules/seat-matrix/dto/duplicate-rule.dto';
import {
  CreateSeatRuleQuotaDto,
  CreateSeatRuleTemplateDto,
} from '@/modules/seat-matrix/dto/seat-rule.dto';
import { SeatRuleService } from '@/modules/seat-matrix/services/seat-rule.service';
import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiOperation,
  ApiOkResponse,
  ApiResponse,
  ApiBody,
} from '@nestjs/swagger';

@Controller('seat-rule')
export class SeatRuleController {
  constructor(private readonly seatRuleService: SeatRuleService) {}

  @Post()
  async create(@Body() dto: CreateSeatRuleTemplateDto) {
    const data = await this.seatRuleService.createRule(dto);
    return {
      message: 'Seat rule template created successfully',
      data,
    };
  }

  @Patch(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update an existing seat rule template' })
  @ApiBody({ type: UpdateSeatRuleTemplateDto })
  @ApiOkResponse({ description: 'Seat rule template updated successfully.' })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Rule template ID not found.',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid payload or percentage sum error.',
  })
  async updateRule(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSeatRuleTemplateDto,
  ) {
    const data = await this.seatRuleService.updateRule(id, dto);

    return {
      message: 'Seat rule template updated successfully',
      data,
    };
  }

  @Post('duplicate-academic-year')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Duplicate rule templates for a new academic year' })
  @ApiOkResponse({ description: 'Rule templates duplicated successfully.' })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid input parameters.',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Source academic year has no rules.',
  })
  async duplicateRulesForNewAcademicYear(@Body() dto: DuplicateRuleDto) {
    const data =
      await this.seatRuleService.duplicateRulesForNewAcademicYear(dto);

    return {
      message: `Successfully duplicated ${data.length} rule templates to academic year ${dto.targetYear}`,
      data,
    };
  }
}
