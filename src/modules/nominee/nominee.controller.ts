import { Roles } from '@/modules/auth/decorator/role.decorator';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import { NomineeService } from './nominee.service';
import { CreateNomineeDto } from './dto/create-nominee.dto';
import { UpdateNomineeDto } from './dto/update-nominee.dto';
import { Nominee } from '@/modules/nominee/entities/nominee.entity';
import {
  ApiOperation,
  ApiResponse,
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiNotFoundResponse,
  ApiParam,
} from '@nestjs/swagger';
import { FilterNomineesDto } from '@/modules/nominee/dto/filter-nominee.dto';

@Controller('nominee')
export class NomineeController {
  constructor(private readonly nomineeService: NomineeService) {}

  @Roles(UserRole.ADMIN)
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new nominee category' })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'The nominee category has been successfully created.',
    type: Nominee,
  })
  @ApiBadRequestResponse({
    description:
      'Invalid input data or missing specific college codes for SPECIFIC_COLLEGES scope.',
  })
  @ApiConflictResponse({
    description: 'A nominee category with the specified code already exists.',
  })
  async create(@Body() createNomineeDto: CreateNomineeDto): Promise<Nominee> {
    return await this.nomineeService.create(createNomineeDto);
  }

  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Retrieve paginated list of nominee categories with optional search and filters',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Returns a paginated list of nominee categories.',
  })
  async findAll(@Query() filterDto: FilterNomineesDto) {
    return await this.nomineeService.findAll(filterDto);
  }

  @Get(':identifier')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Find a nominee category by UUID or string code' })
  @ApiParam({
    name: 'identifier',
    description: 'UUID string or nominee code (e.g., LAKSHADWEEP)',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'The nominee category details.',
    type: Nominee,
  })
  @ApiNotFoundResponse({ description: 'Nominee category not found.' })
  findOne(@Param('identifier') identifier: string): Promise<Nominee> {
    return this.nomineeService.findOne(identifier);
  }

  @Roles(UserRole.ADMIN)
  @Patch(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update an existing nominee category by ID' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'The nominee category has been successfully updated.',
    type: Nominee,
  })
  @ApiNotFoundResponse({
    description: 'Nominee category with the specified ID was not found.',
  })
  @ApiBadRequestResponse({
    description:
      'Invalid UUID format, malformed payload, or missing eligible college codes for SPECIFIC_COLLEGES scope.',
  })
  @ApiConflictResponse({
    description:
      'The updated code conflicts with an existing nominee category.',
  })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateNomineeDto: UpdateNomineeDto,
  ): Promise<Nominee> {
    return await this.nomineeService.update(id, updateNomineeDto);
  }

  @Roles(UserRole.ADMIN)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Soft-delete a nominee category by ID' })
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'The nominee category was successfully soft-deleted.',
  })
  @ApiNotFoundResponse({
    description: 'Nominee category not found or already deleted.',
  })
  async softDelete(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.nomineeService.softDelete(id);
  }

  @Roles(UserRole.ADMIN)
  @Delete(':id/hard')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Permanently delete a nominee category from the database',
  })
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description:
      'The nominee category was permanently deleted from the database.',
  })
  @ApiNotFoundResponse({
    description: 'Nominee category with the specified ID was not found.',
  })
  @ApiBadRequestResponse({
    description: 'Invalid UUID format.',
  })
  async hardDelete(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.nomineeService.hardDelete(id);
  }

  @Roles(UserRole.ADMIN)
  @Patch(':id/restore')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Restore a soft-deleted nominee category by ID' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'The nominee category was successfully restored.',
  })
  @ApiNotFoundResponse({
    description: 'Soft-deleted nominee category not found.',
  })
  async restore(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.nomineeService.restore(id);
  }
}
